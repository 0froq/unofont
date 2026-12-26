import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { definePreset, defineRule, resolveConfig, resolveConfigs } from '../packages-engine/core/src/index'
import { buildFonts, renderFontFace, resolveFontFace } from '../packages-engine/core/src/node'
import type { FontInfo, Rule, UserConfig } from '../packages-engine/core/src/types'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

function patterns(rules: Rule[]): Array<string | undefined> {
  return rules.map(rule => 'pattern' in rule ? rule.pattern : undefined)
}

describe('multi-font config', () => {
  it('resolves global presets, rules and theme into every font', () => {
    const globalPreset = definePreset({
      name: 'global',
      theme: { colors: { accent: '#111111', shared: '#111111' } },
    })
    const monoPreset = definePreset({
      name: 'mono',
      theme: { colors: { shared: '#222222', mono: '#222222' } },
    })
    const config: UserConfig = {
      presets: [globalPreset],
      rules: [defineRule({ type: 'word', pattern: 'GLOBAL', style: { color: 'accent' } })],
      theme: { colors: { shared: '#333333' } },
      fonts: [
        {
          base: baseFont,
          family: 'Docs Mono',
          weight: 400,
          presets: [monoPreset],
          rules: [defineRule({ type: 'word', pattern: 'LOCAL', style: { color: 'mono' } })],
          theme: { colors: { mono: '#444444' } },
        },
        {
          base: baseFont,
          family: 'Docs Serif',
          weight: 700,
          style: 'italic',
        },
      ],
    }
    const [mono, serif] = resolveConfigs(config)
    expect(mono.family).toBe('Docs Mono')
    expect(mono.weight).toBe(400)
    expect(mono.style).toBeUndefined()
    expect(mono.presets.map(preset => preset.name)).toEqual(['global', 'mono'])
    expect(patterns(mono.rules)).toEqual(['GLOBAL', 'LOCAL'])
    expect(mono.theme.colors).toMatchObject({
      accent: '#111111',
      shared: '#333333',
      mono: '#444444',
    })

    expect(serif.family).toBe('Docs Serif')
    expect(serif.weight).toBe(700)
    expect(serif.style).toBe('italic')
    expect(serif.presets.map(preset => preset.name)).toEqual(['global'])
    expect(patterns(serif.rules)).toEqual(['GLOBAL'])
    expect(serif.theme.colors).toEqual({ accent: '#111111', shared: '#333333' })
  })

  it('rejects mixed base/fonts and empty font lists', () => {
    expect(() => resolveConfigs({ base: baseFont, fonts: [] })).toThrow(/both base and fonts/)
    expect(() => resolveConfigs({ fonts: [] })).toThrow(/at least one font/)
    expect(() => resolveConfig({ fonts: [{ base: baseFont }, { base: baseFont }] })).toThrow(/resolveConfig expects a single font/)
  })

  it('builds multiple fonts and renders each @font-face descriptor', async () => {
    const config: UserConfig = {
      fonts: [
        {
          base: baseFont,
          family: 'Multi Family',
          weight: 400,
        },
        {
          base: baseFont,
          family: 'Multi Family',
          weight: 700,
          style: 'italic',
          rules: [defineRule({ type: 'word', pattern: 'TODO', style: { color: '#f97316' } })],
        },
      ],
    }
    const configs = resolveConfigs(config)
    const results = await buildFonts(configs, { skipWoff2: true })
    expect(results).toHaveLength(2)
    expect(results.map(result => result.ruleCount)).toEqual([0, 1])
    expect(results[0].face).toEqual({ family: 'Multi Family', weight: 400, style: 'normal' })
    expect(results[1].face).toEqual({ family: 'Multi Family', weight: 700, style: 'italic' })

    const css = results.map(result => renderFontFace(result.face, './font.woff2')).join('')
    expect(css).toContain('font-family: \'Multi Family\'')
    expect(css).toContain('font-weight: 400;')
    expect(css).toContain('font-style: normal;')
    expect(css).toContain('font-weight: 700;')
    expect(css).toContain('font-style: italic;')
  })

  it('infers static descriptors from font inspection and handles oblique ranges', () => {
    const config = resolveConfig({ base: baseFont, family: 'Inferred' })
    const staticInfo: FontInfo = {
      units_per_em: 1000,
      ascender: 800,
      descender: -200,
      glyph_count: 1,
      advances: [600],
      cmap: [],
      weight: 700,
      italic: true,
      axes: [],
    }
    expect(resolveFontFace(config, staticInfo)).toEqual({
      family: 'Inferred',
      weight: 700,
      style: 'italic',
    })
    const slanted: FontInfo = {
      ...staticInfo,
      italic: false,
      axes: [{ tag: 'slnt', min: -12, default: 0, max: 0 }],
    }
    expect(resolveFontFace(config, slanted)).toEqual({
      family: 'Inferred',
      weight: 700,
      style: 'oblique',
      oblique: [0, 12],
    })
    const css = renderFontFace(resolveFontFace(config, slanted), './font.woff2')
    expect(css).toContain('font-style: oblique 0deg 12deg;')
  })
})
