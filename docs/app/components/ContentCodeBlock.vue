<script setup lang="ts">
import { CodeBlock } from '@froq/ui'
import { computed, useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  code?: string
  language?: string | null
  filename?: string | null
}>()

const { t } = useI18n()
const attrs = useAttrs()
const label = computed(() => props.filename || props.language || 'code')
const preClass = computed(() => ['doc-code-pre', attrs.class])
</script>

<template>
  <CodeBlock
    v-if="props.code !== undefined"
    class="doc-code-block"
    :label="label"
    :code="props.code"
    :copy-label="t('common.copy')"
    :copied-label="t('common.copied')"
    :copy-error-label="t('common.copyFailed')"
  >
    <pre
      :class="preClass"
      :style="attrs.style as string | undefined"
    ><slot /></pre>
  </CodeBlock>
  <CodeBlock
    v-else
    class="doc-code-block"
    :label="label"
    :copy-label="t('common.copy')"
  >
    <slot />
  </CodeBlock>
</template>

<style scoped>
.doc-code-block {
  margin: 1.5em 0;
}

.doc-code-pre {
  margin: 14px 0 0;
  overflow-x: auto;
  color: inherit;
  font-family: var(--ui-font-meta);
  font-size: 13.5px;
  line-height: 1.6;
  white-space: pre;
  tab-size: 2;
}
</style>
