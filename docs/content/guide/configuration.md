---
title: Configuration
description: Config fields, multiple fonts, variable fonts, presets, themes and CSS interaction.
order: 10
---

Declare rules in `unofont.config.ts` and default-export `defineConfig`.

```ts
import { defineConfig, presetMarkdown, presetSecretGuard } from 'unofont'

export default defineConfig({
  base: './public/fonts/JetBrainsMono-Variable.ttf',
  family: 'Unofont Docs',
  theme: {
    colors: { error: '#e5484d', warn: '#f5a524' },
  },
  presets: [
    presetMarkdown({ theme: 'lig-paper' }),
    presetSecretGuard({ maskString: '■' }),
  ],
  rules: [
    {
      type: 'word',
      pattern: 'TODO',
      style: { color: '#f97316', underline: 'straight', weight: 700 },
      priority: 10,
    },
  ],
})
```

## Fields

| Field | Description |
| --- | --- |
| `base` | Local TrueType `.ttf` path relative to the config file. Static or variable `glyf` font. Required for a single-font config. |
| `family` | Output `font-family` name. Defaults to `output.family` or `Unofont`. |
| `weight` | Optional CSS `font-weight` descriptor for a static face. Variable fonts infer a range from the `wght` axis unless this is set. |
| `style` | Optional CSS `font-style`: `'normal'`, `'italic'` or `'oblique'`. Inferred from the base font when omitted. |
| `presets` | Preset objects, factories or nested preset lists. |
| `rules` | Literal rules. User rules add 1000 priority over preset rules. |
| `theme.colors` | Named color tokens such as `error`, `warn`, `urlDim` or `mdStrong`. |
| `output.dir` | Default output directory for the CLI. |
| `output.family` | Default family for fonts that do not set one. |
| `fonts` | Array of per-font configs for multiple faces. Cannot be combined with `base`. |

Every font entry in `fonts` accepts `base`, `family`, `weight`, `style`, `presets`, `rules` and `theme`. Top-level `presets`, `rules` and `theme` are shared defaults applied to every font before its own entries.

## Multiple fonts

Use `fonts` for several faces. Top-level `presets`, `rules` and `theme.colors` apply to every font first, then each entry adds its own values.

```ts
export default defineConfig({
  presets: [presetSecretGuard({ maskString: '■' })],
  rules: [{ type: 'word', pattern: 'TODO', style: { color: '#f97316' } }],
  fonts: [
    {
      base: './public/fonts/JetBrainsMono-Regular.ttf',
      family: 'Docs Mono',
      weight: 400,
      presets: [presetMarkdown()],
    },
    {
      base: './public/fonts/JetBrainsMono-Bold.ttf',
      family: 'Docs Mono',
      weight: 700,
      presets: [presetMarkdown()],
    },
    {
      base: './public/fonts/Newsreader-Regular.ttf',
      family: 'Docs Serif',
      weight: 400,
    },
  ],
})
```

Merge order:

- Presets: global presets, then the font's presets. Nested presets flatten first. Duplicate preset names keep the first occurrence. `enforce: 'pre'` runs before ordinary presets and `enforce: 'post'` after them.
- Rules: global rules, then the font's rules.
- Theme: preset colors in preset order, then global `theme.colors`, then the font's `theme.colors`.
- The same `family` with different `weight` or `style` pairs becomes one CSS font family.

`docs` and fonts are independent plans. Each base font gets its own `buildPlan`, glyph IDs and `@font-face`.

```ts
import { resolveConfigs } from '@unofont/core'

const fonts = resolveConfigs(config)
// one ResolvedConfig per configured font
```

`resolveConfig()` still returns one config and throws when the config defines several fonts. A config cannot set both `base` and `fonts`, and `fonts` must contain at least one entry.

## Variable fonts

Pass a variable TrueType `.ttf` as `base`. The compiler reads its `fvar` axes and reports weight, italic metadata and axes from `inspect()`.

- `fvar`, `avar`, `STAT`, `MVAR` and other non-rewritten tables are preserved.
- `gvar` is rebuilt for appended glyphs. New variant glyphs copy or sum phantom-point deltas from their origin glyphs so advances follow the axes.
- `HVAR` and `VVAR` are dropped so `gvar` phantom deltas drive advances consistently.
- CSS `@font-face` gets a weight range from `wght`, for example `font-weight: 200 900;`.
- A `slnt` axis produces `font-style: oblique <min>deg <max>deg;`.
- Static faces emit a single `font-weight` and `font-style`.

Weight and style describe how the browser chooses a `@font-face`. unofont does not slant outlines synthetically: use an italic or oblique base for a real italic face, or a separate bold base in `fonts` for a true bold face.

Rule-level `style.weight` can also instance heavier glyphs from a variable base into the same compiled font. The compiler uses `skrifa` to draw the glyph outline at the requested `wght` value and adds it as a static glyph. `presetMarkdown` uses this for headings and bold spans. Static bases ignore `style.weight` and keep their default weight.

```ts
{
  type: 'word',
  pattern: 'TODO',
  style: { color: '#f97316', weight: 700 },
}
```

## Presets

A preset returns `{ name, rules?, theme?, feature?, priority?, presets?, enforce?, meta?, docs? }`. Built-in presets are plain factories exported by the `unofont` meta package.

