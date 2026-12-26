import { execFileSync } from 'node:child_process'
import { writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import { presetMarkdown } from '../packages-presets/preset-markdown/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/SourceSerif4-VF.ttf')

const hasHbShape = (() => {
  try {
    execFileSync('hb-shape', ['--help'], { stdio: 'ignore' })
    return true
  }
  catch {
    return false
  }
})()

function tableRange(ttf: Uint8Array, tag: string): [number, number] | undefined {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength)
  const num = view.getUint16(4)
  for (let i = 0; i < num; i++) {
    const off = 12 + i * 16
    const name = String.fromCharCode(...ttf.subarray(off, off + 4))
    if (name === tag) {
      const offset = view.getUint32(off + 8)
      const length = view.getUint32(off + 12)
      return [offset, length]
    }
  }
  return undefined
}

function shape(ttfPath: string, text: string, variations?: string): string {
  const args = ['--no-glyph-names']
  if (variations) args.push('--variations', variations)
  args.push(ttfPath, text)
  return execFileSync('hb-shape', args, { encoding: 'utf8' }).trim()
}

describe('variable base font', () => {
  it('inspects axes and infers the CSS weight range', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      family: 'Probe Serif',
    }), { skipWoff2: true })
    expect(result.info.weight).toBe(400)
    expect(result.info.italic).toBe(false)
    expect(result.info.axes?.map(axis => axis.tag)).toEqual(['wght', 'opsz'])
    expect(result.face).toEqual({
      family: 'Probe Serif',
      weight: [200, 900],
      style: 'normal',
    })
  })

  it('keeps variation tables valid after appending styled and composite glyphs', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      family: 'Variable Rules',
      rules: [
        {
          type: 'word',
          pattern: 'TODO',
          style: { color: '#f97316', underline: 'straight' },
        },
        {
          type: 'word',
          pattern: 'DONE',
          replace: 'DONE',
        },
        {
          type: 'word',
          pattern: 'TODO',
          replace: 'DONE',
        },
      ],
    }), { skipWoff2: true })

    expect(tableRange(result.ttf, 'gvar')).toBeTruthy()
    expect(tableRange(result.ttf, 'HVAR')).toBeUndefined()
    expect(tableRange(result.ttf, 'fvar')).toBeTruthy()
    expect(tableRange(result.ttf, 'COLR')).toBeTruthy()

    const maxp = tableRange(result.ttf, 'maxp')
    const gvar = tableRange(result.ttf, 'gvar')
    expect(maxp).toBeTruthy()
    expect(gvar).toBeTruthy()
    const view = new DataView(result.ttf.buffer, result.ttf.byteOffset, result.ttf.byteLength)
    const numGlyphs = view.getUint16(maxp![0] + 4)
    const gvarGlyphCount = view.getUint16(gvar![0] + 12)
    expect(numGlyphs).toBeGreaterThan(result.info.glyph_count)
    expect(gvarGlyphCount).toBe(numGlyphs)

    if (!hasHbShape) return
    const tmp = resolve('/tmp', `unofont-vf-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      const light = shape(tmp, 'Hello', 'wght=200')
      const heavy = shape(tmp, 'Hello', 'wght=900')
      expect(light).not.toBe(heavy)

      const lightStyled = shape(tmp, 'TODO', 'wght=200')
      const heavyStyled = shape(tmp, 'TODO', 'wght=900')
      expect(lightStyled).not.toBe(heavyStyled)
      expect(lightStyled.split('|')).toHaveLength(4)

      const lightComposite = shape(tmp, 'TODONE', 'wght=200')
      const heavyComposite = shape(tmp, 'TODONE', 'wght=900')
      expect(lightComposite).not.toBe(heavyComposite)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('uses wght instances for markdown headings and strong spans', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      family: 'Variable Markdown',
      presets: [presetMarkdown()],
    }), { skipWoff2: true })

    const instanceGids = new Set(
      result.plan.new_glyphs
        .map((glyph, index) => glyph.instance ? result.info.glyph_count + index : -1)
        .filter(gid => gid >= 0),
    )
    expect(instanceGids.size).toBeGreaterThan(0)
    expect(result.plan.new_glyphs.some(glyph => glyph.instance?.weight === 700)).toBe(true)
    const boldVariants = new Set(
      result.plan.colr
        .filter(layer => instanceGids.has(layer.layers[0]?.[0] ?? -1))
        .map(layer => layer.glyph),
    )
    expect(boldVariants.size).toBeGreaterThan(0)

    if (!hasHbShape) return
    const tmp = resolve('/tmp', `unofont-vf-bold-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      const parsedGids = (text: string) => execFileSync('hb-shape', ['--no-glyph-names', tmp, text], { encoding: 'utf8' })
        .trim()
        .replace(/^\[|\]$/g, '')
        .split('|')
        .map(item => Number(item.split('=')[0]))
      const heading = parsedGids('# Release notes')
      expect(heading.filter(gid => boldVariants.has(gid)).length).toBeGreaterThan(6)
      const strong = parsedGids('**Bold**')
      expect(strong.filter(gid => boldVariants.has(gid)).length).toBe(4)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })
})
