import { resolveCharset } from '@unofont/core'
import type { CharsetInput, ColorValue, FeatureTag, PrefixRule, Preset, Theme } from '@unofont/core'

export interface PresetMentionsColors {
  /** Mention color token, hex or light/dark pair. @default 'mention' */
  mention?: ColorValue
  /** Tag color token, hex or light/dark pair. @default 'tag' */
  tag?: ColorValue
}

export interface PresetMentionsFeatures {
  /** Match `@mentions`. @default true */
  mentions?: boolean
  /** Match `#tags` and `#channels`. @default true */
  tags?: boolean
}

export interface PresetMentionsChars {
  /** Characters allowed after `@`. Default: letters, digits, `/`, `_`, `.` and `-` */
  mention?: CharsetInput
  /** Characters allowed after `#`. Default: letters, digits, `_` and `-` */
  tag?: CharsetInput
}

export interface PresetMentionsOptions {
  /** Per-role colors. Explicit colors override theme-derived colors. */
  colors?: PresetMentionsColors
  /** Syntax feature switches. @default all enabled */
  features?: PresetMentionsFeatures
  /** Allowed trailing character sets for mentions and tags. */
  chars?: PresetMentionsChars
  /** Left boundary mode that skips emails like `user@example.com`. @default 'left' */
  boundary?: PrefixRule['boundary']
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

const LETTERS_DIGITS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const DEFAULT_MENTION_CHARS = `${LETTERS_DIGITS}/_.-`
const DEFAULT_TAG_CHARS = `${LETTERS_DIGITS}_-`

export function presetMentions(options: PresetMentionsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      mention: { light: '#6875d8', dark: '#95a4f6' },
      tag: { light: '#1a8f55', dark: '#58d68d' },
    },
  }
  const mentionColor = options.colors?.mention ?? 'mention'
  const tagColor = options.colors?.tag ?? 'tag'
  const features = options.features ?? {}
  const boundary = options.boundary ?? 'left'
  const mentionCharset = resolveCharset(options.chars?.mention, { chars: DEFAULT_MENTION_CHARS })
  const tagCharset = resolveCharset(options.chars?.tag, { chars: DEFAULT_TAG_CHARS })
  const rules: PrefixRule[] = []
  if (features.mentions !== false) {
    rules.push({
      type: 'prefix',
      prefix: '@',
      tail: mentionCharset.all ? true : mentionCharset.chars,
      style: { color: mentionColor },
      prefixStyle: { color: mentionColor },
      boundary,
      priority: options.priority,
      name: 'mentions:@',
    })
  }
  if (features.tags !== false) {
    rules.push({
      type: 'prefix',
      prefix: '#',
      tail: tagCharset.all ? true : tagCharset.chars,
      style: { color: tagColor },
      prefixStyle: { color: tagColor },
      boundary,
      priority: options.priority,
      name: 'mentions:#',
    })
  }
  return { name: 'mentions', feature: options.feature, theme, rules }
}

export default presetMentions
