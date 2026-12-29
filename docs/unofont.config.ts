import type { PhraseRule, ProgramRule, Rule, ThemePalette } from 'unofont'
import {
  presetBrandCasing,
  presetClicheUnderline,
  defineConfig,
  presetFigures,
  presetHex,
  presetLogColors,
  presetMarkdown,
  presetMentions,
  presetMetrics,
  presetNumberGroups,
  presetSearchOperators,
  presetSecretGuard,
  presetShortcuts,
  presetTemplateVars,
  presetTypoFix,
  presetUrlFocus,
  presetVersions,
  presetWritingLint,
} from 'unofont'

const geist = './public/fonts/Geist-Variable.ttf'
const mono = './public/fonts/JetBrainsMono-Variable.ttf'

const metrics = presetMetrics({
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
})

const sample = (id: string, preset: ReturnType<typeof presetHex>, base = geist) => ({
  base,
  family: `Unofont Sample ${id}`,
  presets: [preset],
})

const silentPhrase = (pattern: string, ranges: [number, number][]): PhraseRule => ({
  type: 'phrase',
  pattern,
  boundary: 'both',
  boundaryEdges: true,
  caseInsensitive: true,
  parts: ranges.map(([start, end]) => ({
    start,
    end,
    style: { color: 'silent' },
  })),
  name: `silent:${pattern}`,
})

const pronounceRules: PhraseRule[] = [
  silentPhrase('knight', [[0, 1], [3, 5]]),
  silentPhrase('island', [[1, 2]]),
  silentPhrase('subtle', [[3, 4]]),
  silentPhrase('receipt', [[5, 6]]),
  silentPhrase('psychology', [[0, 1]]),
]

const counterRule: ProgramRule = {
  type: 'program',
  feature: 'calt',
  name: 'counter',
  apply(ctx) {
    const hash = ctx.glyph('#')
    const digits = Array.from('1234567890').map(ch => ctx.glyph(ch))
    for (let i = 0; i < digits.length; i++) {
      const current = digits[i]!
      const next = digits[(i + 1) % digits.length]!
      ctx.chain([[hash]], [{ index: 0, from: hash, to: next }], [[current]], [], i > 0)
    }
    ctx.chain(
      [[hash]],
      [{ index: 0, from: hash, to: digits[0]! }],
      [],
      [],
      true,
    )
  },
}

const paletteDefs: ThemePalette[] = [
  {
    name: 'Paper',
    mode: 'light',
    type: 1,
    colors: { kw: '#9d174d', fn: '#1d4ed8', str: '#15803d' },
  },
  {
    name: 'Ink',
    mode: 'dark',
    type: 2,
    colors: { kw: '#ff7b8a', fn: '#7cb4ff', str: '#73c07f' },
  },
  {
    name: 'Neon',
    mode: 'dark',
    type: 2,
    colors: { kw: '#f472b6', fn: '#22d3ee', str: '#a3e635' },
  },
  {
    name: 'Solar',
    mode: 'light',
    type: 1,
    colors: { kw: '#c2410c', fn: '#0f766e', str: '#7c3aed' },
  },
]

const codeRules: Rule[] = [
  { type: 'word', pattern: 'const', style: { color: 'kw' } },
  { type: 'word', pattern: 'export', style: { color: 'kw' } },
  { type: 'word', pattern: 'default', style: { color: 'kw' } },
  { type: 'word', pattern: 'return', style: { color: 'kw' } },
  { type: 'word', pattern: 'font', style: { color: 'fn' } },
  { type: 'word', pattern: 'unofont', style: { color: 'fn' } },
  { type: 'span', start: '"', end: '"', style: { color: 'str' }, delimiterStyle: { color: 'str' } },
]

export default defineConfig({
  fonts: [
    {
      base: geist,
      family: 'Unofont Docs',
      presets: [
        presetTemplateVars({ mention: false }),
        presetHex(),
        presetMentions(),
        presetShortcuts(),
        presetSearchOperators({ operators: ['path', 'title', 'section'] }),
        presetVersions(),
        presetMetrics({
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
        }),
        presetMarkdown({ theme: 'lig-paper' }),
        presetNumberGroups(),
        presetSecretGuard({ maskString: '•' }),
        presetWritingLint(),
        presetUrlFocus({ maskString: '•' }),
        presetBrandCasing({ words: ['GitHub', 'JavaScript', 'TypeScript', 'macOS', 'Vue.js'] }),
        presetLogColors(),
        presetClicheUnderline(),
        presetTypoFix(),
      ],
      rules: [
        {
          type: 'word',
          pattern: 'TODO',
          style: { color: '#f97316', underline: 'straight' },
          priority: 10,
        },
      ],
    },
    sample('template-vars', presetTemplateVars()),
    sample('markdown', presetMarkdown({ theme: 'lig-paper', sizes: { heading: 1.25, strong: 1.05, code: 0.9 } })),
    sample('number-groups', presetNumberGroups({ separator: ',' })),
    sample('secret-guard', presetSecretGuard({ maskString: '•' })),
    sample('url-focus', presetUrlFocus({ maskString: '•' })),
    sample('brand-casing', presetBrandCasing({ words: ['GitHub', 'JavaScript', 'TypeScript', 'macOS', 'Vue.js'] })),
    sample('log-colors', presetLogColors(), mono),
    sample('writing-lint', presetWritingLint()),
    sample('cliche-underline', presetClicheUnderline()),
    sample('typo-fix', presetTypoFix()),
    sample('mentions', presetMentions()),
    sample('hex', presetHex()),
    sample('shortcuts', presetShortcuts()),
    sample('search-operators', presetSearchOperators({ operators: ['path', 'title', 'section'] })),
    sample('versions', presetVersions()),
    sample('metrics', metrics),
    sample('figures', presetFigures()),
    {
      base: geist,
      family: 'Unofont Demo counter',
      rules: [counterRule],
    },
    {
      base: geist,
      family: 'Unofont Demo pronounce',
      theme: {
        colors: {
          silent: { light: '#1a191740', dark: '#f4f2ec40' },
        },
      },
      rules: pronounceRules,
    },
    {
      base: geist,
      family: 'Unofont Demo palettes',
      theme: {
        colors: { kw: '#9d174d', fn: '#1d4ed8', str: '#15803d' },
        palettes: paletteDefs,
      },
      rules: codeRules,
    },
  ],
})
