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
status: settled
edges: raised-by->P3
evidence: current presetHex replaces # in #RRGGBB with a colored Unicode dot quantized to 8 levels/channel; user requested configurable position, marker character, or rendering as text foreground/background; core has hex-color rule and CPAL palette but no glyph-layer foreground/background variants for hex values.
decision: Support marker, foreground, background and underline render modes in v1; default is the prefix marker dot. Marker mode defaults to placing a configurable dot before the hex token without replacing #; marker position and marker character are configurable. Support #RGB, #RRGGBB and #RRGGBBAA by default with custom pattern support; foreground/background choose color by automatic contrast.

## Q2  What capability can support metric progress bars or underline progress indicators?
status: settled
edges: raised-by->P3
evidence: current presetMetrics classifies number + unit values into threshold ranges and colors them; user brainstormed a small progress bar rendered before/after the value or an underline-as-progress-bar; font shaping cannot compute arbitrary continuous arithmetic at runtime.
decision: Option A for v1: threshold coloring only, no progress bar or underline progress indicator. Progress-bar ideas remain deferred for later capability design.

## Q3  What modes should presetTypos expose for correction and error indication?
status: settled
edges: raised-by->P3
evidence: current presetTypoFix uses a curated typo list and ligature replacement; user wants configurable auto-correct, red/green addition/deletion diff, or underline decoration indicating the wrong word; user also requires custom typo data to be supported well.
decision: Keep user-supplied typo data as a supported typed option and support configurable modes: auto-correct, red/green addition/deletion diff, and underline/decoration error indication. Default mode is auto-correct (revisit if needed).

## Q4  Does presetBrandCasing remain in the v1 catalog?
status: settled
edges: raised-by->P3
evidence: the clean-slate draft listed presetBrandCasing under prose/quality; user's catalog feedback covered other atoms but did not mention brand casing; current presetBrandCasing requires options.words; user asked whether to give a default brand list, allow empty options = {}, or fold it into the lint preset.
decision: Keep presetBrandCasing as a separate atomic preset (not inside ProseLint). Support an optional built-in minimal brand word list controlled by a configuration option; user-supplied words remain supported. Exact replace/extend semantics follow the R1 custom-data convention.

## R1  What convention should presets use for user-supplied custom data?
status: settled
edges: raised-by->Q3
evidence: user requires unofont presets to handle imported custom data well; presets currently accept domain-specific data maps/lists such as typos, cliches, words, trackingParams, operators, modifiers, level maps and metric groups; there is no shared convention for replacing vs extending built-in defaults or loading external data.
decision: Both: each preset keeps domain-named typed data options; a shared helper marks extending built-in defaults (bare value replaces built-ins, helper extends/overrides them); optional built-in minimal lists are enabled by explicit config such as builtins: true. Custom data imported from TS/JSON/files is passed directly as typed values.

## S1  What should presetMarkdown v1 options be?
status: open
edges: raised-by->R1
evidence: `PresetMarkdownOptions` currently has flat `markerColor`, `headingColor`, `headingWeight`, `strongColor`, `strongWeight`, `codeColor`, `linkColor`, `content`, `theme`, seven boolean feature switches, `feature`, `priority`; preset generates heading/blockquote/list/hr word rules, inline-code/strong/link span rules, and theme colors.
