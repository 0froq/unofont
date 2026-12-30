import { execFileSync } from 'node:child_process'
import { writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import type { CompilePlan, UserConfig } from '../packages-engine/core/src/types'
import { presetHex } from '../packages-presets/preset-hex/src/index'
import { presetMentions } from '../packages-presets/preset-mentions/src/index'
import { presetMetrics } from '../packages-presets/preset-metrics/src/index'
import { presetSearchOperators } from '../packages-presets/preset-search-operators/src/index'
import { presetSecretGuard } from '../packages-presets/preset-secret-guard/src/index'
import { presetShortcuts } from '../packages-presets/preset-shortcuts/src/index'
import { presetVersions } from '../packages-presets/preset-versions/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')
const proportionalFont = resolve(import.meta.dirname, 'fixtures/SourceSerif4-VF.ttf')

const hasHbShape = (() => {
  try {
    execFileSync('hb-shape', ['--help'], { stdio: 'ignore' })
    return true
  }
  catch {
    return false
  }
})()

function shapeNames(ttfPath: string, text: string): string {
  return execFileSync('hb-shape', [ttfPath, text], { encoding: 'utf8' }).trim()
}

function shapeGids(ttfPath: string, text: string): number[] {
  const out = execFileSync('hb-shape', ['--no-glyph-names', ttfPath, text], { encoding: 'utf8' }).trim()
  return out.replace(/^\[|\]$/g, '').split('|').map(item => Number(item.split('=')[0]))
}

function paletteHex(plan: CompilePlan, gid: number, layerIndex = 0): string | undefined {
  const colr = plan.colr.find(entry => entry.glyph === gid)
  const index = colr?.layers[layerIndex]?.[1]
  if (index === undefined || index === 0xFFFF) return undefined
  const color = plan.palettes[0]?.[index]
  if (!color) return undefined
  return `#${[color.r, color.g, color.b].map(value => value.toString(16).padStart(2, '0')).join('')}`
}

async function buildWith(preset: UserConfig['presets'] extends Array<infer T> | undefined ? T : never) {
  const result = await buildFont(resolveConfig({ base: baseFont, presets: [preset] }), { skipWoff2: true })
  return result
}

function tempPath(name: string): string {
  return resolve('/tmp', `unofont-${name}-${process.pid}.ttf`)
}

