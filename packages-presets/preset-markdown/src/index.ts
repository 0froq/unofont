import type { ColorValue, FeatureTag, Preset, PrefixRule, Rule, SpanRule, TextStyle, Theme, WordRule } from '@unofont/core'

export interface PresetMarkdownColors {
  /** Syntax marker and delimiter color. @default 'mdMarker' */
  marker?: ColorValue
  /** Heading marker and text color. @default 'mdHeading' */
  heading?: ColorValue
  /** Bold span interior color. @default 'mdStrong' */
  strong?: ColorValue
  /** Inline code color. @default 'mdCode' */
  code?: ColorValue
  /** Link text color. @default 'mdLink' */
  link?: ColorValue
}

export interface PresetMarkdownFeatures {
  /** Style heading lines. @default true */
  headings?: boolean
  /** Style block quotes. @default true */
  blockquote?: boolean
  /** Style list markers. @default true */
  lists?: boolean
  /** Style inline code spans. @default true */
  inlineCode?: boolean
  /** Style broad emphasis spans (`**` and `__`). @default true */
  emphasis?: boolean
  /** Style strikethrough spans (`~~`). @default true */
  strikethrough?: boolean
  /** Style link text. @default true */
  links?: boolean
  /** Style horizontal rules. @default true */
  horizontalRule?: boolean
}

export interface PresetMarkdownSizes {
  heading?: number
  strong?: number
  code?: number
}

export interface PresetMarkdownWeights {
  heading?: number
  strong?: number
}

export interface MarkdownCharset {
  /** Literal characters allowed inside Markdown spans and heading lines. */
  chars?: string
  /** Unicode ranges in U+XXXX or U+XXXX-U+YYYY form. */
  ranges?: string[]
  /** Allow every mapped glyph in the base font. */
  all?: boolean
}

export type MarkdownCharsetInput = string | MarkdownCharset

