import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import type { ProgramRule } from '../packages-engine/core/src/types'
import { presetFigures } from '../packages-presets/preset-figures/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

function shape(result: { ttf: Uint8Array }, text: string, features?: string): string[] {
  const path = resolve('/tmp', `unofont-typed-${process.pid}-${Math.random().toString(36).slice(2)}.ttf`)
  writeFileSync(path, result.ttf)
  try {
    const args = features ? [`--features=${features}`, path, '--', text] : [path, '--', text]
    const output = execFileSync('hb-shape', args, { encoding: 'utf8' }).trim()
    return output.slice(1, -1).split('|').map(part => part.split('=')[0]!)
  }
  finally {
    rmSync(path, { force: true })
  }
}


function tableOffset(ttf: Uint8Array, tag: string): number {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength)
  const numTables = view.getUint16(4)
  for (let i = 0; i < numTables; i++) {
    const record = 12 + i * 16
    const name = String.fromCharCode(...ttf.subarray(record, record + 4))
    if (name === tag) return view.getUint32(record + 8)
  }
  throw new Error(`missing table ${tag}`)
}

function hmtxLsb(ttf: Uint8Array, glyphId: number): number {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength)
  const hmtx = tableOffset(ttf, 'hmtx')
  return view.getInt16(hmtx + glyphId * 4 + 2)
}

describe('phrase rules', () => {
  it('styles only the requested ranges inside a literal phrase', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'phrase',
          pattern: 'knight',
          boundary: 'both',
          parts: [
            { start: 0, end: 1, style: { color: '#ff000060' } },
            { start: 2, end: 4, style: { color: '#ff000060', weight: 650 } },
          ],
        },
      ],
    }), { skipWoff2: true })
    expect(result.plan.chain_rules).toHaveLength(1)
    expect(result.plan.chain_rules[0]!.input).toHaveLength(6)
    expect(result.plan.chain_rules[0]!.substitutions.map(sub => sub.index)).toEqual([0, 2, 3])
    expect(result.plan.palettes.some(palette => palette.some(color => color.a === 0x60))).toBe(true)

    // Styled positions get variant glyphs, the other letters stay base glyphs.
    const shaped = shape(result, '(knight)')
    expect(shaped).toHaveLength(8)
    expect(shaped[1]).toContain('u.v.')
    expect(shaped[3]).toContain('u.v.')
    expect(shaped[4]).toContain('u.v.')
    expect(shape(result, '(night)').join('|')).not.toContain('u.v.')
  })

  it('supports boundaryEdges at absolute text edges', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'phrase',
          pattern: 'knight',
          boundary: 'both',
          boundaryEdges: true,
          parts: [{ start: 2, end: 4, style: { color: '#ff0000' } }],
        },
      ],
    }), { skipWoff2: true })
    const shaped = shape(result, 'knight')
    expect(shaped).toHaveLength(6)
    expect(shaped[2]).toContain('u.v.')
    expect(shaped[3]).toContain('u.v.')
  })

  it('supports lineStart matching after text start and line breaks', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'phrase',
          pattern: 'TODO',
          lineStart: true,
          style: { color: '#ff0000' },
        },
      ],
    }), { skipWoff2: true })
    expect(shape(result, 'TODO').every(name => name.includes('u.v.'))).toBe(true)
    expect(shape(result, 'x TODO').join('|')).not.toContain('u.v.')
    expect(shape(result, 'x\nTODO').slice(2).every(name => name.includes('u.v.'))).toBe(true)
  })

  it('supports mask characters and case-insensitive matching', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'phrase',
          pattern: 'secret',
          caseInsensitive: true,
          parts: [{ start: 3, end: 6, maskString: '*' }],
        },
      ],
    }), { skipWoff2: true })
    const shaped = shape(result, 'SECRET')
    expect(shaped).toHaveLength(6)
    expect(shaped.slice(3).every(name => name === shaped[3])).toBe(true)
  })
})

describe('overlay and program rules', () => {
  it('draws colored contour layers over a phrase and keeps the text', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'overlay',
          pattern: 'ID',
          layers: [
            {
              contours: [[[0, 650], [1200, 650], [1200, 720], [0, 720], [0, 650]]],
              color: '#ff0000',
            },
          ],
        },
      ],
    }), { skipWoff2: true })
    expect(result.plan.new_glyphs.some(glyph => glyph.name.startsWith('u.ov.s.'))).toBe(true)
    expect(result.plan.new_glyphs.some(glyph => glyph.name.startsWith('u.ov.'))).toBe(true)
    expect(result.plan.colr.some(entry => entry.layers.length >= 2)).toBe(true)
    expect(shape(result, 'ID')).toHaveLength(1)
    expect(shape(result, 'XID')).toHaveLength(3)
  })


  it('aligns overlay layer side bearings with their contours', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'overlay',
          pattern: 'ID',
          includeText: false,
          advance: '1.2em',
          layers: [
            {
              contours: [[[200, 650], [1000, 650], [1000, 760], [200, 760], [200, 650]]],
              color: '#ff0000',
            },
          ],
        },
      ],
    }), { skipWoff2: true })
    const shapeGlyph = result.plan.new_glyphs.find(glyph => glyph.name.startsWith('u.ov.s.'))!
    const glyphId = result.info.glyph_count + result.plan.new_glyphs.indexOf(shapeGlyph)
    expect(hmtxLsb(result.ttf, glyphId)).toBe(200)
  })

  it('runs program rules with raw GSUB lookup operations', async () => {
    const program: ProgramRule = {
      type: 'program',
      feature: 'ss03',
      apply(ctx) {
        const a = ctx.glyph('a')
        const b = ctx.glyph('b')
        const c = ctx.glyph('c')
        ctx.single([[a, ctx.variant(a, { color: '#ff0000' })]])
        ctx.ligature([b, c], ctx.composite('bc'))
      },
    }
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [program],
    }), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag)).toEqual(['ss03'])
    expect(shape(result, 'a', 'ss03')[0]).toContain('u.v.')
    expect(shape(result, 'a')[0]).not.toContain('u.v.')
    expect(shape(result, 'bc', 'ss03')).toHaveLength(1)
  })
})

