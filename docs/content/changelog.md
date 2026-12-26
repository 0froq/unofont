---
title: Changelog
description: Release history for unofont and this documentation site.
order: 3
---

## v0.0.1

The first public cut, v0.0.1, covers the core compiler and documentation site.

- **Config and presets.** Single-font shorthand and multi-font `fonts` arrays, top-level shared presets, rules and theme tokens, per-font overrides and `resolveConfigs` / `resolveConfig`.
- **Variable fonts.** Variable TrueType bases keep `fvar`, `avar`, `STAT` and `MVAR`, rebuild `gvar` for appended glyphs and emit weight ranges from `wght` or oblique ranges from `slnt`. `style.weight` instances heavier glyph outlines for headings and bold spans.
- **Web app presets.** `presetMentions`, `presetHex`, `presetShortcuts`, `presetSearchOperators`, `presetVersions` and `presetMetrics` join the original preset catalog. Hex colors render as colored Unicode dots, and shortcuts use padded keycap chips with an optional variable-weight final key. Versions use three taze-style colors for major, minor and patch parts.
- **Docs and playground.** Nuxt Content docs with a live search box, a right-side table of contents, full-width layout and a live per-preset playground beside each preset reference, sharing the same WASM compiler. Each preset also compiles a build-time specimen from its own isolated config.
- **Preset refinements.** `presetSecretGuard` underlines the whole token. `presetNumberGroups` accepts `separator: ','` or the default space gap. `presetVersions` accepts one `color` or a three-color `colors` array. Keycap chips cast their shadow below the border.
- **Rule API expansion.** `phrase` rules style or mask individual ranges inside a literal phrase with `boundaryEdges` and `lineStart`, `alternate` rules synthesize transformed glyphs from any base font under any four-character OpenType feature tag, `overlay` rules draw colored contour layers and icons, `program` rules emit ordered GSUB lookups, `style.position` writes GPOS single positioning, `theme.palettes` emits multiple CPAL v1 palettes, `presetFigures` generates oldstyle, superscript and subscript figures, and `Compiler.extract` / `createRuntimeCompiler` provide font inspection and an LRU compilation cache.

## Next

Version v0.1.0 is planned to expand the rule package and hosted compile workflow, with prerelease builds tagged v0.1.0-beta.1.

The next release will keep the same rule primitives and config shape, so configs written for v0.0.1 keep working.
