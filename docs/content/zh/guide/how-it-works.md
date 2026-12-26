---
title: 工作原理
description: 规划器、Rust write-fonts WASM 编译器、可变字体表和 WOFF2 输出。
order: 50
---

unofont 把 TypeScript 规则规划器和 Rust OpenType 表写入器分开。规划器在 Node 或浏览器里运行，表写入器是一个小型 WASM 模块，Node 入口负责打包成 WOFF2。

## 1. 在 TypeScript 中规划

`@unofont/core` 把配置、预设和规则解析成每个字体一份的 `CompilePlan`。

- 配置解析会把全局预设、规则和主题颜色与每个字体条目合并。同名预设保留第一个出现的位置，`enforce: 'pre' | 'post'` 会把预设排在普通预设前后。
- cMap 查找把字符映射到基础字形 ID。基础字体的度量、步进宽度和可变轴来自 `compiler.inspect()`。
- 规则按输入模式和样式通道合并。`TODO` 上的颜色规则和下划线规则会合并成带两个图层的同一个字形变体。
- 字面匹配按最长优先排序。不区分大小写和边界选项会扩大输入覆盖范围，而不是增加额外的链式规则。
- 带样式的文本会得到变体字形。变体是一个空的基础字形，用 COLR 图层承载颜色和下划线形状。前景图层使用调色板索引 `0xFFFF`。
- 可变基础字体上的 `style.weight` 会添加静态实例字形。它们的轮廓之后由 Rust 编译器绘制，规划器只添加引用它们的 COLR 图层和替换条目。
- 前缀规则处理遮罩替换和尾部传播。区间规则从载体字形开始传播内部样式，直到结束分隔符。数字分组和拼写修正规则创建复合字形或调整步进的字形。
- 短语规则只把选定区间映射到变体或遮罩。替换规则在四字符特性标签下合成变换后的轮廓。叠加规则在复合文本上绘制轮廓图层。程序规则直接通过计划构建器输出有序 GSUB lookup。
- `style.position` 记录变体字形的 GPOS 单点调整。`theme.palettes` 把每种颜色解析到任意长度的 CPAL 调色板列表中。
- 不支持的字符、未知颜色 token、循环主题和无效特性标签会在规划阶段以可读的错误失败。

结果是一个方便序列化为 JSON 的 `CompilePlan`，包含单点 lookup、链式规则、反向规则、连字 lookup、特性、GPOS 调整、调色板条目、COLR 记录和新字形描述。

## 2. 在 Rust 中编译

`crates/unofont-core` 使用 fontations 项目的 `write-fonts`、`read-fonts` 和 `skrifa`，以普通 C ABI 编译到 `wasm32-unknown-unknown`。

编译器读取基础 TrueType 字体并重写这些表：

| 表 | 变化 |
| --- | --- |
| `glyf`、`loca` | 保留基础字形，追加新的变体、下划线、复合、变换轮廓和实例字形。 |
| `hmtx`、`hhea`、`maxp`、`head` | 度量和字形数量跟随追加的字形更新。 |
| `post` | 表为版本 2 时保留已有字形名，并追加新名字。 |
| `COLR` / `CPAL` | COLR v0 基础记录和图层记录，以及带浅色/深色或自定义 `theme.palettes` 的 CPAL v1。 |
| `GSUB` | 链式上下文格式 3 lookup、单替换、反向链式替换和连字，支持任意四字符特性标签。 |
| `GPOS` | 保留基础 GPOS，新的单点调整 lookup 合并进它的 `kern` 特性。 |
| `gvar` | 为可变基础字体重建。旧元组会重新编码，新字形从来源字形获得虚拟点增量。 |
| 其他表 | `cmap`、`name`、`OS/2`、`GDEF`、`fvar`、`avar`、`STAT`、`MVAR` 等表从基础字体复制。`HVAR` 和 `VVAR` 被丢弃，改用 `gvar` 虚拟点增量。 |

存在规则时，基础字体原有的 GSUB 会被替换，让规则冲突保持确定性。GPOS 字距会保留。

可变基础字体上存在 `style.weight` 时，`skrifa` 会在请求的 `wght` 坐标绘制来源字形轮廓。编译器把这个轮廓编码成静态字形，因此标题和粗体片段可以在整体按 400 字重渲染的字体里使用更粗的形状。

没有 `fvar` 的静态输入会跳过 `gvar` 路径。`glyf` 不足或 CFF/`.otf` 输入会在写表前被拒绝。

## 3. 在 Node 中打包

`@unofont/core/node` 加载 WASM 模块，依次运行 `inspect`、`buildPlan` 和 `compile`，再用 `wawoff2` 把 TTF 压缩成 WOFF2。

- `buildFont` 返回 TTF、WOFF2、计划、警告、规则数量、基础路径和一个 `FontFaceDescriptor`。
- `buildFonts` 为每个解析出的字体条目生成一个结果。
- `resolveFontFace` 把配置覆盖和字体检查结果转换为字重与样式描述符：静态字体用数字字重，可变字体从 `wght` 得到 `[min, max]` 区间，从基础元数据得到是否斜体，或从 `slnt` 得到 `oblique` 角度区间。
- `renderFontFace` 输出 Vite 插件和 CLI 使用的 `@font-face` CSS 块。
- `createRuntimeCompiler` 给编译器与基础字体包一层已编译计划的 LRU 缓存，`Compiler.extract` 可以读回 GSUB 特性/lookup、COLR 图层和 CPAL 调色板。

## 包结构

| 层 | 包或路径 | 作用 |
| --- | --- | --- |
| 配置 | `packages-engine/config` | 通过 `unconfig` 加载 `unofont.config.*`。 |
| 核心规划器 | `packages-engine/core` | 类型、配置解析、规划器和 WASM 桥接。 |
| 编译器 | `crates/unofont-core` | 编译为 WASM 的 OpenType 表写入器。 |
| 集成 | `packages-integrations/vite`、`packages-engine/cli` | 构建期入口。 |
| 预设 | `packages-presets/preset-*` | 规则与主题定义。 |
| 元包 | `packages-presets/unofont` | 重新导出核心和所有预设。 |

下一步：[MVP 限制](/guide/limits) 了解当前边界，或[配置](/guide/configuration) 查看所有配置字段。
