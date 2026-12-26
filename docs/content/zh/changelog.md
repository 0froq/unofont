---
title: 更新日志
description: unofont 与本文档站的发布历史。
order: 3
---

## v0.0.1

首个公开版本 v0.0.1 覆盖核心编译器与文档站。

- **配置与预设。** 单字体简写和多字体 `fonts` 数组，顶层共享的预设、规则和主题 token，逐字体覆盖，以及 `resolveConfigs` / `resolveConfig`。
- **可变字体。** 可变 TrueType 基础字体保留 `fvar`、`avar`、`STAT` 和 `MVAR`，为追加的字形重建 `gvar`，并根据 `wght` 输出字重区间或根据 `slnt` 输出倾斜区间。`style.weight` 会为标题和粗体片段实例化更粗的字形轮廓。
- **Web 应用预设。** `presetMentions`、`presetHex`、`presetShortcuts`、`presetSearchOperators`、`presetVersions` 和 `presetMetrics` 加入原有预设目录。十六进制颜色渲染成彩色 Unicode 圆点，快捷键使用带内边距的键帽块，最后一个键可以有可变的字重。版本号使用 taze 风格的主版本、次版本、补丁三段配色。
- **文档与演练场。** Nuxt Content 文档，带实时搜索框、右侧目录、全宽布局，以及每个预设参考资料旁的独立实时演练场，共享同一个 WASM 编译器。每个预设还会从自己独立的配置编译出一个构建时样例。
- **预设细化。** `presetSecretGuard` 给整个 token 加下划线。`presetNumberGroups` 接受 `separator: ','` 或默认的空隙。`presetVersions` 接受单个 `color` 或三色 `colors` 数组。键帽块的阴影落在边框下方。
- **规则 API 扩展。** `phrase` 规则可用 `boundaryEdges` 和 `lineStart` 为字面短语内的单个字区间设置样式或遮罩，`alternate` 规则可在任意四字符 OpenType 特性标签下从任意基础字体合成变换后的字形，`overlay` 规则绘制彩色轮廓图层和图标，`program` 规则输出有序 GSUB lookup，`style.position` 写入 GPOS 单点定位，`theme.palettes` 输出多套 CPAL v1 调色板，`presetFigures` 生成旧式、上标和下标数字，`Compiler.extract` / `createRuntimeCompiler` 提供字体检查和 LRU 编译缓存。

## 下一步

v0.1.0 计划扩展规则包和托管编译流程，预发布版本标记为 v0.1.0-beta.1。

下一个版本会保持相同的规则原语和配置结构，因此为 v0.0.1 编写的配置可以继续使用。
