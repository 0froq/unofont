import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont, loadCompiler } from '../packages-engine/core/src/node'
import type { UserConfig } from '../packages-engine/core/src/types'
import { presetBrandCasing } from '../packages-presets/preset-brand-casing/src/index'
import { presetClicheUnderline } from '../packages-presets/preset-cliche-underline/src/index'
import { presetLogColors } from '../packages-presets/preset-log-colors/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

const config: UserConfig = {
  base: baseFont,
  family: 'Test Font',
  presets: [
    presetBrandCasing({ words: ['GitHub'] }),
    presetLogColors(),
    presetClicheUnderline({ phrases: ['at the end of the day'] }),
  ],
}

function tableTags(ttf: Uint8Array): string[] {
  const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength)
  const num = view.getUint16(4)
  const tags: string[] = []
  for (let i = 0; i < num; i++) {
    const off = 12 + i * 16
    tags.push(String.fromCharCode(...ttf.subarray(off, off + 4)))
  }
  return tags.sort()
}

function shape(ttfPath: string, text: string, features?: string): string {
  const args = ['--no-glyph-names']
  if (features) args.push(`--features=${features}`)
  args.push(ttfPath, text)
  return execFileSync('hb-shape', args, { encoding: 'utf8' }).trim()
}

const hasHbShape = (() => {
  try {
    execFileSync('hb-shape', ['--help'], { stdio: 'ignore' })
    return true
  }
  catch {
    return false
  }
})()

describe('compiled font', () => {
  it('emits GSUB, COLR and CPAL and shapes rules with HarfBuzz', async () => {
    const result = await buildFont(resolveConfig(config), { skipWoff2: true })
    expect(tableTags(result.ttf)).toEqual(expect.arrayContaining(['GSUB', 'COLR', 'CPAL', 'glyf', 'loca', 'post']))
    expect(result.woff2).toBeUndefined()
    expect(result.family).toBe('Test Font')

    if (!hasHbShape) return
    const tmp = resolve('/tmp', `unofont-test-${process.pid}.ttf`)
    await import('node:fs/promises').then(fs => fs.writeFile(tmp, result.ttf))
    try {
      // brand casing coalesces case variants into the canonical spelling
      expect(shape(tmp, 'github')).toBe('[58=0+600|265=1+600|344=2+600|65=3+600|349=4+600|223=5+600]')
      expect(shape(tmp, 'GITHUB')).toBe('[58=0+600|265=1+600|344=2+600|65=3+600|349=4+600|223=5+600]')
      // calt can be disabled; original glyphs remain available
      const off = shape(tmp, 'github', '-calt')
      expect(off).not.toBe('[58=0+600|265=1+600|344=2+600|65=3+600|349=4+600|223=5+600]')
      // log level ERROR is substituted with color variant glyphs
      const errorGlyphs = shape(tmp, 'ERROR').split('|')
      expect(errorGlyphs.every(g => g.startsWith('[1') || g.startsWith('1'))).toBe(true)
      const errorNames = execFileSync('hb-shape', [tmp, 'ERROR'], { encoding: 'utf8' }).trim()
      expect(errorNames).toContain('u.c.')
      // cliche phrase gets underline variant glyphs
      const clicheNames = execFileSync('hb-shape', [tmp, 'at the end of the day'], { encoding: 'utf8' }).trim()
      expect(clicheNames).toContain('u.c.')
    }
    finally {
      await import('node:fs/promises').then(fs => fs.rm(tmp, { force: true }))
    }
  })

  it('produces a woff2 package through the node entry', async () => {
    const result = await buildFont(resolveConfig(config))
    expect(result.woff2).toBeInstanceOf(Uint8Array)
    expect(result.woff2!.length).toBeGreaterThan(1000)
    // wOF2 signature
    expect(Array.from(result.woff2!.subarray(0, 4))).toEqual([0x77, 0x4F, 0x46, 0x32])
    expect(await loadCompiler()).toBeTruthy()
  })

  it('is deterministic for the same config and base font', async () => {
    const a = await buildFont(resolveConfig(config), { skipWoff2: true })
    const b = await buildFont(resolveConfig(config), { skipWoff2: true })
    expect(Buffer.compare(Buffer.from(a.ttf), Buffer.from(b.ttf))).toBe(0)
  })
})
