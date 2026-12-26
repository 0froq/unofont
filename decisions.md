# unofont — project meaning (whittle)

## A1  What is unofont for, in one sentence, without implementation details?
status: dropped
evidence: `package.json` says "Composable OpenType rule compiler, think UnoCSS for OpenType"; `docs/content/docs.md` opens with "unofont is a build-time OpenType compiler"; the landing page says "The font is the runtime"; the repo contains 12 rule primitives and 17 presets spanning OpenType table authoring and web-app text decoration.

## A2  What is the product's deliverable and what does the API control?
status: settled
edges: supersedes->A1
evidence: user dropped CSS/utility-class framing and stated the core is a briefly compiled font whose generation rules are controlled by the API; the repo contains a rule/preset API that compiles to OpenType tables and emits TTF/WOFF2 fonts, plus `createRuntimeCompiler` for in-browser compilation.
decision: unofont delivers a compiled font produced by a short compilation from rules/presets configured through its API. The font binary is the product; the API controls font generation. It is not a CSS utility-class library or a runtime CSS styling layer.

## B1  Which part of UnoCSS is the analogy for unofont's product surface?
status: settled
edges: raised-by->A2
evidence: `packages-engine/core/src/define.ts` exposes `defineConfig`, rules and preset factories; `docs/unofont.config.ts` composes official presets with literal rules; `packages-integrations/vite` and `packages-engine/cli` are build integrations; there is no template scanner or on-demand subset step in the current codebase.
decision: Primary surface is the authoring model (defineConfig + rules + preset factories), with a slight secondary emphasis on the preset ecosystem and Vite/CLI integration. Static compile, no template scanning or on-demand subset.

## C1  Which authoring path is primary: presets or literal rules?
status: settled
edges: raised-by->B1
evidence: `docs/unofont.config.ts` puts 17 preset factories in `presets` plus a few literal rules; each preset is its own npm package and returns rules/theme; the docs showcase both a preset catalog and low-level rule types such as program/overlay.
decision: Both are first-class: official presets and literal rules share the same authoring model and documentation weight. Presets are packaged rule bundles, not a separate or secondary API.

## D1  Should unofont provide prebuilt utility classes and on-demand detection?
status: settled
edges: raised-by->C1
evidence: the current repo has no CSS utility-class generator or template scanner; Vite and CLI statically compile every configured font; opt-in rules currently use OpenType feature tags via CSS `font-feature-settings` / `font-variant`; all configured rules ship in the one compiled font.
decision: No CSS utility-class layer or template scanner. The deliverable is the compiled font and the API controls its generation; utility classes and CSS on-demand detection are out of scope.

## E1  Where and when does the brief compile happen: build-time, browser runtime, or both?
status: settled
edges: blocks->F1, raised-by->D1
evidence: Node `buildFont`, CLI and `@unofont/vite` compile static TTF/WOFF2 at build/dev; the Vite plugin rebuilds when config or base font changes; `packages-engine/core/src/runtime.ts` exposes `createRuntimeCompiler` and the docs playground compiles a font in the browser with an LRU plan cache.
decision: Both, sharing one rules API and plan model. Build-time Vite/CLI compilation to static WOFF2 is the production default; browser runtime compilation is an optional mode for live playgrounds, dynamic configs or BYO licensed base fonts, with bounded memory and explicit font lifecycle cleanup.

## G1  What should the top-level config shape be in the cleaned-up API?
status: settled
edges: raised-by->E1
evidence: `defineConfig` currently accepts a single-font shorthand (`base`, `family`, `weight`, `style`) or a `fonts` array, plus top-level shared `presets`/`rules`/`theme`; `definePreset` accepts objects, factories and nested lists; `Preset` carries `name`, `rules`, `theme`, `feature`, `priority`, `presets`, `enforce`, `meta`, `docs`.
decision: Split reusable definitions from font declarations: config defines named presets, rules and themes once, and font entries reference/compose those definitions instead of repeating long inline arrays per font.

## H1  What exact schema should named definitions and font declarations use?
status: settled
edges: raised-by->G1
evidence: current top-level `presets` is an inline array shared by all `fonts`, while `fonts` holds per-font overrides; `docs/unofont.config.ts` repeats preset arrays inside font entries and uses no top-level presets registry; the top-level `base`/`family` shorthand conflicts with reusing `presets` as a named-definition map.
decision: Top-level named registries (`presets`, `rules`, `themes`) plus a uniform `fonts` array only. No single-font top-level shorthand. Font entries reference top-level definitions by name.

## I1  What is the cleaned-up Preset contract?
status: settled
edges: raised-by->H1
evidence: `Preset` in core types carries `name`, `enforce`, nested `presets`, `feature`, `rules`, `theme`, `meta`, `docs`; `PresetFactory` can take options; most factories default options to `{}` while `presetBrandCasing` currently requires an options argument; each official preset is a separate package.
decision: Minimal Preset contract: `{ name, rules, theme? }`. Every factory accepts `options = {}` and stamps any preset-level option (such as feature) onto its generated rules. `feature`/`priority` live on individual rules; nested presets and `enforce` are removed; composition and ordering are owned by config registries.

