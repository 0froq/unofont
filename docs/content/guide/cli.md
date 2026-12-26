---
title: CLI
description: Compile and watch fonts with unofont build and unofont watch.
order: 40
---

`@unofont/cli` compiles `unofont.config.ts` outside a bundler. Use it for plain HTML, SSR templates, email previews or any backend that serves static files.

## Install

```bash
pnpm add -D unofont @unofont/cli
```

> **Not yet published to npm.** These packages are not on the npm registry yet, so the command above returns 404 for now.

Clone the repository and build from source:

```bash
git clone https://github.com/0froq/unofont.git
cd unofont
pnpm install
pnpm build
```

Inside the repository the workspace packages resolve directly (see `docs/package.json`). Run the docs site with `pnpm docs:dev`.


## Commands

```bash
unofont build -c unofont.config.ts -o public/fonts
unofont watch -c unofont.config.ts -o public/fonts
```

| Option | Description |
| --- | --- |
| `-c, --config <file>` | Config file path. Defaults to auto-detection of `unofont.config.*` in the current directory. |
| `-o, --out <dir>` | Output directory. Defaults to `output.dir` from the config, or `unofont/`. |

## Output

`build` writes into the output directory:

- `unofont-<hash>.woff2`: one compiled font per config entry, each with a content hash.
- `unofont.css`: `@font-face` rules pointing at each hashed font file, with its weight and style descriptors.

```css
@font-face {
  font-family: 'Unofont Docs';
  src: url('./unofont-60ca559088.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}
```

Static faces emit a single `font-weight` and `font-style`. Variable fonts emit a range from their axes, for example `font-weight: 200 900;`. Multiple fonts and faces produce multiple `.woff2` files and multiple `@font-face` rules in the same `unofont.css`.

The command logs each emitted font with its size, rule count and family, plus any planner warnings.

## Watch

`watch` rebuilds when the config file, its imports or any base font changes, with a short debounce. It tracks new base font paths added by a config edit and keeps `unofont.css` in sync with the rebuilt assets. The process handles `SIGINT` and `SIGTERM` cleanly.

## Use the output

```html
<link rel="stylesheet" href="/public/fonts/unofont.css">
<style>
  textarea {
    font-family: 'Unofont Docs', ui-monospace, monospace;
  }
</style>
```

The CSS URLs are relative to the emitted CSS file. For a subpath deployment, pass the matching output directory or adjust the relative URL on the server.

## Local workspace

In this repository:

```bash
pnpm --filter @unofont/cli build
node packages-engine/cli/dist/index.mjs build -c docs/unofont.config.ts -o /tmp/unofont-out
```

Next: [How it works](/guide/how-it-works) for what the compiler rewrites, or [MVP limits](/guide/limits) for unsupported input.
