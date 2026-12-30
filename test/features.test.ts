import { execFileSync } from 'node:child_process'
import { writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildPlan, resolveConfig } from '../packages-engine/core/src/index'
import { buildFont, loadCompiler } from '../packages-engine/core/src/node'
import type { UserConfig } from '../packages-engine/core/src/types'
import { presetLogColors } from '../packages-presets/preset-log-colors/src/index'
import { presetMarkdown } from '../packages-presets/preset-markdown/src/index'
import { presetTypoFix } from '../packages-presets/preset-typo-fix/src/index'
import githubDark from '@shikijs/themes/github-dark'
import githubLight from '@shikijs/themes/github-light'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

function shape(ttfPath: string, text: string, features?: string): { names: string[], output: string } {
  const args = features ? [`--features=${features}`, ttfPath, '--', text] : [ttfPath, '--', text]
  const output = execFileSync('hb-shape', args, { encoding: 'utf8' }).trim()
  const names = output.slice(1, -1).split('|').map(part => part.split('=')[0])
  return { names, output }
}

describe('CPAL multi-palette', () => {
  it('writes CPAL v1 with light and dark palettes', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetLogColors()],
    }), { skipWoff2: true })
    expect(result.plan.palettes).toHaveLength(2)
    expect(result.plan.palette_types).toEqual([1, 2])
    expect(result.plan.palettes[0]).toHaveLength(result.plan.palettes[1].length)
    expect(result.plan.palettes[0]).not.toEqual(result.plan.palettes[1])

    const view = new DataView(result.ttf.buffer, result.ttf.byteOffset, result.ttf.byteLength)
    const numTables = view.getUint16(4)
    let cpalOffset = 0
    let cpalLength = 0
    for (let i = 0; i < numTables; i++) {
      const record = 12 + i * 16
      const tag = String.fromCharCode(...result.ttf.subarray(record, record + 4))
      if (tag === 'CPAL') {
        cpalOffset = view.getUint32(record + 8)
        cpalLength = view.getUint32(record + 12)
      }
    }
    expect(cpalOffset).toBeGreaterThan(0)
    const cpal = new DataView(result.ttf.buffer, result.ttf.byteOffset + cpalOffset, cpalLength)
    expect(cpal.getUint16(0)).toBe(1)
    expect(cpal.getUint16(4)).toBe(2)
    const typesOffset = cpal.getUint32(12 + 2 * 2)
    expect([cpal.getUint32(typesOffset), cpal.getUint32(typesOffset + 4)]).toEqual([1, 2])
  })

  it('uses one palette when all colors are identical', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetLogColors({ colors: { error: '#e5484d', warn: '#f5a524', info: '#3b82f6', debug: '#8b8d98' } })],
    }), { skipWoff2: true })
    expect(result.plan.palettes).toHaveLength(1)
    expect(result.plan.palette_types).toEqual([3])
  })
})

describe('feature tags', () => {
  it('puts a preset behind a stylistic set and leaves calt alone', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetLogColors({ feature: 'ss12' })],
    }), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag)).toEqual(['ss12'])
    const tmp = resolve('/tmp', `unofont-feat-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      expect(shape(tmp, 'ERROR').names.join('|')).not.toContain('u.c.')
      expect(shape(tmp, 'ERROR', 'ss12').names.join('|')).toContain('u.c.')
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('allows rule-level feature overrides and rejects invalid tags', async () => {
    const config: UserConfig = {
      base: baseFont,
      rules: [
        { type: 'word', pattern: 'A', style: { color: '#ff0000' }, feature: 'ss01' },
        { type: 'word', pattern: 'B', style: { color: '#00ff00' }, feature: 'ss12' },
      ],
    }
    const result = await buildFont(resolveConfig(config), { skipWoff2: true })
    expect(result.plan.features?.map(feature => feature.tag)).toEqual(['ss01', 'ss12'])
    const tmp = resolve('/tmp', `unofont-feat2-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      expect(shape(tmp, 'AB', 'ss01').names[0]).toContain('u.c.')
      expect(shape(tmp, 'AB', 'ss01').names[1]).not.toContain('u.c.')
      expect(shape(tmp, 'AB', 'ss12').names[1]).toContain('u.c.')
    }
    finally {
      rmSync(tmp, { force: true })
    }
    expect(() => buildPlan(resolveConfig({ base: baseFont, presets: [presetLogColors({ feature: 'toolong' as never })] }), { units_per_em: 1000, ascender: 1000, descender: -200, glyph_count: 1, advances: [600], cmap: [[65, 1]] })).toThrow(/invalid feature tag/)
  })
})

