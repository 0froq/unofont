---
title: 文档
description: unofont 的快速开始、配置、规则参考与预设目录。
order: 1
---

unofont 是一个构建期 OpenType 编译器。在 `unofont.config.ts` 中编写预设和字面规则，把它们编译成 `.ttf` 和 `.woff2`，再随 `@font-face` CSS 一起发布，运行时不需要 JavaScript。

它作用于纯文本输入框，而不只是渲染后的 HTML。规则保存在字体的 GSUB、GPOS、COLR 和 CPAL 表中，因此 `<textarea>`、`<input>` 或阅读视图都能显示同样的样式，而它们的值保持纯文本。除了颜色，规则还可以运行状态机（`program`）、从轮廓合成 OpenType 数字和小型大写字母（`alternate`）、绘制轮廓徽章（`overlay`）、写入 GPOS 定位，并在一个文件中提供多套 CPAL 调色板。详见[能力](/guide/capabilities)。

本页使用编译后的 `Unofont Docs` 字体渲染，因此下面的文本就是实时的字形输出：thanks @0froq for #design, brand #FF4F00, press Ctrl+K to search path:guide, shipped v1.2.3 in 42ms at 96% and ERROR: retry。

## 效果一览

```ts
// unofont.config.ts
import {
  defineConfig,
  presetBrandCasing,
  presetHex,
  presetLogColors,
  presetMarkdown,
  presetMentions,
  presetMetrics,
  presetSecretGuard,
  presetShortcuts,
  presetVersions,
} from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Variable.ttf',
  family: 'My App Font',
  presets: [
    presetMentions(),
    presetHex(),
    presetShortcuts(),
    presetVersions(),
    presetMetrics(),
    presetBrandCasing({ words: ['GitHub', 'JavaScript'] }),
    presetLogColors(),
    presetMarkdown({ theme: 'lig-paper' }),
    presetSecretGuard({ maskString: '•' }),
  ],
})
```

用 Vite 插件或 CLI 编译，然后让任意文本元素使用生成的字体族：

```css
textarea,
code,
pre {
  font-family: 'My App Font', ui-monospace, monospace;
}
```

- `github` 在字体中显示为 `GitHub`，复制时仍然是原来的 `github`。
- `@0froq` 和 `#design` 会带上提及颜色，`#FF4F00` 会变成一个彩色的 Unicode 圆点。
- `Ctrl+K` 变成带内边距的键帽块，文本值保持不变。
- `v1.2.3` 按 taze 的版本配色拆成红色主版本、青色次版本和绿色补丁版本。
- `42ms` 和 `96%` 遵循你配置的指标区间，例如 80/400 ms 和 60/85%。
- `ERROR` 会应用日志颜色，但读取出来仍然是 `ERROR`。
- `**Bold**` 和标题会在有字重规则时使用可变字体 `wght` 轴生成更粗的字形。
- `OPENAI_KEY=sk-...` 只在视觉上遮住 token 内容，复制时仍返回原始值。

## 为什么用 unofont

- **排版在字体二进制文件里。** 上下文替换、彩色图层、下划线、遮罩和字重变化都编译进字体。不需要编辑器插件，也不需要包裹 DOM。
- **纯文本保持纯文本。** 输入框的值、选择、搜索、表单提交和复制都保留原始字符。视觉遮罩只是一种显示效果，不是脱敏。
- **运行时零 JavaScript。** 生产环境只发布 `.woff2` 文件和 `@font-face` CSS，页面上不需要加载脚本。
- **可组合的预设。** 预设就是一个普通对象，包含规则和可选的主题 token。规则通道会合并，因此一种颜色和一条下划线可以共用同一个字形变体。
- **静态与可变基础字体。** 可以每个字重使用一个静态字体，也可以使用可变 TrueType 基础字体，让编译器保留其轴、重建 `gvar`，并为 `style.weight` 实例化更粗的字形。
- **可编程、可合成。** `program` 规则输出有序的 GSUB lookup 图，`alternate` 规则把基础轮廓变换成新字形，`overlay` 绘制轮廓图层，`style.position` 写入 GPOS，`theme.palettes` 把多套主题打包进一个文件。

## 与其他高亮方案的对比

unofont 与 DOM 高亮 API、运行时高亮器解决的问题不同：

| 方案 | 适用位置 | 运行时开销 | 纯文本值保持不变 | 主要限制 |
| --- | --- | --- | --- | --- |
| CSS Custom Highlight | DOM 文本节点（`Range` 与 `Highlight`） | 每次渲染都要用 JS 构建和刷新 `CSS.highlights` | 是 | `<textarea>` 和 `<input>` 等表单控件没有可选择的 DOM 文本节点；样式只存在于 DOM 区间，不在字体或剪贴板中 |
| 编辑器装饰 | CodeMirror、Monaco 等编辑器 | 编辑器插件，加上视口和状态映射 | 是 | 只在该编辑器内部有效；纯输入框、阅读视图和其他应用都需要单独接入 |
| 运行时高亮 | Prism、Shiki、highlight.js 或样式叠加层 | 每次更新都要 JS 解析、包裹 DOM 或同步滚动 | 只有叠加层方案可以 | JavaScript 和渲染开销更大，复制值和选区需要额外处理 |
| unofont | `<input>`、`<textarea>`、contenteditable 和阅读视图 | 字体编译完成后为零 | 是，输入框的值始终不变 | 基于字形的字面、短语和规则模式，不是完整语法解析器；需要彩色和可变字体支持 |

