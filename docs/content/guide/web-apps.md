---
title: Web app text
description: Mentions, shortcuts, search operators, versions and numeric metrics for real product text.
order: 17
---

These presets target text people actually type in web apps: comments, chat, notes, help text, search boxes, changelogs and dashboards. This page is rendered with the compiled `Unofont Docs` family, so the examples below are real glyph output rather than screenshots.

## Mentions

`presetMentions` colors @mentions and #tags in plain text. The default left boundary skips email addresses such as user@example.com while matching @0froq, @unofont/vite and #release-notes in normal prose.

Write a comment like "Thanks @0froq, moving this to #design and pinging @unofont/vite" and the handles are colored while the text value stays unchanged.

```ts
presetMentions({
  colors: { mention: 'mention', tag: 'tag' },
  features: { mentions: true, tags: true },
})
```

| Option | Default | Description |
| --- | --- | --- |
| `features.mentions` | `true` | Match `@handle` tokens. |
| `features.tags` | `true` | Match `#tag` and `#channel` tokens. |
| `colors.mention` | `mention` | Mention color token, hex or light/dark pair. |
| `colors.tag` | `tag` | Tag color token, hex or light/dark pair. |
| `chars.mention` | letters, digits, `/_.-` | Charset allowed after `@`. |
| `chars.tag` | letters, digits, `_-` | Charset allowed after `#`. |
| `boundary` | `'left'` | Reject matches after a word glyph, such as email addresses. |

## Hex colors

`presetHex` turns `#RRGGBB` colors such as #FF4F00 or #f4f2ec into a colored Unicode dot (`●` by default). It matches upper and lower case hex digits and quantizes each RGB channel into `levels` steps. The default of 8 levels gives 512 colors and keeps the compiled font compact.

Brand orange #FF4F00, paper #f4f2ec and the dark canvas #111113 stay plain text. Only their `#` becomes a colored dot. Hashtags such as #design and three-digit strings like #abc stay untouched unless `short: true` is set.

```ts
presetHex({ levels: 8, short: false, dot: '●' })
```

| Option | Default | Description |
| --- | --- | --- |
| `levels` | `8` | Quantization levels per RGB channel, from 2 to 16. |
| `short` | `false` | Also match 3-digit `#RGB` colors. |
| `dot` | `'●'` | Unicode dot used as the color marker. Falls back to `•` or `○` if the base font lacks it. |

## Shortcuts

`presetShortcuts` draws padded keycap chips inspired by the UI `kbd` style: each key gets a soft fill, a thin border and a small bottom shadow, all text shares one foreground color, and an optional `weight` can emphasize the final key when the base font has a variable `wght` axis. Combos such as Ctrl+K, Cmd+Shift+P, Alt+Enter and Shift+Tab keep their normal text values.

The docs search field in the header uses the same compiled font: its Ctrl+K hint and any `path:` operators typed into the input are rendered by the font itself.

```ts
presetShortcuts({
  modifiers: ['Ctrl', 'Cmd', 'Alt', 'Shift'],
})
```

| Option | Default | Description |
| --- | --- | --- |
| `modifiers` | Ctrl, Control, Cmd, Command, Alt, Option, Shift, Meta, Super | Modifier names without the trailing `+`. |
| `tail` | letters, digits, `+` | Characters allowed in the key part and extra combinations. |
| `color` | `shortcut` | Shortcut text color token, hex or light/dark pair. |
| `weight` | none | Optional variable weight for the key part; ignored on static bases. |
| `boundary` | `'left'` | Reject matches inside a longer word. |

Keycap colors come from `shortcutBg` and `shortcutBorder` theme tokens (defaults match the docs `kbd` palette).

## Search operators

`presetSearchOperators` styles `name:value` pairs in search inputs. Operators get the operator color; values keep the normal text color unless `valueColor` is set.

The docs search box at the top provides full-text search through Nuxt Content's `useSearchCollection('docs')`. It understands path:guide, title:rules and section:guide, supports Ctrl+K to focus and Cmd+K / Ctrl+K from anywhere, and filters results live as you type or edit those operators.

```ts
presetSearchOperators({
  operators: ['path', 'title', 'section'],
})
```

