import type { ColorValue, FeatureTag, MetricGroup, MetricRule, Preset, Theme } from '@unofont/core'

export interface PresetMetricsOptions {
  /** Metric groups matched by unit suffix. @default milliseconds and percentages */
  metrics?: MetricGroup[]
  /** Color the unit with the same threshold color. @default true */
  colorUnit?: boolean
  /** Maximum integer digits handled. @default 5 */
  maxDigits?: number
  /** Maximum fraction digits handled. @default 2 */
  maxFractionDigits?: number
  /** Extra or overriding theme color tokens. @default built-in theme tokens */
  colors?: Record<string, ColorValue>
  /** OpenType feature tag. @default 'calt' */
  feature?: FeatureTag
  priority?: number
}

export const DEFAULT_METRICS: MetricGroup[] = [
  {
    unit: 'ms',
    thresholds: [
      { upTo: 100, color: 'metricGood' },
      { upTo: 500, color: 'metricWarn' },
      { color: 'metricBad' },
    ],
  },
  {
    unit: '%',
    thresholds: [
      { upTo: 50, color: 'metricBad' },
      { upTo: 80, color: 'metricWarn' },
      { color: 'metricGood' },
    ],
  },
]

export function presetMetrics(options: PresetMetricsOptions = {}): Preset {
  const theme: Theme = {
    colors: {
      metricGood: { light: '#15803d', dark: '#73c07f' },
      metricWarn: { light: '#b45309', dark: '#fbbf24' },
      metricBad: { light: '#b91c1c', dark: '#ff7b7b' },
      ...options.colors,
    },
  }
  const rule: MetricRule = {
    type: 'metric',
    metrics: options.metrics ?? DEFAULT_METRICS,
    colorUnit: options.colorUnit,
    maxDigits: options.maxDigits,
    maxFractionDigits: options.maxFractionDigits,
    priority: options.priority,
    name: 'metrics',
  }
  return { name: 'metrics', feature: options.feature, theme, rules: [rule] }
}

export default presetMetrics
