import type { ColorValue, FeatureTag, PrefixRule, Preset, Rule, SpanRule, TextStyle, Theme, WordRule } from '@unofont/core'

export interface PresetTemplateVarsOptions {
  /** `{{ name }}` spans. @default true */
  doubleBrace?: boolean
  /** `${name}` spans. @default true */
  dollarBrace?: boolean
  /** `{name}` spans. @default true */
  brace?: boolean
  /** printf tokens `%s`, `%d`, `%f`, `%i`, `%o`, `%j`. @default true */
  printf?: boolean
  /** `$NAME` environment variables. @default true */
  dollar?: boolean
  /** Match `@handle` mentions. Set `false` when using `presetMentions` so the dedicated mention preset owns the `@` prefix. @default true */
  mention?: boolean
  /** Interior and token color. @default 'templateVar' */
  color?: ColorValue
  /** Delimiter color. @default 'templateDelimiter' */
  delimiterColor?: ColorValue
  /** Characters allowed inside brace spans. @default printable ASCII */
  content?: string
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

const PRINTF = ['%s', '%d', '%f', '%i', '%o', '%j', '%x', '%c']
const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('')
const IDENT_START = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_']

export function presetTemplateVars(options: PresetTemplateVarsOptions = {}): Preset {
  const color = options.color ?? 'templateVar'
  const delim = options.delimiterColor ?? 'templateDelimiter'
  const priority = options.priority
  const theme: Theme = {
    colors: {
      templateVar: { light: '#5b3fd6', dark: '#b8a4ff' },
      templateDelimiter: { light: '#8a78d6', dark: '#9d8fe0' },
    },
  }
  const inner: TextStyle = { color }
  const delimiterStyle: TextStyle = { color: delim }
  const rules: Rule[] = []
  const span = (start: string, end: string): SpanRule => ({
    type: 'span', start, end, style: inner, delimiterStyle, content: options.content ?? PRINTABLE_ASCII, priority, name: `template-vars:${start}${end}`,
  })
  if (options.doubleBrace !== false) rules.push(span('{{', '}}'))
  if (options.dollarBrace !== false) rules.push(span('${', '}'))
  if (options.brace !== false) rules.push(span('{', '}'))
  if (options.printf !== false) {
    for (const token of PRINTF) {
      const rule: WordRule = { type: 'word', pattern: token, style: inner, priority, name: `template-vars:${token}` }
      rules.push(rule)
    }
  }
  if (options.dollar !== false) {
    const rule: PrefixRule = {
      type: 'prefix', prefix: '$', tailStart: IDENT_START.join(''), style: inner, prefixStyle: delimiterStyle, priority, name: 'template-vars:$VAR',
    }
    rules.push(rule)
  }
  if (options.mention !== false) {
    const rule: PrefixRule = {
      type: 'prefix', prefix: '@', tailStart: IDENT_START.join(''), boundary: 'left', style: inner, prefixStyle: delimiterStyle, priority, name: 'template-vars:@mention',
    }
    rules.push(rule)
  }
  return { name: 'template-vars', feature: options.feature, theme, rules }
}

export default presetTemplateVars
