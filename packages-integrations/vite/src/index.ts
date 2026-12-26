import type { Plugin } from 'vite'
import { loadConfig } from '@unofont/config'
import { resolveConfigs } from '@unofont/core'
import {
  buildFonts,
  contentHash,
  renderFontFace,
  type BuildResult,
} from '@unofont/core/node'

const VIRTUAL_ID = 'virtual:unofont.css'
const RESOLVED_VIRTUAL_ID = '\0virtual:unofont.css'
/** Dev-only JS module id. It must not end in .css, or Vite treats it as CSS. */
const DEV_JS_ID = '\0virtual:unofont-hmr'
const FONT_ROUTE_PREFIX = '/@unofont/'

export interface UnofontViteOptions {
  configFile?: string
  /** Import path of the virtual CSS module. Default: virtual:unofont.css */
  cssModuleId?: string
}


/**
 * Dev module: inject the @font-face as a <style data-unofont> and self-accept HMR,
 * so a config change swaps the font in place without reloading the page.
 */
export function renderDevModule(css: string): string {
  return [
    `const css = ${JSON.stringify(css)}`,
    `if (typeof document !== 'undefined') {`,
    `  let el = document.querySelector('style[data-unofont]')`,
    `  if (!el) {`,
    `    el = document.createElement('style')`,
    `    el.setAttribute('data-unofont', '')`,
    `    document.head.appendChild(el)`,
    `  }`,
    `  el.textContent = css`,
    `}`,
    `if (import.meta.hot) import.meta.hot.accept()`,
    ``,
  ].join('\n')
}

export function unofont(options: UnofontViteOptions = {}): Plugin {
  const cssId = options.cssModuleId ?? VIRTUAL_ID
  const resolvedCssId = cssId === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : `\0${cssId}`
  let command: 'build' | 'serve' = 'serve'
  let root = process.cwd()
  let base = '/'
  let assetsDir = 'assets'
  let results: BuildResult[] = []
  let configSources: string[] = []
  let pendingBuild: Promise<BuildResult[]> | undefined

  async function ensureBuild(force = false): Promise<BuildResult[]> {
    if (results.length && !force) return results
    if (pendingBuild) return pendingBuild
    pendingBuild = (async () => {
      const loaded = await loadConfig({ cwd: root, configFile: options.configFile })
      const configs = resolveConfigs(loaded.config)
      const built = await buildFonts(configs, { configDir: loaded.configDir })
      results = built
      configSources = [...loaded.sources, ...loaded.dependencies]
      return built
    })()
    try {
      return await pendingBuild
    }
    finally {
      pendingBuild = undefined
    }
  }

  function fontUrl(hash: string): string {
    if (command === 'build') {
      const prefix = base.startsWith('/') ? base.replace(/\/?$/, '/') : '/'
      return `${prefix}${assetsDir}/unofont-${hash}.woff2`
    }
    return `${FONT_ROUTE_PREFIX}${hash}.woff2`
  }

  return {
    name: 'unofont',
    async configResolved(config) {
      command = config.command
      root = config.root
      base = config.base
      assetsDir = (config.build.assetsDir || 'assets').replace(/^\/+|\/+$/g, '')
    },
    resolveId(id) {
      if (id === cssId) return command === 'serve' ? DEV_JS_ID : resolvedCssId
    },
    async buildStart() {
      if (command !== 'build') return
      const built = await ensureBuild()
      const emitted = new Set<string>()
      for (const font of built) {
        if (!font.woff2) continue
        const hash = contentHash(font.woff2)
        const fileName = `${assetsDir}/unofont-${hash}.woff2`
        if (emitted.has(fileName)) continue
        emitted.add(fileName)
        this.emitFile({
          type: 'asset',
          fileName,
          source: font.woff2,
        })
      }
    },
    async load(id) {
      if (id !== resolvedCssId && id !== DEV_JS_ID) return
      const built = await ensureBuild()
      const css = built.map((font) => {
        if (!font.woff2) throw new Error('unofont: woff2 output is missing')
        const hash = contentHash(font.woff2)
        return renderFontFace(font.face, fontUrl(hash))
      }).join('')
      return id === DEV_JS_ID ? renderDevModule(css) : css
    },
    async configureServer(server) {
      command = 'serve'
      root = server.config.root
      base = server.config.base
      const initial = await ensureBuild()

      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0]
        if (!pathname.startsWith(FONT_ROUTE_PREFIX)) return next()
        if (!results.length) {
          res.statusCode = 404
          res.end('unofont: font not built')
          return
        }
        const requested = pathname.slice(FONT_ROUTE_PREFIX.length)
        let matched: BuildResult | undefined
        for (const font of results) {
          if (!font.woff2) continue
          if (`${contentHash(font.woff2)}.woff2` === requested) {
            matched = font
            break
          }
        }
        if (!matched?.woff2) {
          res.statusCode = 404
          res.end('unofont: stale font url')
          return
        }
        res.setHeader('Content-Type', 'font/woff2')
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        res.end(Buffer.from(matched.woff2))
      })

      const watched = new Set([
        ...configSources,
        ...initial.map(font => font.basePath),
      ].filter(Boolean))
      server.watcher.add([...watched])
      let timer: ReturnType<typeof setTimeout> | undefined
      const schedule = () => {
        clearTimeout(timer)
        timer = setTimeout(async () => {
          try {
            const built = await ensureBuild(true)
            const next = [
              ...configSources,
              ...built.map(font => font.basePath),
            ].filter(Boolean)
            for (const p of next) {
              if (!watched.has(p)) {
                watched.add(p)
                server.watcher.add(p)
              }
            }
            const mod = server.moduleGraph.getModuleById(DEV_JS_ID)
            if (!mod) return
            server.moduleGraph.invalidateModule(mod)
            // Browser URL of a \0 virtual module is /@id/__x00__<id>
            const prefix = base.startsWith('/') ? base.replace(/\/?$/, '/') : '/'
            const path = `${prefix}@id/__x00__${DEV_JS_ID.slice(1)}`
            server.ws.send({
              type: 'update',
              updates: [{
                type: 'js-update',
                path,
                acceptedPath: path,
                timestamp: Date.now(),
              }],
            })
          }
          catch (error) {
            server.config.logger.error(`[unofont] rebuild failed: ${error instanceof Error ? error.message : String(error)}`)
          }
        }, 150)
      }
      server.watcher.on('change', schedule)
      server.watcher.on('add', schedule)
    },
  }
}

export default unofont
