---
title: 配置
description: 配置字段、多字体、可变字体、预设、主题以及与 CSS 的交互。
order: 10
---

在 `unofont.config.ts` 中声明规则，并默认导出 `defineConfig`。

```ts
import { defineConfig, presetMarkdown, presetSecretGuard } from 'unofont'

export default defineConfig({
  base: './public/fonts/JetBrainsMono-Variable.ttf',
  family: 'Unofont Docs',
  theme: {
    colors: { error: '#e5484d', warn: '#f5a524' },
  },
  presets: [
    presetMarkdown({ theme: 'lig-paper' }),
    presetSecretGuard({ maskString: '■' }),
  ],
  rules: [
    {
      type: 'word',
      pattern: 'TODO',
      style: { color: '#f97316', underline: 'straight', weight: 700 },
      priority: 10,
    },
  ],
})
```

## 字段

| 字段 | 说明 |
| --- | --- |
| `base` | 相对于配置文件的本地 TrueType `.ttf` 路径，静态或可变 `glyf` 字体均可。单字体配置必填。 |
| `family` | 输出的 `font-family` 名称。默认为 `output.family` 或 `Unofont`。 |
| `weight` | 静态字面可选的 CSS `font-weight` 描述符。可变字体会根据 `wght` 轴推断区间，除非设置了它。 |
| `style` | 可选的 CSS `font-style`：`'normal'`、`'italic'` 或 `'oblique'`。省略时从基础字体推断。 |
| `presets` | 预设对象、工厂或嵌套预设列表。 |
| `rules` | 字面规则。用户规则会在预设规则基础上增加 1000 优先级。 |
| `theme.colors` | 命名颜色 token，例如 `error`、`warn`、`urlDim` 或 `mdStrong`。 |
| `output.dir` | CLI 的默认输出目录。 |
| `output.family` | 未设置字体族名称的字体使用的默认字体族。 |
| `fonts` | 多字面的逐字体配置数组。不能与 `base` 同时使用。 |

`fonts` 中的每个字体条目都接受 `base`、`family`、`weight`、`style`、`presets`、`rules` 和 `theme`。顶层的 `presets`、`rules` 和 `theme` 是共享默认值，先应用在每个字体上，再应用它自己的条目。

## 多字体

用 `fonts` 定义多个字面。顶层的 `presets`、`rules` 和 `theme.colors` 先应用到每个字体，然后每个条目再添加自己的值。

```ts
export default defineConfig({
  presets: [presetSecretGuard({ maskString: '■' })],
  rules: [{ type: 'word', pattern: 'TODO', style: { color: '#f97316' } }],
  fonts: [
    {
      base: './public/fonts/JetBrainsMono-Regular.ttf',
      family: 'Docs Mono',
      weight: 400,
      presets: [presetMarkdown()],
    },
    {
      base: './public/fonts/JetBrainsMono-Bold.ttf',
      family: 'Docs Mono',
      weight: 700,
      presets: [presetMarkdown()],
    },
    {
      base: './public/fonts/Newsreader-Regular.ttf',
      family: 'Docs Serif',
      weight: 400,
    },
  ],
})
```

合并顺序：

- 预设：全局预设在前，然后是字体的预设。嵌套预设先展开。同名预设保留第一个出现的位置。`enforce: 'pre'` 运行在普通预设之前，`enforce: 'post'` 运行在之后。
- 规则：全局规则在前，然后是字体的规则。
- 主题：按预设顺序应用预设颜色，然后是全局 `theme.colors`，最后是字体的 `theme.colors`。
- 相同 `family` 搭配不同 `weight` 或 `style` 时合并为一个 CSS 字体族。

`docs` 和各个字体是独立的计划。每个基础字体都有自己的 `buildPlan`、字形 ID 和 `@font-face`。

```ts
import { resolveConfigs } from '@unofont/core'

const fonts = resolveConfigs(config)
// 每个配置的字体对应一个 ResolvedConfig
```

