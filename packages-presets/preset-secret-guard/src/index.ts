import type { ColorValue, FeatureTag, PrefixRule, Preset, TextStyle, Theme } from '@unofont/core'

export interface PresetSecretGuardOptions {
  /** Token prefixes to flag, including common API keys, bearer headers and cloud access keys. @default built-in list */
  prefixes?: string[]
  /** Warning color. @default 'secret' */
  color?: ColorValue
  /** Underline the whole token, prefix and body. @default true */
  underline?: boolean
  /** Single character used to replace the token body after the prefix. Empty or omitted keeps the characters visible. @default none */
  maskString?: string
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export const DEFAULT_SECRET_PREFIXES = [
  'sk-',
  'sk_',
  'pk_live_',
  'rk_live_',
  'ghp_',
  'gho_',
  'ghu_',
  'github_pat_',
  'AKIA',
  'ASIA',
  'xoxb-',
  'xoxp-',
  'AIza',
  'Bearer ',
  '-----BEGIN',
]

const TOKEN_TAIL = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-./+=']

export function presetSecretGuard(options: PresetSecretGuardOptions = {}): Preset {
  const prefixes = options.prefixes ?? DEFAULT_SECRET_PREFIXES
  const color = options.color ?? 'secret'
  const maskString = options.maskString || undefined
  if (maskString && Array.from(maskString).length !== 1) {
    throw new Error('presetSecretGuard: maskString must be a single character')
  }
  const theme: Theme = { colors: { secret: { light: '#b91c1c', dark: '#ff7b7b' } } }
  const underline = options.underline !== false
  const style: TextStyle = underline ? { color, underline: 'straight' } : { color }
  const prefixStyle: TextStyle = style
  const rules: PrefixRule[] = prefixes.map(prefix => ({
    type: 'prefix',
    prefix,
    tail: TOKEN_TAIL.join(''),
    boundary: 'left',
    style,
    prefixStyle,
    maskString,
    priority: options.priority,
    name: `secret-guard:${prefix}`,
  }))
  return { name: 'secret-guard', feature: options.feature, theme, rules }
}

export default presetSecretGuard