describe('web app presets', () => {
  it('colors mentions and tags without touching email addresses', async () => {
    const result = await buildWith(presetMentions())
    const tmp = tempPath('mentions')
    writeFileSync(tmp, result.ttf)
    try {
      expect(result.plan.new_glyphs.length).toBeGreaterThan(0)
      if (!hasHbShape) return
      const mention = shapeNames(tmp, 'Ask @froq/ui in #design')
      expect(mention).toContain('u.v.')
      expect(shapeNames(tmp, '@unofont/vite').split('|').every(part => part.includes('u.v.'))).toBe(true)
      expect(shapeNames(tmp, 'user@example.com')).not.toContain('u.v.')
      expect(shapeNames(tmp, '@froq')).toContain('u.v.')
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('accepts grouped mention options and custom charsets', () => {
    const rules = presetMentions({ features: { tags: false }, chars: { mention: 'abc' } }).rules ?? []
    expect(rules).toHaveLength(1)
    expect(rules[0]).toMatchObject({ type: 'prefix', prefix: '@', tail: 'abc' })
    const all = presetMentions({ chars: { mention: { all: true } } }).rules ?? []
    expect(all.find(rule => rule.type === 'prefix' && rule.prefix === '@' && rule.tail === true)).toBeDefined()
  })

  it('colors keyboard shortcuts with padded keycaps', async () => {
    const result = await buildFont(resolveConfig({
      base: proportionalFont,
      presets: [presetShortcuts()],
    }), { skipWoff2: true })
    const tmp = tempPath('shortcuts')
    writeFileSync(tmp, result.ttf)
    const textColor = (gid: number) => {
      const entry = result.plan.colr.find(item => item.glyph === gid)
      return paletteHex(result.plan, gid, (entry?.layers.length ?? 1) - 1)
    }
    const layerCount = (gid: number) => result.plan.colr.find(item => item.glyph === gid)?.layers.length ?? 0
    try {
      expect(result.plan.new_glyphs.some(glyph => glyph.instance?.weight)).toBe(false)
      if (!hasHbShape) return
      const single = shapeGids(tmp, 'Ctrl+K')
      expect(single).toHaveLength(6)
      expect(layerCount(single[0]!)).toBe(4)
      expect(layerCount(single[4]!)).toBe(1)
      expect(layerCount(single[5]!)).toBe(4)
      expect(textColor(single[0]!)).toBe('#1a1917')
      expect(textColor(single[4]!)).toBe('#1a1917')
      expect(textColor(single[5]!)).toBe('#1a1917')

      const combo = shapeGids(tmp, 'Cmd+Shift+P')
      expect(combo).toHaveLength(11)
      expect(layerCount(combo[0]!)).toBe(4)
      expect(layerCount(combo[3]!)).toBe(1)
      expect(layerCount(combo[4]!)).toBe(4)
      expect(layerCount(combo[9]!)).toBe(1)
      expect(layerCount(combo[10]!)).toBe(4)
      expect(textColor(combo[0]!)).toBe('#1a1917')
      expect(textColor(combo[8]!)).toBe('#1a1917')
      expect(textColor(combo[10]!)).toBe('#1a1917')

      const alt = shapeGids(tmp, 'Alt+Enter')
      expect(alt).toHaveLength(9)
      expect(layerCount(alt[0]!)).toBe(4)
      expect(layerCount(alt[3]!)).toBe(1)
      expect(layerCount(alt[4]!)).toBe(4)
      expect(textColor(alt[0]!)).toBe('#1a1917')
      expect(textColor(alt[4]!)).toBe('#1a1917')
      expect(shapeGids(tmp, 'ControlRoom').every(gid => layerCount(gid) === 0)).toBe(true)

      const heavy = await buildFont(resolveConfig({
        base: proportionalFont,
        presets: [presetShortcuts({ weight: 600 })],
      }), { skipWoff2: true })
      expect(heavy.plan.new_glyphs.some(glyph => glyph.instance?.weight === 600)).toBe(true)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('renders hex colors as colored unicode dots and leaves tags alone', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetHex({ levels: 4 })],
    }), { skipWoff2: true })
    const tmp = tempPath('hex')
    writeFileSync(tmp, result.ttf)
    const hashGid = new Map(result.info.cmap).get(0x23)!
    const cmap = new Map(result.info.cmap)
    const dotGid = cmap.get('●'.codePointAt(0)!) ?? cmap.get('•'.codePointAt(0)!)
    try {
      if (!hasHbShape) return
      for (const text of ['#FF4F00', '#ff4f00']) {
        const gids = shapeGids(tmp, text)
        expect(gids[0]).not.toBe(hashGid)
        expect(paletteHex(result.plan, gids[0]!, 0)).toBe('#ff5500')
        expect(result.plan.colr.find(entry => entry.glyph === gids[0])?.layers[0]?.[0]).toBe(dotGid)
        expect(paletteHex(result.plan, gids[1]!)).toBeUndefined()
      }
      expect(shapeGids(tmp, '#design')[0]).toBe(hashGid)
      expect(shapeGids(tmp, '#abc')[0]).toBe(hashGid)
    }
    finally {
      rmSync(tmp, { force: true })
    }

    const shortResult = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetHex({ levels: 4, short: true })],
    }), { skipWoff2: true })
    writeFileSync(tmp, shortResult.ttf)
    const shortHashGid = new Map(shortResult.info.cmap).get(0x23)!
    try {
      if (!hasHbShape) return
      const shortGids = shapeGids(tmp, '#f00')
      expect(shortGids[0]).not.toBe(shortHashGid)
      expect(paletteHex(shortResult.plan, shortGids[0]!, 0)).toBe('#ff0000')
      expect(shortResult.plan.colr.find(entry => entry.glyph === shortGids[0])?.layers).toHaveLength(1)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('colors search operators and leaves values as foreground text', async () => {
    const result = await buildWith(presetSearchOperators())
    const tmp = tempPath('search')
    writeFileSync(tmp, result.ttf)
    try {
      if (!hasHbShape) return
      expect(shapeNames(tmp, 'from:alice is:unread')).toContain('u.v.')
      const gids = shapeGids(tmp, 'from:alice')
      expect(paletteHex(result.plan, gids[0]!)).toBe('#6875d8')
      expect(paletteHex(result.plan, gids[gids.length - 1]!)).toBeUndefined()
      expect(shapeNames(tmp, 'xfrom:alice')).not.toContain('u.v.')
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('colors version major, minor and patch parts with separate taze-style colors', async () => {
    const result = await buildWith(presetVersions())
    const tmp = tempPath('versions')
    writeFileSync(tmp, result.ttf)
    try {
      if (!hasHbShape) return
      expect(shapeNames(tmp, 'Released v1.2.3 today')).toContain('u.v.')
      expect(shapeNames(tmp, 'v0.0.1-beta.1')).toContain('u.v.')
      expect(shapeNames(tmp, 'version rev2.0')).not.toContain('u.v.')
      const gids = shapeGids(tmp, 'v1.2.3')
      const colorAt = (index: number) => {
        const entry = result.plan.colr.find(item => item.glyph === gids[index]!)
        return paletteHex(result.plan, gids[index]!, (entry?.layers.length ?? 1) - 1)
      }
      expect(colorAt(0)).toBe('#77767a')
      expect(colorAt(1)).toBe('#c81e3a')
      expect(colorAt(2)).toBe('#77767a')
      expect(colorAt(3)).toBe('#0e7490')
      expect(colorAt(4)).toBe('#77767a')
      expect(colorAt(5)).toBe('#2a7a3c')
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('versions accepts one color for the whole string or three tier colors', async () => {
    const single = await buildWith(presetVersions({ color: '#0f766e' }))
    const singlePath = tempPath('versions-single')
    writeFileSync(singlePath, single.ttf)
    try {
      if (!hasHbShape) return
      expect(shapeGids(singlePath, 'v1.2.3').map(gid => paletteHex(single.plan, gid))).toEqual(Array.from({ length: 6 }, () => '#0f766e'))
    }
    finally {
      rmSync(singlePath, { force: true })
    }

    const tiers = await buildWith(presetVersions({ colors: ['#111111', '#222222', '#333333'] }))
    const tierPath = tempPath('versions-tiers')
    writeFileSync(tierPath, tiers.ttf)
    try {
      if (!hasHbShape) return
      const gids = shapeGids(tierPath, 'v1.2.3')
      const colorAt = (index: number) => paletteHex(tiers.plan, gids[index]!)
      expect(colorAt(0)).toBe('#77767a')
      expect(colorAt(1)).toBe('#111111')
      expect(colorAt(3)).toBe('#222222')
      expect(colorAt(5)).toBe('#333333')
    }
    finally {
      rmSync(tierPath, { force: true })
    }
  })

  it('renders masked runs with uniform spacing at default and bold weights', async () => {
    const result = await buildFont(resolveConfig({
      base: proportionalFont,
      presets: [presetSecretGuard({ maskString: '*' })],
    }), { skipWoff2: true })
    const tmp = tempPath('mask-spacing')
    writeFileSync(tmp, result.ttf)
    try {
      if (!hasHbShape) return
      const advances = (variations?: string) => {
        const args = ['--no-glyph-names']
        if (variations) args.push('--variations', variations)
        args.push(tmp, 'sk-proj-4f8a2c9e1b7d')
        const out = execFileSync('hb-shape', args, { encoding: 'utf8' }).trim()
        return out.replace(/^\[|\]$/g, '').split('|').map((item) => Number(item.split('+')[1]))
      }
      expect(new Set(advances().slice(3)).size).toBe(1)
      expect(new Set(advances('wght=700').slice(3)).size).toBe(1)
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })

  it('colors numeric metrics by threshold and unit', async () => {
    const result = await buildWith(presetMetrics())
    const tmp = tempPath('metrics')
    writeFileSync(tmp, result.ttf)
    try {
      if (!hasHbShape) return
      const good = '#15803d'
      const warn = '#b45309'
      const bad = '#b91c1c'
      const colorsFor = (text: string) => shapeGids(tmp, text).map(gid => paletteHex(result.plan, gid))
      expect(colorsFor('12ms')).toEqual([good, good, good, good])
      expect(colorsFor('200ms')).toEqual([warn, warn, warn, warn, warn])
      expect(colorsFor('900ms')).toEqual([bad, bad, bad, bad, bad])
      expect(colorsFor('40%')).toEqual([bad, bad, bad])
      expect(colorsFor('75%')).toEqual([warn, warn, warn])
      expect(colorsFor('95%')).toEqual([good, good, good])
      expect(colorsFor('40.5%')).toEqual([bad, bad, bad, bad, bad])
      expect(colorsFor('99.9%')).toEqual([good, good, good, good, good])
    }
    finally {
      rmSync(tmp, { force: true })
    }

    const custom = await buildWith(presetMetrics({
      metrics: [
        {
          unit: 'ms',
          thresholds: [
            { upTo: 50, color: '#15803d' },
            { upTo: 200, color: '#b45309' },
            { color: '#b91c1c' },
          ],
        },
        {
          unit: '%',
          thresholds: [
            { upTo: 70, color: '#b91c1c' },
            { upTo: 90, color: '#b45309' },
            { color: '#15803d' },
          ],
        },
      ],
    }))
    writeFileSync(tmp, custom.ttf)
    try {
      if (!hasHbShape) return
      const colorsFor = (text: string) => shapeGids(tmp, text).map(gid => paletteHex(custom.plan, gid))
      expect(colorsFor('80ms')).toEqual(['#b45309', '#b45309', '#b45309', '#b45309'])
      expect(colorsFor('300ms')).toEqual(['#b91c1c', '#b91c1c', '#b91c1c', '#b91c1c', '#b91c1c'])
      expect(colorsFor('65%')).toEqual(['#b91c1c', '#b91c1c', '#b91c1c'])
      expect(colorsFor('80%')).toEqual(['#b45309', '#b45309', '#b45309'])
      expect(colorsFor('95%')).toEqual(['#15803d', '#15803d', '#15803d'])
    }
    finally {
      rmSync(tmp, { force: true })
    }
  })
})