`resolveConfig()` 仍然返回单个配置，配置定义了多个字体时会抛错。配置不能同时设置 `base` 和 `fonts`，且 `fonts` 至少要有一个条目。

## 可变字体

把可变 TrueType `.ttf` 作为 `base` 传入。编译器读取它的 `fvar` 轴，并通过 `inspect()` 报告字重、斜体元数据和轴信息。

- `fvar`、`avar`、`STAT`、`MVAR` 等不被重写的表会保留。
- 为追加的字形重建 `gvar`。新变体字形复制或累加来源字形的虚拟点增量，让步进宽度跟随轴变化。
- `HVAR` 和 `VVAR` 会被丢弃，让 `gvar` 虚拟点增量统一驱动步进。
- CSS `@font-face` 根据 `wght` 得到字重区间，例如 `font-weight: 200 900;`。
- `slnt` 轴会生成 `font-style: oblique <min>deg <max>deg;`。
- 静态字面输出单个 `font-weight` 和 `font-style`。

字重和样式描述浏览器如何选择 `@font-face`。unofont 不会合成倾斜轮廓：真正的斜体请使用斜体或倾斜的基础字体，真正的粗体请在 `fonts` 中使用单独的粗体基础字体。

规则级的 `style.weight` 还可以从可变基础字体实例化更粗的字形到同一个编译后的字体中。编译器用 `skrifa` 在请求的 `wght` 值绘制字形轮廓，并作为静态字形加入。`presetMarkdown` 用它处理标题和粗体片段。静态基础字体会忽略 `style.weight` 并保留默认字重。

```ts
{
  type: 'word',
  pattern: 'TODO',
  style: { color: '#f97316', weight: 700 },
}
```

## 预设

预设返回 `{ name, rules?, theme?, feature?, priority?, presets?, enforce?, meta?, docs? }`。内置预设都是 `unofont` 元包导出的普通工厂函数。

```ts
import { defineConfig, presetLogColors, presetMarkdown } from 'unofont'

export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  family: 'Docs Mono',
  presets: [presetLogColors(), presetMarkdown({ theme: 'lig-paper' })],
})
```

所有官方预设及其选项见[预设](/guide/presets)。

## 自定义规则和预设

`defineRule` 原样返回一个有类型的规则。`definePreset` 接受预设对象，或根据选项构建预设的工厂函数。预设工厂可以带选项调用、不带选项直接传入，或通过 `presets` 嵌套。

```ts
import { defineConfig, definePreset, defineRule, presetMarkdown } from 'unofont'

const reviewRule = defineRule({
  type: 'word',
  pattern: 'TODO',
  style: { color: 'review', underline: 'straight' },
})

const reviewPreset = definePreset((options: { color?: string } = {}) => ({
  name: 'review',
  theme: { colors: { review: options.color ?? '#f97316' } },
  rules: [reviewRule],
}))

const docsPreset = definePreset({
  name: 'docs',
  presets: [presetMarkdown(), reviewPreset({ color: '#e11d48' })],
})

export default defineConfig({
  base: './fonts/JetBrainsMono-Regular.ttf',
  family: 'Unofont',
  presets: [docsPreset, presetMarkdown],
})
```

- 嵌套预设会展开。同名预设保留第一个。
- `enforce: 'pre'` 运行在普通预设之前，`enforce: 'post'` 运行在之后。
- 预设主题颜色按预设顺序合并，然后由 `config.theme.colors` 覆盖。
- 用户 `rules` 在预设规则之后添加，并带有优先级加成。
- 预设工厂是同步的。直接传入工厂时会不带选项调用它。

## 主题与颜色 token

`theme.colors` 把 token 名称映射到颜色值。颜色值可以是十六进制颜色、另一个 token 名称，或 `{ light, dark }` 对：

```ts
theme: {
  colors: {
    review: '#e11d48',
    'brand-ink': { light: '#1a1917', dark: '#f2f0ea' },
  },
}
```