| Option | Default | Description |
| --- | --- | --- |
| `operators` | common mail, issue and docs operators | Operator names without the colon. |
| `operatorColor` | `queryOperator` | Color for the operator name and colon. |
| `valueColor` | none | Optional color for the value. Omit to keep the normal text color. |
| `tail` | letters, digits, `_-.@:/+*?` | Characters allowed in the value. |
| `boundary` | `'left'` | Reject matches inside a longer word. |

## Versions

`presetVersions` colors version strings such as v1.2.3, v0.0.1-beta.1 and v2.0.0+build.1. It uses taze's three version colors: major parts are red, minor parts are cyan and patch parts are green. The `v` prefix and dots use a muted tone. The left boundary keeps ordinary words like "version" or "rev2.0" untouched.

The current docs edition ships as v0.0.1. The next planned release is v0.1.0, with prerelease builds named v0.1.0-beta.1.

```ts
presetVersions({
  prefixes: ['v'],
  colors: ['versionMajor', 'versionMinor', 'versionPatch'],
})

// Or one color for the entire version:
presetVersions({ color: '#0f766e' })
```

| Option | Default | Description |
| --- | --- | --- |
| `prefixes` | `['v']` | Version prefixes to match. |
| `colors` | taze tiers | `[major, minor, patch]` colors. Defaults to taze red, cyan and green. |
| `color` | none | One color for the entire version string. Cannot combine with `colors`. |
| `prefixColor` | `versionPrefix` | Prefix color when using `colors` or defaults. |
| `dotColor` | `versionDot` | Dot separator color when using `colors` or defaults. |

## Metrics

`presetMetrics` colors a number and its unit by magnitude. Stops are sorted ascending. A value up to a stop's `upTo` gets that stop's color; an omitted `upTo` on the last stop catches everything larger.

The stops are fully configurable per unit. On this site, a request that finishes in 42ms is good, 280ms is a warning and 1200ms is bad (80ms / 400ms cutoffs). A cache hit rate of 96% is good, 65% is a warning and 22% is bad (60% / 85% cutoffs). Decimal values use the same comparison: 99.5% is good and 40.5% is bad.

```ts
presetMetrics({
  metrics: [
    {
      unit: 'ms',
      thresholds: [
        { upTo: 80, color: 'metricGood' },
        { upTo: 400, color: 'metricWarn' },
        { color: 'metricBad' },
      ],
    },
    {
      unit: '%',
      thresholds: [
        { upTo: 60, color: 'metricBad' },
        { upTo: 85, color: 'metricWarn' },
        { color: 'metricGood' },
      ],
    },
  ],
})
```

| Option | Default | Description |
| --- | --- | --- |
| `metrics` | `ms` and `%` stops | Array of `{ unit, thresholds }` groups. |
| `colorUnit` | `true` | Color the unit (and decimal point) with the same tier color. |
| `maxDigits` | `5` | Maximum integer digits handled per number. |
| `maxFractionDigits` | `2` | Maximum fraction digits handled per number. |
| `colors` | `metricGood`, `metricWarn`, `metricBad` | Extra or overriding theme color tokens. |

Numbers outside the configured digit and fraction limits are left alone. Unit matching is case-sensitive, so `ms`, `%`, `px`, `KB` and `MB` can use separate threshold sets.

## All together

A single paragraph can mix every preset without markup. Here is a real product-style example: thanks @0froq, moving this to #design with brand #FF4F00 on #f4f2ec. Press Ctrl+K or Cmd+Shift+P to search path:guide title:rules section:guide. Shipped v0.1.0 in 42ms at 96%, with 280ms warning and 22% bad. ERROR: retry the request and WARN: slow query.

The typed text stays exactly as written. Copying gives back the original characters, including @0froq, #FF4F00, Ctrl+K, v0.1.0 and 42ms.

## Choosing presets for an app

- Chat, comments and notes: mentions, shortcuts, links and secrets.
- Design notes and color tokens: hex color dots.
- Search and filter fields: search operators.
- Release notes and changelogs: versions, brand casing and typo fixes.
- Dashboards and log tables: metrics, log colors and number groups.
- Raw Markdown editors: `presetMarkdown`, including variable-weight headings and bold spans.
