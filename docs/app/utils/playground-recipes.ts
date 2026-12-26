import type { PhraseRule, PresetInput, ProgramRule, Rule, Theme, ThemePalette } from 'unofont'

export interface PlaygroundRecipeResult {
  presets?: PresetInput[]
  rules?: Rule[]
  theme?: Theme
  fontFeatureSettings?: string
  paletteIndex?: number
}

export interface PlaygroundRecipe {
  id: string
  options: string
  previewText: string
  code(options: Record<string, unknown>, extraRules?: Rule[]): string
  compile(options: Record<string, unknown>): PlaygroundRecipeResult | Promise<PlaygroundRecipeResult>
}

function recordOption(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${name} must be a JSON object.`)
  }
  return value as Record<string, unknown>
}

function stringOption(value: unknown, fallback: string, name: string): string {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !value) throw new Error(`${name} must be a non-empty string.`)
  return value
}

function tsValue(value: unknown, indent = 0): string {
  if (Array.isArray(value)) {
    if (!value.length) return '[]'
    const pad = ' '.repeat(indent)
    const childPad = ' '.repeat(indent + 2)
    return `[\n${value.map(item => `${childPad}${tsValue(item, indent + 2)},`).join('\n')}\n${pad}]`
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined)
    if (!entries.length) return '{}'
    const pad = ' '.repeat(indent)
    const childPad = ' '.repeat(indent + 2)
    return `{\n${entries.map(([key, item]) => `${childPad}${/^[A-Za-z_$][\w$]*$/.test(key) ? key : `'${key.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')}'`}: ${tsValue(item, indent + 2)},`).join('\n')}\n${pad}}`
  }
  if (typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, '\\\'').replace(/\n/g, '\\n')}'`
  }
  return String(value)
}

function configWithRules(rules: unknown[], extraRules: Rule[] = [], extraLines: string[] = []): string {
  const all = [...rules, ...extraRules]
  const lines = [
    `import { defineConfig } from 'unofont'`,
    '',
    'export default defineConfig({',
    '  base: \'./fonts/Geist-Variable.ttf\',',
    '  family: \'Unofont Playground\',',
    ...extraLines,
    `  rules: ${tsValue(all, 2)},`,
    '})',
  ]
  return lines.join('\n')
}

const CODE_RULES: Rule[] = [
  { type: 'word', pattern: 'const', style: { color: 'kw' } },
  { type: 'word', pattern: 'export', style: { color: 'kw' } },
  { type: 'word', pattern: 'default', style: { color: 'kw' } },
  { type: 'word', pattern: 'return', style: { color: 'kw' } },
  { type: 'word', pattern: 'font', style: { color: 'fn' } },
  { type: 'word', pattern: 'unofont', style: { color: 'fn' } },
  { type: 'span', start: '"', end: '"', style: { color: 'str' }, delimiterStyle: { color: 'str' } },
]

function buildPhraseRules(options: Record<string, unknown>): PhraseRule[] {
  const words = recordOption(options.words, 'words')
  const color = options.color ?? { light: '#1a191740', dark: '#f4f2ec40' }
  const rules: PhraseRule[] = Object.entries(words).map(([pattern, value]) => {
    if (!Array.isArray(value)) throw new Error(`words.${pattern} must be an array of [start, end] ranges.`)
    return {
      type: 'phrase',
      pattern,
      boundary: 'both',
      boundaryEdges: true,
      caseInsensitive: true,
      name: `silent:${pattern}`,
      parts: value.map((range) => {
        if (!Array.isArray(range) || range.length !== 2) {
          throw new Error(`words.${pattern} ranges need [start, end] pairs.`)
        }
        const [start, end] = range
        if (typeof start !== 'number' || typeof end !== 'number') {
          throw new Error(`words.${pattern} ranges need numeric bounds.`)
        }
        return { start, end, style: { color: color as never } }
      }),
    }
  })
  if (!rules.length) throw new Error('Add at least one word to words.')
  return rules
}

function buildFigureOptions(options: Record<string, unknown>) {
  const feature = stringOption(options.feature, 'onum', 'feature')
  if (!['onum', 'sups', 'subs'].includes(feature)) {
    throw new Error('feature must be "onum", "sups" or "subs".')
  }
  return {
    feature,
    figures: {
      oldstyle: options.oldstyle !== false,
      superscript: options.superscript !== false,
      subscript: options.subscript !== false,
    },
  }
}

function buildPaletteResult(options: Record<string, unknown>) {
  const palettes = options.palettes
  if (!Array.isArray(palettes) || !palettes.length) throw new Error('palettes must be a non-empty array.')
  const built: ThemePalette[] = palettes.map((entry, index) => {
    const palette = recordOption(entry, `palettes[${index}]`)
    const mode = palette.mode === 'dark' ? 'dark' : 'light'
    return {
      name: typeof palette.name === 'string' ? palette.name : `Palette ${index + 1}`,
      mode,
      type: mode === 'dark' ? 2 : 1,
      colors: {
        ...(typeof palette.kw === 'string' ? { kw: palette.kw } : {}),
        ...(typeof palette.fn === 'string' ? { fn: palette.fn } : {}),
        ...(typeof palette.str === 'string' ? { str: palette.str } : {}),
      },
    }
  })
  const active = typeof options.active === 'number' ? options.active : 0
  if (!Number.isInteger(active) || active < 0 || active >= built.length) {
    throw new Error(`active must be a palette index from 0 to ${built.length - 1}.`)
  }
  const first = built[active]!.colors ?? {}
  const theme: Theme = {
    colors: {
      kw: first.kw ?? '#9d174d',
      fn: first.fn ?? '#1d4ed8',
      str: first.str ?? '#15803d',
    },
    palettes: built,
  }
  return { rules: CODE_RULES, theme, paletteIndex: active }
}

