import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont, loadCompiler } from '../packages-engine/core/src/node'
import type { UserConfig } from '../packages-engine/core/src/types'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

describe('font extraction', () => {
  it('reports GSUB features, lookups, COLR layers and CPAL palettes', async () => {
    const config: UserConfig = {
      base: baseFont,
      rules: [
        { type: 'word', pattern: 'ERROR', style: { color: '#ff0000' }, feature: 'ss12' },
        { type: 'ligature', pattern: 'fi', replace: 'A', feature: 'liga' },
      ],
    }
    const result = await buildFont(resolveConfig(config), { skipWoff2: true })
    const compiler = await loadCompiler()
    const extracted = compiler.extract(result.ttf)

    const tags = extracted.features.map(feature => feature.tag)
    expect(tags).toContain('ss12')
    expect(tags).toContain('liga')

    const ss12 = extracted.features.find(feature => feature.tag === 'ss12')!
    expect(ss12.lookups.length).toBeGreaterThan(0)
    for (const lookup of ss12.lookups) {
      expect(typeof lookup.type).toBe('number')
      expect(Array.isArray(lookup.subtables)).toBe(true)
    }

    const lookups = extracted.lookups
    expect(lookups.some(lookup =>
      lookup.type === 6
      && lookup.subtables.some(subtable =>
        subtable.kind === 'chain'
        && subtable.input.length > 0
        && subtable.substitutions.length > 0,
      ),
    )).toBe(true)
    expect(lookups.some(lookup =>
      lookup.type === 4
      && lookup.subtables.some(subtable =>
        subtable.kind === 'ligature'
        && subtable.rules.some(rule => rule.input.length >= 2),
      ),
    )).toBe(true)
    expect(lookups.some(lookup =>
      lookup.type === 1
      && lookup.subtables.some(subtable => subtable.kind === 'single' && subtable.map.length > 0),
    )).toBe(true)

    expect(extracted.colr.length).toBeGreaterThan(0)
    expect(extracted.colr.every(entry => entry.layers.length > 0)).toBe(true)
    expect(extracted.cpal.length).toBeGreaterThan(0)
    expect(extracted.cpal[0].length).toBeGreaterThan(0)
    expect(extracted.cpal[0][0]).toEqual({
      r: expect.any(Number),
      g: expect.any(Number),
      b: expect.any(Number),
      a: expect.any(Number),
    })
  })

  it('returns empty arrays when GSUB, COLR and CPAL are absent', async () => {
    const result = await buildFont(resolveConfig({ base: baseFont }), { skipWoff2: true })
    const compiler = await loadCompiler()
    expect(compiler.extract(result.ttf)).toEqual({ features: [], lookups: [], colr: [], cpal: [] })
  })
})
