---
title: Web 应用文本
description: 面向真实产品文本的提及、快捷键、搜索操作符、版本与数字指标。
order: 17
---

这些预设面向人们真正会在 Web 应用中输入的文本：评论、聊天、笔记、帮助文本、搜索框、更新日志和仪表盘。本页使用编译后的 `Unofont Docs` 字体族渲染，因此下面的示例都是真实的字形输出，而不是截图。

## 提及

`presetMentions` 给纯文本中的 @提及 和 #标签 上色。默认的左边界会跳过 `user@example.com` 这样的邮箱地址，同时在普通正文中匹配 @0froq、@unofont/vite 和 #release-notes。

写一条评论“Thanks @0froq, moving this to #design and pinging @unofont/vite”，这些名称会带上颜色，而文本值保持不变。

```ts
presetMentions({
  colors: { mention: 'mention', tag: 'tag' },
  features: { mentions: true, tags: true },
})
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `features.mentions` | `true` | 匹配 `@handle` 形式的提及。 |
| `features.tags` | `true` | 匹配 `#tag` 和 `#channel` 形式的标签。 |
| `colors.mention` | `mention` | 提及颜色 token、十六进制值或浅色/深色对。 |
| `colors.tag` | `tag` | 标签颜色 token、十六进制值或浅色/深色对。 |
| `chars.mention` | 字母、数字、`/_.-` | `@` 之后允许的字符集。 |
| `chars.tag` | 字母、数字、`_-` | `#` 之后允许的字符集。 |
| `boundary` | `'left'` | 拒绝单词字形之后的匹配，例如邮箱地址。 |

## 十六进制颜色

`presetHex` 把 `#RRGGBB` 颜色（例如 #FF4F00 或 #f4f2ec）转成彩色的 Unicode 圆点（默认 `●`）。它匹配大小写十六进制数字，并把每个 RGB 通道量化成 `levels` 级。默认的 8 级得到 512 种颜色，同时让编译后的字体保持紧凑。

品牌橙 #FF4F00、纸色 #f4f2ec 和深色画布 #111113 都保持纯文本，只有它们的 `#` 变成彩色圆点。像 #design 这样的标签和 #abc 这样的三位字符串保持不变，除非设置 `short: true`。

```ts
presetHex({ levels: 8, short: false, dot: '●' })
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `levels` | `8` | 每个 RGB 通道的量化级数，从 2 到 16。 |
| `short` | `false` | 同时匹配三位 `#RGB` 颜色。 |
| `dot` | `'●'` | 用作颜色标记的 Unicode 圆点。基础字体缺少它时回退到 `•` 或 `○`。 |

## 快捷键

`presetShortcuts` 绘制带内边距的键帽块，灵感来自界面的 `kbd` 样式：每个按键有柔和的填充、细边框和底部小阴影，所有文字共用一个前景色，可选的 `weight` 可以在基础字体带可变 `wght` 轴时加粗最后一个键。Ctrl+K、Cmd+Shift+P、Alt+Enter 和 Shift+Tab 等组合保持正常的文本值。

页头的文档搜索框也使用同一个编译后的字体：其中的 Ctrl+K 提示和输入框中键入的 `path:` 操作符都由字体本身渲染。

```ts
presetShortcuts({
  modifiers: ['Ctrl', 'Cmd', 'Alt', 'Shift'],
})
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `modifiers` | Ctrl、Control、Cmd、Command、Alt、Option、Shift、Meta、Super | 不带末尾 `+` 的修饰键名称。 |
| `tail` | 字母、数字、`+` | 按键部分和额外组合允许的字符。 |
| `color` | `shortcut` | 快捷键文字颜色 token、十六进制值或浅色/深色对。 |
| `weight` | 无 | 按键部分可选的可变字重；静态基础字体会忽略。 |
| `boundary` | `'left'` | 拒绝单词内部的匹配。 |

键帽颜色来自主题 token `shortcutBg` 和 `shortcutBorder`（默认值与文档的 `kbd` 配色一致）。

## 搜索操作符

`presetSearchOperators` 为搜索输入框中的 `name:value` 对上色。操作符使用操作符颜色，值保持普通文字颜色，除非设置了 `valueColor`。

页面顶部的文档搜索框通过 Nuxt Content 的 `useSearchCollection('docs')` 提供全文搜索。它识别 path:guide、title:rules 和 section:guide，支持按 Ctrl+K 聚焦以及从任何位置按 Cmd+K / Ctrl+K，并会在你输入或修改这些操作符时实时过滤结果。

```ts
presetSearchOperators({
  operators: ['path', 'title', 'section'],
})
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `operators` | 常见邮件、issue 和文档操作符 | 不带冒号的操作符名称。 |
| `operatorColor` | `queryOperator` | 操作符名称和冒号的颜色。 |
| `valueColor` | 无 | 值可选的颜色。省略时保持普通文字颜色。 |
| `tail` | 字母、数字、`_-.@:/+*?` | 值中允许的字符。 |
| `boundary` | `'left'` | 拒绝单词内部的匹配。 |

