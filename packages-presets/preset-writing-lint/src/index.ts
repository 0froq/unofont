import type { ColorValue, FeatureTag, Preset, TextStyle, Theme, UnderlineKind, WordRule } from '@unofont/core'

export interface PresetWritingLintOptions {
  /** Cliché phrases with a case-insensitive wavy underline. Pass `[]` to disable. @default built-in list */
  cliches?: string[]
  /** Hedge and absolute words matched as whole words. Pass `[]` to disable. @default built-in list */
  weaselWords?: string[]
  /** Flag runs of two spaces. @default true */
  doubleSpace?: boolean
  /** Flag straight quotes with a subtle underline. @default false */
  straightQuotes?: boolean
  /** Extra literal `WordRule` entries, for example a custom dictionary. @default none */
  rules?: WordRule[]
  /** Per-channel cliché underline color. @default 'lintCliche' */
  clicheColor?: ColorValue
  /** Per-channel weasel word underline color. @default 'lintWeasel' */
  weaselColor?: ColorValue
  /** Per-channel double-space underline color. @default 'lintSpace' */
  spaceColor?: ColorValue
  /** Per-channel straight-quote underline color. @default 'lintQuote' */
  quoteColor?: ColorValue
  /** Underline style for clichés. @default 'wavy' */
  style?: UnderlineKind
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export const DEFAULT_CLICHES = [
  'in today\'s fast-paced world',
  'at the end of the day',
  'it\'s important to note',
  'let\'s dive in',
  'game-changer',
]

export const DEFAULT_WEASEL_WORDS = [
  'obviously',
  'clearly',
  'literally',
  'actually',
  'basically',
  'very',
  'prove',
  'always',
  'never',
]

export function presetWritingLint(options: PresetWritingLintOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      lintCliche: { light: '#be123c', dark: '#ff7b93' },
      lintWeasel: { light: '#b45309', dark: '#fbbf24' },
      lintSpace: { light: '#64748b', dark: '#94a3b8' },
      lintQuote: { light: '#64748b', dark: '#94a3b8' },
    },
  }
  const priority = options.priority
  const rules: WordRule[] = []
  for (const phrase of options.cliches ?? DEFAULT_CLICHES) {
    rules.push({
      type: 'word',
      pattern: phrase,
      style: { underline: { style: options.style ?? 'wavy', color: options.clicheColor ?? 'lintCliche' } },
      caseInsensitive: true,
      priority,
      name: `writing-lint:cliche:${phrase}`,
    })
  }
  for (const word of options.weaselWords ?? DEFAULT_WEASEL_WORDS) {
    rules.push({
      type: 'word',
      pattern: word,
      style: { underline: { style: 'wavy', color: options.weaselColor ?? 'lintWeasel' } },
      boundary: 'both',
      boundaryEdges: true,
      caseInsensitive: true,
      priority,
      name: `writing-lint:weasel:${word}`,
    })
  }
  if (options.doubleSpace !== false) {
    const style: TextStyle = { underline: { style: 'straight', color: options.spaceColor ?? 'lintSpace' } }
    rules.push({ type: 'word', pattern: '  ', style, priority, name: 'writing-lint:double-space' })
  }
  if (options.straightQuotes === true) {
    const style: TextStyle = { underline: { style: 'straight', color: options.quoteColor ?? 'lintQuote' } }
    rules.push({ type: 'word', pattern: '"', style, priority, name: 'writing-lint:straight-quote' })
    rules.push({ type: 'word', pattern: '\'', style, priority, name: 'writing-lint:straight-quote' })
  }
  for (const rule of options.rules ?? []) rules.push(rule)
  return { name: 'writing-lint', feature: options.feature, theme, rules }
}

export default presetWritingLint
