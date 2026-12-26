import type { ColorValue, FeatureTag, NumberGroupRule, Preset, Theme } from '@unofont/core'

export interface PresetNumberGroupsOptions {
  /** Extra advance after each group boundary digit, in font units. @default 0.22 em */
  gap?: number
  /** Visual separator between groups. Use `' '` for gap only or `','` to draw a comma in the gap. @default ' ' */
  separator?: string
  /** Optional `[even, odd]` tint pair counted from the right. @default none */
  colors?: [ColorValue, ColorValue]
  /** Minimum digits before grouping applies, up to 4. @default 4 */
  minDigits?: number
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export function presetNumberGroups(options: PresetNumberGroupsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      numberGroupA: { light: '#1f2937', dark: '#e5e7eb' },
      numberGroupB: { light: '#6b7280', dark: '#9ca3af' },
    },
  }
  const rule: NumberGroupRule = {
    type: 'number-group',
    gap: options.gap,
    separator: options.separator,
    colors: options.colors,
    minDigits: options.minDigits,
    priority: options.priority,
  }
  return { name: 'number-groups', feature: options.feature, theme, rules: [rule] }
}

export default presetNumberGroups
