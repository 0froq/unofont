import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildPlan, createRuntimeCompiler, resolveConfig } from '../packages-engine/core/src/index'
import type { Compiler } from '../packages-engine/core/src/index'
import { loadCompiler } from '../packages-engine/core/src/node'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

let compiler: Compiler
let fontBytes: Uint8Array

beforeAll(async () => {
  compiler = await loadCompiler()
  fontBytes = new Uint8Array(await readFile(baseFont))
})

function colorConfig(color: string) {
  return resolveConfig({
    base: baseFont,
    rules: [{ type: 'word', pattern: 'A', style: { color } }],
  })
}

describe('runtime compiler cache', () => {
  it('returns cached output for the same resolved config', () => {
    const runtime = createRuntimeCompiler(compiler, fontBytes)
    const config = colorConfig('#ff0000')

    const first = runtime.compile(config)
    expect(first.cached).toBe(false)
    expect(first.ttf).toBeInstanceOf(Uint8Array)
    expect(first.compileMs).toBeGreaterThanOrEqual(0)
    expect(first.info).toBe(runtime.info)
    expect(first.warnings).toEqual([])
    expect(first.ruleCount).toBeGreaterThan(0)

    const second = runtime.compile(config)
    expect(second.cached).toBe(true)
    expect(second.compileMs).toBe(0)
    expect(second.ttf).toEqual(first.ttf)
    expect(second.plan).toEqual(first.plan)

    expect(runtime.stats()).toEqual({
      entries: 1,
      maxEntries: 24,
      hits: 1,
      misses: 1,
    })
  })

  it('compiles again when the plan changes', () => {
    const runtime = createRuntimeCompiler(compiler, fontBytes)
    const red = colorConfig('#ff0000')
    const blue = colorConfig('#0000ff')

    const first = runtime.compile(red)
    const second = runtime.compile(blue)
    expect(second.cached).toBe(false)
    expect(second.ttf).not.toEqual(first.ttf)

    expect(runtime.compile(red).cached).toBe(true)
    expect(runtime.stats()).toMatchObject({ entries: 2, hits: 1, misses: 2 })
  })

  it('compiles a prebuilt plan and reuses its cached output', () => {
    const runtime = createRuntimeCompiler(compiler, fontBytes)
    const planned = buildPlan(colorConfig('#00ff00'), runtime.info)

    const first = runtime.compilePlan(planned.plan, {
      warnings: planned.warnings,
      ruleCount: planned.ruleCount,
    })
    expect(first.cached).toBe(false)
    expect(first.plan).toBe(planned.plan)
    expect(first.info).toBe(runtime.info)
    expect(first.warnings).toBe(planned.warnings)
    expect(first.ruleCount).toBe(planned.ruleCount)
    expect(first.ttf).toBeInstanceOf(Uint8Array)

    const second = runtime.compilePlan(planned.plan, {
      warnings: planned.warnings,
      ruleCount: planned.ruleCount,
    })
    expect(second.cached).toBe(true)
    expect(second.compileMs).toBe(0)
    expect(second.ttf).toEqual(first.ttf)
    expect(runtime.stats()).toMatchObject({ entries: 1, hits: 1, misses: 1 })
  })

  it('evicts least recently used entries under small maxEntries', () => {
    const runtime = createRuntimeCompiler(compiler, fontBytes, { maxEntries: 2 })
    const a = colorConfig('#ff0000')
    const b = colorConfig('#00ff00')
    const c = colorConfig('#0000ff')

    expect(runtime.compile(a).cached).toBe(false)
    expect(runtime.compile(b).cached).toBe(false)
    expect(runtime.compile(a).cached).toBe(true)
    expect(runtime.compile(c).cached).toBe(false)
    expect(runtime.stats().entries).toBe(2)

    expect(runtime.compile(a).cached).toBe(true)
    expect(runtime.compile(b).cached).toBe(false)
    expect(runtime.stats()).toMatchObject({ entries: 2, hits: 2, misses: 4 })

    runtime.clear()
    expect(runtime.stats().entries).toBe(0)
    expect(runtime.compile(a).cached).toBe(false)
  })

  it('inspects the base font only once', () => {
    let inspectCalls = 0
    const wrapped: Compiler = {
      inspect(font) {
        inspectCalls += 1
        return compiler.inspect(font)
      },
      extract(font) {
        return compiler.extract(font)
      },
      compile(plan, font) {
        return compiler.compile(plan, font)
      },
    }
    const runtime = createRuntimeCompiler(wrapped, fontBytes)

    expect(inspectCalls).toBe(1)
    expect(runtime.info).toEqual(compiler.inspect(fontBytes))

    runtime.compile(colorConfig('#ff0000'))
    runtime.compile(colorConfig('#ff0000'))
    runtime.compile(colorConfig('#0000ff'))

    expect(inspectCalls).toBe(1)
  })
})
