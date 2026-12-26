import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const scriptDir = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(scriptDir, '../..')
const packagesDir = resolve(root, 'packages-presets')
const outFile = resolve(root, 'docs/app/utils/preset-api.generated.json')

const ORDER = [
  'template-vars',
  'markdown',
  'number-groups',
  'secret-guard',
  'writing-lint',
  'url-focus',
  'brand-casing',
  'log-colors',
  'cliche-underline',
  'typo-fix',
  'mentions',
  'hex',
  'shortcuts',
  'search-operators',
  'versions',
  'metrics',
]

function parseDoc(raw) {
  const cleaned = raw
    .split('\n')
    .map(line => line.replace(/^\s*\*\s?/, '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
  const tag = cleaned.match(/\s+@(default|required)\b\s*(.*)$/)
  if (!tag) {
    return { description: cleaned, default: undefined }
  }
  return {
    description: cleaned.slice(0, tag.index).trim(),
    default: tag[1] === 'default' ? tag[2].trim() : undefined,
  }
}

function leadingDoc(sourceFile, node) {
  const start = node.getFullStart()
  const end = node.getStart(sourceFile)
  const trivia = sourceFile.text.slice(start, end)
  const docs = [...trivia.matchAll(/\/\*\*([\s\S]*?)\*\//g)]
  return docs.at(-1)?.[1] ?? ''
}

function isExported(node) {
  return node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false
}

function readPreset(id) {
  const file = join(packagesDir, `preset-${id}`, 'src/index.ts')
  const sourceFile = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const optionsInterface = sourceFile.statements.find(statement =>
    ts.isInterfaceDeclaration(statement) && /^Preset.*Options$/.test(statement.name.text),
  )
  if (!optionsInterface) {
    throw new Error(`preset-${id}: missing Preset*Options interface in ${file}`)
  }
  const factory = sourceFile.statements.find(statement =>
    ts.isFunctionDeclaration(statement)
    && isExported(statement)
    && statement.name?.text.startsWith('preset'),
  )
  if (!factory?.name) {
    throw new Error(`preset-${id}: missing exported preset* factory in ${file}`)
  }

  const options = []
  for (const member of optionsInterface.members) {
    if (!ts.isPropertySignature(member) || !member.name) continue
    const name = member.name.getText(sourceFile).replace(/^['"]|['"]$/g, '')
    if (name === 'feature' || name === 'priority') continue
    const optional = member.questionToken !== undefined
    const doc = parseDoc(leadingDoc(sourceFile, member))
    const type = (member.type?.getText(sourceFile) ?? 'unknown').replace(/\s+/g, ' ')
    options.push({
      name,
      type,
      optional,
      default: doc.default ?? (optional ? 'none' : 'required'),
      description: doc.description,
    })
  }

  return {
    id,
    api: {
      factory: factory.name.text,
      options,
    },
  }
}

const packageIds = readdirSync(packagesDir)
  .filter(name => name.startsWith('preset-'))
  .map(name => name.slice('preset-'.length))
const ids = [
  ...ORDER.filter(id => packageIds.includes(id)),
  ...packageIds.filter(id => !ORDER.includes(id)).sort(),
]

const result = {}
for (const id of ids) {
  const { api } = readPreset(id)
  result[id] = api
}

writeFileSync(outFile, `${JSON.stringify(result, null, 2)}\n`)
console.log(`Generated preset API docs for ${ids.length} presets -> ${outFile}`)
