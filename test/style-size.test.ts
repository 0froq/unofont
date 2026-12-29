import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import { presetMarkdown } from '../packages-presets/preset-markdown/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

function shape(result: { ttf: Uint8Array }, text: string): string[] {
  const path = resolve('/tmp', `unofont-size-${process.pid}-${Math.random().toString(36).slice(2)}.ttf`)
  writeFileSync(path, result.ttf)
  try {
    const output = execFileSync('hb-shape', [path, '--', text], { encoding: 'utf8' }).trim()
    return output.slice(1, -1).split('|').map(part => part.split('=')[0]!)
  }
  finally {
    rmSync(path, { force: true })
  }
}

describe('style.size', () => {
  it('synthesizes scaled outline glyphs and advances', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [{ type: 'word', pattern: 'BIG', style: { size: 1.5 } }],
    }), { skipWoff2: true })
    const bGid = new Map(result.info.cmap).get('B'.codePointAt(0)!)!
    const scaled = result.plan.new_glyphs.find(glyph => glyph.name.startsWith('u.s.'))!
    expect(scaled.transform).toEqual([1.5, 0, 0, 1.5, 0, 0])
    expect(scaled.advance).toBe(Math.round(result.info.advances[bGid]! * 1.5))
    expect(shape(result, 'BIG').every(name => name.startsWith('u.'))).toBe(true)
  })

  it('works through presetMarkdown sizes', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      presets: [presetMarkdown({ sizes: { heading: 1.25, code: 0.9 } })],
    }), { skipWoff2: true })
    expect(result.plan.new_glyphs.some(glyph => glyph.name.startsWith('u.s.'))).toBe(true)
  })
})
