export type UnderlineKind = 'straight' | 'wavy'

export type FeatureTagName =
  | 'calt'
  | 'liga'
  | 'dlig'
  | 'rlig'
  | 'clig'
  | 'ccmp'
  | 'locl'
  | 'onum'
  | 'lnum'
  | 'tnum'
  | 'pnum'
  | 'subs'
  | 'sups'
  | 'numr'
  | 'dnom'
  | 'frac'
  | 'zero'
  | 'smcp'
  | 'c2sc'
  | 'case'
  | 'salt'
  | 'titl'
  | 'swsh'
  | 'ordn'
  | 'ss01' | 'ss02' | 'ss03' | 'ss04' | 'ss05' | 'ss06' | 'ss07' | 'ss08' | 'ss09' | 'ss10'
  | 'ss11' | 'ss12' | 'ss13' | 'ss14' | 'ss15' | 'ss16' | 'ss17' | 'ss18' | 'ss19' | 'ss20'

/** An OpenType feature tag. Any four printable ASCII characters are accepted. */
export type FeatureTag = FeatureTagName | (string & {})

export type ColorValue = string | { light: string; dark?: string }

export interface UnderlineStyle {
  style: UnderlineKind
  /** Theme token, hex color, or light/dark pair. Defaults to text color or style.color. */
  color?: ColorValue
}

export interface StrikeStyle {
  /** Theme token, hex color, or light/dark pair. Defaults to text color or style.color. */
  color?: ColorValue
}

export interface TextStyle {
  /** Theme token, hex color, or light/dark pair. */
  color?: ColorValue
  underline?: boolean | UnderlineKind | UnderlineStyle
  /** Horizontal strike-through layer. Defaults to the current text color. */
  strike?: boolean | StrikeStyle
  /** Target weight from the base font's wght axis. Requires a variable base with a wght axis. */
  weight?: number
  /** Scale factor relative to the base glyph outline. 1 keeps the base size; values above or below 1 synthesize scaled glyphs. */
  size?: number
  /** GPOS single-adjustment placement in font units. */
  position?: PositionAdjustment
}

export interface PositionAdjustment {
  /** Horizontal placement offset in font units. */
  x?: number
  /** Vertical placement offset in font units. Positive moves up. */
  y?: number
  /** Extra horizontal advance in font units. */
  advance?: number
}

export interface WordRule {
  type?: 'word'
  /** Literal text to match. */
  pattern: string
  /** Optional canonical replacement text with the same number of characters. */
  replace?: string
  style?: TextStyle
  /** Require a non-word glyph on the given side. See docs for edge limitation. */
  boundary?: false | 'left' | 'right' | 'both'
  priority?: number
  name?: string
  /**
   * Match letters regardless of case, e.g. "in today's" also matches "In today's"
   * and "IN TODAY'S". Each input position accepts the lower and upper case glyph,
   * so this adds no extra chain rules. Style-only rules keep the typed case;
   * rules with `replace` still write the replacement as given. Default false.
   */
  caseInsensitive?: boolean
  /**
   * With `boundary`, also match at the absolute start/end of the text.
   * Implemented by matching everywhere and reverting matches whose neighbour
   * is a word glyph.
   */
  boundaryEdges?: boolean
  /** Only match at the start of a line (text start or after a line break glyph). */
  lineStart?: boolean
  /** OpenType feature tag for this rule. Defaults to the preset feature or `calt`. */
  feature?: FeatureTag
}

export interface PhrasePart {
  /** Inclusive start, in Unicode code points of `pattern`. */
  start: number
  /** Exclusive end, in Unicode code points of `pattern`. */
  end: number
  style?: TextStyle
  /** Replace matched characters with this single mask character without changing the text value. */
  maskString?: string
}

/** Style individual ranges inside a literal phrase while keeping the whole match. */
export interface PhraseRule {
  type: 'phrase'
  /** Literal phrase to match. */
  pattern: string
  /** Default style for every character in the phrase. */
  style?: TextStyle
  /** Per-range styles or masks. Later parts override earlier parts on overlapping positions. */
  parts?: PhrasePart[]
  /** Require a non-word glyph on the given side. */
  boundary?: false | 'left' | 'right' | 'both'
  /** Match lower and upper case forms of each character. */
  caseInsensitive?: boolean
  /**
   * Also match at the absolute start/end of the text when `boundary` is set.
   * Uses pending glyphs and reverts invalid matches, like word rules.
   */
  boundaryEdges?: boolean
  /** Only match at the start of a line (text start or after a line break glyph). */
  lineStart?: boolean
  feature?: FeatureTag
  priority?: number
  name?: string
}