export interface PresetMarkdownOptions {
  /** Per-role colors. Explicit colors override theme-derived colors. */
  colors?: PresetMarkdownColors
  /** Shiki/TextMate theme object, `{ light, dark }` pair, or a built-in LiG name. @default none */
  theme?: MarkdownThemeInput
  /** Characters allowed inside Markdown spans and heading lines. Default: U+0020-007E. */
  charset?: MarkdownCharsetInput
  /** Syntax feature switches. @default all enabled */
  features?: PresetMarkdownFeatures
  /** Relative glyph size per Markdown role. 1 keeps the base size. @default none */
  sizes?: PresetMarkdownSizes
  /** Relative glyph weights per Markdown role. @default heading 700, strong 700 */
  weights?: PresetMarkdownWeights
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export interface ShikiThemeToken {
  name?: string
  scope?: string | string[]
  settings?: {
    foreground?: string
    fontStyle?: string
  }
}

export interface ShikiThemeLike {
  name?: string
  type?: string
  colors?: Record<string, string>
  tokenColors?: ShikiThemeToken[]
  /** Older VS Code TextMate theme key used by LiG. */
  settings?: ShikiThemeToken[]
}

export type BuiltinMarkdownTheme = 'lig' | 'lig-paper' | 'lig-light' | 'lig-dark' | 'lig-light-paper' | 'lig-dark-paper'
export type MarkdownThemeInput = ShikiThemeLike | { light?: ShikiThemeLike, dark?: ShikiThemeLike } | BuiltinMarkdownTheme

const LIG_LIGHT: ShikiThemeLike = {
  name: 'LiG light',
  type: 'light',
  settings: [
    { scope: ['punctuation', 'meta.brace', 'delimiter'], settings: { foreground: '#a4a4a4' } },
    { scope: ['markup.heading', 'markup.heading entity.name'], settings: { foreground: '#2e2e2e', fontStyle: 'bold' } },
    { scope: ['markup.bold', 'markup.strong'], settings: { foreground: '#2e2e2e', fontStyle: 'bold' } },
    { scope: ['markup.raw'], settings: { foreground: '#5d5d5d' } },
    { scope: ['markup.underline.link', 'string.other.link'], settings: { foreground: '#6875d8', fontStyle: 'underline' } },
  ],
}
const LIG_DARK: ShikiThemeLike = {
  name: 'LiG dark',
  type: 'dark',
  settings: [
    { scope: ['punctuation', 'meta.brace', 'delimiter'], settings: { foreground: '#6f6f6f' } },
    { scope: ['markup.heading', 'markup.heading entity.name'], settings: { foreground: '#f2f2f2', fontStyle: 'bold' } },
    { scope: ['markup.bold', 'markup.strong'], settings: { foreground: '#f2f2f2', fontStyle: 'bold' } },
    { scope: ['markup.raw'], settings: { foreground: '#b7b7b7' } },
    { scope: ['markup.underline.link', 'string.other.link'], settings: { foreground: '#95a4f6', fontStyle: 'underline' } },
  ],
}
const LIG_LIGHT_PAPER: ShikiThemeLike = {
  name: 'LiG light paper',
  type: 'light',
  settings: [
    { scope: ['punctuation', 'meta.brace', 'delimiter'], settings: { foreground: '#a6a49f' } },
    { scope: ['markup.heading', 'markup.heading entity.name'], settings: { foreground: '#2f2e2a', fontStyle: 'bold' } },
    { scope: ['markup.bold', 'markup.strong'], settings: { foreground: '#2f2e2a', fontStyle: 'bold' } },
    { scope: ['markup.raw'], settings: { foreground: '#5f5d59' } },
    { scope: ['markup.underline.link', 'string.other.link'], settings: { foreground: '#6875d8', fontStyle: 'underline' } },
  ],
}
const LIG_DARK_PAPER: ShikiThemeLike = {
  name: 'LiG dark paper',
  type: 'dark',
  settings: [
    { scope: ['punctuation', 'meta.brace', 'delimiter'], settings: { foreground: '#706f69' } },
    { scope: ['markup.heading', 'markup.heading entity.name'], settings: { foreground: '#f4f2ec', fontStyle: 'bold' } },
    { scope: ['markup.bold', 'markup.strong'], settings: { foreground: '#f4f2ec', fontStyle: 'bold' } },
    { scope: ['markup.raw'], settings: { foreground: '#b9b7b2' } },
    { scope: ['markup.underline.link', 'string.other.link'], settings: { foreground: '#95a4f6', fontStyle: 'underline' } },
  ],
}
// Built-in LiG theme family (MIT, https://github.com/0froq/lig), only the Markdown scopes used here.
const BUILTIN_THEMES: Record<BuiltinMarkdownTheme, ShikiThemeLike | { light: ShikiThemeLike, dark: ShikiThemeLike }> = {
  'lig': { light: LIG_LIGHT, dark: LIG_DARK },
  'lig-paper': { light: LIG_LIGHT_PAPER, dark: LIG_DARK_PAPER },
  'lig-light': LIG_LIGHT,
  'lig-dark': LIG_DARK,
  'lig-light-paper': LIG_LIGHT_PAPER,
  'lig-dark-paper': LIG_DARK_PAPER,
}

const DEFAULT_MARKDOWN_COLORS = {
  mdMarker: { light: '#77767a', dark: '#a1a1aa' },
  mdHeading: { light: '#c2410c', dark: '#ff9a5c' },
  mdStrong: { light: '#be123c', dark: '#ff7b93' },
  mdCode: { light: '#b45309', dark: '#fbbf24' },
  mdLink: { light: '#1d4ed8', dark: '#7cb4ff' },
} as const

const ROLE_SCOPES = {
  mdMarker: [
    'punctuation.definition.heading.markdown',
    'punctuation.definition.heading',
    'punctuation.definition.quote.begin.markdown',
    'punctuation.definition.list.begin.markdown',
    'punctuation.definition.list',
    'punctuation.definition',
    'punctuation',
  ],
  mdHeading: ['markup.heading.markdown', 'markup.heading', 'entity.name.section.markdown'],
  mdStrong: ['markup.strong.markdown', 'markup.strong', 'markup.bold.markdown', 'markup.bold'],
  mdCode: ['markup.inline.raw.string.markdown', 'markup.inline.raw.markdown', 'markup.inline.raw', 'markup.raw.inline', 'markup.raw'],
  mdLink: ['markup.underline.link.markdown', 'markup.underline.link', 'string.other.link.title.markdown', 'string.other.link.title', 'markup.link'],
} as const

type MarkdownRole = keyof typeof ROLE_SCOPES

function isShikiTheme(value: unknown): value is ShikiThemeLike {
  return !!value && typeof value === 'object' && (
    'tokenColors' in value || 'settings' in value || 'colors' in value || 'type' in value || 'name' in value
  )
}

function validHex(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value.trim()) ? value.trim() : undefined
}

