import { buildPlan } from './planner'
import type { CompilePlan, FontInfo, ResolvedConfig } from './types'
import type { Compiler } from './wasm'

export interface RuntimeCompilerOptions {
  /** Maximum number of compiled plans kept in the LRU cache. Defaults to 24. */
  maxEntries?: number
}

export interface CompilePlanMeta {
  warnings?: string[]
  ruleCount?: number
}

export interface RuntimeCompileResult {
  ttf: Uint8Array
  plan: CompilePlan
  info: FontInfo
  warnings: string[]
  ruleCount: number
  compileMs: number
  cached: boolean
}

export interface RuntimeCacheStats {
  entries: number
  maxEntries: number
  hits: number
  misses: number
}

export interface RuntimeCompiler {
  readonly info: FontInfo
  compile(config: ResolvedConfig): RuntimeCompileResult
  compilePlan(plan: CompilePlan, meta?: CompilePlanMeta): RuntimeCompileResult
  clear(): void
  stats(): RuntimeCacheStats
}

interface CacheEntry {
  ttf: Uint8Array
  warnings: string[]
  ruleCount: number
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null'
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => stableSerialize(item)).join(',')}]`
  }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).filter(key => record[key] !== undefined).sort()
  return `{${keys.map(key => `${JSON.stringify(key)}:${stableSerialize(record[key])}`).join(',')}}`
}

function now(): number {
  return typeof globalThis.performance?.now === 'function'
    ? globalThis.performance.now()
    : Date.now()
}

const DEFAULT_MAX_ENTRIES = 24

export function createRuntimeCompiler(
  compiler: Compiler,
  fontBytes: Uint8Array,
  options: RuntimeCompilerOptions = {},
): RuntimeCompiler {
  const info = compiler.inspect(fontBytes)
  const requested = options.maxEntries ?? DEFAULT_MAX_ENTRIES
  const maxEntries = Number.isFinite(requested)
    ? Math.max(0, Math.floor(requested))
    : DEFAULT_MAX_ENTRIES
  const cache = new Map<string, CacheEntry>()
  let hits = 0
  let misses = 0

  function store(key: string, entry: CacheEntry): void {
    if (maxEntries === 0) return
    cache.delete(key)
    cache.set(key, entry)
    while (cache.size > maxEntries) {
      const oldest = cache.keys().next().value
      if (oldest === undefined) break
      cache.delete(oldest)
    }
  }

  function compilePlan(plan: CompilePlan, meta: CompilePlanMeta = {}): RuntimeCompileResult {
    const key = stableSerialize(plan)
    const cached = cache.get(key)
    if (cached) {
      hits += 1
      cache.delete(key)
      cache.set(key, cached)
      return {
        ttf: cached.ttf,
        plan,
        info,
        warnings: meta.warnings ?? cached.warnings,
        ruleCount: meta.ruleCount ?? cached.ruleCount,
        compileMs: 0,
        cached: true,
      }
    }

    misses += 1
    const started = now()
    const ttf = compiler.compile(plan, fontBytes)
    const compileMs = now() - started
    const warnings = meta.warnings ?? []
    const ruleCount = meta.ruleCount ?? 0
    store(key, { ttf, warnings, ruleCount })
    return {
      ttf,
      plan,
      info,
      warnings,
      ruleCount,
      compileMs,
      cached: false,
    }
  }

  return {
    info,
    compile(config: ResolvedConfig): RuntimeCompileResult {
      const planned = buildPlan(config, info)
      return compilePlan(planned.plan, {
        warnings: planned.warnings,
        ruleCount: planned.ruleCount,
      })
    },
    compilePlan,
    clear(): void {
      cache.clear()
    },
    stats(): RuntimeCacheStats {
      return { entries: cache.size, maxEntries, hits, misses }
    },
  }
}