describe('GPOS positioning', () => {
  it('writes single positioning and keeps the base GPOS tables', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'word',
          pattern: 'UP',
          style: { position: { x: 20, y: 80, advance: 10 } },
        },
      ],
    }), { skipWoff2: true })
    expect(result.plan.gpos?.adjustments).toHaveLength(2)
    const shaped = shape(result, 'UP')
    expect(shaped).toHaveLength(2)
    const path = resolve('/tmp', `unofont-gpos-${process.pid}.ttf`)
    writeFileSync(path, result.ttf)
    try {
      const output = execFileSync('hb-shape', [path, '--', 'UP'], { encoding: 'utf8' }).trim()
      expect(output).toContain('@20,80+610')
    }
    finally {
      rmSync(path, { force: true })
    }

    const serif = resolve(import.meta.dirname, 'fixtures/SourceSerif4-VF.ttf')
    const compiled = await buildFont(resolveConfig({
      base: serif,
      rules: [{ type: 'word', pattern: 'UP', style: { position: { y: 100 } } }],
    }), { skipWoff2: true })
    const temp = resolve('/tmp', `unofont-gpos-serif-${process.pid}.ttf`)
    writeFileSync(temp, compiled.ttf)
    try {
      const before = execFileSync('hb-shape', [serif, '--', 'AV'], { encoding: 'utf8' }).trim()
      const after = execFileSync('hb-shape', [temp, '--', 'AV'], { encoding: 'utf8' }).trim()
      expect(after).toBe(before)
    }
    finally {
      rmSync(temp, { force: true })
    }
  })
})

describe('custom theme palettes', () => {
  it('emits multiple named CPAL palettes from theme.palettes', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      theme: {
        colors: { brand: '#111111' },
        palettes: [
          { name: 'paper', colors: { brand: '#ff0000' }, type: 1 },
          { name: 'ink', colors: { brand: '#00ff00' }, mode: 'dark', type: 2 },
          { name: 'neon', colors: { brand: '#0000ff' }, type: 3 },
        ],
      },
      rules: [{ type: 'word', pattern: 'X', style: { color: 'brand' } }],
    }), { skipWoff2: true })
    expect(result.plan.palettes).toHaveLength(3)
    expect(result.plan.palette_types).toEqual([1, 2, 3])
    expect(result.plan.palettes[0]![0]).toMatchObject({ r: 255, g: 0, b: 0, a: 255 })
    expect(result.plan.palettes[1]![0]).toMatchObject({ r: 0, g: 255, b: 0, a: 255 })
    expect(result.plan.palettes[2]![0]).toMatchObject({ r: 0, g: 0, b: 255, a: 255 })
  })
})

describe('alternate rules and synthetic figures', () => {
  it('builds transformed glyph variants behind a general OpenType feature tag', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'alternate',
          feature: 'onum',
          from: '0',
          source: '0',
          transform: { scaleY: 0.68, translateY: '-0.14em' },
          advance: 'source',
        },
      ],
    }), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag)).toEqual(['onum'])
    expect(result.plan.new_glyphs.some(glyph => glyph.transform && glyph.source !== undefined)).toBe(true)
    // The all-zero transform matrix isn't emitted; translate is scaled from em to font units.
    expect(result.plan.new_glyphs[0]!.transform?.[5]).toBeCloseTo(-0.14 * result.info.units_per_em, 4)
    expect(shape(result, '0', 'onum').join('|')).not.toBe(shape(result, '0').join('|'))
  })

  it('maps a different base glyph for synthesized small caps', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'alternate',
          feature: 'smcp',
          from: 'abcdefghijklmnopqrstuvwxyz',
          source: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
          transform: { scaleY: 0.72 },
          advance: 'source',
        },
      ],
    }), { skipWoff2: true })
    const lowercaseA = new Map(result.info.cmap).get('a'.codePointAt(0)!)!
    const uppercaseA = new Map(result.info.cmap).get('A'.codePointAt(0)!)!
    expect(result.plan.new_glyphs[0]!.source).toBe(uppercaseA)
    expect(result.plan.new_glyphs[0]!.source).not.toBe(lowercaseA)
    expect(shape(result, 'abc', 'smcp').join('|')).not.toBe(shape(result, 'abc').join('|'))
  })

  it('synthesizes oldstyle, superscript and subscript figures', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetFigures()],
    }), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag).sort()).toEqual(['onum', 'subs', 'sups'])
    expect(result.plan.new_glyphs.filter(glyph => glyph.name.startsWith('u.alt.')).length).toBeGreaterThanOrEqual(10)
    expect(shape(result, '0123', 'onum').join('|')).not.toBe(shape(result, '0123').join('|'))
    expect(shape(result, '0123', 'sups').join('|')).not.toBe(shape(result, '0123').join('|'))
    expect(shape(result, '0123', 'subs').join('|')).not.toBe(shape(result, '0123').join('|'))
  })

  it('allows disabling individual figure groups', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetFigures({ oldstyle: false, subscript: false })],
    }), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag)).toEqual(['sups'])
  })
})