/**
 * Style a delimited span, for example `{{ ... }}` or `` ` ... ` ``.
 * Multi-pass: the last glyph of `start` becomes a carrier, the carrier style
 * propagates left to right through following glyphs, and `end` closes it.
 * An unclosed span runs to the end of the shaped run (usually the line).
 */
export interface SpanRule {
  type: 'span'
  start: string
  end: string
  /** Interior style. */
  style?: TextStyle
  /** Delimiter style. Defaults to `style`. */
  delimiterStyle?: TextStyle
  /** Characters allowed inside. Default: every glyph in the font cmap. */
  content?: string
  priority?: number
  name?: string
  feature?: FeatureTag
}

/** Draw keycap chips behind a prefix and its tail. */
export interface KeycapStyle {
  /** Chip background color token, hex or light/dark pair. */
  background?: ColorValue
  /** Chip border and bottom shadow color. */
  border?: ColorValue
}

/**
 * Style a prefix and the run of tail characters after it, e.g. `$HOME`,
 * `@user`, `sk-abc123`. Multi-pass propagation, stops at the first glyph
 * outside `tail`.
 */
export interface PrefixRule {
  type: 'prefix'
  prefix: string
  /** Allowed tail characters. Default: letters, digits, `_`, `-`. `true` allows every mapped glyph except line breaks. */
  tail?: string | true
  /** Allowed first tail character. Default: same as `tail`. */
  tailStart?: string
  /** Require at least one tail character (default true). */
  requireTail?: boolean
  style?: TextStyle
  prefixStyle?: TextStyle
  /** Replace matched tail glyphs with this single character, e.g. `*` or `■`. */
  maskString?: string
  /** Draw keycap chips behind the prefix keys and the tail key. */
  keycap?: boolean | KeycapStyle
  /** `left`: do not match when a word glyph precedes the prefix. Works at text start too. */
  boundary?: false | 'left'
  /** Only match at the start of a line (text start or after a line break glyph). */
  lineStart?: boolean
  priority?: number
  name?: string
  feature?: FeatureTag
}

/**
 * Visual thousands grouping for digit runs. Substitutes digits with variants
 * that carry extra advance (and optional tint); the text itself is unchanged.
 */
export interface NumberGroupRule {
  type: 'number-group'
  /** Extra advance after each group boundary digit, in font units. Default 0.22 em. */
  gap?: number
  /** Visual separator between digit groups. Default `' '` (advance only); `','` draws a comma. The text value is unchanged. */
  separator?: string
  /** Optional tint per group parity, counted from the right. */
  colors?: [ColorValue, ColorValue]
  /** Minimum digits in a run before grouping applies. Default 4. */
  minDigits?: number
  priority?: number
  name?: string
  feature?: FeatureTag
}

export interface GlyphTransform {
  /** Horizontal translation. Number = font units, string like `'0.1em'` = relative to em. */
  translateX?: number | string
  /** Vertical translation. Positive raises the glyph. */
  translateY?: number | string
  scaleX?: number
  scaleY?: number
  /** Shear in degrees. Positive leans the top to the right. */
  skewX?: number
  /** Rotation in degrees. Positive rotates counter-clockwise in font coordinates. */
  rotate?: number
}

export type GlyphAdvance = 'source' | 'scaled' | number

/** Generate transformed glyph alternates from the base font and expose them under an OpenType feature. */
export interface AlternateRule {
  type: 'alternate'
  /** Characters in the input text that trigger the substitution. Defaults to `source`. */
  from?: string
  /** Characters whose base glyphs are transformed. Defaults to `from`. */
  source?: string
  transform?: GlyphTransform
  style?: TextStyle
  /** Advance of the alternate. Default `'scaled'`, multiplying the source advance by `scaleX`. */
  advance?: GlyphAdvance
  feature?: FeatureTag
  priority?: number
  name?: string
}

export interface ProgramSubstitution {
  index: number
  from: number
  to: number
}

