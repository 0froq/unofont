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
status: open
edges: supersedes->P2, raised-by->P1
evidence: user rejected incremental add/remove on the current 17-package catalog; product direction is "UnoCSS for fonts" with presets as the only prebuilt offerings; candidate clean-slate domains are markup syntax, inline app tokens, developer text, structured values, prose/typo quality, and font figure features; underlying rule capabilities should be derived from the chosen atoms.
