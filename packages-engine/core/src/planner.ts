import type {
  AlternateRule,
  ChainRulePlan,
  ColorValue,
  CompilePlan,
  ComponentPlan,
  FeatureTag,
  FontInfo,
  GlyphTransform,
  HexColorRule,
  LigatureRule,
  MetricRule,
  NewGlyphPlan,
  NumberGroupRule,
  OverlayRule,
  PaletteColor,
  PhraseRule,
  PrefixRule,
  ProgramRule,
  ProgramRuleContext,
  ReverseRulePlan,
  PlanResult,
  Preset,
  ResolvedConfig,
  Rule,
  SpanRule,
  TextStyle,
  VersionRule,
  WordRule,
} from './types'

export type StructuralRule = SpanRule | PrefixRule | NumberGroupRule | MetricRule | HexColorRule | VersionRule
type ThemeColors = Record<string, ColorValue>

const FOREGROUND = 0xFFFF

interface Rgba {
  r: number
  g: number
  b: number
  a: number
  key: string
}

interface ThemeContext {
  palettes: Array<{ colors: ThemeColors, mode: 'light' | 'dark', type: number }>
}

interface ResolvedRgba {
  colors: Rgba[]
  key: string
}

interface RawUnderline {
  style: 'straight' | 'wavy'
  color?: ColorValue
}

interface RawStrike {
  color?: ColorValue
}

interface ResolvedStyle {
  color?: ResolvedRgba
  underline?: {
    style: 'straight' | 'wavy'
    color?: ResolvedRgba
  }
  strike?: {
    color?: ResolvedRgba
  }
  weight?: number
  size?: number
  position?: { x: number, y: number, advance: number }
}

interface RuleEntry {
  rule: WordRule
  feature: FeatureTag
  priority: number
  order: number
  origin: 'preset' | 'user'
}

interface PhraseEntry {
  rule: PhraseRule
  feature: FeatureTag
  priority: number
  order: number
  origin: 'preset' | 'user'
}

interface AlternateEntry {
  rule: AlternateRule
  feature: FeatureTag
  priority: number
  order: number
  origin: 'preset' | 'user'
}

interface OverlayEntry {
  rule: OverlayRule
  feature: FeatureTag
  priority: number
  order: number
  origin: 'preset' | 'user'
}

interface ProgramEntry {
  rule: ProgramRule
  feature: FeatureTag
  priority: number
  order: number
  origin: 'preset' | 'user'
}

interface MergedEntry {
  inputText: string
  inputGids: number[]
  replaceText?: string
  style?: TextStyle
  boundary?: WordRule['boundary']
  caseInsensitive: boolean
  boundaryEdges: boolean
  lineStart: boolean
  feature: FeatureTag
  priority: number
  order: number
  names: string[]
}

interface PairRecord {
  index: number
  from: number
  to: number
}

function parseHexColor(input: string): Rgba {
  const raw = input.trim()
  let hex = raw.slice(1)
  if (!raw.startsWith('#') || !/^[0-9a-f]+$/i.test(hex) || ![3, 4, 6, 8].includes(hex.length)) {
    throw new Error(`unsupported color "${input}": use a theme token or a hex color (#rgb, #rgba, #rrggbb, #rrggbbaa)`)
  }
  if (hex.length === 3 || hex.length === 4) {
    hex = hex.split('').map(c => c + c).join('')
  }
  const r = Number.parseInt(hex.slice(0, 2), 16)
  const g = Number.parseInt(hex.slice(2, 4), 16)
  const b = Number.parseInt(hex.slice(4, 6), 16)
  const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) : 255
  const key = `#${[r, g, b, a].map(v => v.toString(16).padStart(2, '0')).join('')}`
  return { r, g, b, a, key }
}

function resolveModeColor(value: ColorValue, colors: ThemeColors, mode: 'light' | 'dark', seen: Set<string>): Rgba {
  if (typeof value === 'object' && value) {
    const chosen = mode === 'dark' ? (value.dark ?? value.light) : value.light
    return resolveModeColor(chosen, colors, mode, seen)
  }
  if (seen.has(value)) {
    throw new Error(`cyclic theme color token "${value}"`)
  }
  const entry = colors[value]
  if (entry !== undefined) {
    const next = new Set(seen)
    next.add(value)
    return resolveModeColor(entry, colors, mode, next)
  }
  if (!value.startsWith('#')) {
    throw new Error(`unknown color token "${value}": define it in theme.colors or pass a hex color`)
  }
  return parseHexColor(value)
}

function createThemeContext(theme: import('./types').Theme | undefined): ThemeContext {
  const base = theme?.colors ?? {}
  if (!theme?.palettes?.length) {
    return {
      palettes: [
        { colors: base, mode: 'light', type: 1 },
        { colors: base, mode: 'dark', type: 2 },
      ],
    }
  }
  return {
    palettes: theme.palettes.map((palette, index) => {
      const mode = palette.mode ?? (index === 1 ? 'dark' : 'light')
      return {
        colors: { ...base, ...palette.colors },
        mode,
        type: palette.type ?? (mode === 'dark' ? 2 : 1),
      }
    }),
  }
}

function resolveColor(value: ColorValue, theme: ThemeContext): ResolvedRgba {
  const colors = theme.palettes.map(palette => resolveModeColor(value, palette.colors, palette.mode, new Set()))
  return { colors, key: colors.map(color => color.key).join('|') }
}

function toPaletteColor(color: Rgba): PaletteColor {
  return { r: color.r, g: color.g, b: color.b, a: color.a }
}

const FEATURE_TAG_RE = /^[\x21-\x7E]{4}$/

function normalizeFeatureTag(value: string | undefined, where: string): FeatureTag {
  if (value === undefined) return 'calt'
  if (!FEATURE_TAG_RE.test(value)) {
    throw new Error(`${where}: invalid feature tag "${value}". Use a four-character OpenType feature tag such as "calt", "liga", "onum" or "ss12".`)
  }
  return value as FeatureTag
}

function featureSortKey(tag: string): number {
  if (tag === 'calt') return 0
  if (/^ss\d\d$/.test(tag)) return 1 + Number(tag.slice(2))
  let code = 0
  for (let i = 0; i < tag.length; i++) code = code * 128 + tag.charCodeAt(i)
  return 100 + code
}

function normalizeUnderline(style: TextStyle): RawUnderline | undefined {
  const value = style.underline
  if (!value) return undefined
  if (typeof value === 'string') {
    return { style: value }
  }
  if (value === true) {
    return { style: 'wavy' }
  }
  if (typeof value === 'object' && 'style' in value) {
    return { style: value.style, color: value.color }
  }
  return undefined
}

function normalizeStrike(style: TextStyle): RawStrike | undefined {
  const value = style.strike
  if (!value) return undefined
  if (value === true) return {}
  if (typeof value === 'object' && 'color' in value) return { color: value.color }
  return {}
}

function resolveStyle(style: TextStyle | undefined, themeColors: ThemeContext): ResolvedStyle | undefined {
  if (!style) return undefined
  const color = style.color ? resolveColor(style.color, themeColors) : undefined
  const rawUnderline = normalizeUnderline(style)
  const rawStrike = normalizeStrike(style)
  let weight: number | undefined
  if (style.weight !== undefined) {
    if (!Number.isFinite(style.weight) || style.weight < 1 || style.weight > 1000) {
      throw new Error(`invalid style.weight ${style.weight}: use a number from 1 to 1000`)
    }
    weight = style.weight
  }
  let size: number | undefined
  if (style.size !== undefined) {
    if (!Number.isFinite(style.size) || style.size <= 0 || style.size > 10) {
      throw new Error(`invalid style.size ${style.size}: use a number greater than 0 and at most 10`)
    }
    size = style.size
  }
  let position: ResolvedStyle['position']
  if (style.position) {
    const x = style.position.x ?? 0
    const y = style.position.y ?? 0
    const advance = style.position.advance ?? 0
    for (const [name, value] of [['x', x], ['y', y], ['advance', advance]] as const) {
      if (!Number.isFinite(value) || Math.abs(value) > 32767) {
        throw new Error(`invalid style.position.${name} ${value}: use an integer in -32767..32767 font units`)
      }
    }
    position = { x: Math.round(x), y: Math.round(y), advance: Math.round(advance) }
  }
  if (!color && !rawUnderline && !rawStrike && weight === undefined && size === undefined && !position) return undefined
  let underline: ResolvedStyle['underline']
  if (rawUnderline) {
    const ulColor = rawUnderline.color ? resolveColor(rawUnderline.color, themeColors) : color
    underline = { style: rawUnderline.style, color: ulColor }
  }
  let strike: ResolvedStyle['strike']
  if (rawStrike) {
    const strikeColor = rawStrike.color ? resolveColor(rawStrike.color, themeColors) : color
    strike = { color: strikeColor }
  }
  return {
    color,
    underline,
    strike,
    ...(weight !== undefined ? { weight } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(position ? { position } : {}),
  }
}

function styleHasContent(style: TextStyle | undefined): boolean {
  return !!style && (!!style.color || !!style.underline || !!style.strike || style.weight !== undefined || style.size !== undefined || !!style.position)
}

function positionKey(position: ResolvedStyle['position']): string {
  return position ? `${position.x},${position.y},${position.advance}` : ''
}

function strikeKey(strike: ResolvedStyle['strike']): string {
  return strike ? strike.color?.key ?? 'foreground' : ''
}

function codePointsWithGids(text: string, cmap: Map<number, number>, where: string): number[] {
  const gids: number[] = []
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    if (cp === undefined) continue
    const gid = cmap.get(cp)
    if (gid === undefined) {
      const hex = cp.toString(16).padStart(4, '0')
      throw new Error(`base font has no glyph for character "${ch}" (U+${hex.toUpperCase()}) in ${where}`)
    }
    gids.push(gid)
  }
  return gids
}

function buildUnderlineContours(kind: 'straight' | 'wavy', advance: number, unitsPerEm: number): [number, number][][] {
  const yBase = -Math.round(unitsPerEm * 0.11)
  const thickness = Math.max(12, Math.round(unitsPerEm * 0.06))
  if (kind === 'straight') {
    return [[
      [0, yBase],
      [advance, yBase],
      [advance, yBase + thickness],
      [0, yBase + thickness],
    ]]
  }
  const amp = Math.max(8, Math.round(unitsPerEm * 0.022))
  const segments = 16
  const top: [number, number][] = []
  const bottom: [number, number][] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const x = Math.round(advance * t)
    const yTop = Math.round(yBase + amp / 2 + (amp / 2) * Math.sin(2 * Math.PI * 2 * t))
    top.push([x, yTop])
    bottom.push([x, yTop - thickness])
  }
  bottom.reverse()
  return [[...top, ...bottom]]
}

function buildStrikeContours(advance: number, unitsPerEm: number): [number, number][][] {
  const yBase = Math.round(unitsPerEm * 0.3)
  const thickness = Math.max(12, Math.round(unitsPerEm * 0.06))
  return [[
    [0, yBase],
    [advance, yBase],
    [advance, yBase + thickness],
    [0, yBase + thickness],
  ]]
}

class PlanBuilder {
  plan: CompilePlan = {
    single_lookups: [],
    chain_rules: [],
    ligature_lookups: [],
    new_glyphs: [],
    palettes: [],
    palette_types: [],
    colr: [],
  }

  private between = new Map<string, number>()
  private colorIndex = new Map<string, number>()
  private paletteRows: ResolvedRgba[] = []
  private gposAdjustments = new Map<number, { x: number, y: number, advance: number }>()
  private variantCache = new Map<string, number>()
  private underlineShapeCache = new Map<string, number>()
  private strikeShapeCache = new Map<string, number>()
  private weightCache = new Map<string, number>()
  private scaleCache = new Map<string, number>()
  private scaleCounter = 0
  private compositeCache = new Map<string, number>()
  private keycapShapeCache = new Map<string, number>()
  private keycapDecorated = new Set<number>()
  private featureLookups = new Map<FeatureTag, [number, number][]>()
  private currentFeature: FeatureTag = 'calt'
  private ligatureLookup = new Map<FeatureTag, number>()
  private variantCounter = 0
  private underlineCounter = 0
  private strikeCounter = 0
  private weightCounter = 0
  private compositeCounter = 0

  constructor(
    private readonly info: FontInfo,
    private readonly baseGlyphCount: number,
    private readonly theme: ThemeContext,
  ) {}

  addGlyph(glyph: NewGlyphPlan): number {
    const gid = this.baseGlyphCount + this.plan.new_glyphs.length
    if (gid > 0xFFFF) throw new Error('glyph count overflow (> 65535): add fewer rules')
    this.plan.new_glyphs.push(glyph)
    return gid
  }

  ensureColor(color: ResolvedRgba): number {
    const existing = this.colorIndex.get(color.key)
    if (existing !== undefined) return existing
    const index = this.paletteRows.length
    if (index >= 0xFFFF) throw new Error('palette has too many entries')
    this.paletteRows.push(color)
    this.colorIndex.set(color.key, index)
    return index
  }

