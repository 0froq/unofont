# unofont (MVP)

Composable OpenType rule compiler. Think UnoCSS for OpenType: combine presets and rules in `unofont.config.ts`, compile GSUB/COLR/CPAL tables at build time, and ship `.woff2` plus `@font-face` CSS with zero runtime JS. The repo follows the UnoCSS monorepo layout, and `docs/` is a Nuxt Content documentation site that consumes the packages through `@unofont/vite`.

## Quick start

```bash
pnpm install
pnpm build                 # build the Rust WASM compiler and all packages
pnpm test                  # planner, config, table and HarfBuzz shaping tests

pnpm dev                   # docs site dev server, http://localhost:5188
pnpm --filter docs dev     # same, directly for the docs package
pnpm docs:build            # static build of the docs site

# CLI
node packages-engine/cli/dist/index.mjs build -c docs/unofont.config.ts -o /tmp/unofont-out
node packages-engine/cli/dist/index.mjs watch -c docs/unofont.config.ts -o /tmp/unofont-out
```

`docs/` is a Nuxt 4 + `@nuxt/content` site. It uses `docs/unofont.config.ts`, `@unofont/vite` and `import 'virtual:unofont.css'` in `app/app.vue`, so opening the docs dev server shows every preset compiled into one font. Editing `docs/unofont.config.ts` triggers a rebuild and in-place font-face hot swap.

## Monorepo layout

- `packages-engine/core`: config types, rule merging, planner/IR, WASM bridge.
- `packages-engine/config`: loads `unofont.config.*` via `unconfig`.
- `packages-engine/cli`: `unofont build` and `unofont watch`.
- `packages-integrations/vite`: Vite plugin (`virtual:unofont.css`, dev middleware, config watch/HMR, build asset emission).
- `packages-presets/preset-*`: official presets.
- `packages-presets/unofont`: meta package re-exporting core and presets as `unofont`.
- `crates/unofont-core`: Rust `write-fonts`/fontations compiler built to `wasm32-unknown-unknown` with a plain C ABI.
- `docs/`: Nuxt Content documentation site with a landing page, markdown docs, an interactive playground with an in-browser WASM config builder, and a full @froq/ui design system (vendored source in `vendor/ui`, `file:../vendor/ui` dependency, `@froq/ui/tokens.css`, Geist/Instrument Serif fonts).
- `test/`: planner, config, font table and HarfBuzz tests.

## Presets

`@unofont/preset-template-vars`, `@unofont/preset-markdown`, `@unofont/preset-number-groups`, `@unofont/preset-secret-guard`, `@unofont/preset-writing-lint`, `@unofont/preset-url-focus`, `@unofont/preset-brand-casing`, `@unofont/preset-log-colors`, `@unofont/preset-cliche-underline`, `@unofont/preset-typo-fix`, `@unofont/preset-mentions`, `@unofont/preset-hex`, `@unofont/preset-shortcuts`, `@unofont/preset-search-operators`, `@unofont/preset-versions`, `@unofont/preset-metrics`.

Rules support literal `word` sequences with optional `replace`, `style` (`color`, `underline: 'straight' | 'wavy' | { style, color }`, and `weight` from a variable base's `wght` axis), `boundary`, and `priority`. Presets and rules accept an optional `feature` (`calt` or `ss01`-`ss20`) for CSS feature toggles. Color tokens accept a light/dark pair; the font writes CPAL v1 light/dark palettes switchable with `font-palette: light | dark`. `presetTypoFix` emits ligature rules backed by composite glyphs for variable-length visual corrections such as `adress` -> `address`.

## Multiple fonts and variable fonts

`defineConfig({ base, ... })` still describes one font. Use `fonts: [{ base, family, weight, style, presets, rules, theme }, ...]` for several faces. Top-level `presets`, `rules` and `theme.colors` are shared by every font and merged before each entry. Static faces emit `font-weight` / `font-style` descriptors; variable `glyf` base fonts keep their axes and emit a weight range from `wght` (or an oblique range from `slnt`).

```ts
export default defineConfig({
  presets: [presetSecretGuard()],
  fonts: [
    { base: './fonts/Mono-Regular.ttf', family: 'Docs Mono', weight: 400 },
    { base: './fonts/Mono-Bold.ttf', family: 'Docs Mono', weight: 700 },
    { base: './fonts/Text-Variable.ttf', family: 'Docs Text' },
  ],
})
```

## How it works

1. TypeScript resolves presets/rules into a compilation plan per font: cMap glyph sequences, single-substitution maps, chained contextual rules, palette layers and new glyphs.
2. Rust `write-fonts` rewrites `glyf/loca/hmtx/hhea/maxp/head/post`, adds variant glyphs (including `skrifa` instances for `style.weight`), rebuilds `gvar` for variable bases, builds COLR v0/CPAL and GSUB (`calt`, chaining contextual format 3).
3. Node packs each TTF to WOFF2 with `wawoff2`, and Vite/CLI emit one hashed asset and `@font-face` per font.

## Current MVP limits

- Base font must be a TrueType (`glyf`) `.ttf`, static or variable; `.otf`/CFF and `.woff2` input are rejected. Variable `gvar` is rebuilt for appended glyphs, while `HVAR`/`VVAR` are dropped in favor of `gvar` phantom point deltas.
- Existing base GSUB is replaced when rules are present. GPOS kerning and other tables are preserved.
- Colors use COLR v0/CPAL solid fills, no COLR v1.
- unofont does not synthesize bold or italic outlines; provide a matching static base face or a variable base with the relevant axis.
- `boundary` cannot match at the absolute start/end of text. Presets default to no boundary.
- Presets and rules can target `calt` or `ss01`-`ss20` feature tags. Unicode-range micro fonts, on-demand subsetting, npm/Google Fonts base resolution and unplugin are deferred.
- Vite production builds emit `/assets/unofont-<hash>.woff2` and leave the absolute CSS URL as is (Vite prints an unresolved-url warning, output works).
