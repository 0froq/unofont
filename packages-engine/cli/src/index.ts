#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { consola } from 'consola'
import { cac } from 'cac'
import chokidar from 'chokidar'
import { loadConfig } from '@unofont/config'
import { resolveConfigs } from '@unofont/core'
import { buildFonts, contentHash, renderFontFace } from '@unofont/core/node'

interface BuildCliOptions {
  config?: string
  out?: string
  cwd?: string
  silent?: boolean
}

async function runBuild(options: BuildCliOptions = {}) {
  const cwd = options.cwd ?? process.cwd()
  const loaded = await loadConfig({ cwd, configFile: options.config })
  const configs = resolveConfigs(loaded.config)
  const results = await buildFonts(configs, { configDir: loaded.configDir })
  for (const result of results) {
    if (!result.woff2) throw new Error('woff2 output was skipped')
  }
  const outDir = resolve(cwd, options.out ?? configs[0]?.output?.dir ?? 'unofont')
  const cssName = 'unofont.css'
  await mkdir(outDir, { recursive: true })
  const files: string[] = []
  const css: string[] = []
  for (const result of results) {
    const woff2 = result.woff2!
    const hash = contentHash(woff2)
    const fileName = `unofont-${hash}.woff2`
    const filePath = resolve(outDir, fileName)
    await writeFile(filePath, woff2)
    files.push(filePath)
    css.push(renderFontFace(result.face, `./${fileName}`))
    if (!options.silent) {
      consola.success(
        `unofont: ${fileName} (${(woff2.length / 1024).toFixed(1)} KB, ${result.ruleCount} rules, family "${result.face.family}") -> ${outDir}`,
      )
    }
    for (const warning of result.warnings) consola.warn(warning)
  }
  const cssPath = resolve(outDir, cssName)
  await writeFile(cssPath, css.join(''))
  files.push(cssPath)
  if (!options.silent) {
    consola.info(`write CSS: ${cssPath}`)
  }
  return {
    results,
    result: results[0],
    loaded,
    outDir,
    cssPath,
    files,
  }
}

async function runWatch(options: BuildCliOptions = {}) {
  let state = await runBuild(options)
  const basePaths = () => state.results.map(result => result.basePath).filter(Boolean)
  const initialPaths: string[] = [...state.loaded.sources, ...state.loaded.dependencies, ...basePaths()].filter((p): p is string => typeof p === 'string')
  const watched = new Set<string>(initialPaths)
  const watcher = chokidar.watch([...watched], { ignoreInitial: true })
  let timer: ReturnType<typeof setTimeout> | undefined
  let rebuilding = false
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (rebuilding) return
      rebuilding = true
      try {
        state = await runBuild(options)
        const next = [...state.loaded.sources, ...state.loaded.dependencies, ...basePaths()].filter((p): p is string => typeof p === 'string')
        for (const p of next) {
          if (!watched.has(p)) {
            watched.add(p)
            watcher.add(p)
          }
        }
      }
      catch (error) {
        consola.error(error instanceof Error ? error.message : String(error))
      }
      finally {
        rebuilding = false
      }
    }, 150)
  }
  watcher.on('change', schedule).on('add', schedule)
  consola.info(`watching ${[...watched].join(', ')}`)
  await new Promise<void>((resolvePromise) => {
    const stop = async () => {
      await watcher.close()
      resolvePromise()
      process.exit(0)
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
  })
}

async function main() {
  const cli = cac('unofont')
  cli
    .command('build', 'Compile a font from unofont.config.ts')
    .option('-c, --config <file>', 'Path to config file')
    .option('-o, --out <dir>', 'Output directory')
    .action(async (options: BuildCliOptions) => {
      try {
        await runBuild(options)
      }
      catch (error) {
        consola.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  cli
    .command('watch', 'Compile and rebuild on config or base font changes')
    .option('-c, --config <file>', 'Path to config file')
    .option('-o, --out <dir>', 'Output directory')
    .action(async (options: BuildCliOptions) => {
      try {
        await runWatch(options)
      }
      catch (error) {
        consola.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
      }
    })

  cli.help()
  cli.parse()
}

main()