  ensurePosition(glyph: number, position: ResolvedStyle['position']): void {
    if (!position) return
    const previous = this.gposAdjustments.get(glyph)
    this.gposAdjustments.set(glyph, {
      x: (previous?.x ?? 0) + position.x,
      y: (previous?.y ?? 0) + position.y,
      advance: (previous?.advance ?? 0) + position.advance,
    })
  }

  addColrLayer(glyph: number, layerGlyph: number, paletteIndex: number): void {
    const entry = this.plan.colr.find(item => item.glyph === glyph)
    if (entry) entry.layers.push([layerGlyph, paletteIndex])
    else this.plan.colr.push({ glyph, layers: [[layerGlyph, paletteIndex]] })
  }

  /** Keycap chip shape glyph for one glyph advance and segment role. */
  keycapShapeGlyph(advance: number, role: KeycapRole, kind: 'shadow' | 'border' | 'fill'): number {
    const upm = this.info.units_per_em
    const key = `${advance}:${role}:${kind}:${upm}`
    const cached = this.keycapShapeCache.get(key)
    if (cached !== undefined) return cached
    const top = Math.round(upm * 0.84)
    const bottom = -Math.round(upm * 0.26)
    const radius = Math.round(upm * 0.16)
    const border = Math.max(2, Math.round(upm * 0.045))
    const drop = Math.max(1, Math.round(upm * 0.045))
    const leftCap = role === 'left' || role === 'both'
    const rightCap = role === 'right' || role === 'both'
    const overlap = Math.max(2, Math.round(upm * 0.012))
    const pad = Math.max(2, Math.round(upm * 0.075))
    let x0 = -pad - (leftCap ? 0 : overlap)
    let x1 = advance + pad + (rightCap ? 0 : overlap)
    let yTop = top
    let yBottom = bottom
    let leftRadius = leftCap ? radius : 0
    let rightRadius = rightCap ? radius : 0
    if (kind === 'shadow') {
      yTop -= drop
      yBottom -= drop
    }
    else if (kind === 'fill') {
      x0 += leftCap ? border : 0
      x1 -= rightCap ? border : 0
      yTop -= border
      yBottom += border
      leftRadius = Math.max(0, leftRadius - border)
      rightRadius = Math.max(0, rightRadius - border)
    }
    if (x1 <= x0 || yTop <= yBottom) return 0
    const contour = segmentContour(x0, x1, yTop, yBottom, leftRadius, rightRadius)
    const minX = Math.min(...contour.map(point => point[0]))
    const gid = this.addGlyph({
      name: `u.kc.${kind}.${this.keycapShapeCache.size}`,
      advance,
      lsb: minX,
      contours: [contour],
    })
    this.keycapShapeCache.set(key, gid)
    return gid
  }

  decorateKeycap(gid: number, baseGid: number, role: KeycapRole, bgIndex: number, borderIndex: number): void {
    if (role === 'none' || this.keycapDecorated.has(gid)) return
    const advance = this.info.advances[baseGid] ?? 0
    if (advance <= 0) return
    const shadow = this.keycapShapeGlyph(advance, role, 'shadow')
    const border = this.keycapShapeGlyph(advance, role, 'border')
    const fill = this.keycapShapeGlyph(advance, role, 'fill')
    if (!shadow || !border || !fill) return
    this.keycapDecorated.add(gid)
    const layers: [number, number][] = [
      [shadow, borderIndex],
      [border, borderIndex],
      [fill, bgIndex],
    ]
    const existing = this.plan.colr.find(entry => entry.glyph === gid)
    if (existing) existing.layers = [...layers, ...existing.layers]
    else this.plan.colr.push({ glyph: gid, layers })
  }

  ensureUnderlineShape(advance: number, kind: 'straight' | 'wavy', originGid: number): number {
    const key = `${kind}:${advance}`
    const cached = this.underlineShapeCache.get(key)
    if (cached !== undefined) return cached
    const contours = buildUnderlineContours(kind, advance, this.info.units_per_em)
    const gid = this.addGlyph({
      name: `u.ul.${kind}.${advance}.${this.underlineCounter++}`,
      advance,
      lsb: 0,
      contours,
      origin: originGid,
    })
    this.underlineShapeCache.set(key, gid)
    return gid
  }

  ensureStrikeShape(advance: number, originGid: number): number {
    const cached = this.strikeShapeCache.get(String(advance))
    if (cached !== undefined) return cached
    const contours = buildStrikeContours(advance, this.info.units_per_em)
    const gid = this.addGlyph({
      name: `u.st.${advance}.${this.strikeCounter++}`,
      advance,
      lsb: 0,
      contours,
      origin: originGid,
    })
    this.strikeShapeCache.set(String(advance), gid)
    return gid
  }

  ensureWeightGlyph(baseGid: number, weight: number): number {
    const axis = this.info.axes?.find(axis => axis.tag === 'wght')
    if (!axis) return baseGid
    const target = Math.min(axis.max, Math.max(axis.min, weight))
    if (target === axis.default) return baseGid
    const key = `${baseGid}:${target}`
    const cached = this.weightCache.get(key)
    if (cached !== undefined) return cached
    const gid = this.addGlyph({
      name: `u.b.${Math.round(target)}.${this.weightCounter++}`,
      advance: this.info.advances[baseGid] ?? 0,
      lsb: 0,
      contours: [],
      instance: { glyph: baseGid, weight: target },
    })
    this.weightCache.set(key, gid)
    return gid
  }

  private ensureStyledOutline(baseGid: number, style: ResolvedStyle | undefined): number {
    const size = style?.size
    const weight = style?.weight
    const axis = this.info.axes?.find(axis => axis.tag === 'wght')
    const effectiveWeight = axis && weight !== undefined
      ? Math.min(axis.max, Math.max(axis.min, weight))
      : undefined
    const scaled = size !== undefined && Math.abs(size - 1) > 1e-6
    if (!scaled && effectiveWeight === undefined) return baseGid
    if (!scaled) return this.ensureWeightGlyph(baseGid, weight!)

    const key = `${baseGid}:${size}:${effectiveWeight ?? ''}`
    const cached = this.scaleCache.get(key)
    if (cached !== undefined) return cached
    const advance = Math.round((this.info.advances[baseGid] ?? 0) * size!)
    const gid = this.addGlyph({
      name: `u.s.${this.scaleCounter++}`,
      advance,
      lsb: 0,
      contours: [],
      transform: [size!, 0, 0, size!, 0, 0],
      ...(effectiveWeight !== undefined
        ? { instance: { glyph: baseGid, weight: effectiveWeight } }
        : { source: baseGid }),
    })
    this.scaleCache.set(key, gid)
    return gid
  }

  private styledAdvance(baseGid: number, style: ResolvedStyle | undefined): number {
    const baseAdvance = this.info.advances[baseGid] ?? 0
    return style?.size !== undefined && Math.abs(style.size - 1) > 1e-6
      ? Math.round(baseAdvance * style.size)
      : baseAdvance
  }

  getVariant(baseGid: number, style: ResolvedStyle): number {
    const key = [
      baseGid,
      style.color?.key ?? '',
      style.underline ? `${style.underline.style}:${style.underline.color?.key ?? ''}` : '',
      strikeKey(style.strike),
      style.weight ?? '',
      style.size ?? '',
      positionKey(style.position),
    ].join('|')
    const cached = this.variantCache.get(key)
    if (cached !== undefined) return cached

    const outlineGid = this.ensureStyledOutline(baseGid, style)
    const advance = this.styledAdvance(baseGid, style)
    const layers: [number, number][] = []
    if (style.color) {
      layers.push([outlineGid, this.ensureColor(style.color)])
    }
    else {
      layers.push([outlineGid, FOREGROUND])
    }
    if (style.underline) {
      const shape = this.ensureUnderlineShape(advance, style.underline.style, baseGid)
      const paletteIndex = style.underline.color ? this.ensureColor(style.underline.color) : FOREGROUND
      layers.push([shape, paletteIndex])
    }
    if (style.strike) {
      const shape = this.ensureStrikeShape(advance, baseGid)
      const paletteIndex = style.strike.color ? this.ensureColor(style.strike.color) : FOREGROUND
      layers.push([shape, paletteIndex])
    }
    const gid = this.addGlyph({
      name: `u.c.${this.variantCounter++}`,
      advance,
      lsb: 0,
      contours: [],
      origin: baseGid,
    })
    this.plan.colr.push({ glyph: gid, layers })
    this.ensurePosition(gid, style.position)
    this.variantCache.set(key, gid)
    this.origin.set(gid, baseGid)
    return gid
  }

  private altCounter = 0
  private altCache = new Map<string, number>()
  private overlayCounter = 0

  nextOverlayId(): number {
    return this.overlayCounter++
  }

  /**
   * Build an outline variant from a base glyph through an affine transform,
   * optionally styled, with an explicit advance.
   */
  getAlternateGlyph(
    baseGid: number,
    transform: [number, number, number, number, number, number],
    style: ResolvedStyle | undefined,
    advance: number,
    role = '',
  ): number {
    const key = [
      baseGid,
      transform.map(value => Math.round(value * 1e6) / 1e6).join(','),
      style?.color?.key ?? '',
      style?.underline ? `${style.underline.style}:${style.underline.color?.key ?? ''}` : '',
      strikeKey(style?.strike),
      style?.weight ?? '',
      style?.size ?? '',
      positionKey(style?.position),
      advance,
      role,
    ].join('|')
    const cached = this.altCache.get(key)
    if (cached !== undefined) return cached

    const axis = this.info.axes?.find(item => item.tag === 'wght')
    const weight = axis && style?.weight !== undefined
      ? Math.min(axis.max, Math.max(axis.min, style.weight))
      : undefined
    const outlineGid = this.addGlyph({
      name: `u.alt.${this.altCounter++}`,
      advance,
      lsb: 0,
      contours: [],
      transform,
      ...(weight !== undefined
        ? { instance: { glyph: baseGid, weight } }
        : { source: baseGid }),
    })

    let gid = outlineGid
    if (style && (style.color || style.underline || style.strike)) {
      const layers: [number, number][] = []
      layers.push([outlineGid, style.color ? this.ensureColor(style.color) : FOREGROUND])
      if (style.underline) {
        const shape = this.ensureUnderlineShape(advance, style.underline.style, baseGid)
        const paletteIndex = style.underline.color ? this.ensureColor(style.underline.color) : FOREGROUND
        layers.push([shape, paletteIndex])
      }
      if (style.strike) {
        const shape = this.ensureStrikeShape(advance, baseGid)
        const paletteIndex = style.strike.color ? this.ensureColor(style.strike.color) : FOREGROUND
        layers.push([shape, paletteIndex])
      }
      gid = this.addGlyph({
        name: `u.altc.${this.altCounter++}`,
        advance,
        lsb: 0,
        contours: [],
      })
      this.plan.colr.push({ glyph: gid, layers })
    }
    this.origin.set(gid, baseGid)
    this.altCache.set(key, gid)
    this.ensurePosition(gid, style?.position)
    return gid
  }

  getSingleLookup(pairs: [number, number][]): number {
    const deduped = new Map<number, number>()
    for (const [from, to] of pairs) {
      const existing = deduped.get(from)
      if (existing !== undefined && existing !== to) {
        throw new Error(`conflicting substitution for glyph ${from}: ${existing} vs ${to}`)
      }
      deduped.set(from, to)
    }
    const map = [...deduped.entries()].sort((a, b) => a[0] - b[0]) as [number, number][]
    const key = map.map(([f, t]) => `${f}>${t}`).join(',')
    const cached = this.between.get(key)
    if (cached !== undefined) return cached
    const index = this.plan.single_lookups.length
    this.plan.single_lookups.push({ map })
    this.between.set(key, index)
    return index
  }

  /** Original glyph for every generated variant glyph. */
  origin = new Map<number, number>()
  reverseRules: ReverseRulePlan[] = []

  setFeature(feature: FeatureTag): void {
    this.currentFeature = feature
  }

  private recordFeature(kind: number, index: number): void {
    const list = this.featureLookups.get(this.currentFeature) ?? []
    list.push([kind, index])
    this.featureLookups.set(this.currentFeature, list)
  }

  addLigature(input: number[], to: number): void {
    let lookupIndex = this.ligatureLookup.get(this.currentFeature)
    if (lookupIndex === undefined) {
      lookupIndex = this.plan.ligature_lookups?.length ?? 0
      this.plan.ligature_lookups?.push({ rules: [] })
      this.ligatureLookup.set(this.currentFeature, lookupIndex)
      this.recordFeature(3, lookupIndex)
    }
    this.plan.ligature_lookups?.[lookupIndex].rules.push({ input, to })
  }

  getCompositeGlyph(text: string, cmap: Map<number, number>, where: string): number {
    const cached = this.compositeCache.get(text)
    if (cached !== undefined) return cached
    const gids = codePointsWithGids(text, cmap, where)
    const components: ComponentPlan[] = []
    let advance = 0
    for (const gid of gids) {
      components.push({ glyph: gid, x: advance, y: 0 })
      advance += this.info.advances[gid] ?? 0
    }
    const gid = this.addGlyph({
      name: `u.lig.${this.compositeCounter++}`,
      advance,
      lsb: 0,
      contours: [],
      components,
    })
    this.compositeCache.set(text, gid)
    return gid
  }

