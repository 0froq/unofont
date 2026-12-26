<script setup lang="ts">
import {
  CodeBlock,
  ProseCode,
  ProseTable,
  ProseTbody,
  ProseTd,
  ProseTh,
  ProseThead,
  ProseTr,
} from '@froq/ui'
import { computed } from 'vue'
import presetApis from '~/utils/preset-api.generated.json'
import { presetPlaygrounds } from '~/utils/preset-playground'

interface InlinePart {
  text: string
  code: boolean
}

const props = defineProps<{ preset: string }>()
const { t } = useI18n()

const api = computed(() => (presetApis as Record<string, { factory: string, options: Array<{ name: string, type: string, optional: boolean, default: string, description: string }> }>)[props.preset])
const def = presetPlaygrounds[props.preset]

function formatValue(value: unknown, indent = 0): string {
  if (Array.isArray(value)) {
    if (!value.length) return '[]'
    const simple = value.every(item => typeof item !== 'object' || item === null)
    if (simple) return `[${value.map(item => formatValue(item)).join(', ')}]`
    const pad = ' '.repeat(indent + 2)
    return `[\n${value.map(item => `${pad}${formatValue(item, indent + 2)},`).join('\n')}\n${' '.repeat(indent)}]`
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (!entries.length) return '{}'
    const pad = ' '.repeat(indent + 2)
    return `{\n${entries.map(([key, item]) => `${pad}${key}: ${formatValue(item, indent + 2)},`).join('\n')}\n${' '.repeat(indent)}}`
  }
  if (typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')}'`
  }
  return String(value)
}

const snippet = computed(() => {
  if (!api.value) return ''
  const options = def?.options ?? {}
  if (!Object.keys(options).length) return `${api.value.factory}()`
  return `${api.value.factory}(${formatValue(options)})`
})

function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = []
  const regex = /`([^`]+)`/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(text))) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), code: false })
    parts.push({ text: match[1]!, code: true })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), code: false })
  return parts
}
</script>

<template>
  <div
    v-if="api"
    class="preset-api"
  >
    <CodeBlock
      class="preset-api-code"
      label="ts"
      :code="snippet"
      :copy-label="t('common.copy')"
      :copied-label="t('common.copied')"
      :copy-error-label="t('common.copyFailed')"
    >
      <pre class="preset-api-pre">{{ snippet }}</pre>
    </CodeBlock>

    <div class="preset-api-table">
      <ProseTable>
        <ProseThead>
          <ProseTr>
            <ProseTh>{{ t('presetApi.option') }}</ProseTh>
            <ProseTh>{{ t('presetApi.type') }}</ProseTh>
            <ProseTh>{{ t('presetApi.default') }}</ProseTh>
            <ProseTh>{{ t('presetApi.description') }}</ProseTh>
          </ProseTr>
        </ProseThead>
        <ProseTbody>
          <ProseTr
            v-for="option in api.options"
            :key="option.name"
          >
            <ProseTd>
              <ProseCode>{{ option.name }}</ProseCode>
            </ProseTd>
            <ProseTd>
              <ProseCode>{{ option.type }}</ProseCode>
            </ProseTd>
            <ProseTd>
              <ProseCode>{{ option.default }}</ProseCode>
            </ProseTd>
            <ProseTd>
              <template
                v-for="(part, index) in inlineParts(option.description)"
                :key="index"
              >
                <ProseCode v-if="part.code">{{ part.text }}</ProseCode>
                <template v-else>{{ part.text }}</template>
              </template>
            </ProseTd>
          </ProseTr>
        </ProseTbody>
      </ProseTable>
    </div>
  </div>
</template>

<style scoped>
.preset-api {
  min-width: 0;
  margin: 16px 0 24px;
}

.preset-api-code {
  margin: 0 0 16px;
}

.preset-api-pre {
  margin: 14px 0 0;
  overflow-x: auto;
  color: inherit;
  font-family: var(--ui-font-meta);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre;
  tab-size: 2;
}

.preset-api-table {
  overflow-x: auto;
}
</style>
