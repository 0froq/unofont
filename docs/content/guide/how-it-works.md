---
title: How it works
description: Planner, Rust write-fonts WASM compiler, variable font tables and WOFF2 output.
order: 50
---

unofont separates a TypeScript rule planner from a Rust OpenType table writer. The planner runs in Node or in the browser, the table writer is a small WASM module, and the Node entry packs WOFF2.

## 1. Plan in TypeScript

`@unofont/core` resolves the config, presets and rules into one `CompilePlan` per font.

- Config resolution merges global presets, rules and theme colors with each font entry. Duplicate preset names keep the first occurrence, and `enforce: 'pre' | 'post'` sorts presets around ordinary ones.
- cMap lookup maps characters to base glyph IDs. Base font metrics, advances and variation axes come from `compiler.inspect()`.
- Rules merge per input pattern and per style channel. A color rule and an underline rule on `TODO` become one glyph variant with both layers.
- Literal matches are ordered longest first. Case-insensitive and boundary options expand the input coverage instead of adding extra chain rules.
- Styled text gets variant glyphs. A variant is an empty base glyph with COLR layers for color and underline shapes. Foreground layers use palette index `0xFFFF`.
- `style.weight` on a variable base adds static instance glyphs. Their outlines are drawn later by the Rust compiler, while the planner adds the COLR layer and substitution entries that reference them.
- Prefix rules handle mask replacement and tail propagation. Span rules propagate an interior style from a carrier glyph until the closing delimiter. Number-group and typo-fix rules create composite or advance-adjusted glyphs.
- Phrase rules map only selected ranges to variants or masks. Alternate rules synthesize transformed outlines under four-character feature tags. Overlay rules draw contour layers over composite text. Program rules emit ordered GSUB lookups directly through the plan builder.
- `style.position` records GPOS single adjustments for variant glyphs. `theme.palettes` resolves each color across an arbitrary list of CPAL palettes.
- Unsupported characters, unknown color tokens, cyclic themes and invalid feature tags fail at plan time with readable errors.

The result is a JSON-friendly `CompilePlan` with single lookups, chain rules, reverse rules, ligature lookups, features, GPOS adjustments, palette entries, COLR records and new glyph descriptions.

## 2. Compile in Rust

`crates/unofont-core` uses `write-fonts`, `read-fonts` and `skrifa` from the fontations project and compiles to `wasm32-unknown-unknown` with a plain C ABI.

The compiler reads the base TrueType font and rewrites these tables:

| Table | What changes |
| --- | --- |
| `glyf`, `loca` | Base glyphs are preserved. New variant, underline, composite, transformed outline and instance glyphs are appended. |
| `hmtx`, `hhea`, `maxp`, `head` | Metrics and glyph counts follow the appended glyphs. |
| `post` | Existing glyph names are kept when the table is version 2, and new names are appended. |
| `COLR` / `CPAL` | COLR v0 base and layer records, plus CPAL v1 with light/dark or custom `theme.palettes`. |
| `GSUB` | Chained contextual format 3 lookups, single substitutions, reverse chaining and ligatures, with any four-character feature tag. |
| `GPOS` | Base GPOS is preserved and new single-adjustment lookups merge into its `kern` feature. |
| `gvar` | Rebuilt for variable bases. Old tuples are re-encoded and new glyphs receive phantom-point deltas from their origin glyphs. |
| Other tables | `cmap`, `name`, `OS/2`, `GDEF`, `fvar`, `avar`, `STAT`, `MVAR` and other tables are copied from the base. `HVAR` and `VVAR` are dropped in favor of `gvar` phantom deltas. |

Existing base GSUB is replaced when rules are present so rule conflicts stay deterministic. GPOS kerning is preserved.

When `style.weight` is present on a variable base, `skrifa` draws the source glyph outline at the requested `wght` coordinate. The compiler encodes that outline as a static glyph, so headings and bold spans can use heavier shapes inside a font that is otherwise rendered at weight 400.

Static inputs without `fvar` skip the `gvar` path. Insufficient `glyf` or CFF/`.otf` inputs are rejected before table writing.

## 3. Pack in Node

`@unofont/core/node` loads the WASM module, runs `inspect`, `buildPlan` and `compile`, then compresses the TTF to WOFF2 with `wawoff2`.

- `buildFont` returns the TTF, WOFF2, plan, warnings, rule count, base path and a `FontFaceDescriptor`.
- `buildFonts` builds one result per resolved font entry.
- `resolveFontFace` turns config overrides and font inspection into a weight and style descriptor: a numeric weight for static faces, a `[min, max]` range from `wght`, italic from base metadata, or an `oblique` angle range from `slnt`.
- `renderFontFace` emits the `@font-face` CSS block used by the Vite plugin and CLI.
- `createRuntimeCompiler` wraps a compiler and base font with an LRU of compiled plans, and `Compiler.extract` reads back GSUB features/lookups, COLR layers and CPAL palettes.

## Package map

| Layer | Package or path | Role |
| --- | --- | --- |
| Config | `packages-engine/config` | Load `unofont.config.*` via `unconfig`. |
| Core planner | `packages-engine/core` | Types, config resolution, planner and WASM bridge. |
| Compiler | `crates/unofont-core` | OpenType table writer compiled to WASM. |
| Integrations | `packages-integrations/vite`, `packages-engine/cli` | Build-time entry points. |
| Presets | `packages-presets/preset-*` | Rule and theme definitions. |
| Meta package | `packages-presets/unofont` | Re-exports core and all presets. |

Next: [MVP limits](/guide/limits) for current boundaries, or [Configuration](/guide/configuration) for every config field.
