import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { resolveConfig } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import type { PrefixRule, Preset, SpanRule, WordRule } from '../packages-engine/core/src/types'
import { presetMarkdown } from '../packages-presets/preset-markdown/src/index'
import { presetNumberGroups } from '../packages-presets/preset-number-groups/src/index'
import { presetSecretGuard } from '../packages-presets/preset-secret-guard/src/index'
import { presetTemplateVars } from '../packages-presets/preset-template-vars/src/index'
import { presetUrlFocus } from '../packages-presets/preset-url-focus/src/index'
import { presetWritingLint } from '../packages-presets/preset-writing-lint/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')
const dir = mkdtempSync(join(tmpdir(), 'unofont-presets-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

interface G { name: string, adv: number }
const cache = new Map<string, string>()

async function font(key: string, presets: Preset[]): Promise<string> {
  const hit = cache.get(key)
  if (hit) return hit
  const res = await buildFont(resolveConfig({ base: baseFont, presets }), { skipWoff2: true })
  const path = join(dir, key + '.ttf')
  writeFileSync(path, res.ttf)
  cache.set(key, path)
  return path
}

function shape(path: string, text: string): G[] {
  const names = execFileSync('hb-shape', [path, '--', text], { encoding: 'utf8' }).trim()
  const ids = execFileSync('hb-shape', ['--no-glyph-names', path, '--', text], { encoding: 'utf8' }).trim()
  const parse = (s: string) => s.slice(1, -1).split('|').map(x => x.split('=')[0])
  const adv = ids.slice(1, -1).split('|').map(x => Number(x.split('+')[1]))
  return parse(names).map((name, i) => ({ name, adv: adv[i] }))
}

const styled = (g: G) => g.name.startsWith('u.')
const flags = (gs: G[]) => gs.map(g => (styled(g) ? '1' : '0')).join('')

const all = () => font('all', [presetTemplateVars(), presetMarkdown(), presetNumberGroups(), presetSecretGuard(), presetWritingLint(), presetUrlFocus()])

describe('preset rule generation', () => {
  it('template-vars emits spans, printf words and prefix rules', () => {
    const rules = presetTemplateVars().rules ?? []
    expect(rules.filter(r => r.type === 'span').map(r => (r as SpanRule).start)).toEqual(['{{', '${', '{'])
    expect(rules.filter(r => r.type === 'word').map(r => (r as WordRule).pattern)).toEqual(['%s', '%d', '%f', '%i', '%o', '%j', '%x', '%c'])
    expect(rules.filter(r => r.type === 'prefix').map(r => (r as PrefixRule).prefix)).toEqual(['$', '@'])
  })

  it('markdown styles headings with line-start prefixes and adds code, strong and link spans', () => {
    const rules = presetMarkdown().rules ?? []
    const lines = rules.filter(r => r.type === 'word' && (r as WordRule).lineStart).map(r => (r as WordRule).pattern)
    expect(lines).toEqual(['> ', '- ', '* ', '+ ', '---'])
    const headings = rules.filter(r => r.type === 'prefix') as PrefixRule[]
    expect(headings.map(r => r.prefix)).toEqual(['# ', '## ', '### ', '#### ', '##### ', '###### ', '> '].slice(0, 6))
    expect(headings.every(r => r.lineStart === true)).toBe(true)
    const spans = rules.filter(r => r.type === 'span') as SpanRule[]
    expect(spans.map(r => r.start)).toEqual(['`', '**', '__', '~~', '['])
    expect(spans.find(r => r.start === '[')?.end).toBe(']')
    expect(spans.filter(r => r.start === '**' || r.start === '__').every(r => r.style?.color === 'mdStrong')).toBe(true)
  })

  it('secret-guard prefixes require a left boundary and underline the whole token', () => {
    const rules = (presetSecretGuard().rules ?? []) as PrefixRule[]
    expect(rules.every(r => r.type === 'prefix' && r.boundary === 'left')).toBe(true)
    expect(rules.map(r => r.prefix)).toContain('github_pat_')
    expect(rules.every(r => r.style?.underline === 'straight' && r.prefixStyle?.underline === 'straight')).toBe(true)
    const plain = (presetSecretGuard({ underline: false }).rules ?? []) as PrefixRule[]
    expect(plain.every(r => r.style?.underline === undefined && r.prefixStyle?.underline === undefined)).toBe(true)
  })

  it('secret-guard can mask the token body with a maskString', () => {
    const box = (presetSecretGuard({ maskString: '■' }).rules ?? []) as PrefixRule[]
    expect(box.every(r => r.maskString === '■')).toBe(true)
    const asterisk = (presetSecretGuard({ maskString: '*' }).rules ?? []) as PrefixRule[]
    expect(asterisk.every(r => r.maskString === '*')).toBe(true)
    const empty = (presetSecretGuard({ maskString: '' }).rules ?? []) as PrefixRule[]
    expect(empty.every(r => r.maskString === undefined)).toBe(true)
    expect(() => presetSecretGuard({ maskString: '**' })).toThrow(/single character/)
  })

  it('writing-lint defaults are case-insensitive and configurable', () => {
    const rules = (presetWritingLint().rules ?? []) as WordRule[]
    expect(rules.filter(r => r.name?.includes('cliche')).every(r => r.caseInsensitive)).toBe(true)
    expect(rules.filter(r => r.name?.includes('weasel')).every(r => r.caseInsensitive && r.boundaryEdges)).toBe(true)
    expect(rules.some(r => r.pattern === '  ')).toBe(true)
    expect(rules.some(r => r.pattern === '"')).toBe(false)
    const custom = presetWritingLint({ cliches: [], weaselWords: [], doubleSpace: false, straightQuotes: true, rules: [{ pattern: 'TODO' }] }).rules ?? []
    expect(custom.map(r => (r as WordRule).pattern)).toEqual(['"', "'", 'TODO'])
  })

  it('url-focus dims schemes and tracking params with optional tail', () => {
    const rules = presetUrlFocus().rules ?? []
    expect(rules.filter(r => r.type === 'word')).toHaveLength(3)
    const pre = rules.filter(r => r.type === 'prefix') as PrefixRule[]
    expect(pre).toHaveLength(16)
    expect(pre.every(r => r.requireTail === false)).toBe(true)
    expect(pre.every(r => r.maskString === undefined)).toBe(true)
    const masked = (presetUrlFocus({ maskString: '■' }).rules ?? []).filter(r => r.type === 'prefix') as PrefixRule[]
    expect(masked.every(r => r.maskString === '■')).toBe(true)
    expect(() => presetUrlFocus({ maskString: '**' })).toThrow(/single character/)
  })
})

describe('preset shaping', () => {
  it('template-vars colors whole spans, printf tokens, $VAR and @mentions', async () => {
    const f = await font('tv', [presetTemplateVars()])
    expect(flags(shape(f, '{{user.name}}'))).toBe('1'.repeat('{{user.name}}'.length))
    expect(flags(shape(f, '{name} %s $HOME @bob'))).toBe('11111101101111101111')
    expect(flags(shape(f, 'a{b}c'))).toBe('01110')
    expect(flags(shape(f, 'mail@bob'))).toBe('00000000')
  })

  it('markdown styles headings, strong spans, code and links but ignores inline heading markers', async () => {
    const f = await font('md', [presetMarkdown()])
    const title = '## Title'
    expect(flags(shape(f, title))).toBe('1'.repeat(title.length))
    expect(flags(shape(f, 'a ## b'))).toBe('000000')
    expect(flags(shape(f, '> q'))).toBe('110')
    expect(flags(shape(f, '- item'))).toBe('110000')
    const bt = String.fromCharCode(96)
    const code = shape(f, 'x ' + bt + 'code' + bt + ' y')
    const joined = code.map(g => g.name.startsWith('u.') ? '1' : '0').join('')
    expect(joined).toBe('0011111100')
    expect(flags(shape(f, '[txt](u)'))).toBe('11111100')
    expect(flags(shape(f, '[txt]'))).toBe('11111')
    const bold = '**Bold** and __also bold__'
    expect(flags(shape(f, bold))).toBe('1'.repeat(bold.length))
  })

  it('number-groups adds a gap every three digits from the right for 4-9 digits', async () => {
    const f = await font('ng', [presetNumberGroups()])
    const gaps = (text: string) => shape(f, text).map(g => (g.adv > 600 ? '1' : '0')).join('')
    expect(gaps('123')).toBe('000')
    expect(gaps('1000')).toBe('1000')
    expect(gaps('12345')).toBe('01000')
    expect(gaps('123456')).toBe('001000')
    expect(gaps('1000000')).toBe('1001000')
    expect(gaps('12345678')).toBe('01001000')
    expect(gaps('384920194')).toBe('001001000')
    expect(gaps('12 3456')).toBe('0001000')
  })

  it('number-groups can draw a comma separator without changing the text', async () => {
    const res = await buildFont(resolveConfig({ base: baseFont, presets: [presetNumberGroups({ separator: ',' })] }), { skipWoff2: true })
    const path = join(dir, 'ng-comma.ttf')
    writeFileSync(path, res.ttf)
    expect(res.plan.new_glyphs.some(g => g.name.startsWith('u.ng.sep.'))).toBe(true)
    const gs = shape(path, '1000')
    expect(gs.map(g => (g.adv > 600 ? '1' : '0')).join('')).toBe('1000')
    const ids = execFileSync('hb-shape', ['--no-glyph-names', path, '--', '1000'], { encoding: 'utf8' }).trim()
    const firstGid = Number(ids.slice(1, -1).split('|')[0]!.split('=')[0])
    expect(res.plan.colr.find(entry => entry.glyph === firstGid)?.layers.length).toBe(2)
    expect(res.plan.new_glyphs.some(g => g.name === 'u.ng.sep.,')).toBe(true)
  })

  it('number-groups forwards minDigits to the rule', () => {
    const rule = presetNumberGroups({ minDigits: 3 }).rules?.[0]
    expect(rule).toMatchObject({ type: 'number-group', minDigits: 3 })
  })

  it('secret-guard flags whole tokens but not words that merely contain a prefix', async () => {
    const f = await font('sg-ng', [presetSecretGuard(), presetNumberGroups()])
    expect(flags(shape(f, 'sk_R8kLm2Qw9xZ'))).toBe('11111111111111')
    expect(flags(shape(f, 'ghp_R8kLm2Qw9xZ'))).toBe('111111111111111')
    expect(flags(shape(f, 'AKIA9X8Y7Z'))).toBe('1111111111')
    expect(flags(shape(f, 'xoxb-12-abc'))).toBe('11111111111')
    expect(flags(shape(f, 'task-x desk-y ask-z'))).toBe('0000000000000000000')
  })

  it('secret-guard masks token bodies with real replacement glyph layers and reverts on boundary failure', async () => {
    const f = await font('sg-mask', [presetSecretGuard({ maskString: '*' })])
    expect(flags(shape(f, 'ghp_R8kLm2Qw9xZ'))).toBe('111111111111111')
    // A word before the prefix disqualifies the match and restores the original glyphs.
    expect(flags(shape(f, 'xghp_R8kLm2Qw9xZ'))).toBe('0000000000000000')
    const res = await buildFont(resolveConfig({ base: baseFont, presets: [presetSecretGuard({ maskString: '■' })] }), { skipWoff2: true })
    const boxGid = new Map(res.info.cmap).get('■'.codePointAt(0)!)!
    expect(res.plan.colr.some(entry => entry.layers[0][0] === boxGid)).toBe(true)
  })

  it('writing-lint matches cliches and weasel words case-insensitively at word edges', async () => {
    const f = await font('wl', [presetWritingLint()])
    expect(flags(shape(f, "In Today's Fast-Paced World"))).toBe('1'.repeat(27))
    expect(flags(shape(f, 'Obviously, very'))).toBe('111111111001111')
    expect(flags(shape(f, 'verywell'))).toBe('00000000')
    expect(flags(shape(f, 'a  b'))).toBe('0110')
  })

  it('url-focus dims scheme, www and tracking key=value but keeps other params', async () => {
    const maskedRes = await buildFont(resolveConfig({ base: baseFont, presets: [presetUrlFocus({ maskString: '■' })] }), { skipWoff2: true })
    const boxGid = new Map(maskedRes.info.cmap).get('■'.codePointAt(0)!)!
    expect(maskedRes.plan.colr.some(entry => entry.layers[0][0] === boxGid)).toBe(true)
    const f = await font('uf-ng', [presetUrlFocus(), presetNumberGroups()])
    const text = 'https://www.a.com/?utm_source=news&id=42&fbclid=abc'
    const gs = shape(f, text)
    const at = (s: string) => text.indexOf(s)
    const slice = (s: string) => flags(gs.slice(at(s), at(s) + s.length))
    expect(slice('https://')).toBe('11111111')
    expect(slice('www.')).toBe('1111')
    expect(slice('?utm_source=news')).toBe('1111111111111111')
    expect(slice('&fbclid=abc')).toBe('11111111111')
    expect(flags(gs.slice(at('&id='), at('&id=') + 3))).toBe('000')
  })

  it('all presets together keep secret tails styled across digits', async () => {
    const f = await all()
    expect(flags(shape(f, 'ghp_R8kLm2Qw9xZ'))).toBe('111111111111111')
    const gaps = shape(f, '1000000').map(g => (g.adv > 600 ? '1' : '0')).join('')
    expect(gaps).toBe('1001000')
  })
})
