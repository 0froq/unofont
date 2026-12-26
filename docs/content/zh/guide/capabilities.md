---
title: 能力
description: 程序根规则、短语规则、叠加、合成 OpenType 特性、调色板、GPOS 与提取。
order: 18
---

unofont 把规则编译成普通的 `.ttf` 和 `.woff2` 文件。颜色和下划线只是起点；同一条管线可以运行状态机、标注文本、合成基础字体从未提供的 OpenType 特性，并在一个文件中提供多套调色板。

试试[实时演练场](/playground)，在浏览器中编辑配置并重新编译。

## 用程序规则实现状态机

`program` 是进入 GSUB 计划构建器的逃生通道。它可以输出有序的单替换、链式上下文、反向上下文和连字。

下面的计数器读取连续的 `#` 字符，并把它们转成一个十状态循环。每个 `#` 通过回溯 lookup 看到前一个字形的状态。

```ts
import type { ProgramRule } from 'unofont'

const counter: ProgramRule = {
  type: 'program',
  feature: 'calt',
  apply(ctx) {
    const hash = ctx.glyph('#')
    const states = [...'1234567890'].map(ch => ctx.glyph(ch))
    for (let i = 0; i < states.length; i++) {
      ctx.chain(
        [[hash]],
        [{ index: 0, from: hash, to: states[(i + 1) % states.length] }],
        [[states[i]]],
        [],
        i > 0,
      )
    }
    ctx.chain([[hash]], [{ index: 0, from: hash, to: states[0] }], [], [], true)
  },
}
```

输入 `##########` 会渲染成 `1234567890`，而输入框的值仍然是十个井号。同样的 lookup 程序结构可以表达有限自动机、校验器、计数器和小游戏。

## 短语规则：词内局部样式

`phrase` 匹配字面短语，并给其中选定的区间应用样式或遮罩：

```ts
{
  type: 'phrase',
  pattern: 'knight',
  boundary: 'both',
  boundaryEdges: true,
  parts: [
    { start: 0, end: 1, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
    { start: 3, end: 5, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
  ],
}
```

可用于发音提示、局部强调和逐字符遮罩。`boundaryEdges` 和 `lineStart` 借助待定字形在文本边缘和行首也能生效。

## 用叠加规则实现行内徽章

`overlay` 在基础字形上叠加彩色轮廓图层，或者在 `includeText` 为 `false` 时用独立行内图标替换匹配文本：

```ts
import { rect, roundedRect } from 'unofont'

{
  type: 'overlay',
  pattern: 'Paris',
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

`includeText` 默认为 `true`。设为 `false` 时，匹配到的序列会被替换成独立的图标字形。`advance`、`x`/`y` 偏移和每个图层的 `color` 都可以配置；偏移接受字体单位或 `em` 字符串。

## 合成 OpenType 特性

`alternate` 从任意基础字体取轮廓字形并应用仿射变换，然后在任意四字符特性标签下把输入字符映射到结果：

```ts
{
  type: 'alternate',
  feature: 'smcp',
  from: 'abcdefghijklmnopqrstuvwxyz',
  source: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  transform: { scaleY: 0.72 },
  advance: 'source',
}
```

`presetFigures()` 打包了旧式（`onum`）、上标（`sups`）和下标（`subs`）数字。变换支持 `translateX`、`translateY`、`scaleX`、`scaleY`、`skewX` 和 `rotate`。

## GPOS 定位

`style.position` 为带样式的字形变体写入 GPOS 单点调整值：

```ts
{
  type: 'word',
  pattern: 'UP',
  style: { position: { x: 20, y: 80, advance: 10 } },
}
```

编译器保留基础字体的 GPOS lookup，并把新的定位合并进 `kern` 特性。适用于精细的排版位移和视觉修正。

## 一个字体中的多套调色板

`theme.palettes` 输出多套 CPAL v1 调色板。每个条目可以覆盖 token 颜色、为成对颜色选择浅色或深色模式，并设置 CPAL 类型标志：

```ts
theme: {
  colors: { kw: '#9d174d', fn: '#1d4ed8' },
  palettes: [
    { name: 'Paper', mode: 'light', type: 1, colors: { kw: '#9d174d' } },
    { name: 'Ink', mode: 'dark', type: 2, colors: { kw: '#ff7b8a' } },
    { name: 'Neon', mode: 'dark', type: 2, colors: { kw: '#f472b6' } },
  ],
}
```

在 CSS 中通过 `@font-palette-values` 和 `font-palette` 切换调色板。

## 运行时编译与字体检查

浏览器和 Node 调用方可以缓存基础字体检查结果和已编译计划：

```ts
import { createCompiler, createRuntimeCompiler } from '@unofont/core'

const compiler = await createCompiler(wasmBytes)
const runtime = createRuntimeCompiler(compiler, baseFontBytes)
const result = runtime.compile(resolvedConfig)
// result.ttf, result.cached, result.compileMs
```

`Compiler.extract(font)` 把 GSUB 特性与 lookup（单点、连字、链式、反向）、COLR v0 图层和 CPAL 调色板解码为原始字形级数据，用于审计以及未来的特性移植。

## 演练场涵盖的内容

[演练场](/playground)为上述能力提供可编辑的示例：状态机计数器、发音短语规则、合成数字、轮廓叠加和多调色板代码高亮。每次编辑都会通过共享的 Rust WASM 核心重新编译一个真实字体。