## 快速开始

### 1. 安装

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


### 2. 添加配置

```ts
import { defineConfig, presetLogColors, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Variable.ttf',
  family: 'Docs Mono',
  presets: [presetMarkdown({ theme: 'lig-paper' }), presetLogColors()],
})
```

`base` 是相对于配置文件路径的本地 TrueType 字体路径。多字体和可变轴见[配置](/guide/configuration)，自定义规则见[规则](/guide/rules)。

### 3. 注册 Vite 插件

```ts
// vite.config.ts
import { unofont } from '@unofont/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [unofont()],
})
```

导入一次生成的 CSS：

```ts
import 'virtual:unofont.css'
```

虚拟模块为每个配置的字体包含一条 `@font-face`，带有字重和样式描述符。开发时会注入一个 `<style data-unofont>` 标签，并在配置或基础字体变化时热替换字体。

Nuxt 在 `nuxt.config.ts` 中使用同一个插件。本文档站就是一个 Nuxt Content 应用，通过 `@unofont/vite` 编译 `docs/unofont.config.ts`。编译出的 `Unofont Docs` 字体族基于可变字体 `Geist`，在生产环境中渲染站点正文。

### 4. 使用字体族

```css
.preview {
  font-family: 'Docs Mono', ui-monospace, monospace;
  font-palette: light;
}

@media (prefers-color-scheme: dark) {
  .preview {
    font-palette: dark;
  }
}
```

浅色和深色配色对存放在 CPAL v1 调色板中，因此一个 `.woff2` 文件就可以通过 `font-palette` 切换。前景图层仍然跟随 CSS `color`。

## 真实应用文本

快捷键、提及、搜索操作符、版本和指标都装在同一个字体里。下面是一段把它们混在普通正文中的文字：thanks @0froq, moving this to #design. Brand #FF4F00 sits on paper #f4f2ec. Press Ctrl+K or Cmd+Shift+P, then search path:guide title:rules section:guide. Shipped v0.1.0 in 42ms at 96%, with 280ms warning and 22% bad. ERROR: retry after the WARN.

每个预设的选项、阈值范围和测试见[Web 应用文本](/guide/web-apps)。

## 包

| 包 | 作用 |
| --- | --- |
| `unofont` | 元包。重新导出核心以及所有官方预设。 |
| `@unofont/core` | 配置类型、规则规划器、WASM 桥接和 Node 构建辅助函数。 |
| `@unofont/config` | 通过 `unconfig` 加载 `unofont.config.*`。 |
| `@unofont/vite` | Vite 和 Nuxt 插件：开发中间件、HMR、生产资源。 |
| `@unofont/cli` | `unofont build` 和 `unofont watch`。 |
| `@unofont/preset-*` | 十七个预设，覆盖模板变量、Markdown、数字分组、密钥、写作检查、URL、品牌大小写、日志、陈词滥调、拼写修正、提及、十六进制颜色、快捷键、搜索操作符、版本、指标和合成数字。 |

Rust 编译器 crate 位于 `crates/unofont-core`，构建目标为 `wasm32-unknown-unknown`。

## 探索文档

- [配置](/guide/configuration)：配置字段、多字体、可变字体、主题和 CSS 交互。
- [规则](/guide/rules)：word、phrase、span、prefix、alternate、overlay、program、ligature、metric、version、GPOS position 和十六进制颜色规则。
- [能力](/guide/capabilities)：状态机、发音提示、行内徽章、合成 OpenType 特性和调色板主题。
- [Web 应用文本](/guide/web-apps)：提及、颜色色块、快捷键、搜索操作符、版本和指标，附带实时正文示例。
- [预设](/guide/presets)：所有官方预设、它们的选项与默认值，每个都有独立的实时演练场。
- [演练场](/playground)：编辑规则配置，在浏览器里重新编译字体并查看运行时缓存。
- [Vite 集成](/guide/vite)：Vite 和 Nuxt 配置、选项和生产输出。
- [CLI](/guide/cli)：在打包器之外构建和监听。
- [工作原理](/guide/how-it-works)：规划器、Rust 表写入器和打包。
- [MVP 限制](/guide/limits)：当前边界和推迟的工作。
- [更新日志](/changelog)：发布历史和 v0.0.1 功能列表。

在文档搜索中按 Ctrl+K，然后试试用 path:guide 或 title:rules 过滤。由 @0froq 维护。
