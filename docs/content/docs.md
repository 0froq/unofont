---
title: Documentation
description: Quick start, configuration, rule reference and the preset catalog for unofont.
order: 1
---

unofont is a build-time OpenType compiler. Write presets and literal rules in `unofont.config.ts`, compile them into a `.ttf` and `.woff2`, and ship `@font-face` CSS with no runtime JavaScript.

It works on plain text fields, not just rendered HTML. Rules live in the font's GSUB, GPOS, COLR and CPAL tables, so a `<textarea>`, an `<input>`, or a reading view shows the same styling while its value stays plain. Beyond colors, rules can run state machines (`program`), synthesize OpenType figures and small caps from outlines (`alternate`), draw contour badges (`overlay`), write GPOS placement, and ship multiple CPAL palettes. See [Capabilities](/guide/capabilities).

This page is rendered with the compiled `Unofont Docs` font, so the tokens below are live glyph output: thanks @0froq for #design, brand #FF4F00, press Ctrl+K to search path:guide, shipped v1.2.3 in 42ms at 96% and ERROR: retry.

## What it looks like

```ts
// unofont.config.ts
import {
  defineConfig,
  presetBrandCasing,
  presetHex,
  presetLogColors,
  presetMarkdown,
  presetMentions,
  presetMetrics,
  presetSecretGuard,
  presetShortcuts,
  presetVersions,
} from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Variable.ttf',
  family: 'My App Font',
  presets: [
    presetMentions(),
    presetHex(),
    presetShortcuts(),
    presetVersions(),
    presetMetrics(),
    presetBrandCasing({ words: ['GitHub', 'JavaScript'] }),
    presetLogColors(),
    presetMarkdown({ theme: 'lig-paper' }),
    presetSecretGuard({ maskString: '•' }),
  ],
})
```

Compile it with the Vite plugin or CLI. Then point any text element at the generated family:

```css
textarea,
code,
pre {
  font-family: 'My App Font', ui-monospace, monospace;
}
```

- `github` renders as `GitHub` in the font. Copying returns the original `github`.
- `@0froq` and `#design` get mention colors, and `#FF4F00` turns into a colored Unicode dot.
- `Ctrl+K` becomes a padded keycap chip while keeping its text value.
- `v1.2.3` splits into red major, cyan minor and green patch parts, following taze's version colors.
- `42ms` and `96%` follow your configured metric ranges, such as 80/400 ms and 60/85%.
- `ERROR` gets the log color while still reading `ERROR`.
- `**Bold**` and headings get heavier glyphs from the variable `wght` axis when weighted.
- `OPENAI_KEY=sk-...` masks the token body visually. Copying still returns the original value.

## Why unofont

- **Typography in the font binary.** Contextual substitutions, color layers, underlines, masks and weight changes are compiled into the font. There is no editor plugin and no DOM wrapping.
- **Plain text stays plain.** Field values, selection, search, form submission and copy keep the original characters. Visual masks are a display treatment, not redaction.
- **Zero runtime JavaScript.** Production ships `.woff2` files and `@font-face` CSS. There is no script to load on the page.
- **Composable presets.** A preset is an ordinary object with rules and optional theme tokens. Rule channels merge, so a color and an underline can share one glyph variant.
- **Static and variable bases.** Use one static face per weight, or a variable TrueType base and let the compiler keep its axes, rebuild `gvar`, and instance heavier glyphs for `style.weight`.
- **Programmable and synthable.** `program` rules emit ordered GSUB lookup graphs, `alternate` rules transform base outlines into new glyphs, `overlay` draws contour layers, `style.position` writes GPOS, and `theme.palettes` packs multiple themes into one file.

## How it compares

unofont solves a different part of the problem from DOM highlighting APIs and runtime highlighters:

| Approach | Works in | Runtime cost | Plain value stays | Main limit |
| --- | --- | --- | --- | --- |
| CSS Custom Highlight | DOM text nodes (`Range` and `Highlight`) | JS to build and refresh `CSS.highlights` on every render | Yes | Form controls such as `<textarea>` and `<input>` have no selectable DOM text nodes; styles live in DOM ranges, not in the font or clipboard |
| Editor decorations | CodeMirror, Monaco and similar editors | Editor plugin plus viewport and state mapping | Yes | Only inside that editor; plain inputs, reading views and other apps need their own integration |
| Runtime highlighting | Prism, Shiki, highlight.js or a styled overlay | JS parsing, DOM wrapping or scroll sync on each update | Only with overlay tricks | More JavaScript and render work; copy value and selection need care |
| unofont | `<input>`, `<textarea>`, contenteditable and reading views | None after the font is built | Yes, the field value never changes | Glyph-level literal, phrase and rule patterns, not a full grammar; needs color and variable font support |

