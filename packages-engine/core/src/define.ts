import type {
  ColorValue,
  FontConfig,
  Preset,
  PresetFactory,
  PresetInput,
  ResolvedConfig,
  Rule,
  SharedConfig,
  Theme,
  UserConfig,
  UserConfigDefaults,
} from './types'

export function defineConfig(config: UserConfig): UserConfig {
  return config
}

export function defineRule<const R extends Rule>(rule: R): R {
  return rule
}

export function definePreset<Options extends object | undefined = undefined>(preset: PresetFactory<Options>): PresetFactory<Options>
export function definePreset(preset: Preset): Preset
export function definePreset(preset: PresetInput): PresetInput {
  return preset
}

export function resolvePreset(input: PresetInput): Preset {
  const preset = typeof input === 'function' ? input() : input
  if (!preset || typeof preset !== 'object' || typeof preset.name !== 'string' || !preset.name) {
    throw new Error('unofont: a preset must resolve to an object with a non-empty name')
  }
  return preset
}

export function resolvePresets(input: PresetInput, stack: Set<PresetInput> = new Set()): Preset[] {
  if (stack.has(input)) throw new Error('unofont: circular preset reference')
  stack.add(input)
  const root = resolvePreset(input)
  const nested = (root.presets ?? []).flatMap(child => resolvePresets(child, stack))
  stack.delete(input)
  return [root, ...nested]
}

function resolvePresetList(inputs: PresetInput[]): Preset[] {
  const presets = inputs.flatMap(preset => resolvePresets(preset))
  const seen = new Set<string>()
  const unique = presets.filter((preset) => {
    if (seen.has(preset.name)) return false
    seen.add(preset.name)
    return true
  })
  return [
    ...unique.filter(preset => preset.enforce === 'pre'),
    ...unique.filter(preset => !preset.enforce),
    ...unique.filter(preset => preset.enforce === 'post'),
  ]
}

function resolveFontConfig(
  font: FontConfig,
  shared: SharedConfig & Theme,
  fallbackFamily: string,
): ResolvedConfig {
  const presets = resolvePresetList([
    ...(shared.presets ?? []),
    ...(font.presets ?? []),
  ])
  const colors: Record<string, ColorValue> = {}
  for (const preset of presets) Object.assign(colors, preset.theme?.colors ?? {})
  Object.assign(colors, shared.theme?.colors ?? {})
  Object.assign(colors, font.theme?.colors ?? {})
  return {
    base: font.base,
    family: font.family ?? fallbackFamily,
    ...(font.weight !== undefined ? { weight: font.weight } : {}),
    ...(font.style !== undefined ? { style: font.style } : {}),
    presets,
    rules: [...(shared.rules ?? []), ...(font.rules ?? [])],
    theme: { ...shared.theme, ...font.theme, colors },
    ...(shared.output ? { output: shared.output } : {}),
  }
}

export function resolveConfigs(
  config: UserConfig | UserConfigDefaults,
  defaults: UserConfigDefaults = {},
): ResolvedConfig[] {
  const merged = { ...defaults, ...config } as UserConfigDefaults & Partial<UserConfig>
  const shared: SharedConfig = {
    presets: merged.presets,
    rules: merged.rules,
    theme: merged.theme,
    output: merged.output,
  }
  const fallbackFamily = merged.output?.family ?? merged.family ?? 'Unofont'

  if (merged.fonts) {
    if (merged.base) {
      throw new Error('unofont: config cannot set both base and fonts')
    }
    if (!merged.fonts.length) {
      throw new Error('unofont: config.fonts must contain at least one font')
    }
    return merged.fonts.map(font => resolveFontConfig(font, shared, fallbackFamily))
  }

  if (!merged.base) throw new Error('unofont: config.base is required')
  const font: FontConfig = {
    base: merged.base,
    family: merged.output?.family ?? merged.family,
    weight: merged.weight,
    style: merged.style,
    presets: merged.presets,
    rules: merged.rules,
    theme: merged.theme,
  }
  return [resolveFontConfig(font, { output: merged.output }, fallbackFamily)]
}

export function resolveConfig(
  config: UserConfig | UserConfigDefaults,
  defaults: UserConfigDefaults = {},
): ResolvedConfig {
  const configs = resolveConfigs(config, defaults)
  if (configs.length !== 1) {
    throw new Error('unofont: resolveConfig expects a single font; use resolveConfigs for multiple fonts')
  }
  return configs[0]
}
