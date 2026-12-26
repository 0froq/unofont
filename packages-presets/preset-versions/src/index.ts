import type { ColorValue, FeatureTag, Preset, Theme, VersionRule } from '@unofont/core'

export interface PresetVersionsOptions {
  /** Version prefixes. @default ['v'] */
  prefixes?: string[]
  /** One color for the whole version string, including prefix and dots. Cannot combine with `colors`. @default none */
  color?: ColorValue
  /** Three colors for major, minor and patch parts in that order. @default taze red, cyan and green */
  colors?: [ColorValue, ColorValue, ColorValue]
  /** Prefix color when using `colors` or defaults. @default 'versionPrefix' */
  prefixColor?: ColorValue
  /** Dot separator color when using `colors` or defaults. @default 'versionDot' */
  dotColor?: ColorValue
  /** Major version color override. @default 'versionMajor' */
  majorColor?: ColorValue
  /** Minor version color override. @default 'versionMinor' */
  minorColor?: ColorValue
  /** Patch version color override. @default 'versionPatch' */
  patchColor?: ColorValue
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export function presetVersions(options: PresetVersionsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      versionPrefix: { light: '#77767a', dark: '#8a898d' },
      versionMajor: { light: '#c81e3a', dark: '#ff7b8a' },
      versionMinor: { light: '#0e7490', dark: '#5eead4' },
      versionPatch: { light: '#2a7a3c', dark: '#73c07f' },
      versionDot: { light: '#77767a', dark: '#8a898d' },
    },
  }
  if (options.color !== undefined && options.colors !== undefined) {
    throw new Error('presetVersions: pass either color or colors, not both')
  }
  if (options.colors !== undefined && options.colors.length !== 3) {
    throw new Error('presetVersions: colors must contain three colors for major, minor and patch')
  }
  let prefixColor: ColorValue = options.prefixColor ?? 'versionPrefix'
  let dotColor: ColorValue = options.dotColor ?? 'versionDot'
  let majorColor: ColorValue = options.majorColor ?? 'versionMajor'
  let minorColor: ColorValue = options.minorColor ?? 'versionMinor'
  let patchColor: ColorValue = options.patchColor ?? 'versionPatch'
  if (options.colors) {
    [majorColor, minorColor, patchColor] = options.colors
  }
  if (options.color !== undefined) {
    prefixColor = options.color
    dotColor = options.color
    majorColor = options.color
    minorColor = options.color
    patchColor = options.color
  }
  const rule: VersionRule = {
    type: 'version',
    prefixes: options.prefixes,
    prefixColor,
    majorColor,
    minorColor,
    patchColor,
    dotColor,
    priority: options.priority,
    name: 'versions',
  }
  return { name: 'versions', feature: options.feature, theme, rules: [rule] }
}

export default presetVersions