export const playgroundRecipes: PlaygroundRecipe[] = [
  {
    id: 'counter',
    options: JSON.stringify({ symbol: '#', digits: '1234567890' }, null, 2),
    previewText: '##########',
    code(options, extraRules = []) {
      const symbol = stringOption(options.symbol, '#', 'symbol')
      const digitChars = Array.from(stringOption(options.digits, '1234567890', 'digits'))
      if (Array.from(symbol).length !== 1) throw new Error('symbol must be one character.')
      if (digitChars.length < 2) throw new Error('digits needs at least two characters.')
      const extra = extraRules.length
        ? `\n    ${extraRules.map(rule => tsValue(rule, 4)).join(',\n    ')},`
        : ''
      return `import type { ProgramRule } from 'unofont'
import { defineConfig } from 'unofont'

const rule: ProgramRule = {
  type: 'program',
  feature: 'calt',
  apply(ctx) {
    const symbol = ctx.glyph(${tsValue(symbol)})
    const states = [...${tsValue(digitChars.join(''))}].map(ch => ctx.glyph(ch))
    states.forEach((current, i) => {
      ctx.chain(
        [[symbol]],
        [{ index: 0, from: symbol, to: states[(i + 1) % states.length]! }],
        [[current]],
        [],
        i > 0,
      )
    })
    ctx.chain([[symbol]], [{ index: 0, from: symbol, to: states[0]! }], [], [], true)
  },
}

export default defineConfig({
  base: './fonts/Geist-Variable.ttf',
  family: 'Unofont Playground',
  rules: [
    rule,${extra}
  ],
})`
    },
    compile(options) {
      const symbol = stringOption(options.symbol, '#', 'symbol')
      const digitChars = Array.from(stringOption(options.digits, '1234567890', 'digits'))
      if (Array.from(symbol).length !== 1) throw new Error('symbol must be one character.')
      if (digitChars.length < 2) throw new Error('digits needs at least two characters.')
      const rule: ProgramRule = {
        type: 'program',
        feature: 'calt',
        name: 'counter',
        apply(ctx) {
          const sym = ctx.glyph(symbol)
          const states = digitChars.map(ch => ctx.glyph(ch))
          for (let i = 0; i < states.length; i++) {
            const current = states[i]!
            const next = states[(i + 1) % states.length]!
            ctx.chain([[sym]], [{ index: 0, from: sym, to: next }], [[current]], [], i > 0)
          }
          ctx.chain([[sym]], [{ index: 0, from: sym, to: states[0]! }], [], [], true)
        },
      }
      return { rules: [rule] }
    },
  },
  {
    id: 'pronunciation',
    options: JSON.stringify({
      words: {
        knight: [[0, 1], [3, 5]],
        island: [[1, 2]],
        subtle: [[3, 4]],
        receipt: [[5, 6]],
        psychology: [[0, 1]],
      },
      color: { light: '#1a191740', dark: '#f4f2ec40' },
    }, null, 2),
    previewText: 'knight, island, subtle, receipt, psychology',
    code(options, extraRules = []) {
      return configWithRules(buildPhraseRules(options), extraRules)
    },
    compile(options) {
      return { rules: buildPhraseRules(options) }
    },
  },
  {
    id: 'figures',
    options: JSON.stringify({
      feature: 'onum',
      oldstyle: true,
      superscript: true,
      subscript: true,
    }, null, 2),
    previewText: '0123456789  ·  $1,234.50  ·  v2.0.1',
    code(options, extraRules = []) {
      const { feature, figures } = buildFigureOptions(options)
      const extra = extraRules.length
        ? `  rules: ${tsValue(extraRules, 2)},\n`
        : ''
      return `import { defineConfig, presetFigures } from 'unofont'

export default defineConfig({
  base: './fonts/Geist-Variable.ttf',
  family: 'Unofont Playground',
  presets: [presetFigures(${tsValue(figures, 4)})],
${extra}  // font-feature-settings: '${feature}' 1
})`
    },
    async compile(options) {
      const { feature, figures } = buildFigureOptions(options)
      const { presetFigures } = await import('unofont')
      return {
        presets: [presetFigures(figures)],
        fontFeatureSettings: `'${feature}' 1`,
      }
    },
  },
  {
    id: 'palettes',
    options: JSON.stringify({
      active: 0,
      palettes: [
        { name: 'Paper', mode: 'light', kw: '#9d174d', fn: '#1d4ed8', str: '#15803d' },
        { name: 'Ink', mode: 'dark', kw: '#ff7b8a', fn: '#7cb4ff', str: '#73c07f' },
        { name: 'Neon', mode: 'dark', kw: '#f472b6', fn: '#22d3ee', str: '#a3e635' },
        { name: 'Solar', mode: 'light', kw: '#c2410c', fn: '#0f766e', str: '#7c3aed' },
      ],
    }, null, 2),
    previewText: 'const family = "unofont"\nexport default font',
    code(options, extraRules = []) {
      const built = buildPaletteResult(options)
      return configWithRules(
        [...built.rules, ...extraRules],
        [],
        [`  theme: ${tsValue(built.theme, 2)},`],
      )
    },
    compile(options) {
      return buildPaletteResult(options)
    },
  },
]
