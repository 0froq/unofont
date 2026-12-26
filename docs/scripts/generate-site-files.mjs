import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = fileURLToPath(new URL('.', import.meta.url))
const contentDir = resolve(scriptDir, '../content')
const publicDir = resolve(scriptDir, '../public')
const baseUrl = 'https://unofont.dev'

function walk(dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full))
    else if (entry.name.endsWith('.md')) files.push(full)
  }
  return files
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const data = {}
  if (!match) return data
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!field) continue
    let value = field[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith('\'') && value.endsWith('\''))) {
      value = value.slice(1, -1)
    }
    data[field[1]] = value
  }
  return data
}

const pagesByLocale = { en: [], zh: [] }
for (const file of walk(contentDir)) {
  const rel = relative(contentDir, file).replace(/\\/g, '/')
  const isZh = rel.startsWith('zh/')
  const route = rel.replace(/^zh\//, '').replace(/\.md$/, '')
  const path = isZh ? `/zh/${route}` : `/${route}`
  const fm = parseFrontmatter(readFileSync(file, 'utf8'))
  const page = {
    path,
    canonical: `/${route}`,
    title: fm.title ?? route,
    description: fm.description ?? '',
    order: Number(fm.order ?? 999),
  }
  pagesByLocale[isZh ? 'zh' : 'en'].push(page)
}

for (const list of Object.values(pagesByLocale)) {
  list.sort((a, b) => a.order - b.order || a.path.localeCompare(b.path))
}

const enByCanonical = new Map(pagesByLocale.en.map(page => [page.canonical, page]))
const zhByCanonical = new Map(pagesByLocale.zh.map(page => [page.canonical, page]))
const contentKeys = [...enByCanonical.keys()]

const entries = [
  {
    en: { path: '/', title: 'unofont', description: 'Build-time OpenType rule compiler.' },
    zh: { path: '/zh', title: 'unofont', description: '构建期 OpenType 规则编译器。' },
  },
  {
    en: { path: '/playground', title: 'Playground', description: 'Edit rule configs and compile a font in the browser.' },
    zh: { path: '/zh/playground', title: '演练场', description: '编辑规则配置，在浏览器里编译字体。' },
  },
  ...contentKeys.map((key) => {
    const en = enByCanonical.get(key)
    const zh = zhByCanonical.get(key)
    return { en, zh }
  }),
]

const xmlEscape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const sitemapLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
]
for (const entry of entries) {
  const enUrl = `${baseUrl}${entry.en.path === '/' ? '/' : entry.en.path}`
  const zhUrl = `${baseUrl}${entry.zh.path}`
  for (const url of [enUrl, zhUrl]) {
    sitemapLines.push('  <url>')
    sitemapLines.push(`    <loc>${xmlEscape(url)}</loc>`)
    sitemapLines.push(`    <xhtml:link rel="alternate" hreflang="en" href="${xmlEscape(enUrl)}"/>`)
    sitemapLines.push(`    <xhtml:link rel="alternate" hreflang="zh-CN" href="${xmlEscape(zhUrl)}"/>`)
    sitemapLines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(enUrl)}"/>`)
    sitemapLines.push('  </url>')
  }
}
sitemapLines.push('</urlset>')
writeFileSync(join(publicDir, 'sitemap.xml'), `${sitemapLines.join('\n')}\n`)

const llms = [
  '# unofont',
  '',
  '> unofont is a build-time OpenType rule compiler. Presets and literal rules in `unofont.config.ts` compile into GSUB, GPOS, COLR and CPAL tables and `.ttf` / `.woff2` fonts, with no runtime JavaScript.',
  '',
  '## English',
  '',
]
for (const entry of entries) {
  const url = `${baseUrl}${entry.en.path === '/' ? '/' : entry.en.path}`
  llms.push(`- [${entry.en.title}](${url})${entry.en.description ? `: ${entry.en.description}` : ''}`)
}
llms.push('', '## 中文', '')
for (const entry of entries) {
  const url = `${baseUrl}${entry.zh.path}`
  llms.push(`- [${entry.zh.title}](${url})${entry.zh.description ? `：${entry.zh.description}` : ''}`)
}
llms.push('')
writeFileSync(join(publicDir, 'llms.txt'), `${llms.join('\n')}\n`)

console.log(`generated sitemap.xml (${entries.length * 2} urls) and llms.txt`)
