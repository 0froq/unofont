# unofont — official presets and underlying capabilities (whittle round 2)

## P1  What granularity should official presets have?
status: settled
evidence: the current catalog is 17 separate preset packages, each exposing one feature/topic factory; the product direction is "UnoCSS for fonts" with presets and literal rules both first-class and a slight preset-ecosystem emphasis; no composite preset exists yet.
decision: Atomic presets only. Each official preset package/factory covers one feature or semantic concern. There are no domain bundles or meta presets that combine other presets; users compose atomic presets in config registries.

## P2  How should the official atomic catalog resolve overlapping behaviors?
status: dropped
edges: raised-by->P1
evidence: 17 preset packages exist with overlapping behaviors (template-vars/mentions, writing-lint/cliche-underline).

## P3  What should the clean-slate official atomic preset catalog contain?
status: settled
edges: supersedes->P2, raised-by->P1
evidence: user rejected incremental add/remove on the current 17-package catalog; product direction is "UnoCSS for fonts" with presets as the only prebuilt offerings; user reviewed the clean-slate draft and selected the v1 atoms.
decision: Clean-slate v1 atomic catalog: presetMarkdown, presetTemplates (without @mention), presetMentions, presetHexColors, presetUrls, presetShortcuts, presetLogs, presetSecrets, presetVersions, presetMetrics, presetNumberGroups, presetProseLint, presetTypos. Search operators removed; figures deferred; cliche underline folded into prose lint.

## Q1  How should presetHexColors expose marker/position/foreground/background rendering?
status: open
edges: raised-by->P3
evidence: current presetHex replaces # in #RRGGBB with a colored Unicode dot quantized to 8 levels/channel; user requested configurable position, marker character, or rendering as text foreground/background; core has hex-color rule and CPAL palette but no glyph-layer foreground/background variants for hex values.

## Q2  What capability can support metric progress bars or underline progress indicators?
status: open
edges: raised-by->P3
evidence: current presetMetrics classifies number + unit values into threshold ranges and colors them; user brainstormed a small progress bar rendered before/after the value or an underline-as-progress-bar; font shaping cannot compute arbitrary continuous arithmetic at runtime.

## Q3  What modes should presetTypos expose for correction and error indication?
status: open
edges: raised-by->P3
evidence: current presetTypoFix uses a curated typo list and ligature replacement; user wants configurable auto-correct, red/green addition/deletion diff, or underline/decoration indicating the wrong word.

## Q4  Does presetBrandCasing remain in the v1 catalog?
status: open
edges: raised-by->P3
evidence: the clean-slate draft listed presetBrandCasing under prose/quality; user's catalog feedback covered the other atoms but did not mention brand casing; current presetBrandCasing requires options.words.