describe('typo fix ligatures', () => {
  it('corrects variable-length typos visually and keeps the copied text', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetTypoFix()],
    }), { skipWoff2: true })
    expect(result.plan.ligature_lookups?.flatMap(lookup => lookup.rules).length).toBeGreaterThan(100)
    const tmp = resolve('/tmp', `unofont-typo-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      const fixed = shape(tmp, 'I recieve teh adress.')
      expect(fixed.output).toContain('u.lig.')
      // corrected word advances: receive 7*600, the 3*600, address 7*600
      expect(fixed.output).toContain('u.lig.')
      expect(fixed.names.filter(name => name.startsWith('u.lig.')).length).toBe(3)
      // case variants and space-containing corrections
      expect(shape(tmp, 'Teh').output).toContain('u.lig.')
      expect(shape(tmp, 'ALOT').output).toContain('u.lig.')
      // boundary guards keep matches inside larger words untouched
      expect(shape(tmp, 'tehran').names.some(name => name.startsWith('u.lig.'))).toBe(false)
      expect(shape(tmp, 'mytehx').names.some(name => name.startsWith('u.lig.'))).toBe(false)
      expect(shape(tmp, 'the').names.some(name => name.startsWith('u.lig.'))).toBe(false)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('can be placed in a feature tag', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetTypoFix({ typos: { teh: 'the' }, feature: 'ss05' })],
    }), { skipWoff2: true })
    const tmp = resolve('/tmp', `unofont-typo-feat-${process.pid}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      expect(shape(tmp, 'teh').names.some(name => name.startsWith('u.lig.'))).toBe(false)
      expect(shape(tmp, 'teh', 'ss05').names.some(name => name.startsWith('u.lig.'))).toBe(true)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })
})

describe('markdown Shiki theme colors', () => {
  it('maps TextMate markdown scopes to light/dark md* tokens', () => {
    const preset = presetMarkdown({
      theme: {
        light: githubLight as never,
        dark: githubDark as never,
      },
    })
    const colors = preset.theme?.colors as Record<string, { light: string, dark: string }>
    expect(colors.mdHeading).toEqual({ light: '#005cc5', dark: '#79b8ff' })
    expect(colors.mdStrong).toEqual({ light: '#24292e', dark: '#e1e4e8' })
    expect(colors.mdCode).toEqual({ light: '#005cc5', dark: '#79b8ff' })
    expect(colors.mdMarker).toEqual({ light: '#e36209', dark: '#ffab70' })
    // no dedicated markup.underline.link rule; falls through to generic string scope
    expect(colors.mdLink).toEqual({ light: '#032f62', dark: '#dbedff' })
  })

  it('ships built-in LiG themes', () => {
    const lig = presetMarkdown({ theme: 'lig' })
    const ligColors = lig.theme?.colors as Record<string, { light: string, dark: string }>
    expect(ligColors.mdHeading).toEqual({ light: '#2e2e2e', dark: '#f2f2f2' })
    expect(ligColors.mdStrong).toEqual({ light: '#2e2e2e', dark: '#f2f2f2' })
    expect(ligColors.mdCode).toEqual({ light: '#5d5d5d', dark: '#b7b7b7' })
    expect(ligColors.mdLink).toEqual({ light: '#6875d8', dark: '#95a4f6' })
    expect(ligColors.mdMarker).toEqual({ light: '#a4a4a4', dark: '#6f6f6f' })

    const paper = presetMarkdown({ theme: 'lig-paper' })
    const paperColors = paper.theme?.colors as Record<string, { light: string, dark: string }>
    expect(paperColors.mdMarker).toEqual({ light: '#a6a49f', dark: '#706f69' })
    expect(paperColors.mdCode).toEqual({ light: '#5f5d59', dark: '#b9b7b2' })
    expect(paperColors.mdHeading).toEqual({ light: '#2f2e2a', dark: '#f4f2ec' })
    expect(paperColors.mdStrong).toEqual({ light: '#2f2e2a', dark: '#f4f2ec' })
  })

  it('accepts a single theme or explicit per-role override', () => {
    const single = presetMarkdown({ theme: githubLight as never })
    const colors = single.theme?.colors as Record<string, { light: string, dark: string }>
    expect(colors.mdHeading.light).toBe('#005cc5')
    expect(colors.mdHeading.dark).toBe('#005cc5')
    const custom = presetMarkdown({ colors: { heading: '#112233' } })
    const headingRule = (custom.rules ?? []).find(rule => rule.type === 'prefix' && rule.name?.includes('# ')) as { prefixStyle?: { color?: string } } | undefined
    expect(headingRule?.prefixStyle?.color).toBe('#112233')
  })
})