```ts
import { defineConfig, presetLogColors, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  family: 'Docs Mono',
  presets: [presetLogColors(), presetMarkdown({ theme: 'lig-paper' })],
})
```

See [Presets](/guide/presets) for every official preset and its options.

## Custom rules and presets

`defineRule` returns a typed rule unchanged. `definePreset` accepts a preset object or a factory that builds one from options. Preset factories can be called with options, passed directly without options, or nested through `presets`.

```ts
import { defineConfig, definePreset, defineRule, presetMarkdown } from 'unofont'

const reviewRule = defineRule({
  type: 'word',
  pattern: 'TODO',
  style: { color: 'review', underline: 'straight' },
})

const reviewPreset = definePreset((options: { color?: string } = {}) => ({
  name: 'review',
  theme: { colors: { review: options.color ?? '#f97316' } },
  rules: [reviewRule],
}))

const docsPreset = definePreset({
  name: 'docs',
  presets: [presetMarkdown(), reviewPreset({ color: '#e11d48' })],
})

export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  family: 'Unofont',
  presets: [docsPreset, presetMarkdown],
})
```

- Nested presets flatten. Duplicate preset names keep the first one.
- `enforce: 'pre'` runs before ordinary presets and `enforce: 'post'` runs after them.
- Preset theme colors merge in preset order, then `config.theme.colors` overrides them.
- User `rules` are added after preset rules with their priority boost.
- Preset factories are synchronous. Passing a factory directly calls it with no options.

## Theme and color tokens

`theme.colors` maps token names to color values. A color value is a hex color, another token name, or a `{ light, dark }` pair:

```ts
theme: {
  colors: {
    review: '#e11d48',
    'brand-ink': { light: '#1a1917', dark: '#f2f0ea' },
  },
}
```

Color inputs accept `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, theme tokens and `{ light, dark }` pairs. Invalid hex values or unknown tokens fail at plan time with a readable error.

`theme.palettes` adds custom CPAL v1 palettes. Each palette can overlay token colors, choose `mode: 'light' | 'dark'` for `{ light, dark }` color pairs, and set a CPAL `type` flag:

```ts
theme: {
  colors: { brand: '#111111' },
  palettes: [
    { name: 'paper', colors: { brand: '#ff0000' }, type: 1 },
    { name: 'ink', colors: { brand: '#00ff00' }, mode: 'dark', type: 2 },
    { name: 'neon', colors: { brand: '#0000ff' }, type: 3 },
  ],
}
```

Select a custom palette with CSS `@font-palette-values`, for example `@font-palette-values --neon { font-family: 'My Font'; base-palette: 2; }` and `font-palette: --neon`. The first palette stays the default.

## CSS interaction

- **Color and inherited text color.** Glyph layers using CPAL index `0xFFFF` draw with the CSS foreground color. Normal text and foreground underlines follow `color`, `color: inherit` and theme changes. A rule with an explicit color token, or an underline with its own color, uses a fixed CPAL palette entry and ignores CSS `color` for that layer. `ERROR` stays red even if the element sets `color: blue`.
- **`font-family`.** Point the element at the compiled family from the config. Font size, line height, letter spacing and text alignment behave like any other webfont. `font-weight` selects a matching static face or a variable `wght` axis. Synthetic bold is controlled by the browser and is not guaranteed to align with layered glyphs.
- **Feature switches.** Rules default to `calt` and accept any four-character tag such as `liga`, `onum`, `sups`, `smcp` or `ss12`. Toggle with `font-feature-settings: 'ss12' 1`. `font-feature-settings: 'calt' 0` disables the default rules.
- **Light, dark and custom palettes.** Theme colors can be `{ light, dark }` pairs or a custom `theme.palettes` list. The compiled font includes CPAL v1 palettes with the requested flags, so one file switches with `font-palette`. Foreground layers still follow CSS `color`.
- **Decorations and paint.** CSS `text-decoration`, `background`, `opacity` and `filter` apply to the element normally. Glyph-level underline layers are drawn by the font, independently of CSS `text-decoration`. `-webkit-text-fill-color` changes the foreground used by `0xFFFF` layers in WebKit.

## API

`@unofont/core` exports:

| Export | Purpose |
| --- | --- |
| `defineConfig`, `defineRule`, `definePreset` | Typed config helpers. |
| `resolveConfig`, `resolveConfigs` | Resolve presets, theme and fonts into build configs. |
| `resolvePreset`, `resolvePresets` | Resolve and flatten preset inputs. |
| `buildPlan` | Build a `CompilePlan` from a resolved config and inspected font. |
| `createCompiler` | Load the WASM compiler and call `inspect`, `extract` or `compile`. |
| `createRuntimeCompiler` | Browser-safe LRU cache over a base font: inspect once, build and compile resolved configs or plans, reuse identical plans. |
| `plannedGlyphSummary` | Summarize generated glyphs for debugging. |
| `rect`, `roundedRect`, `circle` | Contour helpers that return point lists for overlay layers. |

`@unofont/core/node` exports `buildFont`, `buildFonts`, `renderFontFace`, `resolveFontFace`, `contentHash`, `loadCompiler` and `resolveBaseFontPath`. See [How it works](/guide/how-it-works) for the pipeline.
