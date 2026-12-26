import type { ColorValue, FeatureTag, PrefixRule, Preset, Rule, Theme, WordRule } from '@unofont/core'

export interface PresetUrlFocusOptions {
  /** Dim `https://`, `http://` and `www.`. @default true */
  scheme?: boolean
  /** Dim tracking query keys and their values. @default true */
  tracking?: boolean
  /** Override the tracked parameter names. @default built-in list */
  trackingParams?: string[]
  /** Single character used to mask tracking parameter values. Empty or omitted keeps the values visible. @default none */
  maskString?: string
  /** Dim color. @default 'urlDim' */
  color?: ColorValue
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export const DEFAULT_TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'fbclid',
  'gclid',
]

const VALUE_TAIL = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-./+=%:~']

export function presetUrlFocus(options: PresetUrlFocusOptions = {}): Preset {
  const color = options.color ?? 'urlDim'
  const maskString = options.maskString || undefined
  if (maskString && Array.from(maskString).length !== 1) {
    throw new Error('presetUrlFocus: maskString must be a single character')
  }
  const theme: Theme = { colors: { urlDim: { light: '#a6a49f', dark: '#706f69' } } }
  const priority = options.priority
  const rules: Rule[] = []
  if (options.scheme !== false) {
    for (const pattern of ['https://', 'http://', 'www.']) {
      const rule: WordRule = { type: 'word', pattern, style: { color }, priority, name: `url-focus:${pattern}` }
      rules.push(rule)
    }
  }
  if (options.tracking !== false) {
    for (const param of options.trackingParams ?? DEFAULT_TRACKING_PARAMS) {
      for (const lead of ['?', '&']) {
        const rule: PrefixRule = {
          type: 'prefix',
          prefix: `${lead}${param}=`,
          tail: VALUE_TAIL.join(''),
          requireTail: false,
          style: { color },
          maskString,
          priority,
          name: `url-focus:${lead}${param}=`,
        }
        rules.push(rule)
      }
    }
  }
  return { name: 'url-focus', feature: options.feature, theme, rules }
}

export default presetUrlFocus
