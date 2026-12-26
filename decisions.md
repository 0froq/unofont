# unofont — project meaning (whittle)

## A1  What is unofont for, in one sentence, without implementation details?
status: settled
evidence: `package.json` says "Composable OpenType rule compiler, think UnoCSS for OpenType"; `docs/content/docs.md` opens with "unofont is a build-time OpenType compiler"; the landing page says "The font is the runtime"; the repo contains 12 rule primitives and 17 presets spanning OpenType table authoring and web-app text decoration.
decision: The mainline is "UnoCSS for fonts": a composable rule-and-preset authoring layer for font styling. The OpenType compiler is the execution backend and web-app text is a usage domain, not the identity.

## B1  Which part of UnoCSS is the analogy for unofont's product surface?
status: settled
edges: raised-by->A1
evidence: `packages-engine/core/src/define.ts` exposes `defineConfig`, rules and preset factories; `docs/unofont.config.ts` composes official presets with literal rules; `packages-integrations/vite` and `packages-engine/cli` are build integrations; there is no template scanner or on-demand subset step in the current codebase.
decision: Primary surface is the authoring model (defineConfig + rules + preset factories), with a slight secondary emphasis on the preset ecosystem and Vite/CLI integration. Static compile, no template scanning or on-demand subset.

## C1  Which authoring path is primary: presets or literal rules?
status: settled
edges: raised-by->B1
evidence: `docs/unofont.config.ts` puts 17 preset factories in `presets` plus a few literal rules; each preset is its own npm package and returns rules/theme; the docs showcase both a preset catalog and low-level rule types such as program/overlay.
decision: Both are first-class: official presets and literal rules share the same authoring model and documentation weight. Presets are packaged rule bundles, not a separate or secondary API.

## D1  Should unofont provide prebuilt utility classes and on-demand detection?
status: open
edges: raised-by->C1
evidence: the current repo has no CSS utility-class generator or template scanner; Vite and CLI statically compile every configured font; opt-in rules currently use OpenType feature tags via CSS `font-feature-settings` / `font-variant`; all configured rules ship in the one compiled font.