  finalize(): void {
    const paletteCount = this.theme.palettes.length
    if (this.plan.colr.length) {
      if (!this.paletteRows.length) {
        const black = parseHexColor('#000000')
        this.paletteRows.push({ colors: Array.from({ length: paletteCount }, () => black), key: black.key })
      }
      const columns: PaletteColor[][] = Array.from({ length: paletteCount }, (_, paletteIndex) =>
        this.paletteRows.map(row => toPaletteColor(row.colors[paletteIndex]!)),
      )
      const differs = paletteCount > 1 && this.paletteRows.some(row =>
        row.colors.some(color => color.key !== row.colors[0]!.key),
      )
      this.plan.palettes = differs ? columns : [columns[0]!]
      this.plan.palette_types = differs
        ? this.theme.palettes.map(palette => palette.type)
        : [3]
    }
    else {
      this.plan.palettes = []
      this.plan.palette_types = []
    }
    if (this.gposAdjustments.size) {
      this.plan.gpos = {
        adjustments: [...this.gposAdjustments.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([glyph, adjustment]) => ({ glyph, ...adjustment })),
      }
    }
    const features = [...this.featureLookups.entries()]
      .filter(([, lookups]) => lookups.length > 0)
      .sort(([a], [b]) => featureSortKey(a) - featureSortKey(b))
    this.plan.features = features.map(([tag, lookups]) => ({ tag, lookups }))
    this.plan.colr.sort((a, b) => a.glyph - b.glyph)
  }

  /**
   * Variant glyph with optional style, a role tag (variants with different roles
   * are distinct glyphs even with the same look) and extra advance.
   */
  variant(baseGid: number, style: ResolvedStyle | undefined, role = '', extraAdvance = 0, originGid = baseGid, variationOriginGid = originGid): number {
    if (!style && !role && !extraAdvance && originGid === baseGid && variationOriginGid === baseGid) return baseGid
    const key = [
      'v',
      baseGid,
      style?.color?.key ?? '',
      style?.underline ? `${style.underline.style}:${style.underline.color?.key ?? ''}` : '',
      strikeKey(style?.strike),
      style?.weight ?? '',
      style?.size ?? '',
      role,
      extraAdvance,
      originGid,
      variationOriginGid,
    ].join('|')
    const cached = this.variantCache.get(key)
    if (cached !== undefined) return cached
    const outlineGid = this.ensureStyledOutline(baseGid, style)
    const layers: [number, number][] = []
    layers.push(style?.color ? [outlineGid, this.ensureColor(style.color)] : [outlineGid, FOREGROUND])
    const advance = this.styledAdvance(baseGid, style) + extraAdvance
    if (style?.underline) {
      const shape = this.ensureUnderlineShape(advance, style.underline.style, originGid)
      const paletteIndex = style.underline.color ? this.ensureColor(style.underline.color) : FOREGROUND
      layers.push([shape, paletteIndex])
    }
    if (style?.strike) {
      const shape = this.ensureStrikeShape(advance, originGid)
      const paletteIndex = style.strike.color ? this.ensureColor(style.strike.color) : FOREGROUND
      layers.push([shape, paletteIndex])
    }
    const gid = this.addGlyph({
      name: `u.v.${this.variantCounter++}`,
      advance,
      lsb: 0,
      contours: [],
      origin: variationOriginGid,
    })
    this.plan.colr.push({ glyph: gid, layers })
    this.variantCache.set(key, gid)
    this.origin.set(gid, originGid)
    this.ensurePosition(gid, style?.position)
    return gid
  }

  /** Push a raw chained-context rule (format 3). Empty coverage lists mean "no context". */
  chain(input: number[][], substitutions: { index: number, from: number, to: number }[], backtrack: number[][] = [], lookahead: number[][] = [], sameLookup = false): void {
    const subs = substitutions.filter(s => s.from !== s.to)
    if (!subs.length) return
    const byFrom = new Map<number, number>()
    let conflict = false
    for (const s of subs) {
      const prev = byFrom.get(s.from)
      if (prev !== undefined && prev !== s.to) conflict = true
      byFrom.set(s.from, s.to)
    }
    const records: ChainRulePlan['substitutions'] = []
    if (!conflict) {
      const idx = this.getSingleLookup([...byFrom.entries()])
      for (const s of subs) records.push({ index: s.index, single_lookup: idx })
    }
    else {
      for (const s of subs) records.push({ index: s.index, single_lookup: this.getSingleLookup([[s.from, s.to]]) })
    }
    const clean = (lists: number[][]) => lists.map(l => [...new Set(l)].sort((a, b) => a - b))
    if ([...input, ...backtrack, ...lookahead].some(l => l.length === 0)) return
    const sub = { input: clean(input), backtrack: clean(backtrack), lookahead: clean(lookahead), substitutions: records }
    const prev = this.plan.chain_rules[this.plan.chain_rules.length - 1]
    if (sameLookup && prev) {
      prev.more = [...(prev.more ?? []), sub]
      return
    }
    this.plan.chain_rules.push(sub)
    this.recordFeature(0, this.plan.chain_rules.length - 1)
  }

  /** Contextual rule whose records all point at an existing single-substitution lookup. */
  chainLookup(input: number[][], substitutionIndices: number[], singleLookup: number, backtrack: number[][] = [], lookahead: number[][] = [], sameLookup = false): void {
    const clean = (lists: number[][]) => lists.map(l => [...new Set(l)].sort((a, b) => a - b))
    if (!input.length || input.some(l => l.length === 0)) return
    if (backtrack.some(l => l.length === 0) || lookahead.some(l => l.length === 0)) return
    const indices = [...new Set(substitutionIndices)].sort((a, b) => a - b)
    if (!indices.length) return
    const sub = {
      input: clean(input),
      backtrack: clean(backtrack),
      lookahead: clean(lookahead),
      substitutions: indices.map(index => ({ index, single_lookup: singleLookup })),
    }
    const prev = this.plan.chain_rules[this.plan.chain_rules.length - 1]
    if (sameLookup && prev) {
      prev.more = [...(prev.more ?? []), sub]
      return
    }
    this.plan.chain_rules.push(sub)
    this.recordFeature(0, this.plan.chain_rules.length - 1)
  }

  /** Unconditional substitution expressed as context-free chained rules. */
  mapGlyphs(map: [number, number][]): void {
    const m = map.filter(([a, b]) => a !== b)
    if (!m.length) return
    this.chain([m.map(([a]) => a)], m.map(([a, b]) => ({ index: 0, from: a, to: b })))
  }

  /** Unconditional single substitution, applied as its own calt lookup. */
  single(map: [number, number][]): void {
    const m = map.filter(([a, b]) => a !== b)
    if (!m.length) return
    this.recordFeature(1, this.getSingleLookup(m))
  }

  reverse(input: number[], map: [number, number][], backtrack: number[][] = [], lookahead: number[][] = [], sameLookup = false): void {
    const clean = (lists: number[][]) => lists.map(l => [...new Set(l)].sort((a, b) => a - b))
    if (!input.length || [...backtrack, ...lookahead].some(l => l.length === 0)) return
    const sub = { input: [...new Set(input)].sort((a, b) => a - b), backtrack: clean(backtrack), lookahead: clean(lookahead), map }
    const prev = this.reverseRules[this.reverseRules.length - 1]
    const currentLookups = this.featureLookups.get(this.currentFeature)
    if (sameLookup && prev && currentLookups?.[currentLookups.length - 1]?.[0] === 2) {
      prev.more = [...(prev.more ?? []), sub]
      return
    }
    this.reverseRules.push(sub)
    this.recordFeature(2, this.reverseRules.length - 1)
  }

  addChainRule(label: string, boundary: WordRule['boundary'], inputCoverage: number[][], records: PairRecord[], boundaryGlyphs: number[]): void {
    if (!records.length) return
    const recordsByFrom = new Map<number, Set<number>>()
    for (const r of records) {
      const set = recordsByFrom.get(r.from) ?? new Set<number>()
      set.add(r.to)
      recordsByFrom.set(r.from, set)
    }
    const hasConflict = [...recordsByFrom.values()].some(set => set.size > 1)
    const substitutions: ChainRulePlan['substitutions'] = []
    if (!hasConflict) {
      const unique = new Map<number, number>()
      for (const r of records) unique.set(r.from, r.to)
      const singleIndex = this.getSingleLookup([...unique.entries()] as [number, number][])
      for (const r of records) substitutions.push({ index: r.index, single_lookup: singleIndex })
    }
    else {
      for (const r of records) {
        const singleIndex = this.getSingleLookup([[r.from, r.to]])
        substitutions.push({ index: r.index, single_lookup: singleIndex })
      }
    }
    const backtrack = boundary === 'left' || boundary === 'both' ? [boundaryGlyphs] : []
    const lookahead = boundary === 'right' || boundary === 'both' ? [boundaryGlyphs] : []
    if ((backtrack.length || lookahead.length) && !boundaryGlyphs.length) {
      throw new Error(`rule "${label}" needs boundary glyphs, but none were found in the base font`)
    }
    const chain: ChainRulePlan = {
      input: inputCoverage,
      backtrack,
      lookahead,
      substitutions,
    }
    this.plan.chain_rules.push(chain)
    this.recordFeature(0, this.plan.chain_rules.length - 1)
  }
}


/** Glyph ids for a character plus its single-codepoint lower/upper case forms. */
function caseGlyphs(ch: string, gid: number, cmap: Map<number, number>): number[] {
  const out = new Set<number>([gid])
  for (const variant of [ch.toLowerCase(), ch.toUpperCase()]) {
    const chars = Array.from(variant)
    if (chars.length !== 1) continue
    const cp = chars[0].codePointAt(0)
    if (cp === undefined) continue
    const g = cmap.get(cp)
    if (g !== undefined) out.add(g)
  }
  return [...out].sort((a, b) => a - b)
}

function computeBoundaryGlyphs(info: FontInfo): number[] {
  const wordGids = new Set<number>()
  const allGids = new Set<number>()
  const wordPattern = /^[\p{L}\p{N}_]$/u
  for (const [cp, gid] of info.cmap) {
    allGids.add(gid)
    if (wordPattern.test(String.fromCodePoint(cp))) wordGids.add(gid)
  }
  return [...allGids].filter(gid => !wordGids.has(gid)).sort((a, b) => a - b)
}