function resolveThemeScope(theme: ShikiThemeLike | undefined, role: MarkdownRole): string | undefined {
  const entries = [...(theme?.tokenColors ?? []), ...(theme?.settings ?? [])]
  if (!entries.length) return undefined
  const scopes = ROLE_SCOPES[role]
  let bestScore = -1
  let bestColor: string | undefined
  for (const entry of entries) {
    const foreground = validHex(entry.settings?.foreground)
    if (!foreground) continue
    const rawScopes = Array.isArray(entry.scope) ? entry.scope : entry.scope ? [entry.scope] : []
    for (const rawScope of rawScopes) {
      for (const selectorRaw of rawScope.split(',')) {
        const selector = selectorRaw.trim()
        if (!selector || selector.startsWith('-') || selector.includes(' - ')) continue
        const parts = selector.split(/\s+/)
        const leaf = parts[parts.length - 1]
        for (const scope of scopes) {
          if (scope !== leaf && !scope.startsWith(`${leaf}.`)) continue
          const score = leaf.split('.').length * 10 + parts.length
          if (score >= bestScore) {
            bestScore = score
            bestColor = foreground
          }
        }
      }
    }
  }
  return bestColor
}

function deriveMarkdownThemeColors(input: MarkdownThemeInput | undefined): Partial<Record<MarkdownRole, { light: string, dark: string }>> {
  if (!input) return {}
  const resolved = typeof input === 'string' ? BUILTIN_THEMES[input] : input
  if (!resolved) throw new Error(`unknown built-in Markdown theme "${String(input)}"`)
  const pair = isShikiTheme(resolved) ? { light: resolved, dark: resolved } : resolved
  const lightTheme = pair.light
  const darkTheme = pair.dark ?? pair.light
  const out: Partial<Record<MarkdownRole, { light: string, dark: string }>> = {}
  for (const role of Object.keys(ROLE_SCOPES) as MarkdownRole[]) {
    const light = resolveThemeScope(lightTheme, role) ?? DEFAULT_MARKDOWN_COLORS[role].light
    const dark = resolveThemeScope(darkTheme, role) ?? DEFAULT_MARKDOWN_COLORS[role].dark
    if (lightTheme || darkTheme) out[role] = { light, dark }
  }
  return out
}

const DEFAULT_MARKDOWN_CHARSET: MarkdownCharset = { ranges: ['U+0020-007E'] }

function expandRange(range: string): string {
  const match = /^U\+([0-9A-Fa-f]{1,6})(?:-U?\+?([0-9A-Fa-f]{1,6}))?$/.exec(range.trim())
  if (!match) throw new Error(`invalid charset range "${range}": use U+XXXX or U+XXXX-U+YYYY`)
  const start = Number.parseInt(match[1]!, 16)
  const end = match[2] ? Number.parseInt(match[2], 16) : start
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || end > 0x10FFFF) {
    throw new Error(`invalid charset range "${range}": bounds must be ordered within Unicode scalar values`)
  }
  let out = ''
  for (let cp = start; cp <= end; cp++) {
    if (cp >= 0xD800 && cp <= 0xDFFF) continue
    out += String.fromCodePoint(cp)
  }
  return out
}

