---
title: 规则
description: word、phrase、span、prefix、alternate、number-group 和 ligature 规则，样式合并与 OpenType 特性。
order: 15
---

规则告诉规划器要匹配哪些字形序列，以及要输出什么。每条规则都共享几个可选字段：

| 字段 | 说明 |
| --- | --- |
| `type` | 规则原语。省略时默认为 `'word'`。 |
| `style` | 颜色、下划线或字重处理。见[样式](#样式)。 |
| `feature` | 承载 lookup 的 OpenType 特性标签。默认为预设的 feature 或 `calt`。接受任意四字符标签，例如 `liga`、`onum`、`sups`、`smcp`、`ss12` 或 `ss20`。 |
| `priority` | 规则设置同一通道时，优先级更高的胜出。用户规则在预设规则基础上加 1000。 |
| `name` | 编译错误中显示的调试名称。 |

## 单词规则

匹配字面字符序列。用于品牌大小写、日志级别、陈词短语和字面高亮。

```ts
{
  type: 'word',
  pattern: 'TODO',
  replace: 'DONE',
  style: { color: '#f97316', underline: 'straight', weight: 700 },
  boundary: 'both',
  caseInsensitive: true,
  priority: 10,
}
```

| 字段 | 说明 |
| --- | --- |
| `pattern` | 要匹配的字面文本。 |
| `replace` | 可选替换文本，字符数必须相同。没有 `replace` 时保留输入的字形，只改变样式。 |
| `style` | 颜色、下划线和字重处理。 |
| `boundary` | 要求在 `'left'`、`'right'` 或 `'both'` 一侧存在非单词字形。 |
| `boundaryEdges` | 与 `boundary` 配合，在文本的绝对开头或结尾也匹配。实现方式是先处处匹配，再回滚被阻挡的匹配。 |
| `lineStart` | 只在行首匹配：文本开头或换行字形之后。 |
| `caseInsensitive` | 匹配每个字母的大小写形式，而不增加链式规则。带样式的文本保留输入的大小写；`replace` 按原样写入替换文本。 |

直接编辑这条规则并实时预览：

::live-rule-demo{kind="word"}
::

## 短语规则

给字面短语内部的单个字符区间设置样式。适合单词专属的发音提示、词内局部强调或遮罩字符。

```ts
{
  type: 'phrase',
  pattern: 'knight',
  boundary: 'both',
  parts: [
    { start: 2, end: 4, style: { color: '#6d6a6380' } },
    { start: 4, end: 5, maskString: '*' },
  ],
}
```

| 字段 | 说明 |
| --- | --- |
| `pattern` | 要匹配的字面短语。 |
| `style` | 短语中每个字符的默认样式。 |
| `parts` | 逐区间的 `{ start, end, style?, maskString? }`，按 Unicode 码点计数。后面的 part 在重叠位置覆盖前面的 part。 |
| `boundary` | 要求某一侧存在非单词字形。边界限制与单词规则相同。 |
| `caseInsensitive` | 匹配每个字符的大小写形式。 |

每个区间只把自己的字符映射到带样式的变体，因此一个单词可以按部分使用 alpha 颜色（`#rrggbbaa`）、不同字重或遮罩，而不改变输入的文本。`boundaryEdges` 和 `lineStart` 与单词规则的工作方式相同，借助待定变体让绝对文本边缘和行首的匹配正确解析。


编辑这条短语规则并实时预览：

::live-rule-demo{kind="phrase"}
::

## 区间规则

给被分隔符包围的区间设置样式，例如 `{{ ... }}`、`` ` ... ` `` 或 `**...**`。

```ts
{
  type: 'span',
  start: '{{',
  end: '}}',
  content: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ._-',
  style: { color: 'templateVar' },
  delimiterStyle: { color: 'templateDelimiter' },
}
```

| 字段 | 说明 |
| --- | --- |
| `start` / `end` | 分隔符。`start` 的最后一个字形成为载体，样式从左到右传播直到 `end`。 |
| `style` | 内部样式。 |
| `delimiterStyle` | 分隔符样式。默认为 `style`。 |
| `content` | 内部允许的字符。默认为基础字体 `cmap` 中的所有字形。 |

未闭合的区间会一直延伸到当前整形片段结束，通常到行尾。区间规则很适合模板花括号、行内代码和粗体标记。

## 前缀规则

匹配前缀及其后的一串尾部字符。用于密钥、环境变量、URL 和提及。

```ts
{
  type: 'prefix',
  prefix: 'API_KEY=',
  tail: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-',
  prefixStyle: { color: 'secret', underline: 'straight' },
  style: { color: 'secret' },
  maskString: '■',
  boundary: 'left',
}
```

| 字段 | 说明 |
| --- | --- |
| `prefix` | 字面前缀文本。 |
| `tail` | 允许的尾部字符。默认为字母、数字、`_` 和 `-`。 |
| `tailStart` | 允许的尾部首字符。默认为 `tail`。 |
| `requireTail` | 要求至少有一个尾部字符。默认为 `true`。 |
| `style` / `prefixStyle` | 尾部样式和前缀样式。 |
| `maskString` | 把匹配到的尾部字形替换成一个重复字符，例如 `'*'` 或 `'■'`。被遮罩的字形使用遮罩字形的步进宽度以保持间距均匀。文本值不变。 |
| `boundary` | `'left'` 拒绝前面是单词字形的匹配。在文本开头也能生效。 |
| `lineStart` | 只在行首匹配。 |

视觉遮罩不是脱敏。原始字符仍在 DOM、输入框的值和剪贴板里。见[限制](/guide/limits)。

## 数字分组规则

在不插入分隔符的情况下视觉上分组长数字串。

```ts
{
  type: 'number-group',
  gap: 220,
  separator: ',',
  colors: ['#6b7280', '#1d4ed8'],
  minDigits: 4,
}
```

| 字段 | 说明 |
| --- | --- |
| `gap` | 每个分组边界数字后额外的步进宽度，单位为字体单位。默认为 `0.22 em`。 |
| `separator` | 分组之间的视觉分隔符。默认为 `' '`（只增加步进）。设为 `','` 可以在空隙中绘制逗号而不改变文本值。 |
| `colors` | 可选的 `[even, odd]` 着色对。分组从右向左计数。省略时只做间距。 |
| `minDigits` | 开始分组前数字串的最小位数。默认为 `4`。 |

字体会用带额外步进的数字变体做替换。复制 `1000000` 得到的仍然是 `1000000`。

## 替换规则

从任意基础字形合成字形变体，并在 OpenType 特性下暴露它们。这也是位置数字、小型大写字母、替换字形和视觉调整能出现在从未提供这些变体的字体上的方式。

```ts
{
  type: 'alternate',
  feature: 'sups',
  from: '0123456789',
  source: '0123456789',
  transform: { scaleX: 0.62, scaleY: 0.62, translateY: '0.36em' },
  advance: 'scaled',
}
```

| 字段 | 说明 |
| --- | --- |
| `from` | 触发替换的输入字符。默认为 `source`。 |
| `source` | 用来变换生成替换字形的来源字形字符。默认为 `from`。两者长度必须一致。 |
| `transform` | `translateX`、`translateY`（字体单位或 `'0.25em'` 字符串）、`scaleX`、`scaleY`、`skewX` 和 `rotate`（角度）。 |
| `style` | 可选的 color、underline 或 `weight` 样式。 |
| `advance` | `'source'`、`'scaled'`（默认，把来源步进乘以 `scaleX`）或字体单位数值。 |
| `feature` | 四字符 OpenType 特性标签。默认为 `calt` 或预设的 feature。 |

变换在 Rust 中直接作用于真实轮廓，因此静态和可变基础字体都能工作。设置 `style.weight` 时，编译器会先实例化请求的 `wght`。`onum`、`sups`、`subs`、`smcp`、`salt`、`case` 和 `ss12` 等标准特性标签可以通过 CSS `font-feature-settings` 开启，例如 `font-feature-settings: 'onum' 1`。

## 叠加规则

在字面短语上绘制彩色轮廓图层，可选保留匹配文本作为底层。适合徽章、旗帜、图标和小标注，不改变文本值。

`unofont` 导出轮廓辅助函数 `rect(x, y, width, height)`、`roundedRect(x, y, width, height, radius)` 和 `circle(cx, cy, radius)`，让叠加规则在配置里保持可读：

```ts
import { rect, roundedRect } from 'unofont'

{
  type: 'overlay',
  pattern: 'ID',
  includeText: false,
  advance: '1.25em',
  layers: [
    { contours: [roundedRect(110, 110, 1030, 700, 90)], color: '#6f6d66' },
    { contours: [rect(130, 130, 990, 660)], color: '#ffffff' },
    { contours: [rect(130, 130, 330, 660)], color: '#0055a4' },
    { contours: [rect(790, 130, 330, 660)], color: '#ef4135' },
  ],
}
```

| 字段 | 说明 |
| --- | --- |
| `pattern` | 视觉上替换的字面序列。 |
| `layers` | 字体单位表示的轮廓，可选的字体单位或 `'0.25em'` 的 `x`/`y`，以及可选的 `color`。 |
| `includeText` | 把匹配文本保留为前景图层。默认 `true`。设为 `false` 得到独立图标字形。 |
| `advance` | 替换后的步进宽度，字体单位或 `'1.5em'`。默认为匹配文本的步进。 |
| `boundary` | 多字符模式拒绝更大单词内部的匹配。默认 `true`。 |

形状作为 COLR v0 图层输出在复合文本字形上。输入的文本仍可选择和复制。

## 程序规则

`program` 是多步骤 GSUB 程序和状态机的逃生通道。它的 `apply` 回调接收带 glyph、variant、color 和原始 lookup 操作的构建器：

```ts
{
  type: 'program',
  feature: 'ss03',
  apply(ctx) {
    const a = ctx.glyph('a')
    ctx.single([[a, ctx.variant(a, { color: '#ff0000' })]])
    ctx.ligature([ctx.glyph('b'), ctx.glyph('c')], ctx.composite('bc'))
  },
}
```

方法包括 `glyph`、`glyphs`、`composite`、`variant`、`alternate`、`color`、`single`、`singleLookup`、`chain`、`chainLookup`、`ligature` 和 `reverse`。程序规则基于代码，通常写在预设里而不是 JSON 配置中。它们与内置规则遵循相同的特性 lookup 顺序。

## 连字规则

用替换文本构建一个复合字形来替换字面序列。用于会改变字符数的视觉拼写修正。

```ts
{
  type: 'ligature',
  pattern: 'adress',
  replace: 'address',
}
```

| 字段 | 说明 |
| --- | --- |
| `pattern` | 要替换的字面序列。 |
| `replace` | 替换文本。每个字符都必须存在于基础字体中。复合字形的步进是替换字形步进之和。 |
| `boundary` | 拒绝更大单词内部的匹配。默认为 `true`。 |

文本值保持 `adress`，而渲染出的字形显示 `address`。

## 指标规则

按数值大小给数字和可选单位后缀上色。这是 [`presetMetrics`](/guide/web-apps#指标) 背后的规则。

```ts
{
  type: 'metric',
  metrics: [
    {
      unit: 'ms',
      thresholds: [
        { upTo: 100, color: 'metricGood' },
        { upTo: 500, color: 'metricWarn' },
        { color: 'metricBad' },
      ],
    },
  ],
}
```

| 字段 | 说明 |
| --- | --- |
| `metrics` | `{ unit, thresholds }` 分组数组。单位是区分大小写的字面后缀；空字符串匹配纯数字。 |
| `thresholds` | 带可选包含边界 `upTo` 的阈值。带 `upTo` 的档位按升序排列；最后一档可以省略 `upTo` 承接所有更大的值。 |
| `colorUnit` | 用同一档颜色给单位和小数点上色。默认 `true`。 |
| `maxDigits` | 最多处理的整数位数。默认 `5`。 |
| `maxFractionDigits` | 最多处理的小数位数。默认 `2`。 |

阈值模式在规划时生成链式上下文规则。超出配置位数和小数位限制的数字不会被匹配。

## 版本规则

给 semver 的主版本、次版本和补丁部分分别上色。这是 [`presetVersions`](/guide/web-apps#版本号) 背后的规则。

```ts
{
  type: 'version',
  prefixes: ['v'],
  prefixColor: 'versionPrefix',
  majorColor: 'versionMajor',
  minorColor: 'versionMinor',
  patchColor: 'versionPatch',
}
```

| 字段 | 说明 |
| --- | --- |
| `prefixes` | 版本前缀，默认 `['v']`。前缀后面必须紧跟数字，且前面不能是单词字形。 |
| `prefixColor` / `dotColor` | 前缀和点号的低饱和颜色。 |
| `majorColor` / `minorColor` / `patchColor` | 三段 semver 的颜色，默认为 taze 的红、青、绿。 |

文本值保持 `v1.2.3`，只有字形颜色变化。

## 十六进制颜色规则

把十六进制颜色的 `#` 替换成彩色 Unicode 圆点。这是 [`presetHex`](/guide/web-apps#十六进制颜色) 背后的规则。

```ts
{
  type: 'hex-color',
  levels: 8,
  short: false,
  dot: '●',
}
```

| 字段 | 说明 |
| --- | --- |
| `levels` | 每个 RGB 通道的量化级数，2 到 16，默认 8。 |
| `short` | 同时匹配三位 `#RGB` 颜色。默认 `false`。 |
| `dot` | 用作颜色标记的 Unicode 圆点，默认 `●`，回退为 `•` 和 `○`。 |

十六进制数字会量化到调色板条目，因此编译后的字体携带有限数量的颜色图层。

## 样式

`style` 接受以下通道。规则重叠时各通道独立合并。

| 字段 | 说明 |
| --- | --- |
| `color` | 主题 token、十六进制颜色（`#rgb`、`#rgba`、`#rrggbb`、`#rrggbbaa`）或 `{ light, dark }` 对。 |
| `underline` | `'straight'`、`'wavy'`、`true`（波浪）或 `{ style, color }`。设为 `false` 或省略表示无下划线。 |
| `weight` | 带 `wght` 轴的可变基础字体上的目标字重，范围 100 到 1000。编译器按该字重实例化基础字形轮廓，并把带样式的文本映射到新字形。静态基础字体会忽略它并保留默认字重。 |
| `size` | 相对于基础字形轮廓的缩放系数。`1` 保持基础尺寸；其他值会合成缩放后的字形变体和步进宽度。静态和可变基础字体都可用。行高仍由 CSS 控制。 |
| `strike` | 水平删除线字形图层。`true` 使用当前文字颜色；`{ color }` 可指定颜色。 |
| `position` | GPOS 单点调整定位，单位为字体单位：`{ x?, y?, advance? }`。正 `y` 向上移动。写入字体的 `kern` 特性并应用于带样式的字形变体。 |

类型：

```ts
import type { TextStyle } from '@unofont/core'

const style: TextStyle = {
  color: { light: '#b45309', dark: '#fbbf24' },
  underline: { style: 'wavy', color: '#e11d48' },
  weight: 700,
}
```

前景样式使用 CPAL 索引 `0xFFFF`，因此跟随 CSS `color`。显式颜色或下划线颜色使用固定调色板条目。见[与 CSS 的交互](/guide/configuration#与-css-的交互)。

## 合并与顺序

输入模式相同的规则按通道合并。`TODO` 上的颜色规则和下划线规则会合并成带两个图层的同一个字形变体。两条规则设置同一通道时，更靠后或优先级更高的规则胜出。

链式 lookup 按最长匹配优先输出。对于重叠的匹配，更长的模式先替换字形，因此更短的模式就看不到原始字形了。

## 边界限制

`boundary` 需要匹配旁边有实际的非单词字形。在字符串的绝对开头或结尾没有字形，因此规则不会触发，除非单词规则启用了 `boundaryEdges`，或前缀规则的左边界生效。预设默认不设置边界。

## 特性开关

规则默认使用 `calt`。把预设或规则放到任意四字符 OpenType 特性标签下，就可以从 CSS 选择启用：

```ts
presetTypoFix({ feature: 'ss12' })
presetFigures() // 在 onum、sups 和 subs 下输出规则
```

```css
.highlight-typos {
  font-feature-settings: 'ss12' 1;
}

.oldstyle-figures {
  font-feature-settings: 'onum' 1;
}
```

`font-feature-settings: 'calt' 0` 会关闭默认规则。规则级的 `feature` 覆盖预设的 feature。`font-variant-numeric: oldstyle-nums`、`font-variant-caps: small-caps` 等标准 CSS 特性属性照常工作。

## 提取已有特性

`Compiler.extract(font)` 把 TrueType 字体的 GSUB 特性和 lookup（单点、连字、链式上下文和反向链式）、COLR v0 图层和 CPAL 调色板解码出来。结果是原始的字形 ID 数据，面向在把已有特性字体改写为 unofont 规则之前进行移植或审计的工具：

```ts
const compiler = await loadCompiler()
const extracted = compiler.extract(fontBytes)
// extracted.features: [{ tag, lookups }]
// extracted.colr: [{ glyph, layers }]
// extracted.cpal: RGBA 调色板
```

对于重复的实时预览，`createRuntimeCompiler(compiler, fontBytes)` 会保留基础的 `FontInfo` 和一个小型已编译计划 LRU，因此相同的计划会直接返回缓存字节。
