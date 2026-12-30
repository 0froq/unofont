---
title: 预设
description: unofont 的官方预设包，全部以 preset* 工厂导出。
order: 20
---

每个预设包导出一个 `preset*` 工厂，返回一个 `Preset` 对象（`name`、`rules`，可选的 `theme`）。`unofont` 元包以相同名称重新导出它们。

| 预设 | 导出 | 匹配内容 |
| --- | --- | --- |
| 模板变量 | `presetTemplateVars` | `{{ var }}`、`{order_id}`、`%s`、`$ENV`、`${VAR}`、`@handle` |
| Markdown | `presetMarkdown` | 标题、引用、列表标记、行内代码、链接、粗体片段 |
| 数字分组 | `presetNumberGroups` | 长数字串在视觉上分组，不改变 `textarea.value` |
| 密钥防护 | `presetSecretGuard` | API key、token、bearer 头和云访问密钥 |
| 写作检查 | `presetWritingLint` | 陈词滥调、含糊词、双空格和直引号 |
| URL 聚焦 | `presetUrlFocus` | 协议和跟踪查询参数 |
| 品牌大小写 | `presetBrandCasing` | GitHub、JavaScript 等规范拼写的不同大小写变体 |
| 日志颜色 | `presetLogColors` | 大写的 `ERROR`、`WARN`、`INFO`、`DEBUG`、`FATAL` |
| 陈词下划线 | `presetClicheUnderline` | 常见陈词短语，加波浪下划线 |
| 拼写修正 | `presetTypoFix` | 精选英文拼写错误，视觉修正，包括改变长度的修正 |
| 提及 | `presetMentions` | `@mentions`、`#tags` 和 `#channels` |
| 十六进制颜色 | `presetHex` | `#FF4F00` 彩色 Unicode 圆点 |
| 快捷键 | `presetShortcuts` | `Ctrl+K`、`Cmd+Shift+P`、`Alt+Enter` |
| 搜索操作符 | `presetSearchOperators` | `path:guide`、`is:unread`、`repo:unofont` |
| 版本号 | `presetVersions` | `v1.2.3`、`v0.1.0-beta.1` |
| 指标 | `presetMetrics` | `42ms`、`280ms`、`99.5%`，按阈值上色 |
| 数字 | `presetFigures` | 从任意基础字体合成旧式、上标和下标数字 |

下面大多数预设章节都有实时演练场：编辑该预设的选项 JSON 或预览文本，同一个 Rust WASM 核心会在浏览器里重新编译该预设。每个预设还会从自己独立的配置编译一个构建时样例，因此一个预设不会借用另一个预设的样式。调用片段和选项表由 `Preset*Options` 接口生成。

