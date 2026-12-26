# unofont — project meaning (whittle)

## A1  What is unofont for, in one sentence, without implementation details?
status: settled
evidence: `package.json` says "Composable OpenType rule compiler, think UnoCSS for OpenType"; `docs/content/docs.md` opens with "unofont is a build-time OpenType compiler"; the landing page says "The font is the runtime"; the repo contains 12 rule primitives and 17 presets spanning OpenType table authoring and web-app text decoration.
decision: The mainline is "UnoCSS for fonts": a composable rule-and-preset authoring layer for font styling. The OpenType compiler is the execution backend and web-app text is a usage domain, not the identity.

## B1  Which part of UnoCSS is the analogy for unofont's product surface?
status: open
edges: raised-by->A1
evidence: `packages-engine/core/src/define.ts` exposes `defineConfig`, rules and preset factories; `docs/unofont.config.ts` composes official presets with literal rules; `packages-integrations/vite` and `packages-engine/cli` are build integrations; there is no template scanner or on-demand subset step in the current codebase.
