---
title: Vite integration
description: Use @unofont/vite in Vite or Nuxt projects with dev HMR and production assets.
order: 30
---

`@unofont/vite` compiles every configured font, serves content-hashed URLs in dev, and emits each font asset in production.

## Install

```bash
pnpm add -D unofont @unofont/vite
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


## Vite

```ts
// vite.config.ts
import { unofont } from '@unofont/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [unofont()],
})
```

Import the virtual stylesheet once in your client entry:

```ts
// main.ts
import 'virtual:unofont.css'
```

The virtual module contains one `@font-face` per configured font. Each rule includes the family name, content-hashed WOFF2 URL, `font-weight` and `font-style`:

```css
@font-face {
  font-family: 'Docs Mono';
  src: url('/@unofont/9f885fe45d.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}
```

## Nuxt

```ts
// nuxt.config.ts
import { resolve } from 'node:path'
import { unofont } from '@unofont/vite'

export default defineNuxtConfig({
  modules: ['@nuxt/content'],
  vite: {
    plugins: [unofont({ configFile: resolve('unofont.config.ts') })],
  },
})
```

Import `virtual:unofont.css` in `app/app.vue` or in a global stylesheet. This docs site uses that setup with `docs/unofont.config.ts`.

## Other frameworks

- **Astro.** Astro runs on Vite, so add the plugin to `astro.config.mjs` and import the virtual stylesheet once in your layout or global CSS:

  ```js
  // astro.config.mjs
  import { defineConfig } from 'astro/config'
  import { unofont } from '@unofont/vite'

  export default defineConfig({
    vite: {
      plugins: [unofont()],
    },
  })
  ```

  ```astro
  ---
  // src/layouts/Base.astro
  import 'virtual:unofont.css'
  ---
  ```

- **SvelteKit.** Add the plugin next to `sveltekit()` in `vite.config.ts` and import `virtual:unofont.css` in `src/routes/+layout.svelte`:

  ```ts
  // vite.config.ts
  import { sveltekit } from '@sveltejs/kit/vite'
  import { unofont } from '@unofont/vite'
  import { defineConfig } from 'vite'

  export default defineConfig({
    plugins: [sveltekit(), unofont()],
  })
  ```

  ```svelte
  <!-- src/routes/+layout.svelte -->
  <script>
    import 'virtual:unofont.css'
    let { children } = $props()
  </script>
  {@render children()}
  ```

- **Next.js.** Next.js does not use Vite. Run the CLI to compile fonts into `public/fonts` and link the generated stylesheet from the root layout:

  ```bash
  unofont build -c unofont.config.ts -o public/fonts
  ```

  ```tsx
  // app/layout.tsx
  export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
      <html lang="en">
        <head>
          <link rel="stylesheet" href="/fonts/unofont.css" />
        </head>
        <body>{children}</body>
      </html>
    )
  }
  ```

  Run `unofont watch -c unofont.config.ts -o public/fonts` in parallel during development to keep the CSS and font hashes in sync.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `configFile` | auto-detected `unofont.config.*` | Path to the config file, relative to the Vite root or absolute. |
| `cssModuleId` | `'virtual:unofont.css'` | Import specifier for the generated stylesheet. Set a different id if you need a second instance. |

## Development

In `serve` mode the plugin returns a small JS module instead of CSS. It injects or updates a `<style data-unofont>` tag and accepts its own HMR update.

- Fonts are served from `/@unofont/<hash>.woff2` with immutable cache headers.
- The watcher includes the config file, config dependencies and every base font path.
- A config or base font change rebuilds all fonts with a short debounce, then pushes an `update` to the browser without reloading the page.
- One content hash is tracked per font. Multiple fonts and variable fonts rebuild independently and all get fresh URLs.

## Production

`vite build` emits one `unofont-<hash>.woff2` per font under the bundler's assets directory (`assets/` in plain Vite, `_nuxt/` in Nuxt). The CSS references each hash with an absolute URL:

```css
@font-face {
  font-family: 'Docs Mono';
  src: url('/assets/unofont-9f885fe45d.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}
```

Vite prints an unresolved-url warning for the absolute URL, but the emitted file matches that path and browsers load it normally. For a different base path set Vite's `base` as usual; the plugin reads it when building asset URLs.

## Using the font

```css
.editor-preview {
  font-family: 'Docs Mono', ui-monospace, monospace;
  font-variation-settings: normal;
  font-palette: light;
}

html.dark .editor-preview {
  font-palette: dark;
}
```

Set `font-weight: 700` on an element to select the bold range of a variable font or a matching static `weight` face. Markdown headings and `**bold**` inside a variable-weight base use real weighted glyphs through `presetMarkdown`, even when the surrounding field stays at weight 400.

Next: [CLI](/guide/cli) for builds outside a bundler, or [How it works](/guide/how-it-works) for the compiler pipeline.
