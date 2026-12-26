import type { ColorValue, FeatureTag, Preset, Theme, UnderlineKind, WordRule } from '@unofont/core'

export interface PresetClicheUnderlineOptions {
  /** Phrases to underline. @default five built-in clichés */
  phrases?: string[]
  /** Underline style. @default 'wavy' */
  style?: UnderlineKind
  /** Underline color token, hex color or light/dark pair. @default 'cliche' */
  color?: ColorValue
  /** Optional word boundary mode. @default none */
  boundary?: WordRule['boundary']
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
  /** Match phrases regardless of case, including sentence-initial and all-caps forms. @default true */
  caseInsensitive?: boolean
}

const DEFAULT_PHRASES = [
  'in today\'s fast-paced world',
  'at the end of the day',
  'it\'s important to note',
  'let\'s dive in',
  'game-changer',
]

export function presetClicheUnderline(options: PresetClicheUnderlineOptions = {}): Preset {
  const phrases = options.phrases ?? DEFAULT_PHRASES
  const style = options.style ?? 'wavy'
  const color = options.color ?? 'cliche'
  const caseInsensitive = options.caseInsensitive ?? true
  const theme: Theme = {
    colors: {
      cliche: { light: '#c81e3a', dark: '#ff7b8a' },
    },
  }
  const rules: WordRule[] = phrases.map(phrase => ({
    type: 'word',
    pattern: phrase,
    style: {
      underline: { style, color },
    },
    boundary: options.boundary,
    priority: options.priority,
    caseInsensitive,
    name: `cliche-underline:${phrase}`,
  }))
  return {
    name: 'cliche-underline',
    feature: options.feature,
    theme,
    rules,
  }
}

export default presetClicheUnderline
