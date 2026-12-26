import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import { buildPlan } from '../packages-engine/core/src/planner'
import type { UserConfig, WordRule } from '../packages-engine/core/src/types'
import { presetClicheUnderline } from '../packages-presets/preset-cliche-underline/src/index'
import { presetLogColors } from '../packages-presets/preset-log-colors/src/index'
import { renderDevModule } from '../packages-integrations/vite/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

async function info() {
  const { loadCompiler } = await import('../packages-engine/core/src/node')
  const compiler = await loadCompiler()
  const fontBytes = new Uint8Array(await import('node:fs/promises').then(fs => fs.readFile(baseFont)))
  return compiler.inspect(fontBytes)
}

function shaped(ttfPath: string, text: string): string {
  return execFileSync('hb-shape', [ttfPath, text], { encoding: 'utf8' }).trim()
}

describe('case-insensitive matching', () => {
  it('cliche-underline defaults to case-insensitive, log-colors stays case-sensitive', () => {
    expect(presetClicheUnderline().rules?.every(r => (r as WordRule).caseInsensitive === true)).toBe(true)
    expect(presetClicheUnderline({ caseInsensitive: false }).rules?.every(r => (r as WordRule).caseInsensitive === false)).toBe(true)
    expect(presetLogColors().rules?.every(r => (r as WordRule).caseInsensitive === false)).toBe(true)
    expect(presetLogColors({ caseInsensitive: true }).rules?.every(r => (r as WordRule).caseInsensitive === true)).toBe(true)
  })

  it('adds case forms to input coverage without adding chain rules', async () => {
    const i = await info()
    const cmap = new Map(i.cmap)
    const gid = (ch: string) => cmap.get(ch.codePointAt(0)!)!
    const phrase = 'at the end of the day'
    const ci = buildPlan(resolveConfig({ base: baseFont, presets: [presetClicheUnderline({ phrases: [phrase] })] }), i)
    const cs = buildPlan(resolveConfig({ base: baseFont, presets: [presetClicheUnderline({ phrases: [phrase], caseInsensitive: false })] }), i)
    expect(ci.plan.chain_rules).toHaveLength(1)
    expect(cs.plan.chain_rules).toHaveLength(1)
    expect(ci.plan.chain_rules[0].input[0]).toEqual([gid('a'), gid('A')].sort((a, b) => a - b))
    expect(cs.plan.chain_rules[0].input[0]).toEqual([gid('a')])
    // space positions stay single glyphs
    expect(ci.plan.chain_rules[0].input[2]).toEqual([gid(' ')])
  })

  it('shapes sentence-initial and upper-case cliches, keeps log levels upper-case only', async () => {
    const config: UserConfig = {
      base: baseFont,
      presets: [presetLogColors(), presetClicheUnderline()],
    }
    const result = await buildFont(resolveConfig(config), { skipWoff2: true })
    const tmp = resolve('/tmp', `unofont-case-${process.pid}.ttf`)
    const fs = await import('node:fs/promises')
    await fs.writeFile(tmp, result.ttf)
    try {
      for (const text of ["In today's fast-paced world", "in today's fast-paced world", "IN TODAY'S FAST-PACED WORLD", 'At the end of the day', 'AT THE END OF THE DAY']) {
        const out = shaped(tmp, text)
        const glyphs = out.slice(1, -1).split('|')
        expect(glyphs.every(g => g.includes('u.c.')), `${text}: ${out}`).toBe(true)
      }
      expect(shaped(tmp, 'ERROR')).toContain('u.c.')
      expect(shaped(tmp, 'error')).not.toContain('u.c.')
      expect(shaped(tmp, 'warn')).not.toContain('u.c.')
    }
    finally {
      await fs.rm(tmp, { force: true })
    }
  })

  it('log-colors can opt into case-insensitive matching', async () => {
    const result = await buildFont(resolveConfig({ base: baseFont, presets: [presetLogColors({ caseInsensitive: true })] }), { skipWoff2: true })
    const tmp = resolve('/tmp', `unofont-case-log-${process.pid}.ttf`)
    const fs = await import('node:fs/promises')
    await fs.writeFile(tmp, result.ttf)
    try {
      expect(shaped(tmp, 'warn')).toContain('u.c.')
      expect(shaped(tmp, 'Warn')).toContain('u.c.')
    }
    finally {
      await fs.rm(tmp, { force: true })
    }
  })
})

describe('vite dev HMR module', () => {
  it('injects a style tag and self-accepts updates', () => {
    const css = "@font-face {\n  font-family: 'X';\n  src: url('/@unofont/abc.woff2');\n}\n"
    const mod = renderDevModule(css)
    expect(mod).toContain(`const css = ${JSON.stringify(css)}`)
    expect(mod).toContain("style[data-unofont]")
    expect(mod).toContain('el.textContent = css')
    expect(mod).toContain('import.meta.hot.accept()')
  })
})
