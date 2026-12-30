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
status: settled
edges: raised-by->R1
evidence: `PresetMarkdownOptions` currently has flat `markerColor`, `headingColor`, `headingWeight`, `strongColor`, `strongWeight`, `codeColor`, `linkColor`, `content`, `theme`, seven boolean feature switches, `feature`, `priority`; preset generates heading/blockquote/list/hr word rules, inline-code/strong/link span rules, and theme colors.
decision: Group colors and weights, group syntax switches under `features` (including separate `strikethrough`), drop the public `content` option, and let explicit `colors` override `theme`. Common `feature`/`priority` options remain.

## S2  Can presetMarkdown control font size, indentation and strikethrough from syntax?
status: settled
edges: raised-by->S1
evidence: current TextStyle has color, underline, weight and position only; no scale/size or strike channel; `alternate` rules can transform outlines but are not applied to arbitrary styled spans; GPOS `position` can add advance/x offsets to glyphs; browser line-height and wrapped-line indentation are outside font shaping.
decision: Add core `style.size` as a relative scale factor that synthesizes scaled glyph outlines and advances, and expose optional `presetMarkdown` `sizes: { heading, strong, code }`. Do not expose indentation because only line-start prefix advance is possible and wrapped-line indentation is CSS-controlled. Strikethrough is a separate Markdown feature and needs its own core strike decoration capability.

## S3  What core capability should render Markdown strikethrough?
status: settled
edges: raised-by->S2
evidence: core TextStyle currently has `underline` only; Markdown `~~text~~` is parsed by `presetMarkdown` but has no line-through layer; a strike line can be drawn as a glyph layer akin to underline.
decision: Add core `style.strike` (`boolean | { color }`) rendering a horizontal strike layer, and keep `strikethrough` as its own `presetMarkdown.features` switch with a `~~` span rule.

## S4  How should Markdown spans and headings allow non-ASCII text such as Chinese?
status: settled
edges: raised-by->S1
evidence: presetMarkdown previously restricted span `content` to printable ASCII and heading prefix `tail` to printable ASCII; core span without `content` already defaults to every mapped glyph; core prefix `tail` only accepted a character string; Chinese glyphs exist only in fonts whose cmap includes them.
decision: Remove the public `content` option and leave Markdown span content unset so every mapped glyph in the base font (including Chinese) is eligible. Extend core prefix `tail` to accept `true` meaning every mapped glyph except line breaks, and use it for Markdown headings. Note: this can synthesize many carrier glyphs for large base fonts.

## S5  How should Markdown expose a character set for spans and heading lines?
status: settled
edges: raised-by->S4
evidence: removing `content` and using all mapped glyphs made Geist Markdown compile about 10k new glyphs and slowed docs build; core SpanRule.content and PrefixRule.tail currently accept literal character strings, and core now allows `tail: true` for all mapped glyphs except line breaks; earlier D1 excluded automatic template/source scanning.
decision: Expose `presetMarkdown.charset`: literal string, `{ chars?, ranges?, all? }`; ranges use U+XXXX or U+XXXX-U+YYYY. Default is `U+0020-007E` (small default). `all: true` opts into every mapped glyph. The resolved set applies to Markdown span content and heading line tail. Explicit chars/ranges can carry CJK or actual app-used characters; automatic source scanning remains out of scope.

## T1  What should presetTemplates v1 options be?
status: settled
edges: raised-by->S5
evidence: current presetTemplateVars exposes flat doubleBrace, dollarBrace, brace, printf, dollar, mention, color, delimiterColor, content, feature and priority; mention overlaps presetMentions and should be removed; span content defaults to printable ASCII and needs the new charset convention.
decision: Rename the package/export to `presetTemplates` and use grouped options: `colors: { variable, delimiter }`, `features: { doubleBrace, dollarBrace, brace, printf, dollar }`, `charset` using the shared CharsetInput convention (default U+0020-007E), plus `feature`/`priority`. Remove `mention` and `content`; keep the printf token list fixed.

## T2  What should template sample/example rendering do?
status: dropped
edges: raised-by->T1
evidence: user proposed rendering a sample instance for template placeholders such as time placeholders above or in some display form; current preset only styles literal template syntax; no sample-value or date/time resolution exists in core or preset.

## T3  Template sample rendering is out of scope
status: settled
edges: supersedes->T2, raised-by->T1
evidence: user decided the template sample/example rendering feature is not necessary and should not be built.
decision: Do not add sample-value or example rendering to presetTemplates or core; presetTemplates stays syntax styling only.

## U1  What should presetMentions v1 options be?
status: settled
edges: raised-by->T3
evidence: current presetMentions exposes flat mentions, tags, mentionColor, tagColor, mentionTail, tagTail, boundary, feature and priority; rules are prefix rules for @ and # with default ASCII tails; docs describe color tokens mention/tag and left boundary skipping emails.
decision: Group options as `colors: { mention, tag }`, `features: { mentions, tags }`, `chars: { mention?, tag? }` using shared CharsetInput (defaults letters/digits plus current punctuation), plus `boundary`, `feature` and `priority`. Prefixes @/# stay fixed; boundary defaults to left.
