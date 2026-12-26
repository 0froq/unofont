import type { FeatureTag, Preset, WordRule } from '@unofont/core'

export interface PresetBrandCasingOptions {
  /** Canonical spellings, e.g. `['GitHub', 'JavaScript', 'macOS']`. */
  words: string[]
  /** Optional word boundary mode. @default none */
  boundary?: WordRule['boundary']
  priority?: number
  /** Generate common mistyped case variants automatically. @default true */
  variants?: boolean
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
}

function caseVariants(word: string): string[] {
  const chars = Array.from(word)
  const variants = new Set<string>()
  variants.add(word)
  variants.add(word.toLowerCase())
  variants.add(word.toUpperCase())
  if (chars.length > 0) {
    variants.add(chars[0].toUpperCase() + chars.slice(1).join('').toLowerCase())
  }
  return [...variants]
}

export function presetBrandCasing(options: PresetBrandCasingOptions): Preset {
  const rules: WordRule[] = []
  for (const word of options.words) {
    const patterns = options.variants === false ? [word] : caseVariants(word)
    for (const pattern of patterns) {
      rules.push({
        type: 'word',
        pattern,
        replace: word,
        boundary: options.boundary,
        priority: options.priority,
        name: `brand-casing:${word}`,
      })
    }
  }
  return {
    name: 'brand-casing',
    feature: options.feature,
    rules,
  }
}

export default presetBrandCasing
