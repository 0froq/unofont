import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPlan } from './planner'
import type { CompilePlan, FontFaceDescriptor, FontInfo, FontStyle, PlanResult, ResolvedConfig } from './types'
import { createCompiler, UnofontError, type Compiler } from './wasm'

const require = createRequire(import.meta.url)
interface Wawoff2 {
  compress: (buffer: Uint8Array) => Promise<Uint8Array>
}
const wawoff2: Wawoff2 = require('wawoff2')

let compilerPromise: Promise<Compiler> | undefined

export function loadWasmPath(): string {
  return fileURLToPath(new URL('../wasm/unofont_core.wasm', import.meta.url))
}

export async function loadCompiler(): Promise<Compiler> {
  if (!compilerPromise) {
    compilerPromise = (async () => {
      const wasmPath = loadWasmPath()
      if (!existsSync(wasmPath)) {
        throw new UnofontError(`unofont wasm not found at ${wasmPath}. Run "pnpm build:wasm" first.`)
      }
      const bytes = await readFile(wasmPath)
      return createCompiler(bytes)
    })()
  }
  return compilerPromise
}

export function resolveBaseFontPath(base: string, configDir = process.cwd()): string {
  const candidate = isAbsolute(base) ? base : resolve(configDir, base)
  if (existsSync(candidate)) return candidate
  throw new UnofontError(`base font not found: ${base} (looked at ${candidate}). Use a local .ttf path in this MVP.`)
}

export interface BuildOptions {
  configDir?: string
  compiler?: Compiler
  /** Skip WOFF2 compression when only TTF is needed. */
  skipWoff2?: boolean
}

export interface BuildResult {
  ttf: Uint8Array
  woff2?: Uint8Array
  family: string
  face: FontFaceDescriptor
  info: FontInfo
  plan: CompilePlan
  warnings: string[]
  ruleCount: number
  basePath: string
}

function clampWeight(value: number): number {
  return Math.min(1000, Math.max(1, Math.round(value)))
}

function clampAngle(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

export function resolveFontFace(config: ResolvedConfig, info: FontInfo): FontFaceDescriptor {
  const axes = info.axes ?? []
  const wght = axes.find(axis => axis.tag === 'wght')
  const slnt = axes.find(axis => axis.tag === 'slnt')
  const weight: number | [number, number] = config.weight !== undefined
    ? clampWeight(config.weight)
    : wght
      ? [clampWeight(wght.min), clampWeight(wght.max)]
      : clampWeight(info.weight ?? 400)
  let style: FontStyle = config.style ?? (info.italic ? 'italic' : 'normal')
  let oblique: [number, number] | undefined
  if (!config.style && slnt) {
    const a = clampAngle(-slnt.max)
    const b = clampAngle(-slnt.min)
    oblique = [Math.min(a, b), Math.max(a, b)]
    style = 'oblique'
  }
  return {
    family: config.family,
    weight,
    style,
    ...(oblique ? { oblique } : {}),
  }
}

export function renderFontFace(face: FontFaceDescriptor | string, url: string): string {
  const descriptor: FontFaceDescriptor = typeof face === 'string'
    ? { family: face, weight: 400, style: 'normal' }
    : face
  const weight = Array.isArray(descriptor.weight)
    ? `${descriptor.weight[0]} ${descriptor.weight[1]}`
    : String(descriptor.weight)
  const style = descriptor.oblique
    ? `oblique ${descriptor.oblique[0]}deg ${descriptor.oblique[1]}deg`
    : descriptor.style
  return `@font-face {\n  font-family: '${descriptor.family.replace(/'/g, '\\\'')}';\n  src: url('${url}') format('woff2');\n  font-weight: ${weight};\n  font-style: ${style};\n  font-display: swap;\n}\n`
}

export function contentHash(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 10)
}

export async function buildFont(config: ResolvedConfig, options: BuildOptions = {}): Promise<BuildResult> {
  const configDir = options.configDir ?? process.cwd()
  const basePath = resolveBaseFontPath(config.base, configDir)
  const fontBytes = new Uint8Array(await readFile(basePath))
  const compiler = options.compiler ?? await loadCompiler()
  const info = compiler.inspect(fontBytes)
  const planned: PlanResult = buildPlan(config, info)
  const ttf = compiler.compile(planned.plan, fontBytes)
  const woff2 = options.skipWoff2
    ? undefined
    : new Uint8Array(await wawoff2.compress(ttf))
  const face = resolveFontFace(config, info)
  return {
    ttf,
    woff2,
    family: face.family,
    face,
    info,
    plan: planned.plan,
    warnings: planned.warnings,
    ruleCount: planned.ruleCount,
    basePath,
  }
}

export async function buildFonts(configs: ResolvedConfig[], options: BuildOptions = {}): Promise<BuildResult[]> {
  const results: BuildResult[] = []
  for (const config of configs) {
    results.push(await buildFont(config, options))
  }
  return results
}

export { createCompiler, UnofontError } from './wasm'
export type { Compiler } from './wasm'