export interface ProgramRuleContext {
  readonly info: FontInfo
  readonly cmap: Map<number, number>
  /** Glyph id for one input character. */
  glyph(char: string): number
  /** Glyph ids for each input character. */
  glyphs(text: string): number[]
  /** Composite glyph containing the text's base glyphs. */
  composite(text: string): number
  /** Variant glyph with optional style layers, weight and extra advance. */
  variant(glyph: number, style?: TextStyle, role?: string, extraAdvance?: number): number
  /** Transformed outline glyph with optional style. */
  alternate(glyph: number, transform: GlyphTransform, style?: TextStyle, advance?: number, role?: string): number
  /** Palette index for a theme/hex color. */
  color(value: ColorValue): number
  single(map: [number, number][]): void
  singleLookup(map: [number, number][]): number
  chain(input: number[][], substitutions: ProgramSubstitution[], backtrack?: number[][], lookahead?: number[][], sameLookup?: boolean): void
  chainLookup(input: number[][], substitutionIndices: number[], singleLookup: number, backtrack?: number[][], lookahead?: number[][], sameLookup?: boolean): void
  ligature(input: number[], to: number): void
  reverse(input: number[], map: [number, number][], backtrack?: number[][], lookahead?: number[][]): void
}

/** Programmable rule that may emit arbitrary GSUB lookups under its feature. */
export interface ProgramRule {
  type: 'program'
  feature?: FeatureTag
  priority?: number
  name?: string
  apply(context: ProgramRuleContext): void
}

export interface OverlayLayer {
  /** Closed polygon contours in font units. */
  contours: [number, number][][]
  /** Horizontal offset in font units or `'0.25em'` strings. */
  x?: number | string
  /** Vertical offset in font units or `'0.25em'` strings. Positive raises the shape. */
  y?: number | string
  color?: ColorValue
}

/** Replace a literal sequence with drawn shape layers, optionally keeping the original text underneath. */
export interface OverlayRule {
  type: 'overlay'
  pattern: string
  layers: OverlayLayer[]
  /** Keep the matched text as the bottom foreground layer. Default true. */
  includeText?: boolean
  /** Advance of the replacement glyph in font units or `'1.5em'`. Defaults to matched text advance. */
  advance?: number | string
  /** Reject matches inside a larger word. Default true for multi-character patterns. */
  boundary?: boolean
  feature?: FeatureTag
  priority?: number
  name?: string
}

/** Replace a literal sequence with a composite glyph of the replacement text. */
export interface LigatureRule {
  type: 'ligature'
  pattern: string
  replace: string
  /** Reject matches inside a larger word (default true). */
  boundary?: boolean
  feature?: FeatureTag
  priority?: number
  name?: string
}

export interface MetricThreshold {
  /** Inclusive upper bound. Omit on the last stop to color every larger value. */
  upTo?: number
  /** Theme token, hex color or light/dark pair. */
  color: ColorValue
}

export interface MetricGroup {
  /** Unit suffix after the number, e.g. `ms`, `%` or `KB`. Use an empty string for bare numbers. */
  unit: string
  /** Thresholds for this unit. Stops with `upTo` are sorted ascending; the unbounded stop, if any, stays last. */
  thresholds: MetricThreshold[]
}

/** Color numeric values and an optional unit by magnitude. */
export interface MetricRule {
  type: 'metric'
  metrics: MetricGroup[]
  /** Color the unit with the same tier color. Defaults to true. */
  colorUnit?: boolean
  /** Maximum integer digits handled. Defaults to 6. */
  maxDigits?: number
  /** Maximum fraction digits handled. Defaults to 2. */
  maxFractionDigits?: number
  feature?: FeatureTag
  priority?: number
  name?: string
}

/** Replace a `#RRGGBB` hex color with a quantized color swatch chip. */
export interface HexColorRule {
  type: 'hex-color'
  /** Quantization levels per RGB channel, 2 to 16. Default 8 (512 swatches). */
  levels?: number
  /** Also match 3-digit `#RGB` colors. Default false. */
  short?: boolean
  /** Unicode dot character used as the colored marker. Default `●`, with `•` and `○` fallbacks. */
  dot?: string
  feature?: FeatureTag
  priority?: number
  name?: string
}

