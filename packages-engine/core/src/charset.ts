/** A set of characters described by literal characters and Unicode ranges. */
export interface Charset {
  /** Literal characters. */
  chars?: string
  /** Unicode ranges in U+XXXX or U+XXXX-U+YYYY form. */
  ranges?: string[]
  /** Allow every mapped glyph in the base font. */
  all?: boolean
}

export type CharsetInput = string | Charset

/** Resolve a charset to either all mapped glyphs or a concrete character string. */
export function resolveCharset(input?: CharsetInput, fallback: Charset = { ranges: ['U+0020-007E'] }): { all: boolean, chars?: string } {
  const value = input ?? fallback
  if (typeof value === 'string') {
    if (!value) throw new Error('charset must not be empty')
    return { all: false, chars: value }
  }
  if (value.all) return { all: true }
  const parts: string[] = []
  if (value.chars) parts.push(value.chars)
  for (const range of value.ranges ?? []) parts.push(expandCharsetRange(range))
  if (!parts.length) throw new Error('charset needs chars, ranges, or all: true')
  return { all: false, chars: [...new Set(parts.join(''))].join('') }
}

function expandCharsetRange(range: string): string {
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
