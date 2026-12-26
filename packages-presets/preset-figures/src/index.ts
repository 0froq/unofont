import type { AlternateRule, ColorValue, GlyphAdvance, GlyphTransform, Preset } from '@unofont/core'

export interface PresetFiguresOptions {
  /** Generate oldstyle figures under the `onum` feature. @default true */
  oldstyle?: boolean
  /** Generate superscript figures under `sups`. @default true */
  superscript?: boolean
  /** Generate subscript figures under `subs`. @default true */
  subscript?: boolean
  /** Optional variable weight applied to the generated figure glyphs. @default none */
  weight?: number
  /** Optional color token or hex color applied to generated figures. @default none */
  color?: ColorValue
  priority?: number
  name?: string
}

const DIGITS = '0123456789'
const OLDSTYLE_DESCENDERS = '34579'
const OLDSTYLE_ASCENDERS = '68'
const OLDSTYLE_FLAT = '012'

function figureRule(
  feature: string,
  from: string,
  transform: GlyphTransform,
  advance: GlyphAdvance,
  options: PresetFiguresOptions,
): AlternateRule {
  const style = options.weight !== undefined || options.color !== undefined
    ? {
        ...(options.weight !== undefined ? { weight: options.weight } : {}),
        ...(options.color !== undefined ? { color: options.color } : {}),
      }
    : undefined
  return {
    type: 'alternate',
    feature,
    from,
    source: from,
    transform,
    advance,
    ...(style ? { style } : {}),
    priority: options.priority,
    name: `figures:${feature}`,
  }
}

/**
 * Synthesize positional figure variants from any base font's existing digits:
 * oldstyle figures (`onum`), superscripts (`sups`) and subscripts (`subs`).
 */
export function presetFigures(options: PresetFiguresOptions = {}): Preset {
  const rules: AlternateRule[] = []
  const oldstyle = options.oldstyle !== false
  const superscript = options.superscript !== false
  const subscript = options.subscript !== false

  if (oldstyle) {
    rules.push(
      figureRule('onum', OLDSTYLE_FLAT, { scaleX: 0.94, scaleY: 0.7 }, 'source', options),
      figureRule('onum', OLDSTYLE_ASCENDERS, { scaleX: 0.94, scaleY: 0.88 }, 'source', options),
      figureRule('onum', OLDSTYLE_DESCENDERS, { scaleX: 0.94, scaleY: 0.9, translateY: '-0.14em' }, 'source', options),
    )
  }
  if (superscript) {
    rules.push(
      figureRule('sups', DIGITS, { scaleX: 0.58, scaleY: 0.58, translateY: '0.32em' }, 'scaled', options),
    )
  }
  if (subscript) {
    rules.push(
      figureRule('subs', DIGITS, { scaleX: 0.58, scaleY: 0.58, translateY: '-0.14em' }, 'scaled', options),
    )
  }
  return { name: options.name ?? 'figures', rules }
}

export default presetFigures