/** Color semver parts with separate major, minor and patch styles. */
export interface VersionRule {
  type: 'version'
  /** Version prefixes. Defaults to `['v']`. */
  prefixes?: string[]
  /** Prefix color. Default `versionPrefix`. */
  prefixColor?: ColorValue
  /** Major version color. Default `versionMajor`. */
  majorColor?: ColorValue
  /** Minor version color. Default `versionMinor`. */
  minorColor?: ColorValue
  /** Patch version color. Default `versionPatch`. */
  patchColor?: ColorValue
  /** Dot separator color. Default `versionDot`. */
  dotColor?: ColorValue
  feature?: FeatureTag
  priority?: number
  name?: string
}

export type Rule = WordRule | PhraseRule | SpanRule | PrefixRule | NumberGroupRule | LigatureRule | AlternateRule | OverlayRule | ProgramRule | MetricRule | HexColorRule | VersionRule

export interface ThemePalette {
  /** Optional name for tooling and documentation. */
  name?: string
  /** Token colors merged over `theme.colors` for this palette. */
  colors?: Record<string, ColorValue>
  /** Which side of light/dark color pairs to use. Default: first palette light, second dark, others light. */
  mode?: 'light' | 'dark'
  /** CPAL v1 palette type flags. Default derived from mode: 1 light, 2 dark, 3 both. */
  type?: number
}

export interface Theme {
  colors?: Record<string, ColorValue>
  /** Custom CPAL palettes. When omitted, light and dark palettes are emitted from `colors`. */
  palettes?: ThemePalette[]
}

export type PresetFactory<Options extends object | undefined = undefined> = (options?: Options) => Preset
export type PresetInput = Preset | PresetFactory<any>

export interface Preset {
  name: string
  /** Order this preset before or after ordinary presets when configs are resolved. */
  enforce?: 'pre' | 'post'
  /** Nested presets, flattened before the rest of the config is merged. */
  presets?: PresetInput[]
  /** Default feature tag for this preset's rules. Defaults to `calt`. */
  feature?: FeatureTag
  rules?: Rule[]
  theme?: Theme
  /** Optional metadata for tooling and preset galleries. */
  meta?: Record<string, unknown>
  docs?: string
}

export type FontStyle = 'normal' | 'italic' | 'oblique'

export interface FontConfig {
  /** Base font path, relative to the config file. TrueType glyf, static or variable. */
  base: string
  family?: string
  /** CSS font-weight descriptor for a static face. Variable fonts infer a range from the wght axis. */
  weight?: number
  /** CSS font-style descriptor. Inferred from the base font when omitted. */
  style?: FontStyle
  /** Preset objects, preset factories, or nested preset lists. */
  presets?: PresetInput[]
  rules?: Rule[]
  theme?: Theme
}

export interface SharedConfig {
  /** Global presets applied to every font. */
  presets?: PresetInput[]
  /** Global rules applied to every font before per-font rules. */
  rules?: Rule[]
  /** Global theme colors merged under per-font theme colors. */
  theme?: Theme
  output?: {
    dir?: string
    family?: string
  }
}

export interface SingleFontConfig extends SharedConfig, FontConfig {}

export interface MultiFontConfig extends SharedConfig {
  fonts: FontConfig[]
}

export type UserConfig = SingleFontConfig | MultiFontConfig

export interface UserConfigDefaults extends SharedConfig {
  base?: string
  family?: string
  weight?: number
  style?: FontStyle
  fonts?: FontConfig[]
}

export interface ResolvedConfig extends SharedConfig {
  base: string
  family: string
  weight?: number
  style?: FontStyle
  presets: Preset[]
  rules: Rule[]
  theme: Theme
}

export interface AxisInfo {
  tag: string
  min: number
  default: number
  max: number
}

export interface FontInfo {
  units_per_em: number
  ascender: number
  descender: number
  glyph_count: number
  advances: number[]
  /** [codepoint, glyph id] pairs */
  cmap: [number, number][]
  /** OS/2 usWeightClass. */
  weight?: number
  /** Whether the base font is italic or oblique. */
  italic?: boolean
  /** Variation axes from fvar. Empty for static fonts. */
  axes?: AxisInfo[]
}

export interface ExtractedSubstitution {
  /** Sequence index in the input coverage. */
  index: number
  /** Lookup list index applied at that position. */
  lookup: number
}

export interface ExtractedSingleSubtable {
  kind: 'single'
  /** [from glyph id, to glyph id] pairs. */
  map: [number, number][]
}

export interface ExtractedLigatureSubtable {
  kind: 'ligature'
  rules: LigatureRulePlan[]
}

