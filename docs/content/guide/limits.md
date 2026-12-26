---
title: MVP limits
description: Known constraints, unsupported inputs and deferred features.
order: 60
---

unofont currently targets TrueType `glyf` fonts and build-time compilation. These are the known boundaries.

## Font input

- Base font must be a TrueType (`glyf`) `.ttf`, static or variable. CFF/`.otf`, CFF2 and `.woff2` input are rejected.
- Only local `.ttf` paths are resolved. NPM font packages, Google Fonts URLs and remote fetching are deferred.
- Compilations append glyphs and write a new font. Base files on disk are never modified.

## OpenType tables

- Colors use COLR v0 and CPAL v1 solid fills. COLR v1 gradients, paint graphs and layer transforms are not emitted.
- Base GPOS tables are preserved. New GPOS single positioning (`style.position`) is merged into the `kern` feature. Pair positioning, cursive attachment and mark attachment tables are not generated yet.
- When rules are present, the base font's existing GSUB is replaced. GPOS kerning and other copied tables are preserved.
- Variable bases keep `fvar`, `avar`, `STAT` and `MVAR`, and rebuild `gvar` for appended glyphs. `HVAR` and `VVAR` are dropped so `gvar` phantom point deltas drive advances consistently.
- `style.weight` creates fixed static glyphs at the requested `wght` coordinate. It does not add new axes or vary the weight per glyph at runtime. Transforms only affect outlines generated at compile time. There is no runtime glyph substitution outside the emitted GSUB features, and arbitrary icon drawing is limited to built-in decorations and transformed base glyphs.

## Rules and styling

- `boundary` needs an adjacent non-word glyph. At the absolute start or end of a string the rule does not fire unless `boundaryEdges` is enabled on a word rule.
- `style.underline` draws a glyph layer, not CSS `text-decoration`. It is independent of browser underline and skip-ink behavior.
- `style.weight` requires a variable base with a `wght` axis. Static bases ignore it and keep their default weight.
- Rule matching is literal, phrase-range or delimiter based. Regular expressions and language grammars stay outside the core. Program rules can emit ordered GSUB lookups and state machines by code, but there is no declarative state-machine DSL yet.
- Overlay rules draw COLR v0 solid contour layers over composite text or as standalone icon glyphs. Layers cannot carry gradients, masks or arbitrary CSS transforms. Typed text remains in the DOM and clipboard.
- Visual masks from `presetSecretGuard` and `presetUrlFocus` are not redaction. Original characters stay in the DOM, field value, selection and clipboard.
- `presetMarkdown` colors syntax markers instead of rendering HTML. It styles raw Markdown text. Headings and bold spans use real heavier glyphs only on a variable base with `wght`.
- Typo correction is visual only. Copied text keeps the original typo, and only same-word matches in the curated list are corrected.

## CSS and browser

- `font-feature-settings: 'calt' 0` disables default rules. Standard tags such as `onum`, `sups`, `subs` and `smcp`, and stylistic sets `ss01`-`ss20`, need that feature explicitly enabled.
- Light and dark palettes switch with `font-palette`. `font-palette: normal` uses the first light palette.
- Explicit rule colors use fixed CPAL palette entries and ignore CSS `color`. Foreground (`0xFFFF`) layers follow CSS `color`.
- Synthetic bold is controlled by the browser and is not guaranteed to align with layered or weighted glyphs. Provide a matching face when the browser needs one.
- Vite production builds emit an absolute `/assets/unofont-<hash>.woff2` path and leave a harmless Vite unresolved-url warning.

## Browser support

Color layers depend on COLR v0 and CPAL v1; palette switching uses CSS `font-palette` and `@font-palette-values`. Minimum versions from Caniuse and MDN:

| Feature | Chrome / Edge (Chromium) | Firefox | Safari / iOS Safari |
| --- | --- | --- | --- |
| COLR v0 + CPAL solid layers | Chrome 71+ · Edge 79+ | 32+ | 11+ |
| `font-palette` / `@font-palette-values` | Chrome 101+ · Edge 105+ | 107+ | 15.4+ |
| Variable `wght` / `slnt` axes | Chrome 62+ · Edge 79+ | 62+ | 11+ |

Older browsers still render the text. They ignore the color and palette layers, so the fallback is plain foreground text with the same layout and copy value.

## Troubleshooting

- **Rules do nothing.** Check that the element uses the compiled `font-family`, that the matched characters exist in the base font (otherwise the browser falls back to another font), and that `font-feature-settings: 'calt' 0` is not set. Standard tags such as `onum`, `sups`, `subs` and `smcp` need to be enabled explicitly.
- **Colors or underlines do not show.** Confirm the browser supports COLR v0 from the table above, the rule uses a valid theme token or hex color, and `font-palette` is not selecting an unexpected palette. Explicit rule colors ignore CSS `color`.
- **Text weight looks unchanged.** `style.weight` and weighted Markdown headings need a variable base with a `wght` axis and a matching rule. Static bases keep their default weight; browser synthetic bold is separate.
- **Copying returns different text than expected.** Copying returns the original characters. Decorations, masks, casing and typo fixes are visual glyph layers, not value rewrites.
- **Palette switching does nothing.** Check `font-palette: light | dark` or the name in `@font-palette-values`, and make sure the font contains multiple CPAL palettes through light/dark color pairs or `theme.palettes`.
- **`pnpm add` returns 404.** The packages are not published to npm yet. Clone the repository and build from source as shown in [Docs](/docs) and [CLI](/guide/cli).
- **The build rejects the base font.** Provide a TrueType `.ttf` (`glyf`) font, static or variable. CFF/`.otf`, CFF2 and `.woff2` inputs are rejected; see Font input above.

## Deferred

- Unicode-range subsetting and on-demand glyph generation.
- npm and Google Fonts base font resolution.
- Preset catalog publishing and hosted compile APIs.
- A multi-instance Vite setup with separate virtual CSS ids beyond `cssModuleId`.

Core table behavior and shaping are covered by `pnpm test`, including HarfBuzz shaping checks for casing, colors, underlines and variable axes.
