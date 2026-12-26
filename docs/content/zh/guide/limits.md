---
title: MVP 限制
description: 已知约束、不支持的输入以及推迟的功能。
order: 60
---

unofont 目前面向 TrueType `glyf` 字体和构建期编译。以下是已知边界。

## 字体输入

- 基础字体必须是 TrueType（`glyf`）`.ttf`，静态或可变均可。会拒绝 CFF/`.otf`、CFF2 和 `.woff2` 输入。
- 只解析本地 `.ttf` 路径。npm 字体包、Google Fonts URL 和远程获取推迟实现。
- 编译会追加字形并写出新字体，磁盘上的基础文件永远不会被修改。

## OpenType 表

- 颜色使用 COLR v0 和 CPAL v1 实色填充。不输出 COLR v1 渐变、绘制图或图层变换。
- 基础 GPOS 表会被保留。新的 GPOS 单点定位（`style.position`）会合并进 `kern` 特性。成对定位、连写附着和标记附着表尚未生成。
- 存在规则时，基础字体原有的 GSUB 会被替换。GPOS 字距和其他复制的表会保留。
- 可变基础字体会保留 `fvar`、`avar`、`STAT` 和 `MVAR`，并为追加的字形重建 `gvar`。`HVAR` 和 `VVAR` 会被丢弃，让 `gvar` 的虚拟点增量统一驱动步进宽度。
- `style.weight` 在请求的 `wght` 坐标上生成固定静态字形，不会新增轴，也不会在运行时逐字形改变字重。变换只影响编译时生成的字形轮廓。除了输出的 GSUB 特性，运行时没有其他字形替换，任意图标绘制也仅限于内置装饰和变换后的基础字形。

## 规则与样式

- `boundary` 需要相邻的非单词字形。在字符串的绝对开头或结尾，规则不会触发，除非单词规则启用了 `boundaryEdges`。
- `style.underline` 绘制的是字形图层，不是 CSS `text-decoration`。它不受浏览器下划线和 skip-ink 行为影响。
- `style.weight` 需要带 `wght` 轴的可变基础字体。静态基础字体会忽略它并保留默认字重。
- 规则匹配基于字面、短语区间或分隔符。正则表达式和自然语言语法不进入核心。程序规则可以用代码输出有序 GSUB lookup 和状态机，但还没有声明式状态机 DSL。
- 叠加规则在复合文本上绘制 COLR v0 实色轮廓图层，或作为独立的图标字形。图层不支持渐变、遮罩或任意 CSS 变换。输入的文本仍留在 DOM 和剪贴板里。
- `presetSecretGuard` 和 `presetUrlFocus` 的视觉遮罩不是脱敏。原始字符仍在 DOM、输入框的值、选区和剪贴板里。
- `presetMarkdown` 给语法标记上色，而不是渲染 HTML。它作用于原始 Markdown 文本。标题和粗体片段只有在带 `wght` 的可变基础字体上才会使用真正更粗的字形。
- 拼写修正是视觉上的。复制文本会保留原来的拼写错误，而且只会修正精选列表中同词的匹配。

## CSS 与浏览器

- `font-feature-settings: 'calt' 0` 会关闭默认规则。`onum`、`sups`、`subs`、`smcp` 等标准标签和 `ss01`-`ss20` 风格集需要显式启用对应特性。
- 浅色和深色调色板通过 `font-palette` 切换。`font-palette: normal` 使用第一套浅色调色板。
- 规则中显式指定的颜色使用固定的 CPAL 调色板条目，并忽略 CSS `color`。前景（`0xFFFF`）图层跟随 CSS `color`。
- 合成粗体由浏览器控制，不保证与图层或加粗字形对齐。浏览器需要时请提供匹配的字重字体。
- Vite 生产构建输出绝对路径 `/assets/unofont-<hash>.woff2`，并留下一个无害的 Vite 未解析 URL 警告。

## 浏览器支持

颜色图层依赖 COLR v0 和 CPAL v1；调色板切换使用 CSS `font-palette` 与 `@font-palette-values`。以下最低版本来自 Caniuse 和 MDN：

| 特性 | Chrome / Edge（Chromium） | Firefox | Safari / iOS Safari |
| --- | --- | --- | --- |
| COLR v0 + CPAL 实色图层 | Chrome 71+ · Edge 79+ | 32+ | 11+ |
| `font-palette` / `@font-palette-values` | Chrome 101+ · Edge 105+ | 107+ | 15.4+ |
| 可变 `wght` / `slnt` 轴 | Chrome 62+ · Edge 79+ | 62+ | 11+ |

较旧的浏览器仍然会渲染文本，但会忽略颜色和调色板图层，回退为相同布局和复制值的普通前景色文本。

## 常见排查

- **规则完全不生效。** 检查元素是否使用了编译后的 `font-family`，匹配的字符是否存在于基础字体中（否则浏览器会回退到其他字体），以及是否设置了 `font-feature-settings: 'calt' 0`。`onum`、`sups`、`subs`、`smcp` 等标准标签需要显式启用。
- **颜色或下划线不显示。** 对照上面的表格确认浏览器支持 COLR v0，规则使用了有效的主题 token 或十六进制颜色，并且 `font-palette` 没有选中意外的调色板。规则中显式指定的颜色会忽略 CSS `color`。
- **字重看起来没有变化。** `style.weight` 和带字重的 Markdown 标题需要带 `wght` 轴的可变基础字体以及匹配的规则。静态基础字体会保留默认字重，浏览器的合成粗体是另一回事。
- **复制得到的文本与预期不同。** 复制返回的是原始字符。装饰、遮罩、大小写和拼写修正都是视觉字形图层，不会改写输入框的值。
- **切换调色板没有反应。** 检查 `font-palette: light | dark` 或 `@font-palette-values` 中的名称，并确认字体通过浅色/深色颜色对或 `theme.palettes` 包含多套 CPAL 调色板。
- **`pnpm add` 返回 404。** 这些包尚未发布到 npm。请按[文档](/docs)和 [CLI](/guide/cli) 中的说明克隆仓库并从源码构建。
- **构建拒绝基础字体。** 请提供静态或可变的 TrueType `.ttf`（`glyf`）字体。CFF/`.otf`、CFF2 和 `.woff2` 输入会被拒绝；见上文字体输入一节。

## 推迟事项

- Unicode 范围子集化和按需字形生成。
- npm 和 Google Fonts 基础字体解析。
- 预设目录发布和托管编译 API。
- 超出 `cssModuleId` 之外的多实例 Vite 设置和独立虚拟 CSS id。

核心表行为和字形整形由 `pnpm test` 覆盖，包括对大小写、颜色、下划线和可变轴的 HarfBuzz 整形检查。