export interface ExtractedChainSubtable {
  kind: 'chain'
  input: number[][]
  backtrack: number[][]
  lookahead: number[][]
  substitutions: ExtractedSubstitution[]
}

export interface ExtractedReverseSubtable {
  kind: 'reverse'
  input: number[]
  backtrack: number[][]
  lookahead: number[][]
  /** [from glyph id, to glyph id] pairs. */
  map: [number, number][]
}

export type ExtractedSubtable = ExtractedSingleSubtable | ExtractedLigatureSubtable | ExtractedChainSubtable | ExtractedReverseSubtable

export interface ExtractedLookup {
  /** Lookup list index. */
  index: number
  /** OpenType GSUB lookup type number. */
  type: number
  /** Decoded subtables. Empty for unsupported lookup types. */
  subtables: ExtractedSubtable[]
}

export interface ExtractedFeature {
  tag: string
  lookups: ExtractedLookup[]
}

export interface ExtractedColrGlyph {
  glyph: number
  /** [layer glyph id, palette index] pairs. */
  layers: [number, number][]
}

export interface ExtractedFont {
  features: ExtractedFeature[]
  /** Every lookup in the GSUB lookup list, including lookups referenced by contextual rules. */
  lookups: ExtractedLookup[]
  colr: ExtractedColrGlyph[]
  /** Palettes as RGBA color entries. */
  cpal: PaletteColor[][]
}

export interface FontFaceDescriptor {
  family: string
  weight: number | [number, number]
  style: FontStyle
  /** CSS oblique angle range in degrees for slnt variable fonts. */
  oblique?: [number, number]
}

export interface PaletteColor {
  r: number
  g: number
  b: number
  a: number
}

export interface ComponentPlan {
  glyph: number
  x: number
  y: number
}

export interface NewGlyphInstancePlan {
  glyph: number
  weight: number
}

export interface NewGlyphPlan {
  name: string
  advance: number
  lsb: number
  /** Original base glyph whose variation data this glyph inherits. */
  origin?: number
  /** Build this glyph from a variable font instance at the given weight. */
  instance?: NewGlyphInstancePlan
  /** Base glyph to draw through `transform`. */
  source?: number
  /** Affine matrix [a, b, c, d, e, f] applied after instancing. */
  transform?: [number, number, number, number, number, number]
  contours: [number, number][][]
  /** Composite glyph components; used when contours is empty. */
  components?: ComponentPlan[]
}

export interface ColrPlan {
  glyph: number
  layers: [number, number][]
}

export interface SingleLookupPlan {
  map: [number, number][]
}

export interface SubstitutionPlan {
  index: number
  single_lookup: number
}

export interface ChainSubtablePlan {
  input: number[][]
  backtrack: number[][]
  lookahead: number[][]
  substitutions: SubstitutionPlan[]
}

export interface ChainRulePlan extends ChainSubtablePlan {
  /** Extra subtables in the same lookup, tried in order. */
  more?: ChainSubtablePlan[]
}

export interface ReverseSubtablePlan {
  input: number[]
  backtrack: number[][]
  lookahead: number[][]
  map: [number, number][]
}

export interface ReverseRulePlan extends ReverseSubtablePlan {
  /** Extra subtables in the same lookup, tried in order. */
  more?: ReverseSubtablePlan[]
}

export interface FeaturePlan {
  tag: string
  /** [kind, index], kind 0 chain, 1 single, 2 reverse, 3 ligature. */
  lookups: [number, number][]
}

export interface LigatureRulePlan {
  input: number[]
  to: number
}

export interface LigatureLookupPlan {
  rules: LigatureRulePlan[]
}

export interface GposAdjustmentPlan {
  glyph: number
  x: number
  y: number
  advance: number
}

export interface CompilePlan {
  single_lookups: SingleLookupPlan[]
  chain_rules: ChainRulePlan[]
  reverse_rules?: ReverseRulePlan[]
  ligature_lookups?: LigatureLookupPlan[]
  features?: FeaturePlan[]
  gpos?: { adjustments: GposAdjustmentPlan[] }
  new_glyphs: NewGlyphPlan[]
  palettes: PaletteColor[][]
  palette_types: number[]
  colr: ColrPlan[]
}

export interface PlanResult {
  plan: CompilePlan
  warnings: string[]
  ruleCount: number
}
