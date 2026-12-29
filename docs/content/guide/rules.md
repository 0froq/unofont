---
title: Rules
description: Word, phrase, span, prefix, alternate, number-group and ligature rules, style merging and OpenType features.
order: 15
---

Rules tell the planner which glyph sequences to match and what to emit. Every rule shares a few optional fields:

| Field | Description |
| --- | --- |
| `type` | Rule primitive. Defaults to `'word'` when omitted. |
| `style` | Color, underline, or weight treatment. See [Style](#style). |
| `feature` | OpenType feature tag that carries the lookups. Defaults to the preset feature or `calt`. Accepts any four-character tag such as `liga`, `onum`, `sups`, `smcp`, `ss12` or `ss20`. |
| `priority` | Higher priority wins when rules set the same channel. User rules add 1000 over preset rules. |
| `name` | Debug label shown in compile errors. |

## Word rules

Match a literal character sequence. Used for brand casing, log levels, cliché phrases and literal highlights.

```ts
{
  type: 'word',
  pattern: 'TODO',
  replace: 'DONE',
  style: { color: '#f97316', underline: 'straight', weight: 700 },
  boundary: 'both',
  caseInsensitive: true,
  priority: 10,
}
```

| Field | Description |
| --- | --- |
| `pattern` | Literal text to match. |
| `replace` | Optional replacement text with the same character count. Without `replace`, the typed glyphs stay and only the style changes. |
| `style` | Color, underline and weight treatment. |
| `boundary` | Require a non-word glyph on `'left'`, `'right'` or `'both'` sides. |
| `boundaryEdges` | With `boundary`, also match at the absolute start or end of the text. Implemented by matching everywhere and reverting blocked matches. |
| `lineStart` | Match only at the start of a line: text start or after a line break glyph. |
| `caseInsensitive` | Match lower and upper case forms of each letter without growing the chain. Styled text keeps the typed case; `replace` writes the replacement as given. |

Edit this rule and preview it live:

::live-rule-demo{kind="word"}
::

## Phrase rules

Style individual character ranges inside a literal phrase. Useful for word-specific pronunciation guides, partial-word emphasis or masked characters.

```ts
{
  type: 'phrase',
  pattern: 'knight',
  boundary: 'both',
  parts: [
    { start: 2, end: 4, style: { color: '#6d6a6380' } },
    { start: 4, end: 5, maskString: '*' },
  ],
}
```

| Field | Description |
| --- | --- |
| `pattern` | Literal phrase to match. |
| `style` | Default style for every character in the phrase. |
| `parts` | Per-range `{ start, end, style?, maskString? }`, indexed in Unicode code points. Later parts override earlier parts on overlapping positions. |
| `boundary` | Require a non-word glyph on a side. Same edge limits as word rules. |
| `caseInsensitive` | Match lower and upper case forms of each character. |

Each range maps only its own characters to styled variants, so a word can use alpha colors (`#rrggbbaa`), different weights or masks per part without changing the typed text. `boundaryEdges` and `lineStart` work like word rules, using pending variants so matches at absolute text edges and line starts resolve correctly.


Edit this phrase rule and preview it live:

::live-rule-demo{kind="phrase"}
::

## Span rules

Style a delimited span, for example `{{ ... }}`, `` ` ... ` `` or `**...**`.

```ts
{
  type: 'span',
  start: '{{',
  end: '}}',
  content: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ._-',
  style: { color: 'templateVar' },
  delimiterStyle: { color: 'templateDelimiter' },
}
```

| Field | Description |
| --- | --- |
| `start` / `end` | Delimiters. The last glyph of `start` becomes the carrier and the style propagates left to right until `end`. |
| `style` | Interior style. |
| `delimiterStyle` | Delimiter style. Defaults to `style`. |
| `content` | Characters allowed inside. Defaults to every glyph in the base font's `cmap`. |

An unclosed span runs to the end of the shaped run, usually the line. Spans work well for template braces, inline code and bold markers.

## Prefix rules

Match a prefix and the run of tail characters after it. Used for secrets, environment variables, URLs and mentions.

```ts
{
  type: 'prefix',
  prefix: 'API_KEY=',
  tail: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-',
  prefixStyle: { color: 'secret', underline: 'straight' },
  style: { color: 'secret' },
  maskString: '■',
  boundary: 'left',
}
```

| Field | Description |
| --- | --- |
| `prefix` | Literal prefix text. |
| `tail` | Allowed tail characters. Defaults to letters, digits, `_` and `-`. |
| `tailStart` | Allowed first tail character. Defaults to `tail`. |
| `requireTail` | Require at least one tail character. Defaults to `true`. |
| `style` / `prefixStyle` | Tail style and prefix style. |
| `maskString` | Replace matched tail glyphs with one repeated character, for example `'*'` or `'■'`. Masked glyphs use the mask glyph's advance for even spacing. The text value is unchanged. |
| `boundary` | `'left'` refuses matches preceded by a word glyph. Works at text start. |
| `lineStart` | Only match at the start of a line. |

A visual mask is not redaction. The original characters stay in the DOM, field value and clipboard. See [Limits](/guide/limits).

## Number-group rules

Visually group long digit runs without inserting separators.

```ts
{
  type: 'number-group',
  gap: 220,
  separator: ',',
  colors: ['#6b7280', '#1d4ed8'],
  minDigits: 4,
}
```

| Field | Description |
| --- | --- |
| `gap` | Extra advance after each group boundary digit, in font units. Defaults to `0.22 em`. |
| `separator` | Visual separator between groups. Defaults to `' '` (advance only). Set `','` to draw a comma in the gap without changing the text value. |
| `colors` | Optional `[even, odd]` tint pair. Groups are counted from the right. Omit for spacing only. |
| `minDigits` | Minimum digits in a run before grouping applies. Defaults to `4`. |

The font substitutes digits with variants that carry extra advance. Copying `1000000` still yields `1000000`.

## Alternate rules

Synthesize glyph variants from any base glyph and expose them under an OpenType feature. This is how figure positions, small caps, alternates and optical adjustments can exist on fonts that never shipped them.

```ts
{
  type: 'alternate',
  feature: 'sups',
  from: '0123456789',
  source: '0123456789',
  transform: { scaleX: 0.62, scaleY: 0.62, translateY: '0.36em' },
  advance: 'scaled',
}
```

| Field | Description |
| --- | --- |
| `from` | Input characters that trigger the alternate. Defaults to `source`. |
| `source` | Base glyph characters transformed to make the alternate. Defaults to `from`. Lengths must match. |
| `transform` | `translateX`, `translateY` (font units or `'0.25em'` strings), `scaleX`, `scaleY`, `skewX` and `rotate` (degrees). |
| `style` | Optional color, underline or `weight` style. |
| `advance` | `'source'`, `'scaled'` (default, multiplies source advance by `scaleX`) or a number in font units. |
| `feature` | Four-character OpenType feature tag. Defaults to `calt` or the preset feature. |

Transforms run in Rust against the real outlines, so static and variable bases both work. The compiler instantiates the requested `wght` first when `style.weight` is set. Standard feature tags such as `onum`, `sups`, `subs`, `smcp`, `salt`, `case` and `ss12` can be requested from CSS with `font-feature-settings`, for example `font-feature-settings: 'onum' 1`.

## Overlay rules

Draw colored contour layers over a literal phrase, optionally keeping the matched text underneath. Useful for badges, flags, icons and small annotations without changing the text value.

`unofont` exports contour helpers `rect(x, y, width, height)`, `roundedRect(x, y, width, height, radius)` and `circle(cx, cy, radius)` so overlays stay readable in a config:

```ts
import { rect, roundedRect } from 'unofont'

{
  type: 'overlay',
  pattern: 'ID',
  includeText: false,
  advance: '1.25em',
  layers: [
    { contours: [roundedRect(110, 110, 1030, 700, 90)], color: '#6f6d66' },
    { contours: [rect(130, 130, 990, 660)], color: '#ffffff' },
    { contours: [rect(130, 130, 330, 660)], color: '#0055a4' },
    { contours: [rect(790, 130, 330, 660)], color: '#ef4135' },
  ],
}
```

| Field | Description |
| --- | --- |
| `pattern` | Literal sequence to replace visually. |
| `layers` | Contours in font units, optional `x`/`y` in font units or `'0.25em'`, and optional `color`. |
| `includeText` | Keep the matched text as a foreground layer. Default `true`. Set `false` for a standalone icon glyph. |
| `advance` | Replacement advance in font units or `'1.5em'`. Defaults to the matched text advance. |
| `boundary` | Reject matches inside a larger word for multi-character patterns. Default `true`. |

The shapes are emitted as COLR v0 layers over a composite text glyph. The typed text remains selectable and copyable.

## Program rules

`program` is an escape hatch for multi-step GSUB programs and state machines. Its `apply` callback receives a builder with glyph, variant, color and raw lookup operations:

```ts
{
  type: 'program',
  feature: 'ss03',
  apply(ctx) {
    const a = ctx.glyph('a')
    ctx.single([[a, ctx.variant(a, { color: '#ff0000' })]])
    ctx.ligature([ctx.glyph('b'), ctx.glyph('c')], ctx.composite('bc'))
  },
}
```

Methods include `glyph`, `glyphs`, `composite`, `variant`, `alternate`, `color`, `single`, `singleLookup`, `chain`, `chainLookup`, `ligature` and `reverse`. Program rules are code-based and are normally created inside presets rather than JSON config. They live under the same feature lookup ordering as built-in rules.

## Ligature rules

Replace a literal sequence with one composite glyph built from the replacement text. Used for visual typo fixes that change character count.

```ts
{
  type: 'ligature',
  pattern: 'adress',
  replace: 'address',
}
```

| Field | Description |
| --- | --- |
| `pattern` | Literal sequence to replace. |
| `replace` | Replacement text. Every character must exist in the base font. The composite glyph's advance is the sum of the replacement glyphs. |
| `boundary` | Reject matches inside a larger word. Defaults to `true`. |

The text value stays `adress` while the rendered glyph shows `address`.

## Metric rules

Color numbers and an optional unit suffix by numeric magnitude. This is the rule behind [`presetMetrics`](/guide/web-apps#metrics).

```ts
{
  type: 'metric',
  metrics: [
    {
      unit: 'ms',
      thresholds: [
        { upTo: 100, color: 'metricGood' },
        { upTo: 500, color: 'metricWarn' },
        { color: 'metricBad' },
      ],
    },
  ],
}
```

| Field | Description |
| --- | --- |
| `metrics` | Array of `{ unit, thresholds }` groups. Units are case-sensitive literal suffixes; an empty string matches bare numbers. |
| `thresholds` | Thresholds with an optional inclusive `upTo`. Stops with `upTo` sort ascending; the final stop may omit `upTo` to catch all larger values. |
| `colorUnit` | Color the unit and decimal point with the same tier color. Defaults to `true`. |
| `maxDigits` | Maximum integer digits handled. Defaults to `5`. |
| `maxFractionDigits` | Maximum fraction digits handled. Defaults to `2`. |

Threshold patterns are generated at plan time into chained contextual rules. Numbers outside the configured digit and fraction limits are not matched.

## Version rules

Color semver parts with separate major, minor and patch tiers. This is the rule behind [`presetVersions`](/guide/web-apps#versions).

```ts
{
  type: 'version',
  prefixes: ['v'],
  prefixColor: 'versionPrefix',
  majorColor: 'versionMajor',
  minorColor: 'versionMinor',
  patchColor: 'versionPatch',
}
```

| Field | Description |
| --- | --- |
| `prefixes` | Version prefixes, default `['v']`. A prefix only matches when followed by a digit, and is reverted when preceded by a word glyph. |
| `prefixColor` / `dotColor` | Muted color for the prefix and dots. |
| `majorColor` / `minorColor` / `patchColor` | Colors for the three semver parts, defaulting to taze red, cyan and green. |

The text value stays `v1.2.3`. Only the glyph colors change.

## Hex color rules

Replace the `#` of a hex color with a colored Unicode dot. This is the rule behind [`presetHex`](/guide/web-apps#hex-colors).

```ts
{
  type: 'hex-color',
  levels: 8,
  short: false,
  dot: '●',
}
```

| Field | Description |
| --- | --- |
| `levels` | Quantization levels per RGB channel, 2 to 16. Default 8. |
| `short` | Also match 3-digit `#RGB` colors. Default `false`. |
| `dot` | Unicode dot used as the color marker, default `●` with `•` and `○` fallbacks. |

Hex digits are quantized into palette entries, so the compiled font carries a bounded number of color layers.

## Style

`style` accepts these channels. Channels merge independently when rules overlap.

| Field | Description |
| --- | --- |
| `color` | Theme token, hex color (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or a `{ light, dark }` pair. |
| `underline` | `'straight'`, `'wavy'`, `true` (wavy), or `{ style, color }`. Set `false` or omit for none. |
| `weight` | Target weight on a variable base font's `wght` axis, from `1000`. The compiler instances the base glyph outlines at that weight and maps styled text to the new glyphs. Static bases ignore it and keep their default weight. |
| `size` | Scale factor relative to the base glyph outline. `1` keeps the base size; other values synthesize scaled glyph variants and advances. Works on static and variable bases. Line height remains CSS-controlled. |
| `strike` | Horizontal strike-through glyph layer. `true` uses the current text color; `{ color }` sets a specific color. |
| `position` | GPOS single-adjustment placement in font units: `{ x?, y?, advance? }`. Positive `y` moves up. Written into the font's `kern` feature and applied to the styled glyph variants. |

Types:

```ts
import type { TextStyle } from '@unofont/core'

const style: TextStyle = {
  color: { light: '#b45309', dark: '#fbbf24' },
  underline: { style: 'wavy', color: '#e11d48' },
  weight: 700,
}
```

A foreground style uses CPAL index `0xFFFF`, so it follows CSS `color`. An explicit color or underline color uses a fixed palette entry. See [CSS interaction](/guide/configuration#css-interaction).

## Merging and ordering

Rules with the same input pattern merge per channel. A color rule and an underline rule on `TODO` combine into one glyph variant with both layers. Later or higher-priority rules win when two rules set the same channel.

Chain lookups are emitted longest match first. For overlapping matches, the longer pattern replaces glyphs first, so a shorter pattern no longer sees the original glyphs.

## Boundary limit

`boundary` needs an actual non-word glyph beside the match. At the absolute start or end of a string there is no glyph, so the rule does not fire there unless `boundaryEdges` is enabled on a word rule or the prefix rule's left boundary applies. Presets default to no boundary.

## Feature switches

Rules default to `calt`. Put a preset or rule in any four-character OpenType feature tag to make it opt-in from CSS:

```ts
presetTypoFix({ feature: 'ss12' })
presetFigures() // emits rules under onum, sups and subs
```

```css
.highlight-typos {
  font-feature-settings: 'ss12' 1;
}

.oldstyle-figures {
  font-feature-settings: 'onum' 1;
}
```

`font-feature-settings: 'calt' 0` disables the default rules. Rule-level `feature` overrides the preset feature. `font-variant-numeric: oldstyle-nums`, `font-variant-caps: small-caps` and other standard CSS feature properties apply as usual.

## Extracting existing features

`Compiler.extract(font)` decodes a TrueType font's GSUB features and lookups (single, ligature, chaining contextual and reverse chaining), COLR v0 layers and CPAL palettes. The result is raw glyph-id data intended for tooling that ports or audits an existing feature font before rewriting its behavior as unofont rules:

```ts
const compiler = await loadCompiler()
const extracted = compiler.extract(fontBytes)
// extracted.features: [{ tag, lookups }]
// extracted.colr: [{ glyph, layers }]
// extracted.cpal: RGBA palettes
```

For repeated live previews, `createRuntimeCompiler(compiler, fontBytes)` keeps the base `FontInfo` and a small LRU of compiled plans, so identical plans return cached bytes.
