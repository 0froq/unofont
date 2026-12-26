---
title: Vite 集成
description: 在 Vite 或 Nuxt 项目中使用 @unofont/vite，获得开发 HMR 和生产资源。
order: 30
---

`@unofont/vite` 编译每个配置的字体，开发时提供带内容哈希的 URL，生产构建时输出每个字体资源。

## 安装

```bash
pnpm add -D unofont @unofont/vite
```

> **尚未发布到 npm。** 这些包目前还不在 npm registry 上，因此上面的命令暂时会返回 404。

克隆仓库并从源码构建：

```bash
git clone https://github.com/0froq/unofont.git
cd unofont
pnpm install
pnpm build
```

在仓库内部，workspace 包会直接解析（见 `docs/package.json`）。用 `pnpm docs:dev` 运行文档站。


## Vite

```ts
// vite.config.ts
import { unofont } from '@unofont/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [unofont()],
})
```

在客户端入口导入一次虚拟样式表：

```ts
// main.ts
import 'virtual:unofont.css'
```

虚拟模块为每个配置的字体包含一条 `@font-face`。每条规则包含字体族名称、带内容哈希的 WOFF2 URL、`font-weight` 和 `font-style`：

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

在 `app/app.vue` 或全局样式表中导入 `virtual:unofont.css`。本文档站使用这套配置和 `docs/unofont.config.ts`。

## 其他框架

- **Astro。** Astro 基于 Vite，因此把插件加入 `astro.config.mjs`，并在布局或全局 CSS 中导入一次虚拟样式表：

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

- **SvelteKit。** 在 `vite.config.ts` 中把插件放在 `sveltekit()` 旁边，并在 `src/routes/+layout.svelte` 中导入 `virtual:unofont.css`：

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

- **Next.js。** Next.js 不使用 Vite。用 CLI 把字体编译到 `public/fonts`，并在根布局中引用生成的样式表：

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

  开发时可以并行运行 `unofont watch -c unofont.config.ts -o public/fonts`，让 CSS 和字体哈希保持同步。

## 选项

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `configFile` | 自动检测 `unofont.config.*` | 配置文件路径，相对于 Vite root 或绝对路径。 |
| `cssModuleId` | `'virtual:unofont.css'` | 生成样式表的导入标识符。需要第二个实例时设置不同的 id。 |

## 开发

在 `serve` 模式下，插件返回一个小型 JS 模块而不是 CSS。它会注入或更新 `<style data-unofont>` 标签，并支持自己的 HMR 更新。

- 字体从 `/@unofont/<hash>.woff2` 提供，使用不可变缓存头。
- 监听范围包括配置文件、配置依赖和每个基础字体路径。
- 配置或基础字体变化时会在短暂防抖后重建所有字体，然后向浏览器推送 `update`，无需刷新页面。
- 每个字体单独跟踪一个内容哈希。多字体和可变字体会独立重建，并都获得新 URL。

## 生产

`vite build` 会在打包器的资源目录（普通 Vite 为 `assets/`，Nuxt 为 `_nuxt/`）下为每个字体输出一个 `unofont-<hash>.woff2`。CSS 通过绝对 URL 引用每个哈希：

```css
@font-face {
  font-family: 'Docs Mono';
  src: url('/assets/unofont-9f885fe45d.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}
```

Vite 会为这个绝对 URL 打印未解析 URL 警告，但输出的文件路径与它一致，浏览器可以正常加载。需要不同的 base path 时照常设置 Vite 的 `base`，插件在构建资源 URL 时会读取它。

## 使用字体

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

在元素上设置 `font-weight: 700` 可以选择可变字体的粗体区间，或匹配的静态 `weight` 字面。可变字重基础字体中的 Markdown 标题和 `**粗体**` 会通过 `presetMarkdown` 使用真正加粗的字形，即使周围的输入框仍保持 400 字重。

下一步：[CLI](/guide/cli) 了解在打包器之外的构建，或[工作原理](/guide/how-it-works) 了解编译管线。
