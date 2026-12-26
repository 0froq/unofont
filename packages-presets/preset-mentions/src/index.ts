import type { ColorValue, FeatureTag, PrefixRule, Preset, Theme } from '@unofont/core'

export interface PresetMentionsOptions {
  /** Match `@mentions`. @default true */
  mentions?: boolean
  /** Match `#tags` and `#channels`. @default true */
  tags?: boolean
  /** Mention color token, hex or light/dark pair. @default 'mention' */
  mentionColor?: ColorValue
  /** Tag color token, hex or light/dark pair. @default 'tag' */
  tagColor?: ColorValue
  /** Characters allowed after `@`. @default letters, digits, `/`, `_`, `.` and `-` */
  mentionTail?: string
  /** Characters allowed after `#`. @default letters, digits, `_` and `-` */
  tagTail?: string
  /** Left boundary mode that skips emails like `user@example.com`. @default 'left' */
  boundary?: PrefixRule['boundary']
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

const LETTERS_DIGITS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const DEFAULT_MENTION_TAIL = `${LETTERS_DIGITS}/_.-`
const DEFAULT_TAG_TAIL = `${LETTERS_DIGITS}_-`

export function presetMentions(options: PresetMentionsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      mention: { light: '#6875d8', dark: '#95a4f6' },
      tag: { light: '#1a8f55', dark: '#58d68d' },
    },
  }
  const mentionColor = options.mentionColor ?? 'mention'
  const tagColor = options.tagColor ?? 'tag'
  const boundary = options.boundary ?? 'left'
  const rules: PrefixRule[] = []
  if (options.mentions !== false) {
    rules.push({
      type: 'prefix',
      prefix: '@',
      tail: options.mentionTail ?? DEFAULT_MENTION_TAIL,
      style: { color: mentionColor },
      prefixStyle: { color: mentionColor },
      boundary,
      priority: options.priority,
      name: 'mentions:@',
    })
  }
  if (options.tags !== false) {
    rules.push({
      type: 'prefix',
      prefix: '#',
      tail: options.tagTail ?? DEFAULT_TAG_TAIL,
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
