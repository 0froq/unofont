---
title: CLI
description: 使用 unofont build 和 unofont watch 编译并监听字体变化。
order: 40
---

`@unofont/cli` 在打包器之外编译 `unofont.config.ts`。适用于纯 HTML、SSR 模板、邮件预览，或任何提供静态文件的后端。

## 安装

```bash
pnpm add -D unofont @unofont/cli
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


## 命令

```bash
unofont build -c unofont.config.ts -o public/fonts
unofont watch -c unofont.config.ts -o public/fonts
```

| 选项 | 说明 |
| --- | --- |
| `-c, --config <file>` | 配置文件路径。默认在当前目录自动检测 `unofont.config.*`。 |
| `-o, --out <dir>` | 输出目录。默认为配置中的 `output.dir`，否则是 `unofont/`。 |

## 输出

`build` 会向输出目录写入：

- `unofont-<hash>.woff2`：每个配置条目一个编译后的字体，各自带内容哈希。
- `unofont.css`：指向每个带哈希字体文件的 `@font-face` 规则，包含字重和样式描述符。

```css
@font-face {
  font-family: 'Unofont Docs';
  src: url('./unofont-60ca559088.woff2') format('woff2');
  font-weight: 100 800;
  font-style: normal;
  font-display: swap;
}
```

静态字体会输出单个 `font-weight` 和 `font-style`。可变字体会根据其轴输出区间，例如 `font-weight: 200 900;`。多字体和多字面会生成多个 `.woff2` 文件，并在同一个 `unofont.css` 中生成多条 `@font-face` 规则。

命令会记录每个输出的字体及其大小、规则数量和字体族，以及规划器的警告。

## 监听

`watch` 会在配置文件、它导入的模块或任意基础字体变化时重新构建，带很短的防抖。它会追踪配置修改后新增的基础字体路径，并让 `unofont.css` 与重建后的资源保持同步。进程会妥善处理 `SIGINT` 和 `SIGTERM`。

## 使用输出

```html
<link rel="stylesheet" href="/public/fonts/unofont.css">
<style>
  textarea {
    font-family: 'Unofont Docs', ui-monospace, monospace;
  }
</style>
```

CSS 中的 URL 相对于输出的 CSS 文件。部署在子路径下时，传入匹配的输出目录或在服务器上调整相对 URL。

## 本地工作区

在本仓库中：

```bash
pnpm --filter @unofont/cli build
node packages-engine/cli/dist/index.mjs build -c docs/unofont.config.ts -o /tmp/unofont-out
```

下一步：[工作原理](/guide/how-it-works) 了解编译器重写了什么，或 [MVP 限制](/guide/limits) 查看不支持的输入。