## J1  Where is the boundary between public authoring API and low-level font tooling?
status: settled
edges: raised-by->I1
evidence: `packages-presets/unofont/src/index.ts` does `export * from '@unofont/core'` and re-exports all 17 preset packages; `packages-engine/core/src/index.ts` exports `defineConfig`, `definePreset`, `defineRule`, `resolveConfig(s)`, `buildPlan`, `createCompiler`, `createRuntimeCompiler`, shape helpers, and every internal type; docs reference both authoring config and `Compiler.extract` / `buildPlan` / `createRuntimeCompiler`; UnoCSS documents `@unocss/core` publicly as its engine/tooling layer while `unocss` is a convenience meta package re-exporting core, official presets and integration subpaths.
decision: Two documented layers, UnoCSS-style. `@unofont/core` is a public low-level engine/tooling API (plan, compiler, runtime compiler, extract, shape helpers, primitive types). The authoring layer (defineConfig, named registries, preset packages, Vite/CLI) is the primary user path. The `unofont` meta package is a convenience entry re-exporting core and official presets; the boundary is defined by package/documentation layer, not by hiding every low-level export.

## K1  Can font entries use inline rules/presets, or only reference top-level names?
status: settled
edges: raised-by->J1
evidence: `docs/unofont.config.ts` currently repeats inline preset factories inside every font and also has a one-off `TODO` word rule and font-specific theme colors; the proposed registries need to hold configured preset instances, while one-off literal rules are inherently font-specific.
decision: Mixed form. Top-level registries define reusable presets/rules/themes; font entries accept either a name string referencing a top-level definition or an inline object/array/result. Registries hold concrete definitions only (no alias chains); references resolve to the registry entry and inline entries stay local to that font.

## L1  How should mixed references and inline entries resolve and merge?
status: settled
edges: raised-by->K1
evidence: `packages-engine/core/src/define.ts` currently resolves shared presets/rules/theme before font ones, dedupes presets by name keeping the first occurrence, and appends rules in order; with top-level registries and inline entries there is no existing order rule for a mixed array.
decision: In-place expansion. Arrays resolve left-to-right; a name string expands at its position and inline entries stay in place. Presets dedupe by name keeping the first occurrence; rules concatenate in order. Top-level registries hold concrete definitions, not aliases.

## M1  Should config accept bare preset factories or require explicit factory calls?
status: settled
edges: raised-by->L1
evidence: `PresetInput = Preset | PresetFactory` and `resolvePreset` currently invokes a bare function with no arguments; docs config mostly calls factories explicitly (`presetHex()`), while `PresetFactory` accepts options and minimal Preset says every factory takes `options = {}`; a bare factory would silently drop its options.
decision: Explicit factory calls only. Configuration and registries hold concrete `Preset` objects (or name references per K1); bare preset factory functions are rejected by types and resolver. `resolvePreset` validates concrete objects and no longer executes functions.

## N1  Where should official preset metadata live for docs, playground and tests?
status: settled
edges: raised-by->M1
evidence: `docs/app/utils/preset-playground.ts` duplicates per-preset options/text/features; `docs/unofont.config.ts` repeats sample font configs; `docs/scripts/generate-preset-api.mjs` parses JSDoc from preset packages into generated JSON; `docs/content/guide/presets.md` documents each preset manually; there are 17 separate preset packages.
decision: Package-owned typed demo manifests plus x18n-style docs generation. Options types, JSDoc and defaults stay in preset package source as truth; each preset package exports a small typed manifest (demo text/options, feature tabs, group/order) used by playground, sample configs and trigger tests. A docs generator reads package manifests and options declarations to produce API references, playground data, sample fonts and trigger matrix; handwritten prose stays, and CI runs generate --check.

## F1  Is an ephemeral in-memory font (no distributed compiled font file) the acceptable runtime model?
status: settled
evidence: browser text shaping requires font data in the font engine; CSS `@font-face` and the `FontFace` API consume a URL or `ArrayBuffer`; `createRuntimeCompiler().compile()` returns font bytes; arbitrary glyph changes cannot be applied to `<input>`/`<textarea>` text without a font binary; the docs config currently bundles OFL Geist (165K) and JetBrains Mono (293K); compiled TTF samples are about 158-161K, the full Unofont Docs font is 1.3M; the runtime LRU keeps up to 24 full TTF results per base font (potential 3-4M typical, 30M+ for big configs).
decision: Both delivery models are acceptable: build-time compiled font artifacts are allowed, and runtime in-memory compilation is acceptable as an optional mode. Runtime mode expects an integrator-provided licensed base font and does not distribute a compiled font file as an artifact. Runtime memory is bounded by product constraints: production defaults to build-time, runtime is opt-in, compiles on config change only (not on typing), keeps a small plan/bounded cache rather than many full TTFs, and disposes old FontFace/Blob resources.