export function buildPlan(config: ResolvedConfig, info: FontInfo): PlanResult {
  const warnings: string[] = []
  const themeColors = createThemeContext(config.theme)
  const cmap = new Map<number, number>(info.cmap)
  const boundaryGlyphs = computeBoundaryGlyphs(info)
  const entries: RuleEntry[] = []
  const phrases: PhraseEntry[] = []
  const alternates: AlternateEntry[] = []
  const overlays: OverlayEntry[] = []
  const programs: ProgramEntry[] = []
  const structural: { rule: StructuralRule, priority: number, order: number, feature: FeatureTag }[] = []
  const ligatures: { rule: LigatureRule, priority: number, order: number, feature: FeatureTag }[] = []
  let order = 0
  const isStructural = (rule: Rule): rule is StructuralRule =>
    rule.type === 'span' || rule.type === 'prefix' || rule.type === 'number-group' || rule.type === 'metric' || rule.type === 'hex-color' || rule.type === 'version'

  const presets: Preset[] = config.presets ?? []
  for (const preset of presets) {
    const presetFeature = preset.feature === undefined
      ? undefined
      : normalizeFeatureTag(preset.feature, `preset "${preset.name}"`)
    for (const rule of preset.rules ?? []) {
      const feature = normalizeFeatureTag(rule.feature ?? presetFeature, `preset "${preset.name}" rule`)
      if (isStructural(rule)) {
        structural.push({ rule, priority: rule.priority ?? 0, order: order++, feature })
        continue
      }
      if (rule.type === 'ligature') {
        ligatures.push({ rule, priority: rule.priority ?? 0, order: order++, feature })
        continue
      }
      if (rule.type === 'phrase') {
        phrases.push({ rule, feature, priority: rule.priority ?? 0, order: order++, origin: 'preset' })
        continue
      }
      if (rule.type === 'alternate') {
        alternates.push({ rule, feature, priority: rule.priority ?? 0, order: order++, origin: 'preset' })
        continue
      }
      if (rule.type === 'overlay') {
        overlays.push({ rule, feature, priority: rule.priority ?? 0, order: order++, origin: 'preset' })
        continue
      }
      if (rule.type === 'program') {
        programs.push({ rule, feature, priority: rule.priority ?? 0, order: order++, origin: 'preset' })
        continue
      }
      entries.push({
        rule: rule as WordRule,
        feature,
        priority: (rule as WordRule).priority ?? 0,
        order: order++,
        origin: 'preset',
      })
    }
  }
  for (const rule of config.rules ?? []) {
    const feature = normalizeFeatureTag(rule.feature, 'user rule')
    if (isStructural(rule)) {
      structural.push({ rule, priority: (rule.priority ?? 0) + 1000, order: order++, feature })
      continue
    }
    if (rule.type === 'ligature') {
      ligatures.push({ rule, priority: (rule.priority ?? 0) + 1000, order: order++, feature })
      continue
    }
    if (rule.type === 'phrase') {
      phrases.push({ rule, feature, priority: (rule.priority ?? 0) + 1000, order: order++, origin: 'user' })
      continue
    }
    if (rule.type === 'alternate') {
      alternates.push({ rule, feature, priority: (rule.priority ?? 0) + 1000, order: order++, origin: 'user' })
      continue
    }
    if (rule.type === 'overlay') {
      overlays.push({ rule, feature, priority: (rule.priority ?? 0) + 1000, order: order++, origin: 'user' })
      continue
    }
    if (rule.type === 'program') {
      programs.push({ rule, feature, priority: (rule.priority ?? 0) + 1000, order: order++, origin: 'user' })
      continue
    }
    entries.push({
      rule: rule as WordRule,
      feature,
      priority: (rule as WordRule).priority ?? 0,
      order: order++,
      origin: 'user',
    })
  }

  const effectivePriority = (e: RuleEntry): number => e.priority + (e.origin === 'user' ? 1000 : 0)

  // Merge rules with the same feature and input glyph sequence.
  const merged = new Map<string, MergedEntry>()
  const sortedEntries = [...entries].sort((a, b) => {
    return effectivePriority(a) - effectivePriority(b) || a.order - b.order
  })

  for (const entry of sortedEntries) {
    const rule = entry.rule
    if (rule.type && rule.type !== 'word') {
      throw new Error(`unsupported rule type "${rule.type}" in this MVP`)
    }
    const label = rule.name ?? `"${rule.pattern}"`
    if (!rule.pattern) throw new Error(`rule ${label} has an empty pattern`)
    if (rule.replace !== undefined && Array.from(rule.replace).length !== Array.from(rule.pattern).length) {
      throw new Error(`rule ${label}: replace must have the same number of characters as pattern`)
    }
    if (rule.replace === rule.pattern && !styleHasContent(rule.style)) continue
    if (!rule.replace && !styleHasContent(rule.style)) continue

    const inputGids = codePointsWithGids(rule.pattern, cmap, `rule ${label}`)
    const caseInsensitive = rule.caseInsensitive === true
    const boundaryEdges = rule.boundaryEdges === true
    const lineStart = rule.lineStart === true
    const key = `${entry.feature}|${inputGids.join(',')}|ci:${caseInsensitive ? 1 : 0}|edge:${boundaryEdges ? 1 : 0}|ls:${lineStart ? 1 : 0}`
    let item = merged.get(key)
    if (!item) {
      item = {
        inputText: rule.pattern,
        inputGids,
        replaceText: rule.replace,
        style: rule.style,
        boundary: rule.boundary,
        caseInsensitive,
        boundaryEdges,
        lineStart,
        feature: entry.feature,
        priority: effectivePriority(entry),
        order: entry.order,
        names: [],
      }
      merged.set(key, item)
    }
    else {
      // later/higher priority merges per channel
      if (rule.replace !== undefined) item.replaceText = rule.replace
      if (rule.style) {
        item.style = {
          ...item.style,
          ...rule.style,
          underline: rule.style.underline !== undefined ? rule.style.underline : item.style?.underline,
        }
      }
      if (rule.boundary !== undefined) item.boundary = rule.boundary
      item.priority = Math.max(item.priority, effectivePriority(entry))
      item.order = Math.max(item.order, entry.order)
    }
    if (rule.name) item.names.push(rule.name)
    // validate colors early for useful errors
    resolveStyle(rule.style, themeColors)
  }

  const finalEntries = [...merged.values()].sort((a, b) => {
    const aLen = a.inputGids.length
    const bLen = b.inputGids.length
    return bLen - aLen || b.priority - a.priority || b.order - a.order
  })

  const builder = new PlanBuilder(info, info.glyph_count, themeColors)
  let ruleCount = 0
  const allGlyphs = [...new Set(info.cmap.map(([, gid]) => gid))].sort((a, b) => a - b)
  const wordSet = new Set(allGlyphs.filter(g => !boundaryGlyphs.includes(g)))
  const wordGlyphs = [...wordSet].sort((a, b) => a - b)
  const lineBreakGlyphs = [0x0A, 0x0D, 0x2028, 0x2029].map(cp => cmap.get(cp)).filter((g): g is number => g !== undefined)

  const features = [...new Set([
    ...finalEntries.map(item => item.feature),
    ...phrases.map(item => item.feature),
    ...alternates.map(item => item.feature),
    ...overlays.map(item => item.feature),
    ...programs.map(item => item.feature),
    ...structural.map(item => item.feature),
    ...ligatures.map(item => item.feature),
  ])].sort((a, b) => featureSortKey(a) - featureSortKey(b))

  for (const feature of features) {
    builder.setFeature(feature)
    const revertJobs: RevertJob[] = []

    for (const item of finalEntries.filter(entry => entry.feature === feature)) {
      const style = resolveStyle(item.style, themeColors)
      const replaceGids = item.replaceText !== undefined
        ? codePointsWithGids(item.replaceText, cmap, `rule ${item.names[0] ?? item.inputText} replace`)
        : item.inputGids

      const chars = Array.from(item.inputText)
      const coverage: number[][] = item.inputGids.map((gid, i) =>
        item.caseInsensitive ? caseGlyphs(chars[i], gid, cmap) : [gid],
      )

      const records: PairRecord[] = []
      for (let i = 0; i < item.inputGids.length; i++) {
        for (const from of coverage[i]) {
          // with replace: every case form becomes the replacement glyph as written
          // without replace: keep the typed glyph and only apply the style to it
          const target = item.replaceText !== undefined ? replaceGids[i] : from
          const to = style ? builder.getVariant(target, style) : target
          if (to !== from) records.push({ index: i, from, to })
        }
      }
      if (!records.length) continue
      const label = item.names[0] ?? `"${item.inputText}"`
      const guarded = item.lineStart || (item.boundaryEdges && !!item.boundary)
      if (!guarded) {
        builder.addChainRule(label, item.boundary, coverage, records, boundaryGlyphs)
      }
      else {
        // Match everywhere into private "pending" glyphs, then revert the ones
        // whose context disqualifies them. Unlike backtrack/lookahead coverage,
        // this also works at the absolute start/end of the text.
        const role = `pending:${ruleCount}`
        const pending = new Map<number, number>() // pending glyph -> styled glyph
        const typed = new Map<number, number>()
        const pendingRecords: PairRecord[] = []
        for (const r of records) {
          const base = builder.origin.get(r.to) ?? r.to
          const pend = builder.variant(base, style, role)
          pending.set(pend, r.to)
          typed.set(pend, r.from)
          pendingRecords.push({ index: r.index, from: r.from, to: pend })
        }
        builder.addChainRule(label, false, coverage, pendingRecords, boundaryGlyphs)
        revertJobs.push({ item, pending, typed, coverage })
      }
      ruleCount++
    }

    ruleCount += applyPhraseRules(
      builder,
      phrases.filter(item => item.feature === feature),
      revertJobs,
      { themeColors, cmap, boundaryGlyphs },
    )
    applyRevertJobs(builder, revertJobs, { boundaryGlyphs, wordGlyphs, lineBreakGlyphs, allGlyphs })
    ruleCount += applyAlternateRules(
      builder,
      alternates.filter(item => item.feature === feature),
      { themeColors, cmap, info },
    )
    ruleCount += applyOverlayRules(
      builder,
      overlays.filter(item => item.feature === feature),
      { themeColors, cmap, info, wordGlyphs },
    )
    ruleCount += applyProgramRules(
      builder,
      programs.filter(item => item.feature === feature),
      { themeColors, cmap, info },
    )
    ruleCount += applyStructuralRules(builder, structural.filter(item => item.feature === feature), { cmap, themeColors, warnings, boundaryGlyphs, wordGlyphs, lineBreakGlyphs, allGlyphs, info })
    ruleCount += applyLigatureRules(builder, ligatures.filter(item => item.feature === feature), { cmap, wordGlyphs, warnings })
  }

  if (builder.reverseRules.length) {
    builder.plan.reverse_rules = builder.reverseRules
  }
  builder.finalize()

  return { plan: builder.plan, warnings, ruleCount }
}

export function plannedGlyphSummary(plan: CompilePlan): string[] {
  return plan.new_glyphs.map((g, i) => `${i}: ${g.name} advance=${g.advance} contours=${g.contours.length}`)
}


interface RevertJob {
  item: Pick<MergedEntry, 'boundary' | 'lineStart'>
  /** pending glyph -> styled glyph to show when the match is valid */
  pending: Map<number, number>
  /** pending glyph -> typed glyph to restore when the match is invalid */
  typed: Map<number, number>
  /** typed glyph coverage per position */
  coverage: number[][]
}

interface GlyphSets {
  boundaryGlyphs: number[]
  wordGlyphs: number[]
  lineBreakGlyphs: number[]
  allGlyphs: number[]
}

/**
 * Resolve pending glyphs from boundaryEdges / lineStart word rules.
 * 1. Pending glyphs whose context disqualifies the match become "bad" glyphs.
 * 2. Bad spreads across the rest of the matched sequence (forward, then backward).
 * 3. Remaining pending glyphs become their styled glyphs, bad glyphs become the typed glyphs.
 * Unlike backtrack/lookahead coverage this also works at the absolute start/end of text.
 */
function applyRevertJobs(builder: PlanBuilder, jobs: RevertJob[], sets: GlyphSets): void {
  if (!jobs.length) return
  const finals: [number, number][] = []
  for (const job of jobs) {
    const { item, pending, typed, coverage } = job
    const len = coverage.length
    const checkLeft = item.lineStart || item.boundary === 'left' || item.boundary === 'both'
    const checkRight = !item.lineStart && (item.boundary === 'right' || item.boundary === 'both')
    const disallowedBefore = item.lineStart
      ? sets.allGlyphs.filter(g => !sets.lineBreakGlyphs.includes(g))
      : sets.wordGlyphs
    const byPos: number[][] = coverage.map(cov => [...pending.keys()].filter(p => cov.includes(typed.get(p)!)))
    const bad = new Map<number, number>()
    const badOf = (p: number) => {
      let b = bad.get(p)
      if (b === undefined) {
        const t = typed.get(p)!
        b = builder.variant(t, undefined, `bad:${p}`)
        bad.set(p, b)
      }
      return b
    }
    if (checkLeft && disallowedBefore.length && byPos[0].length) {
      builder.chain([byPos[0]], byPos[0].map(p => ({ index: 0, from: p, to: badOf(p) })), [disallowedBefore])
    }
    if (checkRight && sets.wordGlyphs.length && byPos[len - 1].length) {
      builder.chain([byPos[len - 1]], byPos[len - 1].map(p => ({ index: 0, from: p, to: badOf(p) })), [], [sets.wordGlyphs])
    }
    if (len > 1 && bad.size) {
      for (let i = 1; i < len; i++) {
        const prevBad = byPos[i - 1].map(badOf)
        builder.chain([byPos[i]], byPos[i].map(p => ({ index: 0, from: p, to: badOf(p) })), [prevBad])
      }
      for (let i = len - 2; i >= 0; i--) {
        const nextBad = byPos[i + 1].map(badOf)
        builder.chain([byPos[i]], byPos[i].map(p => ({ index: 0, from: p, to: badOf(p) })), [], [nextBad])
      }
    }
    for (const [p, styled] of pending) finals.push([p, styled])
    for (const [p, b] of bad) finals.push([b, typed.get(p)!])
  }
  builder.mapGlyphs(finals)
}

function applyLigatureRules(
  builder: PlanBuilder,
  items: { rule: LigatureRule, priority: number, order: number, feature: FeatureTag }[],
  ctx: { cmap: Map<number, number>, wordGlyphs: number[], warnings: string[] },
): number {
  if (!items.length) return 0
  const sorted = [...items].sort((a, b) => b.priority - a.priority || a.order - b.order)
  const seen = new Map<string, number>()
  let count = 0
  const seenInputs = new Set<string>()
  for (const item of sorted) {
    const rule = item.rule
    const label = rule.name ?? `ligature "${rule.pattern}"`
    if (!rule.pattern || !rule.replace) throw new Error(`rule ${label} needs pattern and replace`)
    if (rule.pattern === rule.replace) continue
    const inputGids = codePointsWithGids(rule.pattern, ctx.cmap, `rule ${label} pattern`)
    if (inputGids.length < 2) throw new Error(`rule ${label}: ligature pattern must have at least 2 characters`)
    const inputKey = inputGids.join(',')
    if (seenInputs.has(inputKey)) {
      const previous = seen.get(inputKey)
      const target = builder.getCompositeGlyph(rule.replace, ctx.cmap, `rule ${label} replace`)
      if (previous !== target) {
        throw new Error(`rule ${label}: duplicate ligature pattern "${rule.pattern}" with a different replacement`)
      }
      continue
    }
    seenInputs.add(inputKey)
    const target = builder.getCompositeGlyph(rule.replace, ctx.cmap, `rule ${label} replace`)
    seen.set(inputKey, target)

    if (rule.boundary !== false && ctx.wordGlyphs.length) {
      const inputCov = inputGids.map(gid => [gid])
      const first = inputGids[0]
      const last = inputGids[inputGids.length - 1]
      const badFirst = builder.variant(first, undefined, `ligbad:first:${count}`)
      const badLast = builder.variant(last, undefined, `ligbad:last:${count}`)
      builder.chain(inputCov, [{ index: 0, from: first, to: badFirst }], [ctx.wordGlyphs])
      builder.chain(inputCov, [{ index: inputGids.length - 1, from: last, to: badLast }], [], [ctx.wordGlyphs])
    }

    builder.addLigature(inputGids, target)
    count++
  }
  return count
}

