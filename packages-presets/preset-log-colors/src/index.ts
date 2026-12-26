import type { ColorValue, FeatureTag, Preset, Theme, WordRule } from '@unofont/core'

export interface PresetLogColorsOptions {
  /** Map of literal level text to theme color token or hex color. @default FATAL/ERROR → error, WARN → warn, INFO → info, DEBUG → debug */
  levels?: Record<string, string>
  /** Override the level colors. @default built-in theme tokens */
  colors?: Record<string, ColorValue>
  /** Optional word boundary mode. @default none */
  boundary?: WordRule['boundary']
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
  /** Also color lowercase and mixed-case level words. Keep ordinary words like `info` uncolored by default. @default false */
  caseInsensitive?: boolean
}

const DEFAULT_LEVELS: Record<string, string> = {
  FATAL: 'error',
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
}

const DEFAULT_COLORS: Record<string, ColorValue> = {
  error: { light: '#c81e3a', dark: '#ff7b8a' },
  warn: { light: '#b45309', dark: '#fbbf24' },
  info: { light: '#1d4ed8', dark: '#7cb4ff' },
  debug: { light: '#6b7280', dark: '#a1a1aa' },
}

export function presetLogColors(options: PresetLogColorsOptions = {}): Preset {
  const levels = options.levels ?? DEFAULT_LEVELS
  const theme: Theme = {
    colors: {
      ...DEFAULT_COLORS,
      ...options.colors,
    },
  }
  const rules: WordRule[] = Object.entries(levels).map(([word, color]) => ({
    type: 'word',
    pattern: word,
    style: { color },
    boundary: options.boundary,
    priority: options.priority,
    caseInsensitive: options.caseInsensitive ?? false,
    name: `log-colors:${word}`,
  }))
  return {
    name: 'log-colors',
    feature: options.feature,
    theme,
    rules,
  }
}

export default presetLogColors