## Quick start

### 1. Install

```bash
pnpm add -D unofont @unofont/vite
```

> **Not yet published to npm.** These packages are not on the npm registry yet, so the command above returns 404 for now.

Clone the repository and build from source:

```bash
git clone https://github.com/0froq/unofont.git
cd unofont
pnpm install
pnpm build
```

Inside the repository the workspace packages resolve directly (see `docs/package.json`). Run the docs site with `pnpm docs:dev`.


### 2. Add a config

```ts
import { defineConfig, presetLogColors, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Variable.ttf',
  family: 'Docs Mono',
  presets: [presetMarkdown({ theme: 'lig-paper' }), presetLogColors()],
})
```

`base` is a local TrueType font path relative to the config file. See [Configuration](/guide/configuration) for multiple fonts and variable axes, and [Rules](/guide/rules) for custom rules.

### 3. Register the Vite plugin

```ts
// vite.config.ts
import { unofont } from '@unofont/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [unofont()],
})
```

Import the generated CSS once:

```ts
import 'virtual:unofont.css'
```

The virtual module contains one `@font-face` per configured font with its weight and style descriptors. In dev it injects a `<style data-unofont>` tag and hot-swaps fonts when the config or base font changes.

Nuxt uses the same plugin in `nuxt.config.ts`. This docs site is a Nuxt Content app compiled through `@unofont/vite` from `docs/unofont.config.ts`. The compiled `Unofont Docs` family is built from the variable `Geist` base font and renders the site's body text in production.

### 4. Use the family

```css
.preview {
  font-family: 'Docs Mono', ui-monospace, monospace;
  font-palette: light;
}

@media (prefers-color-scheme: dark) {
  .preview {
    font-palette: dark;
  }
}
```

Light and dark color pairs live in CPAL v1 palettes, so one `.woff2` switches with `font-palette`. Foreground layers still follow CSS `color`.

## Real app text

Shortcuts, mentions, search operators, versions and metrics live in one font. Here is a paragraph with all of them mixed together in normal prose: thanks @0froq, moving this to #design. Brand #FF4F00 sits on paper #f4f2ec. Press Ctrl+K or Cmd+Shift+P, then search path:guide title:rules section:guide. Shipped v0.1.0 in 42ms at 96%, with 280ms warning and 22% bad. ERROR: retry after the WARN.

See [Web app text](/guide/web-apps) for each preset's options, threshold ranges and tests.

## Packages

| Package | What it does |
| --- | --- |
| `unofont` | Meta package. Re-exports core plus every official preset. |
| `@unofont/core` | Config types, rule planner, WASM bridge and Node build helpers. |
| `@unofont/config` | Loads `unofont.config.*` through `unconfig`. |
| `@unofont/vite` | Vite and Nuxt plugin: dev middleware, HMR, production assets. |
| `@unofont/cli` | `unofont build` and `unofont watch`. |
| `@unofont/preset-*` | Seventeen presets for template vars, Markdown, number groups, secrets, writing lint, URLs, brand casing, logs, clichés, typo fixes, mentions, hex colors, shortcuts, search operators, versions, metrics and synthetic figures. |

The Rust compiler crate lives in `crates/unofont-core` and builds to `wasm32-unknown-unknown`.

## Explore the docs

- [Configuration](/guide/configuration): config fields, multiple fonts, variable fonts, theme and CSS interaction.
- [Rules](/guide/rules): word, phrase, span, prefix, alternate, overlay, program, ligature, metric, version, GPOS position and hex-color rules.
- [Capabilities](/guide/capabilities): state machines, pronunciation hints, inline badges, synthetic OpenType features and palette themes.
- [Web app text](/guide/web-apps): mentions, hex swatches, shortcuts, search operators, versions and metrics with live prose examples.
- [Presets](/guide/presets): every official preset, its options and defaults, each with its own live playground.
- [Playground](/playground): edit rule configs, recompile fonts in the browser and inspect the runtime cache.
- [Vite integration](/guide/vite): Vite and Nuxt setup, options and production output.
- [CLI](/guide/cli): build and watch outside a bundler.
- [How it works](/guide/how-it-works): planner, Rust table writer and packaging.
- [MVP limits](/guide/limits): current boundaries and deferred work.
- [Changelog](/changelog): release history and the v0.0.1 feature list.

Try the docs search with Ctrl+K, then filter with path:guide or title:rules. Maintained by @0froq.