function mergeTextStyle(base: TextStyle | undefined, next: TextStyle): TextStyle {
  return {
    ...base,
    ...next,
    underline: next.underline !== undefined ? next.underline : base?.underline,
    strike: next.strike !== undefined ? next.strike : base?.strike,
  }
}

function parseTransformLength(value: number | string | undefined, unitsPerEm: number, label: string): number {
  if (value === undefined) return 0
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number`)
    return value
  }
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))em$/.exec(value.trim())
  if (!match) throw new Error(`${label}: expected font units or an em value such as "0.25em"`)
  return Number(match[1]) * unitsPerEm
}

function transformToMatrix(transform: GlyphTransform | undefined, unitsPerEm: number): [number, number, number, number, number, number] | undefined {
  if (!transform) return undefined
  const sx = transform.scaleX ?? 1
  const sy = transform.scaleY ?? 1
  const radians = (transform.rotate ?? 0) * Math.PI / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  let a = cos * sx
  let b = sin * sx
  let c = -sin * sy
  let d = cos * sy
  const skew = Math.tan((transform.skewX ?? 0) * Math.PI / 180)
  a += skew * b
  c += skew * d
  const e = parseTransformLength(transform.translateX, unitsPerEm, 'transform.translateX')
  const f = parseTransformLength(transform.translateY, unitsPerEm, 'transform.translateY')
  if (a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0) return undefined
  return [a, b, c, d, e, f]
}

function applyPhraseRules(
  builder: PlanBuilder,
  items: PhraseEntry[],
  revertJobs: RevertJob[],
  ctx: { themeColors: ThemeContext, cmap: Map<number, number>, boundaryGlyphs: number[] },
): number {
  if (!items.length) return 0
  const sorted = [...items].sort((a, b) => {
    return Array.from(b.rule.pattern).length - Array.from(a.rule.pattern).length
      || b.priority - a.priority
      || a.order - b.order
  })
  let count = 0
  for (const item of sorted) {
    const rule = item.rule
    const label = rule.name ?? `phrase "${rule.pattern}"`
    if (!rule.pattern) throw new Error(`rule ${label} has an empty pattern`)
    const chars = Array.from(rule.pattern)
    const inputGids = codePointsWithGids(rule.pattern, ctx.cmap, `rule ${label}`)
    const styles: (TextStyle | undefined)[] = chars.map(() => rule.style)
    const masks: (number | undefined)[] = chars.map(() => undefined)

    for (const part of rule.parts ?? []) {
      if (!Number.isInteger(part.start) || !Number.isInteger(part.end) || part.start < 0 || part.end > chars.length || part.start >= part.end) {
        throw new Error(`rule ${label}: part range [${part.start}, ${part.end}) is outside pattern length ${chars.length}`)
      }
      let maskGid: number | undefined
      if (part.maskString !== undefined) {
        const maskChars = Array.from(part.maskString)
        if (maskChars.length !== 1) throw new Error(`rule ${label}: maskString must be a single character`)
        maskGid = ctx.cmap.get(maskChars[0]!.codePointAt(0)!)
        if (maskGid === undefined) {
          const cp = maskChars[0]!.codePointAt(0)!.toString(16).padStart(4, '0')
          throw new Error(`rule ${label}: base font has no glyph for mask character "${part.maskString}" (U+${cp.toUpperCase()})`)
        }
      }
      for (let index = part.start; index < part.end; index++) {
        if (part.style) styles[index] = mergeTextStyle(styles[index], part.style)
        if (maskGid !== undefined) masks[index] = maskGid
      }
    }
    if (rule.style) resolveStyle(rule.style, ctx.themeColors)
    for (const style of styles) if (style) resolveStyle(style, ctx.themeColors)
    const resolvedStyles: (ResolvedStyle | undefined)[] = styles.map(style =>
      style && styleHasContent(style) ? resolveStyle(style, ctx.themeColors) : undefined,
    )

    const coverage: number[][] = inputGids.map((gid, index) =>
      rule.caseInsensitive ? caseGlyphs(chars[index]!, gid, ctx.cmap) : [gid],
    )
    const guarded = rule.lineStart === true || (rule.boundaryEdges === true && !!rule.boundary)
    if (guarded) {
      const pending = new Map<number, number>()
      const typed = new Map<number, number>()
      const pendingRecords: PairRecord[] = []
      for (let index = 0; index < inputGids.length; index++) {
        const resolved = resolvedStyles[index]
        for (const from of coverage[index]!) {
          const target = masks[index] ?? from
          const role = `phrase-pending:${item.order}:${index}:${from}`
          const pend = builder.variant(target, resolved, role)
          const finalTo = resolved ? builder.variant(target, resolved) : target
          pending.set(pend, finalTo)
          typed.set(pend, from)
          if (pend !== from) pendingRecords.push({ index, from, to: pend })
        }
      }
      if (!pendingRecords.length) continue
      builder.addChainRule(label, false, coverage, pendingRecords, ctx.boundaryGlyphs)
      revertJobs.push({
        item: { boundary: rule.boundary, lineStart: rule.lineStart === true },
        pending,
        typed,
        coverage,
      })
      count++
    }
    else {
      const records: PairRecord[] = []
      for (let index = 0; index < inputGids.length; index++) {
        const resolved = resolvedStyles[index]
        for (const from of coverage[index]!) {
          const target = masks[index] ?? from
          const to = resolved ? builder.variant(target, resolved) : target
          if (from !== to) records.push({ index, from, to })
        }
      }
      if (!records.length) continue
      builder.addChainRule(label, rule.boundary, coverage, records, ctx.boundaryGlyphs)
      count++
    }
  }
  return count
}

function applyAlternateRules(
  builder: PlanBuilder,
  items: AlternateEntry[],
  ctx: { themeColors: ThemeContext, cmap: Map<number, number>, info: FontInfo },
): number {
  if (!items.length) return 0
  const sorted = [...items].sort((a, b) => b.priority - a.priority || a.order - b.order)
  let count = 0
  for (const item of sorted) {
    const rule = item.rule
    const label = rule.name ?? 'alternate'
    const fromChars = Array.from(rule.from ?? rule.source ?? '')
    const sourceChars = Array.from(rule.source ?? rule.from ?? '')
    if (!fromChars.length) throw new Error(`rule ${label}: alternate needs from or source`)
    if (fromChars.length !== sourceChars.length) {
      throw new Error(`rule ${label}: from and source must have the same number of characters`)
    }
    const matrix = transformToMatrix(rule.transform, ctx.info.units_per_em)
    const resolvedStyle = rule.style && styleHasContent(rule.style)
      ? resolveStyle(rule.style, ctx.themeColors)
      : undefined
    const mode = rule.advance ?? 'scaled'
    const scaleX = rule.transform?.scaleX ?? 1
    const pairs: [number, number][] = []
    for (let index = 0; index < fromChars.length; index++) {
      const fromChar = fromChars[index]!
      const sourceChar = sourceChars[index]!
      const fromCp = fromChar.codePointAt(0)!
      const sourceCp = sourceChar.codePointAt(0)!
      const fromGid = ctx.cmap.get(fromCp)
      if (fromGid === undefined) {
        throw new Error(`rule ${label}: base font lacks from character "${fromChar}" (U+${fromCp.toString(16).toUpperCase()})`)
      }
      const sourceGid = ctx.cmap.get(sourceCp)
      if (sourceGid === undefined) {
        throw new Error(`rule ${label}: base font lacks source character "${sourceChar}" (U+${sourceCp.toString(16).toUpperCase()})`)
      }
      const sourceAdvance = ctx.info.advances[sourceGid] ?? 0
      const advance = typeof mode === 'number'
        ? Math.round(mode)
        : mode === 'source'
          ? sourceAdvance
          : Math.round(sourceAdvance * scaleX)
      let alternate: number
      if (!matrix) {
        alternate = resolvedStyle
          ? builder.variant(sourceGid, resolvedStyle, `alt:${label}`, advance - sourceAdvance)
          : sourceGid
      }
      else {
        alternate = builder.getAlternateGlyph(sourceGid, matrix, resolvedStyle, advance, label)
      }
      if (alternate !== fromGid) pairs.push([fromGid, alternate])
    }
    if (!pairs.length) continue
    builder.single(pairs)
    count++
  }
  return count
}

function applyOverlayRules(
  builder: PlanBuilder,
  items: OverlayEntry[],
  ctx: { themeColors: ThemeContext, cmap: Map<number, number>, info: FontInfo, wordGlyphs: number[] },
): number {
  if (!items.length) return 0
  const sorted = [...items].sort((a, b) => b.priority - a.priority || a.order - b.order)
  let count = 0
  for (const item of sorted) {
    const rule = item.rule
    const label = rule.name ?? `overlay "${rule.pattern}"`
    if (!rule.pattern) throw new Error(`rule ${label} has an empty pattern`)
    if ((rule.includeText === false) && !(rule.layers?.length)) {
      throw new Error(`rule ${label}: overlay needs layers`)
    }
    const inputGids = codePointsWithGids(rule.pattern, ctx.cmap, `rule ${label}`)
    const textAdvance = inputGids.reduce((sum, gid) => sum + (ctx.info.advances[gid] ?? 0), 0)
    const advance = rule.advance === undefined
      ? textAdvance
      : Math.round(parseTransformLength(rule.advance, ctx.info.units_per_em, `rule ${label} advance`))
    const layers: [number, number][] = []
    if (rule.includeText !== false) {
      const textGid = builder.getCompositeGlyph(rule.pattern, ctx.cmap, `rule ${label} text`)
      layers.push([textGid, FOREGROUND])
    }
    for (const layer of rule.layers ?? []) {
      if (!layer.contours?.length) throw new Error(`rule ${label}: overlay layer needs contours`)
      const x = parseTransformLength(layer.x, ctx.info.units_per_em, `rule ${label} layer.x`)
      const y = parseTransformLength(layer.y, ctx.info.units_per_em, `rule ${label} layer.y`)
      const contours = layer.contours.map(contour => contour.map(([px, py]) => [px + x, py + y] as [number, number]))
      const minX = Math.min(...contours.flat().map(([px]) => px))
      const shapeGid = builder.addGlyph({
        name: `u.ov.s.${builder.nextOverlayId()}`,
        advance,
        lsb: Math.round(minX),
        contours,
      })
      const colorIndex = layer.color === undefined
        ? FOREGROUND
        : builder.ensureColor(resolveColor(layer.color, ctx.themeColors))
      layers.push([shapeGid, colorIndex])
    }
    if (!layers.length) throw new Error(`rule ${label}: overlay produced no layers`)
    const target = builder.addGlyph({
      name: `u.ov.${builder.nextOverlayId()}`,
      advance,
      lsb: 0,
      contours: [],
    })
    builder.plan.colr.push({ glyph: target, layers })

    if (inputGids.length === 1) {
      const from = inputGids[0]!
      if (rule.boundary === true && ctx.wordGlyphs.length) {
        const bad = builder.variant(from, undefined, `ovbad:${count}`)
        builder.chain([[from]], [{ index: 0, from, to: bad }], [ctx.wordGlyphs])
        builder.chain([[from]], [{ index: 0, from, to: bad }], [], [ctx.wordGlyphs])
      }
      builder.single([[from, target]])
    }
    else {
      if (rule.boundary !== false && ctx.wordGlyphs.length) {
        const first = inputGids[0]!
        const last = inputGids[inputGids.length - 1]!
        const badFirst = builder.variant(first, undefined, `ovbad:first:${count}`)
        const badLast = builder.variant(last, undefined, `ovbad:last:${count}`)
        const inputCov = inputGids.map(gid => [gid])
        builder.chain(inputCov, [{ index: 0, from: first, to: badFirst }], [ctx.wordGlyphs])
        builder.chain(inputCov, [{ index: inputGids.length - 1, from: last, to: badLast }], [], [ctx.wordGlyphs])
      }
      builder.addLigature(inputGids, target)
    }
    count++
  }
  return count
}

function applyProgramRules(
  builder: PlanBuilder,
  items: ProgramEntry[],
  ctx: { themeColors: ThemeContext, cmap: Map<number, number>, info: FontInfo },
): number {
  if (!items.length) return 0
  const sorted = [...items].sort((a, b) => b.priority - a.priority || a.order - b.order)
  let count = 0
  for (const item of sorted) {
    const rule = item.rule
    const label = rule.name ?? 'program'
    if (typeof rule.apply !== 'function') throw new Error(`rule ${label}: program.apply must be a function`)
    const styleOf = (style: TextStyle | undefined) => style ? resolveStyle(style, ctx.themeColors) : undefined
    const lookup = (text: string, where: string) => codePointsWithGids(text, ctx.cmap, where)
    const context: ProgramRuleContext = {
      info: ctx.info,
      cmap: ctx.cmap,
      glyph(char: string): number {
        const chars = Array.from(char)
        if (chars.length !== 1) throw new Error(`rule ${label}: glyph expects one character`)
        const gid = ctx.cmap.get(chars[0]!.codePointAt(0)!)
        if (gid === undefined) throw new Error(`rule ${label}: base font lacks glyph for "${char}"`)
        return gid
      },
      glyphs(text: string): number[] {
        return lookup(text, `rule ${label} text`)
      },
      composite(text: string): number {
        return builder.getCompositeGlyph(text, ctx.cmap, `rule ${label} composite`)
      },
      variant(glyph: number, style?: TextStyle, role = '', extraAdvance = 0): number {
        return builder.variant(glyph, styleOf(style), role, extraAdvance)
      },
      alternate(glyph: number, transform: GlyphTransform, style?: TextStyle, advance?: number, role = ''): number {
        const matrix = transformToMatrix(transform, ctx.info.units_per_em) ?? [1, 0, 0, 1, 0, 0]
        return builder.getAlternateGlyph(glyph, matrix, styleOf(style), advance ?? ctx.info.advances[glyph] ?? 0, role)
      },
      color(value: ColorValue): number {
        return builder.ensureColor(resolveColor(value, ctx.themeColors))
      },
      single(map: [number, number][]): void {
        builder.single(map)
      },
      singleLookup(map: [number, number][]): number {
        return builder.getSingleLookup(map)
      },
      chain(input, substitutions, backtrack = [], lookahead = [], sameLookup = false): void {
        builder.chain(input, substitutions, backtrack, lookahead, sameLookup)
      },
      chainLookup(input, substitutionIndices, singleLookup, backtrack = [], lookahead = [], sameLookup = false): void {
        builder.chainLookup(input, substitutionIndices, singleLookup, backtrack, lookahead, sameLookup)
      },
      ligature(input: number[], to: number): void {
        builder.addLigature(input, to)
      },
      reverse(input, map, backtrack = [], lookahead = []): void {
        builder.reverse(input, map, backtrack, lookahead)
      },
    }
    rule.apply(context)
    count++
  }
  return count
}

interface StructuralContext extends GlyphSets {
  cmap: Map<number, number>
  themeColors: ThemeContext
  warnings: string[]
  info: FontInfo
}

function charsToGlyphs(chars: Iterable<string>, cmap: Map<number, number>): number[] {
  const out = new Set<number>()
  for (const ch of chars) {
    const g = cmap.get(ch.codePointAt(0)!)
    if (g !== undefined) out.add(g)
  }
  return [...out].sort((a, b) => a - b)
}

const DEFAULT_TAIL = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-']

const METRIC_ALL_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

type KeycapRole = 'left' | 'middle' | 'right' | 'both' | 'none'

function prefixKeycapRoles(prefix: string): KeycapRole[] {
  const chars = Array.from(prefix)
  const roles: KeycapRole[] = chars.map(() => 'none')
  let start = 0
  while (start < chars.length) {
    if (chars[start] === '+') {
      start++
      continue
    }
    let end = start
    while (end < chars.length && chars[end] !== '+') end++
    const length = end - start
    if (length === 1) {
      roles[start] = 'both'
    }
    else {
      roles[start] = 'left'
      roles[end - 1] = 'right'
      for (let index = start + 1; index < end - 1; index++) roles[index] = 'middle'
    }
    start = end
  }
  return roles
}

function segmentContour(
  x0: number,
  x1: number,
  top: number,
  bottom: number,
  leftRadius: number,
  rightRadius: number,
  steps = 5,
): [number, number][] {
  const points: [number, number][] = []
  const corners: [number, number, number, number][] = [
    [x1 - rightRadius, top - rightRadius, rightRadius, 0],
    [x0 + leftRadius, top - leftRadius, leftRadius, 90],
    [x0 + leftRadius, bottom + leftRadius, leftRadius, 180],
    [x1 - rightRadius, bottom + rightRadius, rightRadius, 270],
  ]
  for (const [ox, oy, radius, startAngle] of corners) {
    if (radius <= 0) {
      points.push([Math.round(ox), Math.round(oy)])
      continue
    }
    for (let i = 0; i <= steps; i++) {
      const angle = (startAngle + (90 * i) / steps) * Math.PI / 180
      points.push([Math.round(ox + radius * Math.cos(angle)), Math.round(oy + radius * Math.sin(angle))])
    }
  }
  const deduped = points.filter((point, index) => {
    const prev = points[(index - 1 + points.length) % points.length]!
    return point[0] !== prev[0] || point[1] !== prev[1]
  })
  if (deduped.length > 2) {
    const first = deduped[0]!
    const last = deduped[deduped.length - 1]!
    if (first[0] === last[0] && first[1] === last[1]) deduped.pop()
  }
  return deduped
}


/** Coverage patterns for values <= bound with a fixed number of digits. */
function metricLePatterns(bound: number, digitCount: number): number[][][] {
  if (bound < 0) return []
  const max = 10 ** digitCount - 1
  if (bound >= max) {
    return [Array.from({ length: digitCount }, () => [...METRIC_ALL_DIGITS])]
  }
  const boundDigits = [...String(Math.floor(bound)).padStart(digitCount, '0')].map(ch => Number(ch))
  const patterns: number[][][] = []
  for (let pos = 0; pos < digitCount; pos++) {
    const digit = boundDigits[pos]
    if (digit <= 0) continue
    const pattern: number[][] = []
    for (let i = 0; i < digitCount; i++) {
      if (i < pos) pattern.push([boundDigits[i]])
      else if (i === pos) pattern.push(Array.from({ length: digit }, (_, index) => index))
      else pattern.push([...METRIC_ALL_DIGITS])
    }
    patterns.push(pattern)
  }
  patterns.push(boundDigits.map(digit => [digit]))
  return patterns
}

function applyStructuralRules(
  builder: PlanBuilder,
  structural: { rule: StructuralRule, priority: number, order: number }[],
  ctx: StructuralContext,
): number {
  if (!structural.length) return 0
  const { cmap } = ctx
  let count = 0
  const sorted = [...structural].sort((a, b) => b.priority - a.priority || a.order - b.order)

  // ---- hex color swatches (before prefixes so #FF4F00 is not claimed as a tag) ----
  let hexSerial = 0
  for (const { rule } of sorted) {
    if (rule.type !== 'hex-color') continue
    count++
    const hexRule = rule as HexColorRule
    const label = hexRule.name ?? 'hex-color'
    const hashGid = cmap.get(0x23)
    if (hashGid === undefined) {
      ctx.warnings.push(`${label}: base font lacks "#"`)
      continue
    }
    const levelCount = Math.max(2, Math.min(16, Math.floor(hexRule.levels ?? 8)))
    const valueGlyphs: number[][] = Array.from({ length: 16 }, (_, value) => {
      const glyphs = new Set<number>()
      for (const ch of [value.toString(16), value.toString(16).toUpperCase()]) {
        const gid = cmap.get(ch.codePointAt(0)!)
        if (gid !== undefined) glyphs.add(gid)
      }
      return [...glyphs].sort((a, b) => a - b)
    })
    const hexAny = [...new Set(valueGlyphs.flat())].sort((a, b) => a - b)
    if (!hexAny.length) {
      ctx.warnings.push(`${label}: base font lacks hex digit glyphs`)
      continue
    }
    const bucketSets: Set<number>[] = Array.from({ length: levelCount }, () => new Set())
    for (let value = 0; value < 16; value++) {
      const bucket = Math.round(value * (levelCount - 1) / 15)
      for (const gid of valueGlyphs[value]!) bucketSets[bucket]!.add(gid)
    }
    const buckets = bucketSets.map(set => [...set].sort((a, b) => a - b))
    const dotCandidates = [hexRule.dot, '●', '•', '○'].filter((value): value is string => Boolean(value))
    let dotGid: number | undefined
    for (const candidate of dotCandidates) {
      const chars = Array.from(candidate)
      if (chars.length !== 1) continue
      const gid = cmap.get(chars[0]!.codePointAt(0)!)
      if (gid !== undefined) {
        dotGid = gid
        break
      }
    }
    if (dotGid === undefined) {
      ctx.warnings.push(`${label}: base font lacks a unicode dot glyph`)
      continue
    }
    const dotAdvance = ctx.info.advances[dotGid] ?? ctx.info.advances[hashGid] ?? Math.round(ctx.info.units_per_em * 0.4)
    const ruleId = hexSerial++
    const swatches = new Map<string, number>()
    let hasRule = false
    const swatchFor = (r: number, g: number, b: number): number | undefined => {
      if (!buckets[r]?.length || !buckets[g]?.length || !buckets[b]?.length) return undefined
      const key = `${r}:${g}:${b}`
      const cached = swatches.get(key)
      if (cached !== undefined) return cached
      const channel = (index: number) => Math.round(index * 255 / (levelCount - 1))
      const hex = `#${[channel(r), channel(g), channel(b)].map(value => value.toString(16).padStart(2, '0')).join('')}`
      const color = resolveColor(hex, ctx.themeColors)
      const swatchGid = builder.addGlyph({
        name: `u.hx.${ruleId}.${r}${g}${b}`,
        advance: dotAdvance,
        lsb: 0,
        contours: [],
        origin: dotGid,
      })
      builder.plan.colr.push({ glyph: swatchGid, layers: [[dotGid, builder.ensureColor(color)]] })
      swatches.set(key, swatchGid)
      return swatchGid
    }
    const addCombo = (r: number, g: number, b: number, short: boolean) => {
      const swatch = swatchFor(r, g, b)
      if (swatch === undefined) return
      const lookup = builder.getSingleLookup([[hashGid, swatch]])
      const lookahead = short
        ? [buckets[r]!, buckets[g]!, buckets[b]!]
        : [buckets[r]!, hexAny, buckets[g]!, hexAny, buckets[b]!, hexAny]
      builder.chainLookup([[hashGid]], [0], lookup, [], lookahead, hasRule)
      hasRule = true
    }
    for (let r = 0; r < levelCount; r++) {
      for (let g = 0; g < levelCount; g++) {
        for (let b = 0; b < levelCount; b++) addCombo(r, g, b, false)
      }
    }
    if (hexRule.short) {
      for (let r = 0; r < levelCount; r++) {
        for (let g = 0; g < levelCount; g++) {
          for (let b = 0; b < levelCount; b++) addCombo(r, g, b, true)
        }
      }
    }
  }

  // ---- versions (taze-style major/minor/patch colors) ----
  let versionSerial = 0
  for (const { rule } of sorted) {
    if (rule.type !== 'version') continue
    count++
    const versionRule = rule as VersionRule
    const label = versionRule.name ?? 'version'
    const digitGids = METRIC_ALL_DIGITS.map(value => cmap.get(48 + value)).filter((gid): gid is number => gid !== undefined)
    if (digitGids.length < 10) {
      ctx.warnings.push(`${label}: base font lacks digit glyphs`)
      continue
    }
    const dotGid = cmap.get(46)
    const prefixChars = (versionRule.prefixes ?? ['v']).join('')
    const prefixGids = charsToGlyphs(Array.from(prefixChars), cmap)
    if (dotGid === undefined || !prefixGids.length) {
      ctx.warnings.push(`${label}: base font lacks version prefix or dot glyphs`)
      continue
    }
    const prefixStyle: ResolvedStyle = { color: resolveColor(versionRule.prefixColor ?? { light: '#77767a', dark: '#8a898d' }, ctx.themeColors) }
    const majorStyle: ResolvedStyle = { color: resolveColor(versionRule.majorColor ?? { light: '#c81e3a', dark: '#ff7b8a' }, ctx.themeColors) }
    const minorStyle: ResolvedStyle = { color: resolveColor(versionRule.minorColor ?? { light: '#0e7490', dark: '#5eead4' }, ctx.themeColors) }
    const patchStyle: ResolvedStyle = { color: resolveColor(versionRule.patchColor ?? { light: '#2a7a3c', dark: '#73c07f' }, ctx.themeColors) }
    const dotStyle: ResolvedStyle = { color: resolveColor(versionRule.dotColor ?? { light: '#77767a', dark: '#8a898d' }, ctx.themeColors) }
    const id = versionSerial++
    const role = (part: string) => `version:${id}:${part}`
    const validByPrefix = new Map<number, number>()
    for (const gid of prefixGids) {
      validByPrefix.set(gid, builder.variant(gid, prefixStyle, role('prefix')))
    }
    const majorByDigit = new Map<number, number>()
    const minorByDigit = new Map<number, number>()
    const patchByDigit = new Map<number, number>()
    for (const gid of digitGids) {
      majorByDigit.set(gid, builder.variant(gid, majorStyle, role('major')))
      minorByDigit.set(gid, builder.variant(gid, minorStyle, role('minor')))
      patchByDigit.set(gid, builder.variant(gid, patchStyle, role('patch')))
    }
    const dot1 = builder.variant(dotGid, dotStyle, role('dot1'))
    const dot2 = builder.variant(dotGid, dotStyle, role('dot2'))
    const validGids = [...validByPrefix.values()]
    const majorGids = [...majorByDigit.values()]
    const minorGids = [...minorByDigit.values()]
    const patchGids = [...patchByDigit.values()]
    // v + following digit becomes a valid prefix state
    builder.chain(
      [prefixGids],
      prefixGids.map(gid => ({ index: 0, from: gid, to: validByPrefix.get(gid)! })),
      [],
      [digitGids],
    )
    // revert the prefix when it follows a word glyph, e.g. rev2
    builder.chain(
      [validGids],
      validGids.map(gid => {
        const original = [...validByPrefix.entries()].find(([, value]) => value === gid)![0]
        return { index: 0, from: gid, to: original }
      }),
      [ctx.wordGlyphs],
    )
    // major digits after valid prefix, then propagate through adjacent digits
    builder.chain(
      [digitGids],
      digitGids.map(gid => ({ index: 0, from: gid, to: majorByDigit.get(gid)! })),
      [[...validGids, ...majorGids]],
    )
    // first dot -> minor state
    builder.chain(
      [[dotGid]],
      [{ index: 0, from: dotGid, to: dot1 }],
      [majorGids],
    )
    // minor digits after dot1, then propagate through adjacent digits
    builder.chain(
      [digitGids],
      digitGids.map(gid => ({ index: 0, from: gid, to: minorByDigit.get(gid)! })),
      [[dot1, ...minorGids]],
    )
    // second dot -> patch state
    builder.chain(
      [[dotGid]],
      [{ index: 0, from: dotGid, to: dot2 }],
      [minorGids],
    )
    // patch digits after dot2, then propagate through adjacent digits
    builder.chain(
      [digitGids],
      digitGids.map(gid => ({ index: 0, from: gid, to: patchByDigit.get(gid)! })),
      [[dot2, ...patchGids]],
    )
  }

  // ---- spans and prefixes, longer openers first ----
  type Open = { kind: 'span' | 'prefix', rule: SpanRule | PrefixRule, openLen: number, priority: number, order: number }
  const opens: Open[] = []
  for (const { rule, priority, order } of sorted) {
    if (rule.type === 'span') opens.push({ kind: 'span', rule, openLen: Array.from(rule.start).length, priority, order })
    if (rule.type === 'prefix') opens.push({ kind: 'prefix', rule, openLen: Array.from(rule.prefix).length, priority, order })
  }
  opens.sort((a, b) => b.openLen - a.openLen || b.priority - a.priority || a.order - b.order)

  let serial = 0
  for (const open of opens) {
    count++
    const id = serial++
    if (open.kind === 'span') {
      const rule = open.rule as SpanRule
      const label = rule.name ?? `span "${rule.start}…${rule.end}"`
      if (!rule.start || !rule.end) throw new Error(`rule ${label}: span start and end must not be empty`)
      const startGids = codePointsWithGids(rule.start, cmap, `rule ${label} start`)
      const endGids = codePointsWithGids(rule.end, cmap, `rule ${label} end`)
      const inner = resolveStyle(rule.style, ctx.themeColors)
      const delim = rule.delimiterStyle ? resolveStyle(rule.delimiterStyle, ctx.themeColors) : inner
      const spanLabel = rule.name ?? `span "${rule.start}…${rule.end}"`
      const contentGlyphs = rule.content ? charsToGlyphs(Array.from(rule.content), cmap) : ctx.allGlyphs
      if (!rule.content && ctx.allGlyphs.length > 512) {
        ctx.warnings.push(`span rule ${spanLabel} has no content whitelist; generating carrier glyphs for all ${ctx.allGlyphs.length} mapped glyphs`)
      }
      if (!contentGlyphs.length) continue
      const carrier = (g: number) => builder.variant(g, inner, `carry:${id}`)
      const closed = (g: number) => builder.variant(g, delim, `close:${id}`)
      const lastStart = startGids.length - 1
      if (rule.start === rule.end && startGids.length === 1) {
        // Same delimiter opens and closes (e.g. inline code). Every delimiter
        // becomes a neutral tick first. In one left-to-right lookup a tick after
        // span content closes, any other tick opens, and content after an open
        // tick or span content joins the span. Later lookups cannot reopen it.
        const d = startGids[0]
        const tick = builder.variant(d, delim, `tick:${id}`)
        const openTick = builder.variant(d, delim, `carry:${id}`)
        const body = contentGlyphs.filter(g => g !== d)
        builder.mapGlyphs([[d, tick]])
        const inside = [openTick, ...body.map(carrier)]
        builder.chain([[tick]], [{ index: 0, from: tick, to: closed(d) }], [inside])
        builder.chain([[tick]], [{ index: 0, from: tick, to: openTick }], [], [], true)
        if (body.length) {
          builder.chain([body], body.map(g => ({ index: 0, from: g, to: carrier(g) })), [inside], [], true)
        }
        continue
      }
      const openerCarry = builder.variant(startGids[lastStart], delim, `carry:${id}`)
      builder.chain(
        startGids.map(g => [g]),
        startGids.map((g, i) => ({ index: i, from: g, to: i === lastStart ? openerCarry : closed(g) })),
      )
      const carrierList = [openerCarry, ...contentGlyphs.map(carrier)]
      builder.chain(endGids.map(g => [g]), endGids.map((g, i) => ({ index: i, from: g, to: closed(g) })), [carrierList])
      builder.chain([contentGlyphs], contentGlyphs.map(g => ({ index: 0, from: g, to: carrier(g) })), [carrierList], [], true)
    }
    else {
      const rule = open.rule as PrefixRule
      const label = rule.name ?? `prefix "${rule.prefix}"`
      if (!rule.prefix) throw new Error(`rule ${label}: prefix must not be empty`)
      const preGids = codePointsWithGids(rule.prefix, cmap, `rule ${label} prefix`)
      const tailGlyphs = rule.tail === true
        ? ctx.allGlyphs.filter(gid => !ctx.lineBreakGlyphs.includes(gid))
        : charsToGlyphs(rule.tail ? Array.from(rule.tail) : DEFAULT_TAIL, cmap)
      const tailStartGlyphs = rule.tailStart ? charsToGlyphs(Array.from(rule.tailStart), cmap) : tailGlyphs
      if (!tailGlyphs.length || !tailStartGlyphs.length) continue
      const style = resolveStyle(rule.style, ctx.themeColors)
      const pstyle = rule.prefixStyle ? resolveStyle(rule.prefixStyle, ctx.themeColors) : style
      const requireTail = rule.requireTail !== false
      let maskGid: number | undefined
      if (rule.maskString) {
        const maskChars = Array.from(rule.maskString)
        if (maskChars.length !== 1) throw new Error(`rule ${label}: maskString must be a single character`)
        maskGid = cmap.get(maskChars[0].codePointAt(0)!)
        if (maskGid === undefined) {
          const cp = maskChars[0].codePointAt(0)!.toString(16).padStart(4, '0')
          throw new Error(`rule ${label}: base font has no glyph for mask character "${rule.maskString}" (U+${cp.toUpperCase()})`)
        }
      }
      const keycapSetting = rule.keycap
      const useKeycap = Boolean(keycapSetting) && maskGid === undefined
      let keycapBgIndex = 0
      let keycapBorderIndex = 0
      if (useKeycap) {
        const keycap = typeof keycapSetting === 'object' ? keycapSetting : {}
        const bg = resolveColor(keycap.background ?? { light: '#cfccc3', dark: '#32312d' }, ctx.themeColors)
        const border = resolveColor(keycap.border ?? { light: '#8b8a85', dark: '#787670' }, ctx.themeColors)
        keycapBgIndex = builder.ensureColor(bg)
        keycapBorderIndex = builder.ensureColor(border)
      }
      const prefixRoles = useKeycap ? prefixKeycapRoles(rule.prefix) : preGids.map(() => 'none' as KeycapRole)
      const keycapPad = Math.max(2, Math.round(ctx.info.units_per_em * 0.075))
      const keycapExtraAdvance = (role: KeycapRole) =>
        role === 'right' || role === 'both' || role === 'none' ? keycapPad * 2 : 0
      const pendOf: number[] = []
      const shownOf: number[] = []
      for (let index = 0; index < preGids.length; index++) {
        const roleSuffix = useKeycap ? `:${prefixRoles[index]}` : ''
        const prefixExtra = useKeycap ? keycapExtraAdvance(prefixRoles[index]!) : 0
        const pending = builder.variant(preGids[index]!, pstyle, `pend:${id}${roleSuffix}`, prefixExtra)
        if (useKeycap) builder.decorateKeycap(pending, preGids[index]!, prefixRoles[index]!, keycapBgIndex, keycapBorderIndex)
        pendOf.push(pending)
        const shownVariant = builder.variant(preGids[index]!, pstyle, `pshown:${id}${roleSuffix}`, prefixExtra)
        if (useKeycap) builder.decorateKeycap(shownVariant, preGids[index]!, prefixRoles[index]!, keycapBgIndex, keycapBorderIndex)
        shownOf.push(shownVariant)
      }
      const last = preGids.length - 1
      builder.chain(preGids.map(g => [g]), preGids.map((g, index) => ({ index, from: g, to: pendOf[index]! })))
      const pendLast = pendOf[last]!

      const guardFinals: [number, number][] = []
      if (rule.lineStart) {
        const disallowed = ctx.allGlyphs.filter(g => !ctx.lineBreakGlyphs.includes(g))
        if (disallowed.length) {
          const badPendMap = new Map<number, number>()
          const badPendAt = (index: number) => {
            const pending = pendOf[index]!
            let b = badPendMap.get(pending)
            if (b === undefined) {
              const orig = builder.origin.get(pending) ?? preGids[index]!
              b = builder.variant(orig, undefined, `badpend:${id}:${index}`)
              badPendMap.set(pending, b)
              guardFinals.push([b, orig])
            }
            return b
          }
          builder.chain([[pendOf[0]!]], [{ index: 0, from: pendOf[0]!, to: badPendAt(0) }], [disallowed])
          for (let index = 1; index <= last; index++) {
            builder.chain(
              [[pendOf[index]!]],
              [{ index: 0, from: pendOf[index]!, to: badPendAt(index) }],
              [[badPendAt(index - 1)]],
            )
          }
        }
      }

      const tailCarrierSet: number[] = []
      if (useKeycap) {
        const tailStartSet = [...new Set([...tailStartGlyphs, ...tailGlyphs])]
        const startBoth = new Map<number, number>()
        const startLeft = new Map<number, number>()
        const restRight = new Map<number, number>()
        const restMiddle = new Map<number, number>()
        const keycapRole = (phase: string, role: KeycapRole) => `kc:${phase}:${role}:${keycapBgIndex}:${keycapBorderIndex}`
        for (const g of tailStartSet) {
          const a = builder.variant(g, style, keycapRole('start', 'both'), keycapPad * 2)
          builder.decorateKeycap(a, g, 'both', keycapBgIndex, keycapBorderIndex)
          startBoth.set(g, a)
          const b = builder.variant(g, style, keycapRole('start', 'left'), 0)
          builder.decorateKeycap(b, g, 'left', keycapBgIndex, keycapBorderIndex)
          startLeft.set(g, b)
        }
        for (const g of tailGlyphs) {
          const c = builder.variant(g, style, keycapRole('rest', 'right'), keycapPad * 2)
          builder.decorateKeycap(c, g, 'right', keycapBgIndex, keycapBorderIndex)
          restRight.set(g, c)
          const d = builder.variant(g, style, keycapRole('rest', 'middle'), 0)
          builder.decorateKeycap(d, g, 'middle', keycapBgIndex, keycapBorderIndex)
          restMiddle.set(g, d)
        }
        builder.chain(
          [tailStartGlyphs],
          tailStartGlyphs.map(g => ({ index: 0, from: g, to: startBoth.get(g)! })),
          [[pendLast]],
        )
        const restRights = [...restRight.values()]
        const propagationBacktrack = [...new Set([...startBoth.values(), ...restRights])]
        builder.chain(
          [tailGlyphs],
          tailGlyphs.map(g => ({ index: 0, from: g, to: restRight.get(g)! })),
          [propagationBacktrack],
        )
        const startPairs = tailStartSet.map(g => [startBoth.get(g)!, startLeft.get(g)!] as [number, number])
        if (startPairs.length && restRights.length) {
          builder.chain(
            [startPairs.map(([from]) => from)],
            startPairs.map(([from, to]) => ({ index: 0, from, to })),
            [],
            [restRights],
          )
        }
        const restPairs = tailGlyphs.map(g => [restRight.get(g)!, restMiddle.get(g)!] as [number, number])
        if (restPairs.length && restRights.length) {
          builder.chain(
            [restPairs.map(([from]) => from)],
            restPairs.map(([from, to]) => ({ index: 0, from, to })),
            [],
            [restRights],
          )
        }
        tailCarrierSet.push(
          ...new Set([
            ...startPairs.map(([from]) => from),
            ...startPairs.map(([, to]) => to),
            ...restPairs.map(([from]) => from),
            ...restPairs.map(([, to]) => to),
          ]),
        )
      }
      else {
        const carry = (g: number) => {
          if (maskGid === undefined) return builder.variant(g, style, `carry:${id}`)
          // Uniform mask advance keeps masked blocks evenly spaced and hides glyph widths.
          return builder.variant(maskGid, style, `carry:${id}`, 0, g, maskGid)
        }
        builder.chain(
          [tailStartGlyphs],
          tailStartGlyphs.map(g => ({ index: 0, from: g, to: carry(g) })),
          [[pendLast]],
        )
        const tailCarriers = tailGlyphs.map(carry)
        builder.chain([tailGlyphs], tailGlyphs.map(g => ({ index: 0, from: g, to: carry(g) })), [tailCarriers])
        tailCarrierSet.push(...tailCarriers)
      }
      // pending prefix end followed by a tail carrier becomes a shown prefix glyph
      builder.chain([[pendLast]], [{ index: 0, from: pendLast, to: shownOf[last]! }], [], [tailCarrierSet])
      // earlier pending prefix glyphs become shown when followed by a shown prefix glyph (right to left)
      if (preGids.length > 1) {
        // left-to-right lookups cannot see substitutions to their right within one
        // lookup, so walk the prefix backwards with one lookup per position
        for (let index = last - 1; index >= 0; index--) {
          const nextShown = index + 1 === last ? [shownOf[last]!] : [shownOf[index + 1]!]
          builder.chain([[pendOf[index]!]], [{ index: 0, from: pendOf[index]!, to: shownOf[index]! }], [], [nextShown])
        }
      }

      const tokenGlyphs = [...shownOf, ...tailCarrierSet]
      const badMap = new Map<number, number>()
      if (rule.boundary === 'left' && ctx.wordGlyphs.length) {
        const bad = (g: number) => {
          let b = badMap.get(g)
          if (b === undefined) {
            const orig = builder.origin.get(g) ?? g
            b = builder.variant(orig, undefined, `bad:${orig}`)
            badMap.set(g, b)
          }
          return b
        }
        const first = shownOf[0]!
        builder.chain([[first]], [{ index: 0, from: first, to: bad(first) }], [ctx.wordGlyphs])
        const badGlyphs = [...new Set(tokenGlyphs.map(bad))]
        builder.chain([tokenGlyphs], tokenGlyphs.map(g => ({ index: 0, from: g, to: bad(g) })), [badGlyphs])
      }

      const finals: [number, number][] = []
      for (let index = 0; index < preGids.length; index++) {
        finals.push([pendOf[index]!, requireTail ? preGids[index]! : shownOf[index]!])
      }
      for (const [g, b] of badMap) finals.push([b, builder.origin.get(g) ?? g])
      for (const [g, b] of guardFinals) finals.push([g, b])
      builder.mapGlyphs(finals)
    }
  }

  // ---- numeric metrics (before number grouping so a number with a unit belongs to its metric) ----
  let metricSerial = 0
  for (const { rule } of sorted) {
    if (rule.type !== 'metric') continue
    count++
    const metricRule = rule as MetricRule
    const label = metricRule.name ?? 'metric'
    const digits = METRIC_ALL_DIGITS.map(value => cmap.get(48 + value)).filter((gid): gid is number => gid !== undefined)
    if (digits.length < 10) {
      ctx.warnings.push(`${label}: base font lacks digit glyphs`)
      continue
    }
    const dotGid = cmap.get(46)
    const maxDigits = Math.max(1, Math.floor(metricRule.maxDigits ?? 5))
    const maxFraction = Math.max(0, Math.floor(metricRule.maxFractionDigits ?? 2))
    const colorUnit = metricRule.colorUnit !== false
    const ruleId = metricSerial++
    for (let groupIndex = 0; groupIndex < metricRule.metrics.length; groupIndex++) {
      const group = metricRule.metrics[groupIndex]!
      const unitGids: number[] = []
      let unitOk = true
      for (const ch of Array.from(group.unit)) {
        const gid = cmap.get(ch.codePointAt(0)!)
        if (gid === undefined) {
          ctx.warnings.push(`${label}: base font lacks glyph for unit "${group.unit}"`)
          unitOk = false
          break
        }
        unitGids.push(gid)
      }
      if (!unitOk) continue
      const finiteStops: { upTo: number; color: ResolvedRgba }[] = []
      let unbounded: ResolvedRgba | undefined
      for (const threshold of group.thresholds) {
        const color = resolveColor(threshold.color, ctx.themeColors)
        if (threshold.upTo === undefined) {
          if (unbounded) throw new Error(`${label}: unit "${group.unit}" has more than one unbounded threshold`)
          unbounded = color
        }
        else if (Number.isFinite(threshold.upTo)) {
          finiteStops.push({ upTo: threshold.upTo, color })
        }
        else {
          throw new Error(`${label}: unit "${group.unit}" threshold must be finite or omitted`)
        }
      }
      finiteStops.sort((a, b) => a.upTo - b.upTo)
      const tiers = new Map<string, { lookup: number; unitColored: boolean; dotColored: boolean }>()
      const ensureTier = (key: string, style: ResolvedStyle | undefined, colorUnitForTier: boolean) => {
        const cacheKey = `${key}:${colorUnitForTier ? 1 : 0}`
        const existing = tiers.get(cacheKey)
        if (existing) return existing
        const role = `metric:${ruleId}:${groupIndex}:${key}`
        const pairs: [number, number][] = []
        for (let value = 0; value < 10; value++) {
          const source = digits[value]!
          const variantGid = builder.variant(source, style, role)
          if (variantGid !== source) pairs.push([source, variantGid])
        }
        if (colorUnitForTier && style) {
          for (const unitGid of unitGids) {
            const variantGid = builder.variant(unitGid, style, role)
            if (variantGid !== unitGid) pairs.push([unitGid, variantGid])
          }
        }
        const dotColored = Boolean(style) && dotGid !== undefined
        if (dotColored) {
          const variantGid = builder.variant(dotGid!, style, role)
          if (variantGid !== dotGid) pairs.push([dotGid!, variantGid])
        }
        if (!pairs.length) {
          const entry = { lookup: -1, unitColored: false, dotColored: false }
          tiers.set(cacheKey, entry)
          return entry
        }
        const entry = { lookup: builder.getSingleLookup(pairs), unitColored: colorUnitForTier && !!style, dotColored }
        tiers.set(cacheKey, entry)
        return entry
      }
      const shapes: { integer: number; fraction: number; digits: number }[] = []
      const fractionLimit = dotGid === undefined ? 0 : maxFraction
      for (let fraction = 1; fraction <= fractionLimit; fraction++) {
        for (let integer = 1; integer <= maxDigits; integer++) {
          shapes.push({ integer, fraction, digits: integer + fraction })
        }
      }
      shapes.sort((a, b) => b.digits - a.digits || b.fraction - a.fraction || b.integer - a.integer)
      for (let integer = maxDigits; integer >= 1; integer--) {
        shapes.push({ integer, fraction: 0, digits: integer })
      }
      if (fractionLimit > 0 && maxFraction > fractionLimit) {
        ctx.warnings.push(`${label}: base font lacks "."; decimal metric values are not handled`)
      }
      for (const shape of shapes) {
        let hasRule = false
        const addPattern = (tierKey: string, style: ResolvedStyle | undefined, pattern: number[][], colorUnitForTier: boolean) => {
          const entry = ensureTier(tierKey, style, colorUnitForTier)
          if (entry.lookup < 0) return
          const coverage: number[][] = []
          const indices: number[] = []
          for (let pos = 0; pos < shape.integer; pos++) {
            coverage.push(pattern[pos]!.map(value => digits[value]!))
            indices.push(coverage.length - 1)
          }
          if (shape.fraction > 0) {
            coverage.push([dotGid!])
            if (entry.dotColored) indices.push(coverage.length - 1)
          }
          for (let pos = shape.integer; pos < shape.digits; pos++) {
            coverage.push(pattern[pos]!.map(value => digits[value]!))
            indices.push(coverage.length - 1)
          }
          const unitStart = coverage.length
          for (const unitGid of unitGids) coverage.push([unitGid])
          if (entry.unitColored) {
            for (let unitIndex = 0; unitIndex < unitGids.length; unitIndex++) {
              indices.push(unitStart + unitIndex)
            }
          }
          builder.chainLookup(coverage, indices, entry.lookup, [], [], hasRule)
          hasRule = true
        }
        for (let stopIndex = 0; stopIndex < finiteStops.length; stopIndex++) {
          const stop = finiteStops[stopIndex]!
          const bound = Math.floor(stop.upTo * 10 ** shape.fraction + 1e-9)
          const patterns = metricLePatterns(bound, shape.digits)
          for (const pattern of patterns) {
            addPattern(`t${stopIndex}:${stop.color.key}`, { color: stop.color }, pattern, colorUnit)
          }
        }
        const allPattern = Array.from({ length: shape.digits }, () => [...METRIC_ALL_DIGITS])
        if (unbounded) {
          addPattern(`u:${unbounded.key}`, { color: unbounded }, allPattern, colorUnit)
        }
        else {
          addPattern('neutral', undefined, allPattern, false)
        }
      }
    }
  }

  // ---- number grouping (after spans/prefixes so styled digits keep their look) ----
  for (const { rule } of sorted) {
    if (rule.type !== 'number-group') continue
    count++
    const digits = '0123456789'.split('').map(ch => cmap.get(ch.codePointAt(0)!)).filter((g): g is number => g !== undefined)
    if (digits.length < 10) {
      ctx.warnings.push('number-group: base font lacks digit glyphs')
      continue
    }
    const gap = rule.gap ?? Math.round(ctx.info.units_per_em * 0.22)
    const separator = rule.separator ?? ' '
    const sepChars = Array.from(separator)
    let sepGlyph: number | undefined
    if (separator !== ' ' && separator !== '') {
      if (sepChars.length !== 1) {
        ctx.warnings.push('number-group: separator must be a single character')
      }
      else {
        sepGlyph = cmap.get(sepChars[0]!.codePointAt(0)!)
        if (sepGlyph === undefined) {
          ctx.warnings.push(`number-group: base font lacks separator glyph "${separator}"`)
        }
      }
    }
    const sepAdvance = sepGlyph !== undefined ? (ctx.info.advances[sepGlyph] ?? 0) : 0
    const sepShapeByDigit = new Map<number, number>()
    if (sepGlyph !== undefined) {
      for (const d of digits) {
        const digitAdvance = ctx.info.advances[d] ?? 0
        const xOffset = digitAdvance + Math.round((gap - sepAdvance) / 2)
        sepShapeByDigit.set(d, builder.addGlyph({
          name: `u.ng.sep.${sepChars[0]}`,
          advance: 0,
          lsb: xOffset,
          contours: [],
          components: [{ glyph: sepGlyph, x: xOffset, y: 0 }],
        }))
      }
    }
    const tint = rule.colors
      ? [resolveColor(rule.colors[0], ctx.themeColors), resolveColor(rule.colors[1], ctx.themeColors)]
      : undefined
    const sty = (p: number): ResolvedStyle | undefined => tint ? { color: tint[p] } : undefined
    const sepDecorated = new Set<number>()
    // class c = (digits to the right) mod 3; parity p flips every group, counted from the right
    const S = (d: number, c: number, p: number, g: boolean) => {
      const variant = builder.variant(d, sty(p), `ng:${c}:${p}:${g ? 1 : 0}`, g ? gap : 0)
      const shape = g ? sepShapeByDigit.get(d) : undefined
      if (shape !== undefined && !sepDecorated.has(variant)) {
        sepDecorated.add(variant)
        const paletteIndex = tint ? builder.ensureColor(tint[p]!) : FOREGROUND
        builder.addColrLayer(variant, shape, paletteIndex)
      }
      return variant
    }
    const init: [number, number][] = []
    for (const d of digits) init.push([d, S(d, 0, 0, false)])
    builder.mapGlyphs(init)
    const s0s = digits.map(d => S(d, 0, 0, false))
    // Reverse chaining: processed right to left, so the glyph to the right is already classified.
    // Reverse-chain "backtrack" is the sequence after the input in logical order.
    for (let c = 0; c < 3; c++) {
      for (let p = 0; p < 2; p++) {
        const right = c === 0
          ? [...digits.map(d => S(d, 0, p, false)), ...digits.map(d => S(d, 0, p, true))]
          : digits.map(d => S(d, c, p, false))
        const nc = (c + 1) % 3
        const np = c === 2 ? 1 - p : p
        const map: [number, number][] = digits.map(d => [S(d, 0, 0, false), S(d, nc, np, nc === 0)])
        builder.reverse(s0s, map, [], [right], !(c === 0 && p === 0))
      }
    }
    const minDigits = rule.minDigits ?? 4
    if (minDigits > 4) {
      ctx.warnings.push('number-group: minDigits above 4 is not supported, using 4')
    }
    void minDigits
  }

  return count
}
