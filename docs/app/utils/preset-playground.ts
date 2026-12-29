import type { PresetBase } from './live-font'

export interface PresetPlaygroundDef {
  factory: string
  base: PresetBase
  options: Record<string, unknown>
  text: string
  /** Optional OpenType features offered as tabs/settings on the preview. */
  features?: string[]
}

export const presetPlaygrounds: Record<string, PresetPlaygroundDef> = {
  'template-vars': {
    factory: 'presetTemplateVars',
    base: 'geist',
    options: {},
    text: 'Hi {{ user.name }}, deploy $APP_ENV with ${DATABASE_URL} using %s and %d.',
  },
  'markdown': {
    factory: 'presetMarkdown',
    base: 'geist',
    options: { theme: 'lig-paper', sizes: { heading: 1.25, strong: 1.05, code: 0.9 } },
    text: '# Release notes\n## Highlights\n**Bold** and __also bold__ with `pnpm install` and [setup guide](https://example.com/setup).',
  },
  'number-groups': {
    factory: 'presetNumberGroups',
    base: 'geist',
    options: { separator: ',' },
    text: '1000\n12345\n1000000\n384920194',
  },
  'secret-guard': {
    factory: 'presetSecretGuard',
    base: 'geist',
    options: { maskString: '•' },
    text: 'OPENAI_KEY=sk-proj-4f8a2c9e1b7d\nGITHUB_TOKEN=ghp_R8kLm2Qw9xZ',
  },
  'url-focus': {
    factory: 'presetUrlFocus',
    base: 'geist',
    options: { maskString: '•' },
    text: 'Docs: https://unofont.dev/guide?utm_source=newsletter&ref=home',
  },
  'brand-casing': {
    factory: 'presetBrandCasing',
    base: 'geist',
    options: { words: ['GitHub', 'JavaScript', 'TypeScript', 'macOS', 'Vue.js'] },
    text: 'github and GITHUB render as GitHub, Javascript as JavaScript, macos as macOS.',
  },
  'log-colors': {
    factory: 'presetLogColors',
    base: 'mono',
    options: {},
    text: 'ERROR: connection lost\nWARN: retrying request\nINFO: connected\nDEBUG: cache hit',
  },
  'writing-lint': {
    factory: 'presetWritingLint',
    base: 'geist',
    options: {},
    text: "In today's fast-paced world, this is obviously a very good idea.  Two  spaces.",
  },
  'cliche-underline': {
    factory: 'presetClicheUnderline',
    base: 'geist',
    options: {},
    text: "At the end of the day, let's dive in.",
  },
  'typo-fix': {
    factory: 'presetTypoFix',
    base: 'geist',
    options: {},
    text: 'I recieve teh adress on teh list.',
  },
  'mentions': {
    factory: 'presetMentions',
    base: 'geist',
    options: {},
    text: 'Thanks @0froq, pinging @unofont/vite in #design.',
  },
  'hex': {
    factory: 'presetHex',
    base: 'geist',
    options: {},
    text: 'Brand orange #FF4F00, paper #f4f2ec, tag #design.',
  },
  'shortcuts': {
    factory: 'presetShortcuts',
    base: 'geist',
    options: {},
    text: 'Press Ctrl+K, Cmd+Shift+P or Alt+Enter to jump.',
  },
  'search-operators': {
    factory: 'presetSearchOperators',
    base: 'geist',
    options: { operators: ['path', 'title', 'section'] },
    text: 'Search path:guide title:rules section:guide for config.',
  },
  'versions': {
    factory: 'presetVersions',
    base: 'geist',
    options: {},
    text: 'Release v0.0.1, planned v0.1.0 and preview v0.1.0-beta.1.',
  },
  'metrics': {
    factory: 'presetMetrics',
    base: 'geist',
    options: {
      metrics: [
        {
          unit: 'ms',
          thresholds: [
            { upTo: 80, color: 'metricGood' },
            { upTo: 400, color: 'metricWarn' },
            { color: 'metricBad' },
          ],
        },
        {
          unit: '%',
          thresholds: [
            { upTo: 60, color: 'metricBad' },
            { upTo: 85, color: 'metricWarn' },
            { color: 'metricGood' },
          ],
        },
      ],
    },
    text: '42ms is good, 280ms is a warning, 1200ms is bad. 96% good, 65% warning, 22% bad, 99.5% good.',
  },
  'figures': {
    factory: 'presetFigures',
    base: 'geist',
    options: {},
    text: '0123456789  ·  prices $1,234.50  ·  release v2.0.1',
    features: ['onum', 'sups', 'subs'],
  },
}
