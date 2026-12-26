import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildPlan } from '../packages-engine/core/src/planner'
import { loadCompiler } from '../packages-engine/core/src/node'
import type { UserConfig } from '../packages-engine/core/src/types'
import { presetBrandCasing } from '../packages-presets/preset-brand-casing/src/index'
import { presetClicheUnderline } from '../packages-presets/preset-cliche-underline/src/index'
import { presetLogColors } from '../packages-presets/preset-log-colors/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

const baseConfig: UserConfig = {
  base: baseFont,
  family: 'Test Font',
}

describe('unofont planner', () => {
  it('merges color and underline channels on the same pattern', async () => {
    const config = resolveConfig({
      ...baseConfig,
      rules: [
        { type: 'word', pattern: 'TODO', style: { color: '#f97316' } },
        { type: 'word', pattern: 'TODO', style: { underline: 'straight' } },
      ],
    })
    const compiler = await loadCompiler()
    const fontBytes = new Uint8Array(await import('node:fs/promises').then(fs => fs.readFile(baseFont)))
    const info = compiler.inspect(fontBytes)
    const { plan, ruleCount } = buildPlan(config, info)
    expect(ruleCount).toBe(1)
    expect(plan.chain_rules).toHaveLength(1)
    // one colored glyph variant per character, each with base + underline layers
    const todoGids = ['T', 'O', 'D', 'O'].map(ch => new Map(info.cmap).get(ch.codePointAt(0)!))
    expect(new Set(todoGids).size).toBe(3)
    expect(plan.new_glyphs.length).toBe(4) // 3 color variants + 1 underline shape
    const variants = plan.colr.filter(c => c.glyph >= info.glyph_count)
    expect(variants).toHaveLength(3)
    for (const variant of variants) {
      expect(variant.layers).toHaveLength(2)
      expect(variant.layers[1][1]).toBe(0)
    }
    expect(plan.palettes[0][0]).toEqual({ r: 0xF9, g: 0x73, b: 0x16, a: 255 })
  })

  it('builds brand casing, log colors and cliche underline presets', async () => {
    const config = resolveConfig({
      ...baseConfig,
      theme: { colors: { error: '#e5484d' } },
      presets: [
        presetBrandCasing({ words: ['GitHub'] }),
        presetLogColors(),
        presetClicheUnderline({ phrases: ['at the end of the day'] }),
      ],
    })
    const compiler = await loadCompiler()
    const fontBytes = new Uint8Array(await import('node:fs/promises').then(fs => fs.readFile(baseFont)))
    const info = compiler.inspect(fontBytes)
    const { plan, ruleCount } = buildPlan(config, info)
    expect(ruleCount).toBeGreaterThanOrEqual(8)
    expect(plan.chain_rules.length).toBeGreaterThan(0)
    // cliche phrase has spaces underlined too; underline shape glyph exists as a contour glyph
    expect(plan.new_glyphs.some(g => g.name.startsWith('u.ul.wavy'))).toBe(true)
    // palette contains theme colors used by log levels and cliche
    expect(plan.palettes.some(palette => palette.some(c => c.r === 0xE5))).toBe(true)
  })

  it('matches longest rules first in chain lookup order', async () => {
    const config = resolveConfig({
      ...baseConfig,
      rules: [
        { type: 'word', pattern: 'ERROR' },
        { type: 'word', pattern: 'ERROR', style: { color: '#ff0000' } },
        { type: 'word', pattern: 'ERROR DETAIL', style: { color: '#00ff00' } },
      ],
    })
    const compiler = await loadCompiler()
    const fontBytes = new Uint8Array(await import('node:fs/promises').then(fs => fs.readFile(baseFont)))
    const info = compiler.inspect(fontBytes)
    const { plan } = buildPlan(config, info)
    const lengths = plan.chain_rules.map(r => r.input.length)
    expect(lengths).toEqual([...lengths].sort((a, b) => b - a))
    expect(lengths[0]).toBe(12)
  })

  it('rejects unknown characters and bad color tokens', async () => {
    const compiler = await loadCompiler()
    const fontBytes = new Uint8Array(await import('node:fs/promises').then(fs => fs.readFile(baseFont)))
    const info = compiler.inspect(fontBytes)
    expect(() => buildPlan(resolveConfig({ ...baseConfig, rules: [{ type: 'word', pattern: '\uE123', style: { color: '#ffffff' } }] }), info)).toThrow(/no glyph/)
    expect(() => buildPlan(resolveConfig({ ...baseConfig, rules: [{ type: 'word', pattern: 'A', style: { color: 'nope' } }] }), info)).toThrow(/unknown color token/)
  })
})