## 版本号

`presetVersions` 给 v1.2.3、v0.0.1-beta.1 和 v2.0.0+build.1 这样的版本文本上色。它使用 taze 的三段版本配色：主版本为红色，次版本为青色，补丁为绿色。`v` 前缀和点号使用低饱和色调。左边界让 “version” 或 “rev2.0” 这样的普通单词保持不变。

当前文档版本为 v0.0.1。下一个计划发布的版本是 v0.1.0，预发布版本命名为 v0.1.0-beta.1。

```ts
presetVersions({
  prefixes: ['v'],
  colors: ['versionMajor', 'versionMinor', 'versionPatch'],
})

// 或整个版本使用同一种颜色：
presetVersions({ color: '#0f766e' })
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `prefixes` | `['v']` | 要匹配的版本前缀。 |
| `colors` | taze 三档配色 | `[major, minor, patch]` 颜色。默认为 taze 的红、青、绿。 |
| `color` | 无 | 整个版本字符串使用一种颜色。不能与 `colors` 同时使用。 |
| `prefixColor` | `versionPrefix` | 使用 `colors` 或默认值时前缀的颜色。 |
| `dotColor` | `versionDot` | 使用 `colors` 或默认值时点分隔符的颜色。 |

## 指标

`presetMetrics` 按数值大小给数字及其单位上色。阈值档位按升序排列。小于等于某档 `upTo` 的值使用该档颜色；最后一档省略 `upTo` 时承接所有更大的值。

每个单位的档位都可以完全配置。在本站中，42ms 完成的请求是良好，280ms 是警告，1200ms 是差（80ms / 400ms 分界）。缓存命中率 96% 是良好，65% 是警告，22% 是差（60% / 85% 分界）。小数使用同样的比较方式：99.5% 是良好，40.5% 是差。

```ts
presetMetrics({
  metrics: [
    {
      unit: 'ms',
      thresholds: [
        { upTo: 80, color: 'metricGood' },
        { upTo: 400, color: 'metricWarn' },
        { color: 'metricBad' },
      ],
    },
    {
      unit: '%',
      thresholds: [
        { upTo: 60, color: 'metricBad' },
        { upTo: 85, color: 'metricWarn' },
        { color: 'metricGood' },
      ],
    },
  ],
})
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `metrics` | `ms` 和 `%` 的档位 | `{ unit, thresholds }` 分组数组。 |
| `colorUnit` | `true` | 用同一档颜色给单位（和小数点）上色。 |
| `maxDigits` | `5` | 每个数字最多处理的整数位数。 |
| `maxFractionDigits` | `2` | 每个数字最多处理的小数位数。 |
| `colors` | `metricGood`、`metricWarn`、`metricBad` | 额外或覆盖用的主题颜色 token。 |

超出配置的位数和小数位限制的数字保持不变。单位匹配区分大小写，因此 `ms`、`%`、`px`、`KB` 和 `MB` 可以各自使用不同的阈值档位。

## 组合在一起

一段文字就可以在没有任何标记的情况下混用所有预设。下面是一个真实的产品风格示例：thanks @0froq, moving this to #design with brand #FF4F00 on #f4f2ec. Press Ctrl+K or Cmd+Shift+P to search path:guide title:rules section:guide. Shipped v0.1.0 in 42ms at 96%, with 280ms warning and 22% bad. ERROR: retry the request and WARN: slow query.

输入的文本保持原样。复制会返回原始字符，包括 @0froq、#FF4F00、Ctrl+K、v0.1.0 和 42ms。

## 为应用选择预设

- 聊天、评论和笔记：提及、快捷键、链接和密钥。
- 设计笔记和颜色 token：十六进制颜色圆点。
- 搜索与过滤输入框：搜索操作符。
- 发布说明和更新日志：版本号、品牌大小写和拼写修正。
- 仪表盘和日志表：指标、日志颜色和数字分组。
- 原始 Markdown 编辑器：`presetMarkdown`，包括可变字重的标题和粗体片段。
