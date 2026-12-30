---
title: Presets
description: Official preset packages for unofont, all exported as preset* factories.
order: 20
---

Each preset package exports one `preset*` factory that returns a `Preset` object (`name`, `rules`, optional `theme`). The `unofont` meta package re-exports them all under the same names.

| Preset | Export | Matches |
| --- | --- | --- |
| Template vars | `presetTemplateVars` | `{{ var }}`, `{order_id}`, `%s`, `$ENV`, `${VAR}`, `@handle` |
| Markdown | `presetMarkdown` | headings, block quotes, list markers, inline code, links, bold spans |
| Number groups | `presetNumberGroups` | long digit runs grouped visually without changing `textarea.value` |
| Secret guard | `presetSecretGuard` | API keys, tokens, bearer headers and cloud access keys |
| Writing lint | `presetWritingLint` | clichés, weasel words, double spaces and straight quotes |
| URL focus | `presetUrlFocus` | schemes and tracking query parameters |
| Brand casing | `presetBrandCasing` | case variants of canonical spellings like GitHub and JavaScript |
| Log colors | `presetLogColors` | uppercase `ERROR`, `WARN`, `INFO`, `DEBUG`, `FATAL` |
| Cliché underline | `presetClicheUnderline` | common cliché phrases with a wavy underline |
| Typo fix | `presetTypoFix` | curated English typos corrected visually, including length changes |
| Mentions | `presetMentions` | `@mentions`, `#tags` and `#channels` |
| Hex colors | `presetHex` | `#FF4F00` colored unicode dots |
| Shortcuts | `presetShortcuts` | `Ctrl+K`, `Cmd+Shift+P`, `Alt+Enter` |
| Search operators | `presetSearchOperators` | `path:guide`, `is:unread`, `repo:unofont` |
| Versions | `presetVersions` | `v1.2.3`, `v0.1.0-beta.1` |
| Metrics | `presetMetrics` | `42ms`, `280ms`, `99.5%` colored by threshold |
| Figures | `presetFigures` | oldstyle, superscript and subscript digits synthesized from any base font |

Most preset sections below have a live playground: edit that preset's options JSON or the preview text, and the same Rust WASM core recompiles that preset in your browser. Each preset also ships a build-time specimen from its own isolated config, so one preset never borrows styling from another. The call snippets and option tables are generated from the `Preset*Options` interfaces.

Rules accept `feature` (default `calt`) and `priority`. A preset's `feature` option applies to its rules; a rule-level `feature` overrides it. `presetFigures` sets standard per-rule tags (`onum`, `sups`, `subs`) instead of a preset-wide tag. See [Feature switches](#feature-switches).

## Template vars

::preset-playground{preset="template-vars"}
::

Colors brace spans, printf tokens, environment variables and mentions.

::preset-api{preset="template-vars"}
::

`presetTemplateVars` also matches `@handle` by default. Both it and `presetMentions` use the `@` prefix, so pass `presetTemplateVars({ mention: false })` when combining them. This keeps scoped handles like `@unofont/vite` highlighted through their full path.

## Markdown

::preset-playground{preset="markdown"}
::

Highlights Markdown syntax markers, headings, inline code, links and bold spans inside plain text.

::preset-api{preset="markdown"}
::

Headings style the whole line through a line-start prefix rule. `**bold**` and `__bold__` spans style the interior text and leave the delimiters in the marker color. On a variable base, `headingWeight` and `strongWeight` instance real heavier glyphs through `style.weight`, so headings and bold spans look bold in plain text fields.

### Markdown themes and colors

`presetMarkdown` ships light/dark token pairs for marker, heading, strong, inline code and link colors: `mdMarker`, `mdHeading`, `mdStrong`, `mdCode` and `mdLink`. Override them through `theme.colors` or the color options above.

`theme` accepts a Shiki/TextMate theme object or a `{ light, dark }` pair. Only theme color data is read. Shiki grammars, tokenizers and runtimes are not bundled. Markdown scopes such as `markup.heading`, `markup.bold`, `markup.inline.raw` and `markup.underline.link` map to the `md*` tokens, with built-in fallbacks when a scope is missing.

