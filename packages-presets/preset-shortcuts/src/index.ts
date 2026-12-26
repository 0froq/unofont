import type { ColorValue, FeatureTag, PrefixRule, Preset, Theme } from '@unofont/core'

export interface PresetShortcutsOptions {
  /** Modifier names without the trailing `+`. @default Ctrl, Control, Cmd, Command, Alt, Option, Shift, Meta, Super */
  modifiers?: string[]
  /** Characters allowed after the modifier prefix, for example key names and extra `+` segments. @default letters, digits, `+` */
  tail?: string
  /** Shortcut text color token, hex or light/dark pair. @default 'shortcut' */
  color?: ColorValue
  /** Optional variable weight for the key part when the base font has a `wght` axis. Ignored on static bases. @default none */
  weight?: number
  /** Optional word boundary mode. @default 'left' */
  boundary?: PrefixRule['boundary']
  feature?: FeatureTag
  priority?: number
}

const LETTERS_DIGITS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const DEFAULT_MODIFIERS = ['Ctrl', 'Control', 'Cmd', 'Command', 'Alt', 'Option', 'Shift', 'Meta', 'Super']
const DEFAULT_TAIL = `${LETTERS_DIGITS}+`

function shortcutPrefixes(modifiers: string[]): string[] {
  const unique = [...new Set(modifiers)]
  const prefixes: string[] = []
  for (const first of unique) {
    prefixes.push(`${first}+`)
    for (const second of unique) {
      if (second !== first) prefixes.push(`${first}+${second}+`)
    }
  }
  return prefixes
}

export function presetShortcuts(options: PresetShortcutsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      shortcut: { light: '#1a1917', dark: '#f2f0ea' },
      shortcutBg: { light: '#cfccc3', dark: '#32312d' },
      shortcutBorder: { light: '#8b8a85', dark: '#787670' },
    },
  }
  const color = options.color ?? 'shortcut'
  const weight = options.weight
  const tail = options.tail ?? DEFAULT_TAIL
  const boundary = options.boundary ?? 'left'
  const rules: PrefixRule[] = []
  const keyStyle = {
    color,
    ...(weight ? { weight } : {}),
  }
  for (const prefix of shortcutPrefixes(options.modifiers ?? DEFAULT_MODIFIERS)) {
    rules.push({
      type: 'prefix',
      prefix,
      tail,
      style: keyStyle,
      prefixStyle: { color },
      keycap: { background: 'shortcutBg', border: 'shortcutBorder' },
      boundary,
      priority: options.priority,
      name: `shortcuts:${prefix}`,
    })
  }
  return { name: 'shortcuts', feature: options.feature, theme, rules }
}

export default presetShortcuts
