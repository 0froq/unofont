# unofont — official presets and underlying capabilities (whittle round 2)

## P1  What granularity should official presets have?
status: settled
evidence: the current catalog is 17 separate preset packages, each exposing one feature/topic factory; the product direction is "UnoCSS for fonts" with presets and literal rules both first-class and a slight preset-ecosystem emphasis; no composite preset exists yet.
decision: Atomic presets only. Each official preset package/factory covers one feature or semantic concern. There are no domain bundles or meta presets that combine other presets; users compose atomic presets in config registries.

## P2  How should the official atomic catalog resolve overlapping behaviors?
status: open
edges: raised-by->P1
evidence: 17 preset packages exist. `presetTemplateVars` defaults `mention: true` and matches `@handle`, while `presetMentions` also matches @mentions/#tags. `presetWritingLint` matches clichés with wavy underline, while `presetClicheUnderline` also matches cliché phrases with wavy underline. `presetBrandCasing` currently requires `options.words` while most factories default options to `{}`.