function resolveMarkdownCharset(input: MarkdownCharsetInput | undefined): { all: boolean, chars?: string } {
  const value = input ?? DEFAULT_MARKDOWN_CHARSET
  if (typeof value === 'string') {
    if (!value) throw new Error('charset must not be empty')
    return { all: false, chars: value }
  }
  if (value.all) return { all: true }
  const parts: string[] = []
  if (value.chars) parts.push(value.chars)
  for (const range of value.ranges ?? []) parts.push(expandRange(range))
  if (!parts.length) throw new Error('charset needs chars, ranges, or all: true')
  return { all: false, chars: [...new Set(parts.join(''))].join('') }
}

export function presetMarkdown(options: PresetMarkdownOptions = {}): Preset {
  const marker = options.colors?.marker ?? 'mdMarker'
  const heading = options.colors?.heading ?? 'mdHeading'
  const strong = options.colors?.strong ?? 'mdStrong'
  const code = options.colors?.code ?? 'mdCode'
  const link = options.colors?.link ?? 'mdLink'
  const headingWeight = options.weights?.heading ?? 700
  const strongWeight = options.weights?.strong ?? 700
  const headingSize = options.sizes?.heading
  const strongSize = options.sizes?.strong
  const codeSize = options.sizes?.code
  const priority = options.priority
  const features = options.features ?? {}
  const charset = resolveMarkdownCharset(options.charset)
  const spanContent = charset.all ? undefined : charset.chars
  const headingTail = charset.all ? true : charset.chars
  const theme: Theme = {
    colors: {
      ...DEFAULT_MARKDOWN_COLORS,
      ...deriveMarkdownThemeColors(options.theme),
    },
  }
  const dim: TextStyle = { color: marker }
  const rules: Rule[] = []
  const line = (pattern: string, style: TextStyle = dim): WordRule => ({
    type: 'word', pattern, style, lineStart: true, priority, name: `markdown:${pattern}`,
  })
  const plain = (pattern: string, style: TextStyle = dim): WordRule => ({
    type: 'word', pattern, style, priority, name: `markdown:${pattern}`,
  })
  if (features.headings !== false) {
    for (const h of ['# ', '## ', '### ', '#### ', '##### ', '###### ']) {
      const rule: PrefixRule = {
        type: 'prefix',
        prefix: h,
        tail: headingTail,
        lineStart: true,
        style: { color: heading, weight: headingWeight, ...(headingSize !== undefined ? { size: headingSize } : {}) },
        prefixStyle: { color: heading, ...(headingSize !== undefined ? { size: headingSize } : {}) },
        priority,
        name: `markdown:${h}heading`,
      }
      rules.push(rule)
    }
  }
  if (features.blockquote !== false) rules.push(line('> '))
  if (features.lists !== false) {
    rules.push(line('- '), line('* '), line('+ '))
  }
  if (features.horizontalRule !== false) rules.push(line('---'))
  if (features.inlineCode !== false) {
    const span: SpanRule = {
      type: 'span', start: '`', end: '`', style: { color: code, ...(codeSize !== undefined ? { size: codeSize } : {}) }, delimiterStyle: dim, content: spanContent, priority, name: 'markdown:`code`',
    }
    rules.push(span)
  }
  if (features.emphasis !== false) {
    for (const delimiter of ['**', '__']) {
      const span: SpanRule = {
        type: 'span',
        start: delimiter,
        end: delimiter,
        style: { color: strong, weight: strongWeight, ...(strongSize !== undefined ? { size: strongSize } : {}) },
        delimiterStyle: dim,
        content: spanContent,
        priority,
        name: `markdown:${delimiter}strong`,
      }
      rules.push(span)
    }
  }
  if (features.strikethrough !== false) {
    const span: SpanRule = {
      type: 'span',
      start: '~~',
      end: '~~',
      style: { strike: true },
      delimiterStyle: dim,
      content: spanContent,
      priority,
      name: 'markdown:~~strike~~',
    }
    rules.push(span)
  }
  if (features.links !== false) {
    const text: SpanRule = {
      type: 'span', start: '[', end: ']', style: { color: link }, delimiterStyle: dim, content: spanContent, priority, name: 'markdown:[text]',
    }
    rules.push(text)
    rules.push(plain(']('))
  }
  return { name: 'markdown', feature: options.feature, theme, rules }
}

export default presetMarkdown