规则接受 `feature`（默认 `calt`）和 `priority`。预设的 `feature` 选项作用于它的规则；规则级的 `feature` 会覆盖它。`presetFigures` 设置的是每条规则各自的标准标签（`onum`、`sups`、`subs`），而不是整个预设共享一个标签。见[特性开关](#特性标签)。

## 模板变量

::preset-playground{preset="template-vars"}
::

给大括号片段、printf token、环境变量和提及上色。

::preset-api{preset="template-vars"}
::

`presetTemplateVars` 默认也会匹配 `@handle`。它和 `presetMentions` 都使用 `@` 前缀，因此一起使用时应传入 `presetTemplateVars({ mention: false })`。这样像 `@unofont/vite` 这样的带路径名称仍会整段高亮。

## Markdown

::preset-playground{preset="markdown"}
::

高亮纯文本中的 Markdown 语法标记、标题、行内代码、链接和粗体片段。

::preset-api{preset="markdown"}
::

标题通过行首前缀规则作用于整行。`**bold**` 和 `__bold__` 片段给内部文字设置样式，分隔符保留标记颜色。在可变基础字体上，`headingWeight` 和 `strongWeight` 通过 `style.weight` 实例化真正更粗的字形，因此在纯文本输入框中标题和粗体片段也会显得更粗。

### Markdown 主题与颜色

`presetMarkdown` 为标记、标题、粗体、行内代码和链接颜色提供浅色/深色 token 对：`mdMarker`、`mdHeading`、`mdStrong`、`mdCode` 和 `mdLink`。可以通过 `theme.colors` 或 `colors` 选项覆盖。

`theme` 接受 Shiki/TextMate 主题对象或 `{ light, dark }` 对。只读取主题颜色数据，不打包 Shiki 语法、分词器或运行时。`markup.heading`、`markup.bold`、`markup.inline.raw` 和 `markup.underline.link` 等 Markdown scope 会映射到 `md*` token，缺少某个 scope 时使用内置回退值。

它还内置 [LiG](https://github.com/0froq/lig) 主题：`'lig'`、`'lig-paper'`、`'lig-light'`、`'lig-dark'`、`'lig-light-paper'` 和 `'lig-dark-paper'`。LiG 作为 Markdown 调色板打包，而不是 Shiki 语法。调色板遵循 LiG 的 `core/syntax.ts`：`markup.heading` 和 `markup.strong` 映射到 `text.strong`，`markup.raw` 映射到 `text.primary`，`markup.link` 映射到 `syntax.constant`，标点映射到 `syntax.punctuation`。本文档站使用 `presetMarkdown({ theme: 'lig-paper' })`，不做覆盖。

```ts
import githubLight from '@shikijs/themes/github-light'
import githubDark from '@shikijs/themes/github-dark'
import { defineConfig, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './public/fonts/JetBrainsMono-Variable.ttf',
  presets: [
    presetMarkdown({ theme: { light: githubLight, dark: githubDark } }),
  ],
})
```

显式颜色通过 `colors`（`heading`、`strong`、`code`、`link`、`marker`）传入并覆盖主题推导的 token。`features` 分组开关语法，`strikethrough` 是独立特性；`sizes` 控制各角色的相对字号。`charset` 控制 span 和标题行允许出现的字符，默认 `U+0020-007E`，支持字面字符串、`{ chars, ranges }`，或用 `{ all: true }` 允许所有 mapped glyph。

## 数字分组

::preset-playground{preset="number-groups"}
::

在每个千位边界数字串后增加视觉步进。

::preset-api{preset="number-groups"}
::

文本本身不变。即使 `separator: ','` 在视觉上绘制逗号，`1000000` 仍然是七个 ASCII 数字，不会插入分隔符。

## 密钥防护

::preset-playground{preset="secret-guard"}
::

标记 token 前缀，并可选遮罩 token 主体。

::preset-api{preset="secret-guard"}
::

视觉遮罩不是脱敏。原始字符仍在 DOM、输入框的值和剪贴板里。

## URL 聚焦

::preset-playground{preset="url-focus"}
::

淡化 URL 协议和跟踪查询参数。

::preset-api{preset="url-focus"}
::

## 品牌大小写

::preset-playground{preset="brand-casing"}
::

改写规范品牌拼写的常见大小写变体。

::preset-api{preset="brand-casing"}
::

规范拼写只是视觉上的。复制 `github` 得到的仍然是 `github`。

## 日志颜色

::preset-playground{preset="log-colors"}
::

给 `ERROR`、`WARN`、`INFO` 和 `DEBUG` 等日志级别词上色。

::preset-api{preset="log-colors"}
::

## 写作检查

::preset-playground{preset="writing-lint"}
::

给陈词滥调、含糊词、双空格以及可选的直引号加下划线。

::preset-api{preset="writing-lint"}
::

默认的陈词列表静态保存在 `packages-presets/preset-cliche-underline/src/index.ts` 和 `preset-writing-lint/src/index.ts`。

## 陈词下划线

::preset-playground{preset="cliche-underline"}
::

用波浪字形图层给常见英文陈词加下划线。

::preset-api{preset="cliche-underline"}
::

## 拼写修正

::preset-playground{preset="typo-fix"}
::

视觉上修正精选的英文拼写错误，包括会改变长度的修正。

::preset-api{preset="typo-fix"}
::

修正使用由复合字形支撑的连字规则。复制的文本仍保留原来的拼写错误。只有精选列表中同词的匹配会被修正。

## 提及

::preset-playground{preset="mentions"}
::

`presetMentions` 给 `@mentions` 和 `#tags` 上色。左边界让 user@example.com 这样的邮箱保持普通。选项包括 `mentionColor`、`tagColor`、`mentionTail` 和 `tagTail`。见 [Web 应用文本](/guide/web-apps#提及)。

::preset-api{preset="mentions"}
::

## 十六进制颜色

::preset-playground{preset="hex"}
::

`presetHex` 把 `#RRGGBB` 中的 `#` 替换成彩色 Unicode 圆点（默认 `●`），每个通道量化成 `levels` 级（默认 8 级，512 种颜色）。`short: true` 也会匹配 `#RGB`。见 [Web 应用文本](/guide/web-apps#十六进制颜色)。

::preset-api{preset="hex"}
::

## 快捷键

::preset-playground{preset="shortcuts"}
::

`presetShortcuts` 按界面 kbd 语言绘制带内边距的键帽块：统一的文字颜色、最后一个键可选的可变字重、柔和填充、边框和底部阴影。见 [Web 应用文本](/guide/web-apps#快捷键)。

::preset-api{preset="shortcuts"}
::

## 搜索操作符

::preset-playground{preset="search-operators"}
::

`presetSearchOperators` 给 `path:guide`、`title:rules`、`is:unread` 等 `name:value` 操作符上色，值默认保持普通文字颜色，除非设置了 `valueColor`。文档搜索框使用这个预设。见 [Web 应用文本](/guide/web-apps#搜索操作符)。

::preset-api{preset="search-operators"}
::

## 版本号

::preset-playground{preset="versions"}
::

`presetVersions` 用 taze 风格的主版本（红）、次版本（青）、补丁（绿）三档给 `v1.2.3` 和 `v0.1.0-beta.1` 等版本字符串上色。左边界和数字尾部起点会跳过 version 或 rev2 这样的单词。见 [Web 应用文本](/guide/web-apps#版本号)。

::preset-api{preset="versions"}
::

## 指标

::preset-playground{preset="metrics"}
::

`presetMetrics` 按数值大小给数字和单位上色。传入自己的 `metrics` 分组来为每个应用配置单位和阈值区间。档位使用包含边界的 `upTo`；最后一档省略 `upTo` 承接更大的值。本站使用 80/400 ms 和 60/85 % 区间。见 [Web 应用文本](/guide/web-apps#指标)。

::preset-api{preset="metrics"}
::

## 数字

::preset-playground{preset="figures"}
::

::preset-api{preset="figures"}
::

`presetFigures` 从基础字体已有的数字字形生成位置数字，并通过标准 OpenType 特性暴露：旧式数字（`onum`）、上标（`sups`）和下标（`subs`）。在 CSS 中用 `font-feature-settings: 'onum' 1`、`'sups' 1` 或 `'subs' 1` 启用。演练场为同一个样例提供特性标签页。每个生成的字形都是变换后的轮廓，因此即使字体从未提供这些变体也能工作。

## 特性标签

每个预设和规则都接受 `feature`，默认 `calt`。任意四字符 OpenType 标签都会被接受，包括 `liga`、`onum`、`sups`、`smcp` 以及 `ss01` 到 `ss20`。用标签可以让预设或规则从 CSS 中选择性启用：

```ts
export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  presets: [presetTypoFix({ feature: 'ss12' })],
})
```

```css
.highlight-typos {
  font-feature-settings: 'ss12' 1;
}
```

`font-feature-settings: 'calt' 0` 会关闭默认规则。规则级的 `feature` 会覆盖预设的 feature。

## 浅色与深色调色板

主题 token 中的颜色接受浅色/深色对：`{ light: '#be123c', dark: '#ff7b93' }`。字体提供带浅色和深色调色板的 CPAL v1，因此一个 `.woff2` 就能通过 CSS 切换，不需要第二个字体文件：

```css
.unofont-auto {
  font-palette: light;
}

@media (prefers-color-scheme: dark) {
  .unofont-auto {
    font-palette: dark;
  }
}
```

`font-palette: normal` 使用第一套浅色调色板。前景图层仍跟随 CSS `color`。
