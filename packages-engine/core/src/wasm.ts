import type { ExtractedFont, FontInfo } from './types'

export class UnofontError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnofontError'
  }
}

interface WebAssemblyInstantiatedSource {
  module: WebAssembly.Module
  instance: WebAssembly.Instance
}

interface WasmExports {
  memory: WebAssembly.Memory
  alloc: (len: number) => number
  dealloc: (ptr: number, len: number) => void
  unofont_inspect: (ptr: number, len: number) => number
  unofont_extract: (ptr: number, len: number) => number
  unofont_compile: (ptr: number, len: number) => number
  unofont_result_ptr: () => number
  unofont_result_len: () => number
}

export interface Compiler {
  inspect(font: Uint8Array): FontInfo
  extract(font: Uint8Array): ExtractedFont
  compile(plan: unknown, font: Uint8Array): Uint8Array
}

function readResult(ex: WasmExports): Uint8Array {
  const len = ex.unofont_result_len()
  const ptr = ex.unofont_result_ptr()
  return new Uint8Array(ex.memory.buffer, ptr, len).slice()
}

function toBufferView(bytes: Uint8Array): Uint8Array {
  return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
}

export async function createCompiler(
  wasm: WebAssembly.Module | Uint8Array | ArrayBuffer,
): Promise<Compiler> {
  let instance: WebAssembly.Instance
  if (wasm instanceof WebAssembly.Module) {
    instance = await WebAssembly.instantiate(wasm, {})
  }
  else {
    const bytes = wasm instanceof ArrayBuffer ? new Uint8Array(wasm) : wasm
    // SAFETY: WebAssembly.instantiate with bytes returns an instantiated source.
    const result = await WebAssembly.instantiate(bytes, {}) as unknown as WebAssemblyInstantiatedSource
    instance = result.instance
  }
  // SAFETY: the companion Rust crate exports exactly these functions and a memory.
  const ex = instance.exports as unknown as WasmExports
  if (!ex.memory) throw new UnofontError('wasm module has no memory export')

  const readError = (data: Uint8Array): never => {
    throw new UnofontError(new TextDecoder().decode(data))
  }

  return {
    inspect(font: Uint8Array): FontInfo {
      const bytes = toBufferView(font)
      const ptr = ex.alloc(bytes.length)
      if (!ptr) throw new UnofontError('wasm allocation failed')
      try {
        new Uint8Array(ex.memory.buffer, ptr, bytes.length).set(bytes)
        const status = ex.unofont_inspect(ptr, bytes.length)
        const result = readResult(ex)
        if (status !== 0) readError(result)
        return JSON.parse(new TextDecoder().decode(result)) as FontInfo
      }
      finally {
        ex.dealloc(ptr, bytes.length)
      }
    },
    extract(font: Uint8Array): ExtractedFont {
      const bytes = toBufferView(font)
      const ptr = ex.alloc(bytes.length)
      if (!ptr) throw new UnofontError('wasm allocation failed')
      try {
        new Uint8Array(ex.memory.buffer, ptr, bytes.length).set(bytes)
        const status = ex.unofont_extract(ptr, bytes.length)
        const result = readResult(ex)
        if (status !== 0) readError(result)
        return JSON.parse(new TextDecoder().decode(result)) as ExtractedFont
      }
      finally {
        ex.dealloc(ptr, bytes.length)
      }
    },
    compile(plan: unknown, font: Uint8Array): Uint8Array {
      const fontBytes = toBufferView(font)
      const json = new TextEncoder().encode(JSON.stringify(plan))
      const total = 4 + json.length + fontBytes.length
      const ptr = ex.alloc(total)
      if (!ptr) throw new UnofontError('wasm allocation failed')
      try {
        const view = new Uint8Array(ex.memory.buffer, ptr, total)
        new DataView(view.buffer, view.byteOffset, 4).setUint32(0, json.length, true)
        view.set(json, 4)
        view.set(fontBytes, 4 + json.length)
        const status = ex.unofont_compile(ptr, total)
        const result = readResult(ex)
        if (status !== 0) readError(result)
        return result
      }
      finally {
        ex.dealloc(ptr, total)
      }
    },
  }
}