颜色输入接受 `#rgb`、`#rgba`、`#rrggbb`、`#rrggbbaa`、主题 token 和 `{ light, dark }` 对。无效的十六进制值或未知 token 会在规划阶段以可读的错误失败。

`theme.palettes` 添加自定义 CPAL v1 调色板。每套调色板可以覆盖 token 颜色，为 `{ light, dark }` 颜色对选择 `mode: 'light' | 'dark'`，并设置 CPAL `type` 标志：

```ts
theme: {
  colors: { brand: '#111111' },
  palettes: [
    { name: 'paper', colors: { brand: '#ff0000' }, type: 1 },
    { name: 'ink', colors: { brand: '#00ff00' }, mode: 'dark', type: 2 },
    { name: 'neon', colors: { brand: '#0000ff' }, type: 3 },
  ],
}
```

用 CSS `@font-palette-values` 选择自定义调色板，例如 `@font-palette-values --neon { font-family: 'My Font'; base-palette: 2; }` 和 `font-palette: --neon`。第一套调色板保持默认。

## 与 CSS 的交互

- **颜色与继承的文字颜色。** 使用 CPAL 索引 `0xFFFF` 的字形图层跟随 CSS 前景色绘制。普通文本和前景下划线跟随 `color`、`color: inherit` 和主题切换。带显式颜色 token 的规则，或自带颜色的下划线，使用固定的 CPAL 调色板条目，该图层会忽略 CSS `color`。`ERROR` 即使所在元素设置了 `color: blue` 也保持红色。
- **`font-family`。** 让元素使用配置中编译出的字体族。字号、行高、字距和文本对齐与其他 Web 字体一样。`font-weight` 选择匹配的静态字面或可变 `wght` 轴。合成粗体由浏览器控制，不保证与图层字形对齐。
- **特性开关。** 规则默认使用 `calt`，并接受任意四字符标签，例如 `liga`、`onum`、`sups`、`smcp` 或 `ss12`。通过 `font-feature-settings: 'ss12' 1` 开启。`font-feature-settings: 'calt' 0` 关闭默认规则。
- **浅色、深色与自定义调色板。** 主题颜色可以是 `{ light, dark }` 对或自定义 `theme.palettes` 列表。编译后的字体包含带有所需标志的 CPAL v1 调色板，因此一个文件就可以通过 `font-palette` 切换。前景图层仍跟随 CSS `color`。
- **装饰与绘制。** CSS `text-decoration`、`background`、`opacity` 和 `filter` 正常作用于元素。字形级的图层下划线由字体绘制，独立于 CSS `text-decoration`。`-webkit-text-fill-color` 会改变 WebKit 中 `0xFFFF` 图层使用的前景色。

## API

`@unofont/core` 导出：

| 导出 | 用途 |
| --- | --- |
| `defineConfig`、`defineRule`、`definePreset` | 带类型的配置辅助函数。 |
| `resolveConfig`、`resolveConfigs` | 把预设、主题和字体解析为构建配置。 |
| `resolvePreset`、`resolvePresets` | 解析并展开预设输入。 |
| `buildPlan` | 从解析后的配置和检查过的字体构建 `CompilePlan`。 |
| `createCompiler` | 加载 WASM 编译器，并调用 `inspect`、`extract` 或 `compile`。 |
| `createRuntimeCompiler` | 基于基础字体的浏览器安全 LRU 缓存：检查一次，构建并编译已解析的配置或计划，复用相同的计划。 |
| `plannedGlyphSummary` | 汇总生成的字形用于调试。 |
| `rect`、`roundedRect`、`circle` | 返回叠加图层轮廓点列表的辅助函数。 |

`@unofont/core/node` 导出 `buildFont`、`buildFonts`、`renderFontFace`、`resolveFontFace`、`contentHash`、`loadCompiler` 和 `resolveBaseFontPath`。管线细节见[工作原理](/guide/how-it-works)。
