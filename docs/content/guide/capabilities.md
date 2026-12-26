---
title: Capabilities
description: Program roots, phrase rules, overlays, synthetic OpenType features, palettes, GPOS and extraction.
order: 18
---

unofont compiles rules into ordinary `.ttf` and `.woff2` files. Colors and underlines are the start; the same pipeline can run state machines, annotate text, synthesize OpenType features that a base font never shipped, and expose multiple palettes in one file.

Try the [live playground](/playground) to edit configs and recompile in the browser.

## State machines with program rules

`program` is an escape hatch into the GSUB plan builder. It can emit ordered single substitutions, chaining contexts, reverse contexts and ligatures.

The counter below reads repeated `#` characters and turns them into a ten-state cycle. Every `#` sees the previous glyph's state through a backtrack lookup.

```ts
import type { ProgramRule } from 'unofont'

const counter: ProgramRule = {
  type: 'program',
  feature: 'calt',
  apply(ctx) {
    const hash = ctx.glyph('#')
    const states = [...'1234567890'].map(ch => ctx.glyph(ch))
    for (let i = 0; i < states.length; i++) {
      ctx.chain(
        [[hash]],
        [{ index: 0, from: hash, to: states[(i + 1) % states.length] }],
        [[states[i]]],
        [],
        i > 0,
      )
    }
    ctx.chain([[hash]], [{ index: 0, from: hash, to: states[0] }], [], [], true)
  },
}
```

Typing `##########` renders `1234567890` while the field value remains ten hashes. The same lookup program shape can express finite automata, validators, counters and small games.

## Phrase rules: partial-word styling

`phrase` matches a literal phrase and applies styles or masks to selected ranges inside it:

```ts
{
  type: 'phrase',
  pattern: 'knight',
  boundary: 'both',
  boundaryEdges: true,
  parts: [
    { start: 0, end: 1, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
    { start: 3, end: 5, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
  ],
}
```

Use it for pronunciation hints, partial emphasis and per-character masks. `boundaryEdges` and `lineStart` use pending glyphs to work at text edges and line starts.

## Inline badges with overlay rules

`overlay` composes colored contour layers over a base glyph, or replaces the match with a standalone inline icon when `includeText` is `false`:

```ts
import { rect, roundedRect } from 'unofont'

{
  type: 'overlay',
  pattern: 'Paris',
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

`includeText` defaults to `true`. Set it to `false` to replace the matched sequence with a standalone icon glyph. `advance`, `x`/`y` offsets and per-layer `color` values are configurable; offsets accept font units or `em` strings.

## Synthetic OpenType features

`alternate` takes outline glyphs from any base font and applies an affine transform, then maps input characters to the result under any four-character feature tag:

```ts
{
  type: 'alternate',
  feature: 'smcp',
  from: 'abcdefghijklmnopqrstuvwxyz',
  source: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  transform: { scaleY: 0.72 },
  advance: 'source',
}
```

`presetFigures()` packages oldstyle (`onum`), superscript (`sups`) and subscript (`subs`) figures. Transforms support `translateX`, `translateY`, `scaleX`, `scaleY`, `skewX` and `rotate`.

## GPOS placement

`style.position` writes GPOS single-adjustment values for styled glyph variants:

```ts
{
  type: 'word',
  pattern: 'UP',
  style: { position: { x: 20, y: 80, advance: 10 } },
}
```

The compiler preserves the base font's GPOS lookups and merges the new positioning into the `kern` feature. It works for fine typographic shifts and optical corrections.

## Multiple palettes in one font

`theme.palettes` emits multiple CPAL v1 palettes. Each entry can override token colors, choose a light or dark mode for paired colors, and set CPAL type flags:

```ts
theme: {
  colors: { kw: '#9d174d', fn: '#1d4ed8' },
  palettes: [
    { name: 'Paper', mode: 'light', type: 1, colors: { kw: '#9d174d' } },
    { name: 'Ink', mode: 'dark', type: 2, colors: { kw: '#ff7b8a' } },
    { name: 'Neon', mode: 'dark', type: 2, colors: { kw: '#f472b6' } },
  ],
}
```

Switch palettes from CSS with `@font-palette-values` and `font-palette`.

## Runtime compilation and font inspection

Browser and Node callers can cache base inspection and compiled plans:

```ts
import { createCompiler, createRuntimeCompiler } from '@unofont/core'

const compiler = await createCompiler(wasmBytes)
const runtime = createRuntimeCompiler(compiler, baseFontBytes)
const result = runtime.compile(resolvedConfig)
// result.ttf, result.cached, result.compileMs
```

`Compiler.extract(font)` decodes GSUB features and lookups (single, ligature, chaining and reverse), COLR v0 layers and CPAL palettes into raw glyph-level data for audits and future feature portability.

## What the playground covers

The [playground](/playground) ships editable recipes for all of the above: the state-machine counter, pronunciation phrase rules, synthetic figures, contour overlays and multi-palette code highlighting. Every edit recompiles a real font through the shared Rust WASM core.
