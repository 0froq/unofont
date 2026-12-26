import type { ColorValue, FeatureTag, PrefixRule, Preset, Theme } from '@unofont/core'

export interface PresetSearchOperatorsOptions {
  /** Operator names without the colon. @default common mail, issue and docs operators */
  operators?: string[]
  /** Color for the operator name and colon. @default 'queryOperator' */
  operatorColor?: ColorValue
  /** Optional color for the operator value. Omit to keep the normal text color. @default none */
  valueColor?: ColorValue
  /** Characters allowed in the operator value. @default letters, digits, `_-.@:/+*?` */
  tail?: string
  /** Left boundary mode that rejects matches inside a longer word. @default 'left' */
  boundary?: PrefixRule['boundary']
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export const DEFAULT_SEARCH_OPERATORS = [
  'from',
  'to',
  'cc',
  'bcc',
  'subject',
  'label',
  'is',
  'has',
  'in',
  'file',
  'ext',
  'repo',
  'org',
  'path',
  'title',
  'section',
  'language',
  'author',
  'tag',
]

const LETTERS_DIGITS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const DEFAULT_TAIL = `${LETTERS_DIGITS}_-.@:/+*?`

export function presetSearchOperators(options: PresetSearchOperatorsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      queryOperator: { light: '#6875d8', dark: '#95a4f6' },
    },
  }
  const operatorColor = options.operatorColor ?? 'queryOperator'
  const valueColor = options.valueColor
  const tail = options.tail ?? DEFAULT_TAIL
  const boundary = options.boundary ?? 'left'
  const rules: PrefixRule[] = []
  for (const operator of options.operators ?? DEFAULT_SEARCH_OPERATORS) {
    rules.push({
      type: 'prefix',
      prefix: `${operator}:`,
      tail,
      requireTail: false,
      ...(valueColor !== undefined ? { style: { color: valueColor } } : {}),
      prefixStyle: { color: operatorColor },
      boundary,
      priority: options.priority,
      name: `search-operators:${operator}:`,
    })
  }
  return { name: 'search-operators', feature: options.feature, theme, rules }
}

export default presetSearchOperators
