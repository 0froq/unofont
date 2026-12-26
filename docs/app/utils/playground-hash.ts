export interface PlaygroundHashFields {
  recipe?: string
  preset?: string
  options?: string
  preview?: string
  rules?: string
  feature?: string
}

export function readPlaygroundHash(): PlaygroundHashFields {
  if (typeof window === 'undefined') return {}
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw || !raw.includes('=')) return {}
  const params = new URLSearchParams(raw)
  const fields: PlaygroundHashFields = {}
  const take = (key: keyof PlaygroundHashFields) => {
    const value = params.get(key)
    if (value !== null) fields[key] = value
  }
  take('recipe')
  take('preset')
  take('options')
  take('preview')
  take('rules')
  take('feature')
  return fields
}

export function writePlaygroundHash(fields: PlaygroundHashFields): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams()
  for (const key of ['recipe', 'preset', 'options', 'preview', 'rules', 'feature'] as const) {
    const value = fields[key]
    if (value !== undefined) params.set(key, value)
  }
  const hash = params.toString()
  const url = `${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ''}`
  window.history.replaceState(window.history.state, '', url)
}

export function parseJsonObject(text: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(text || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
    return value as Record<string, unknown>
  }
  catch {
    return undefined
  }
}

export function parseJsonArray(text: string): unknown[] | undefined {
  try {
    const value = JSON.parse(text || '[]')
    if (!Array.isArray(value)) return undefined
    return value
  }
  catch {
    return undefined
  }
}

export function formatJson(value: unknown, spacing = 2): string {
  return JSON.stringify(value, null, spacing)
}

export function formatInlineJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(formatInlineJson).join(', ')}]`
  if (value && typeof value === 'object') {
    return `{ ${Object.entries(value as Record<string, unknown>).map(([key, item]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${formatInlineJson(item)}`).join(', ')} }`
  }
  return JSON.stringify(value)
}
