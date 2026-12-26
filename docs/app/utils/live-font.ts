import type { ExtractedFont, Preset, PresetInput, Rule, Theme } from 'unofont'

export type PresetBase = 'geist' | 'mono'

export interface LivePresetFont {
  blobUrl: string
  ttf: Uint8Array
  extracted: ExtractedFont
  glyphLabels: Record<number, string>
  weight: string
  style: string
  ruleCount: number
  compileMs: number
  cached?: boolean
}

type UnofontModule = typeof import('unofont')
type Compiler = Awaited<ReturnType<UnofontModule['createCompiler']>>
type RuntimeCompiler = ReturnType<UnofontModule['createRuntimeCompiler']>
type FontInfo = ReturnType<Compiler['inspect']>

interface LiveRuntime {
  unofont: UnofontModule
  compiler: Compiler
}

interface BaseFont {
  bytes: Uint8Array
  info: FontInfo
}

const FONT_FILES: Record<PresetBase, string> = {
  geist: '/fonts/Geist-Variable.ttf',
  mono: '/fonts/JetBrainsMono-Variable.ttf',
}

let runtimePromise: Promise<LiveRuntime> | undefined
const fontPromises: Partial<Record<PresetBase, Promise<BaseFont>>> = {}
const runtimeCompilers: Partial<Record<PresetBase, RuntimeCompiler>> = {}

function loadRuntime(wasmUrl: string): Promise<LiveRuntime> {
  runtimePromise ??= (async () => {
    const [unofont, wasmRes] = await Promise.all([import('unofont'), fetch(wasmUrl)])
    if (!wasmRes.ok) throw new Error(`failed to load wasm core (${wasmRes.status})`)
    const compiler = await unofont.createCompiler(new Uint8Array(await wasmRes.arrayBuffer()))
    return { unofont, compiler }
  })()
  return runtimePromise
}

function loadBaseFont(runtime: LiveRuntime, base: PresetBase): Promise<BaseFont> {
  let pending = fontPromises[base]
  if (!pending) {
    pending = (async () => {
      const res = await fetch(FONT_FILES[base])
      if (!res.ok) throw new Error(`failed to load base font (${res.status})`)
      const bytes = new Uint8Array(await res.arrayBuffer())
      return { bytes, info: runtime.compiler.inspect(bytes) }
    })()
    fontPromises[base] = pending
  }
  return pending
}

async function getRuntimeCompiler(wasmUrl: string, base: PresetBase): Promise<{
  runtime: LiveRuntime
  font: BaseFont
  compiler: RuntimeCompiler
}> {
  const runtime = await loadRuntime(wasmUrl)
  const font = await loadBaseFont(runtime, base)
  let compiler = runtimeCompilers[base]
  if (!compiler) {
    compiler = runtime.unofont.createRuntimeCompiler(runtime.compiler, font.bytes, { maxEntries: 24 })
    runtimeCompilers[base] = compiler
  }
  return { runtime, font, compiler }
}

export async function compileLiveConfig(input: {
  wasmUrl: string
  base: PresetBase
  family: string
  presets?: PresetInput[]
  rules?: Rule[]
  theme?: Theme
}): Promise<LivePresetFont> {
  const { runtime, font, compiler } = await getRuntimeCompiler(input.wasmUrl, input.base)
  const start = performance.now()
  const config = runtime.unofont.resolveConfig({
    base: 'browser.ttf',
    family: input.family,
    presets: input.presets ?? [],
    rules: input.rules ?? [],
    ...(input.theme ? { theme: input.theme } : {}),
  })
  const result = compiler.compile(config)
  const compileMs = Math.round((performance.now() - start) * 10) / 10
  const extracted = runtime.compiler.extract(result.ttf)
  const glyphLabels = buildGlyphLabels(font.info, result.plan.new_glyphs)
  const wght = font.info.axes?.find(axis => axis.tag === 'wght')
  const weight = wght ? `${wght.min} ${wght.max}` : `${font.info.weight ?? 400}`
  const style = font.info.italic ? 'italic' : 'normal'
  return {
    blobUrl: URL.createObjectURL(new Blob([new Uint8Array(result.ttf)], { type: 'font/ttf' })),
    ttf: result.ttf,
    extracted,
    glyphLabels,
    weight,
    style,
    ruleCount: result.ruleCount,
    compileMs,
    cached: result.cached,
  }
}

function formatCodepoint(cp: number): string {
  if (cp >= 0x21 && cp <= 0x7E) return String.fromCodePoint(cp)
  if (cp === 0x20) return '␠'
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

function buildGlyphLabels(info: BaseFont['info'], newGlyphs: Array<{ name: string }>): Record<number, string> {
  const labels: Record<number, string> = {}
  const cpsByGlyph = new Map<number, number[]>()
  for (const [cp, glyph] of info.cmap) {
    const list = cpsByGlyph.get(glyph)
    if (list) list.push(cp)
    else cpsByGlyph.set(glyph, [cp])
  }
  for (const [glyph, cps] of cpsByGlyph) {
    const printable = cps.find(cp => cp >= 0x21 && cp <= 0x7E) ?? cps[0]!
    labels[glyph] = formatCodepoint(printable)
  }
  newGlyphs.forEach((glyph, index) => {
    labels[info.glyph_count + index] = glyph.name
  })
  return labels
}

export async function compilePresetFont(input: {
  wasmUrl: string
  base: PresetBase
  family: string
  factory: string
  presetOptions: Record<string, unknown>
}): Promise<LivePresetFont> {
  const runtime = await loadRuntime(input.wasmUrl)
  // SAFETY: unofont re-exports every preset* factory as a named function, and
  // every factory string in this file is one of those exports.
  const factories = runtime.unofont as unknown as Partial<Record<string, (options?: Record<string, unknown>) => Preset>>
  const factory = factories[input.factory]
  if (!factory) {
    throw new Error(`unknown preset factory: ${input.factory}`)
  }
  return compileLiveConfig({
    wasmUrl: input.wasmUrl,
    base: input.base,
    family: input.family,
    presets: [factory(input.presetOptions)],
  })
}
