import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { circle, rect, resolveConfig, roundedRect } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

describe('contour shape helpers', () => {
  it('builds rect, rounded rect and circle contours in font units', () => {
    expect(rect(10, 20, 100, 50)).toEqual([
      [10, 20],
      [110, 20],
      [110, 70],
      [10, 70],
    ])

    const rounded = roundedRect(0, 0, 100, 60, 10, 2)
    expect(rounded).toHaveLength(12)
    expect(Math.min(...rounded.map(([x]) => x))).toBe(0)
    expect(Math.max(...rounded.map(([x]) => x))).toBe(100)
    expect(Math.min(...rounded.map(([, y]) => y))).toBe(0)
    expect(Math.max(...rounded.map(([, y]) => y))).toBe(60)

    const dot = circle(50, 50, 20, 8)
    expect(dot).toHaveLength(8)
    expect(dot).toContainEqual([70, 50])
    expect(dot).toContainEqual([50, 70])
  })

  it('accepts helper contours in overlay rules', async () => {
    const result = await buildFont(resolveConfig({
      base: baseFont,
      rules: [
        {
          type: 'overlay',
          pattern: 'ID',
          includeText: false,
          advance: '1.2em',
          layers: [
            { contours: [roundedRect(100, 100, 600, 400, 60)], color: '#ffffff' },
            { contours: [circle(400, 300, 120)], color: '#ff0000' },
          ],
        },
      ],
    }), { skipWoff2: true })
    const target = result.plan.colr.find(entry => entry.layers.length === 2)
    expect(target).toBeDefined()
    expect(result.plan.new_glyphs.filter(glyph => glyph.name.startsWith('u.ov.s.'))).toHaveLength(2)
  })
})
