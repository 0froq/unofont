import { resolveCharset } from '@unofont/core'
import type { CharsetInput, ColorValue, FeatureTag, PrefixRule, Preset, Rule, SpanRule, TextStyle, Theme, WordRule } from '@unofont/core'

export interface PresetTemplatesColors {
  /** Variable and token color. @default 'templateVar' */
  variable?: ColorValue
  /** Delimiter color. @default 'templateDelimiter' */
  delimiter?: ColorValue
}

export interface PresetTemplatesFeatures {
  /** `{{ name }}` spans. @default true */
  doubleBrace?: boolean
  /** `${name}` spans. @default true */
  dollarBrace?: boolean
  /** `{name}` spans. @default true */
  brace?: boolean
  /** printf tokens `%s`, `%d`, `%f`, `%i`, `%o`, `%j`, `%x`, `%c`. @default true */
  printf?: boolean
  /** `$NAME` environment variables. @default true */
  dollar?: boolean
}

export interface PresetTemplatesOptions {
  /** Per-role colors. Explicit colors override theme-derived colors. */
  colors?: PresetTemplatesColors
  /** Syntax feature switches. @default all enabled */
  features?: PresetTemplatesFeatures
  /** Characters allowed inside brace spans. Default: U+0020-007E. */
  charset?: CharsetInput
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

const PRINTF = ['%s', '%d', '%f', '%i', '%o', '%j', '%x', '%c']
const IDENT_START = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_']

export function presetTemplates(options: PresetTemplatesOptions = {}): Preset {
  const color = options.colors?.variable ?? 'templateVar'
  const delim = options.colors?.delimiter ?? 'templateDelimiter'
  const priority = options.priority
  const features = options.features ?? {}
  const charset = resolveCharset(options.charset)
  const spanContent = charset.all ? undefined : charset.chars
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
    type: 'span', start, end, style: inner, delimiterStyle, content: spanContent, priority, name: `templates:${start}${end}`,
  })
  if (features.doubleBrace !== false) rules.push(span('{{', '}}'))
  if (features.dollarBrace !== false) rules.push(span('${', '}'))
  if (features.brace !== false) rules.push(span('{', '}'))
  if (features.printf !== false) {
    for (const token of PRINTF) {
      const rule: WordRule = { type: 'word', pattern: token, style: inner, priority, name: `templates:${token}` }
      rules.push(rule)
    }
  }
  if (features.dollar !== false) {
    const rule: PrefixRule = {
      type: 'prefix', prefix: '$', tailStart: IDENT_START.join(''), style: inner, prefixStyle: delimiterStyle, priority, name: 'templates:$VAR',
    }
    rules.push(rule)
  }
  return { name: 'templates', feature: options.feature, theme, rules }
}

export default presetTemplates
