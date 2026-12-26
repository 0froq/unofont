import type { FeatureTag, HexColorRule, Preset, Theme } from '@unofont/core'

export interface PresetHexOptions {
  /** Quantization levels per RGB channel, 2 to 16. @default 8 */
  levels?: number
  /** Also match 3-digit `#RGB` colors. @default false */
  short?: boolean
  /** Unicode dot character for the color marker. Falls back to `•` or `○` when missing. @default '●' */
  dot?: string
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export function presetHex(options: PresetHexOptions = {}): Preset {
  const theme: Theme = { colors: {} }
  const rule: HexColorRule = {
    type: 'hex-color',
    levels: options.levels,
    short: options.short,
    dot: options.dot,
    priority: options.priority,
    name: 'hex-color',
  }
  return { name: 'hex-color', feature: options.feature, theme, rules: [rule] }
}

export default presetHex