It also ships built-in [LiG](https://github.com/0froq/lig) themes: `'lig'`, `'lig-paper'`, `'lig-light'`, `'lig-dark'`, `'lig-light-paper'` and `'lig-dark-paper'`. LiG is bundled as a Markdown palette, not a Shiki grammar. The palettes follow LiG's `core/syntax.ts`: `markup.heading` and `markup.strong` map to `text.strong`, `markup.raw` to `text.primary`, `markup.link` to `syntax.constant`, and punctuation to `syntax.punctuation`. This docs site uses `presetMarkdown({ theme: 'lig-paper' })` without overrides.

```ts
import githubLight from '@shikijs/themes/github-light'
import githubDark from '@shikijs/themes/github-dark'
import { defineConfig, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './public/fonts/JetBrainsMono-Variable.ttf',
  presets: [
    presetMarkdown({ theme: { light: githubLight, dark: githubDark } }),
  ],
})
```

Explicit colors are passed under `colors` (`heading`, `strong`, `code`, `link`, `marker`) and override theme-derived tokens. `features` toggles syntax groups and `strikethrough` is its own feature. `sizes` controls relative glyph size per role. `charset` controls which characters may appear inside spans and heading lines; it defaults to `U+0020-007E` and accepts a literal string, `{ chars, ranges }`, or `{ all: true }` for every mapped glyph.

## Number groups

::preset-playground{preset="number-groups"}
::

Adds visual advance after each thousands boundary digit run.

::preset-api{preset="number-groups"}
::

The text itself is unchanged. `1000000` stays seven ASCII digits with no inserted separators, even when `separator: ','` draws commas visually.

## Secret guard

::preset-playground{preset="secret-guard"}
::

Flags token prefixes and optionally masks the token body.

::preset-api{preset="secret-guard"}
::

A visual mask is not redaction. The original characters remain in the DOM, field value and clipboard.

## URL focus

::preset-playground{preset="url-focus"}
::

Dims URL schemes and tracking query parameters.

::preset-api{preset="url-focus"}
::

## Brand casing

::preset-playground{preset="brand-casing"}
::

Rewrites common case variants of canonical brand spellings.

::preset-api{preset="brand-casing"}
::

The canonical spelling is visual only. Copying `github` still gives `github`.

## Log colors

::preset-playground{preset="log-colors"}
::

Colors log level words such as `ERROR`, `WARN`, `INFO` and `DEBUG`.

::preset-api{preset="log-colors"}
::

## Writing lint

::preset-playground{preset="writing-lint"}
::

Underlines clichés, weasel words, double spaces and optionally straight quotes.

::preset-api{preset="writing-lint"}
::

The default cliché list is static in `packages-presets/preset-cliche-underline/src/index.ts` and `preset-writing-lint/src/index.ts`.

## Cliché underline

::preset-playground{preset="cliche-underline"}
::

Underlines common English clichés with a wavy glyph layer.

::preset-api{preset="cliche-underline"}
::

## Typo fix

::preset-playground{preset="typo-fix"}
::

Corrects curated English typos visually, including corrections that change length.

::preset-api{preset="typo-fix"}
::

Corrections use ligature rules backed by composite glyphs. Copied text keeps the original typo. Only same-word matches in the curated list are corrected.

## Mentions

::preset-playground{preset="mentions"}
::

`presetMentions` colors `@mentions` and `#tags`. A left boundary keeps emails like user@example.com plain. Options cover `mentionColor`, `tagColor`, `mentionTail` and `tagTail`. See [Web app text](/guide/web-apps#mentions).

::preset-api{preset="mentions"}
::

## Hex colors

::preset-playground{preset="hex"}
::

`presetHex` replaces the `#` in `#RRGGBB` with a colored Unicode dot (`●` by default), quantized to `levels` per channel (default 8, 512 colors). `short: true` also matches `#RGB`. See [Web app text](/guide/web-apps#hex-colors).

::preset-api{preset="hex"}
::

## Shortcuts

::preset-playground{preset="shortcuts"}
::

`presetShortcuts` draws padded keycap chips from the UI kbd language: unified text color, optional variable weight on the final key, soft fill, border and bottom shadow. See [Web app text](/guide/web-apps#shortcuts).

::preset-api{preset="shortcuts"}
::

## Search operators

::preset-playground{preset="search-operators"}
::

`presetSearchOperators` colors `path:guide`, `title:rules`, `is:unread` and other `name:value` operators while leaving values in the normal text color unless `valueColor` is set. The docs search box uses this preset. See [Web app text](/guide/web-apps#search-operators).

::preset-api{preset="search-operators"}
::

## Versions

::preset-playground{preset="versions"}
::

`presetVersions` colors version strings such as `v1.2.3` and `v0.1.0-beta.1` with taze-style major (red), minor (cyan) and patch (green) tiers. The left boundary and digit tail start skip words like version or rev2. See [Web app text](/guide/web-apps#versions).

::preset-api{preset="versions"}
::

## Metrics

::preset-playground{preset="metrics"}
::

`presetMetrics` colors numbers and units by magnitude. Pass your own `metrics` groups to configure units and stop ranges per app. Stops use an inclusive `upTo`; omit `upTo` on the final stop to catch larger values. This site uses 80/400 ms and 60/85 % ranges. See [Web app text](/guide/web-apps#metrics).

::preset-api{preset="metrics"}
::

## Figures

::preset-playground{preset="figures"}
::

::preset-api{preset="figures"}
::

`presetFigures` generates positional digits from the base font's existing digit glyphs and exposes them under standard OpenType features: oldstyle figures (`onum`), superscripts (`sups`) and subscripts (`subs`). Enable them from CSS with `font-feature-settings: 'onum' 1`, `'sups' 1` or `'subs' 1`. The playground shows feature tabs for the same specimen. Every generated glyph is a transformed outline, so this works on fonts that never shipped those variants.

## Feature tags

Every preset and rule accepts `feature`, defaulting to `calt`. Any four-character OpenType tag is accepted, including `liga`, `onum`, `sups`, `smcp` and `ss01` through `ss20`. Use a tag to make a preset or rule opt-in from CSS:

```ts
export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  presets: [presetTypoFix({ feature: 'ss12' })],
})
```

```css
.highlight-typos {
  font-feature-settings: 'ss12' 1;
}
```

`font-feature-settings: 'calt' 0` disables the default rules. Rule-level `feature` overrides the preset feature.

## Light and dark palettes

Colors accept a light/dark pair in theme tokens: `{ light: '#be123c', dark: '#ff7b93' }`. The font ships CPAL v1 with light and dark palettes, so one `.woff2` switches with CSS without a second font file:

```css
.unofont-auto {
  font-palette: light;
}

@media (prefers-color-scheme: dark) {
  .unofont-auto {
    font-palette: dark;
  }
}
```

`font-palette: normal` uses the first light palette. Foreground layers still follow CSS `color`.