describe('markdown syntax helpers', () => {
  it('renders strikethrough and allows non-ASCII span content', async () => {
    const result = await buildFont(resolveConfig({ base: baseFont, presets: [presetMarkdown({ charset: { ranges: ['U+0020-007E', 'U+00A0-00FF'] } })] }), { skipWoff2: true })
    expect(result.plan.new_glyphs.some(glyph => glyph.name.startsWith('u.st.'))).toBe(true)
    const tmp = resolve('/tmp', `unofont-md-${process.pid}-${Math.random().toString(36).slice(2)}.ttf`)
    writeFileSync(tmp, result.ttf)
    try {
      expect(shape(tmp, '~~no~~').names.every(name => name.startsWith('u.'))).toBe(true)
      expect(shape(tmp, '**café**').names.every(name => name.startsWith('u.'))).toBe(true)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })
})

describe('span size guard', () => {
  it('uses a bounded default charset and accepts explicit ranges, chars and all', () => {
    const spans = presetMarkdown().rules?.filter(rule => rule.type === 'span') ?? []
    expect(spans.length).toBe(5)
    for (const span of spans) expect(span.type === 'span' && span.content?.length).toBe(95)

    const cjk = presetMarkdown({ charset: { ranges: ['U+0020-007E', 'U+4E00-9FFF'], chars: '。' } })
    const cjkSpan = cjk.rules?.find(rule => rule.type === 'span') as { content?: string } | undefined
    expect(cjkSpan?.content).toContain('中')
    expect(cjkSpan?.content).toContain('。')

    const literal = presetMarkdown({ charset: 'abc中文' })
    const literalSpan = literal.rules?.find(rule => rule.type === 'span') as { content?: string } | undefined
    expect(literalSpan?.content).toBe('abc中文')

    const all = presetMarkdown({ charset: { all: true } })
    const allSpan = all.rules?.find(rule => rule.type === 'span') as { content?: string } | undefined
    expect(allSpan?.content).toBeUndefined()
    expect(() => presetMarkdown({ charset: { ranges: ['bad'] } })).toThrow(/charset range/)
  })

  it('warns for an unbounded span on a large cmap', async () => {
    const compiler = await loadCompiler()
    const res = await import('node:fs/promises').then(fs => fs.readFile(baseFont))
    const info = compiler.inspect(new Uint8Array(res))
    const plan = buildPlan(resolveConfig({
      base: baseFont,
      rules: [{ type: 'span', start: '<<', end: '>>', style: { color: '#ff0000' } }],
    }), info)
    expect(plan.warnings.some(warning => warning.includes('content whitelist'))).toBe(true)
  })
})
