<script setup lang="ts">
import wasmUrl from '@unofont/core/wasm?url'
import type { Rule } from 'unofont'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { compileLiveConfig } from '~/utils/live-font'
import { parseJsonObject } from '~/utils/playground-hash'

const props = defineProps<{ kind: 'word' | 'phrase' }>()
const { t } = useI18n()

const defaults = props.kind === 'phrase'
  ? {
      rule: {
        type: 'phrase',
        pattern: 'knight',
        boundary: 'both',
        boundaryEdges: true,
        parts: [
          { start: 0, end: 1, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
          { start: 3, end: 5, style: { color: { light: '#1a191740', dark: '#f4f2ec40' } } },
        ],
      },
      preview: 'knight, island, subtle',
    }
  : {
      rule: {
        type: 'word',
        pattern: 'TODO',
        style: { color: '#f97316', underline: 'straight', weight: 700 },
        boundary: 'both',
        caseInsensitive: true,
      },
      preview: 'TODO: ship the docs. todo later.',
    }

const ruleJson = ref(JSON.stringify(defaults.rule, null, 2))
const previewText = ref(defaults.preview)
const error = ref('')
const liveFamily = ref('')

const previewStyle = computed(() => ({
  fontFamily: liveFamily.value
    ? `'${liveFamily.value}', 'Unofont Docs', var(--ui-font-meta)`
    : `'Unofont Docs', var(--ui-font-meta)`,
}))

let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0
let styleEl: HTMLStyleElement | undefined
let previousUrl: string | undefined

async function compileLive() {
  const run = ++sequence
  error.value = ''
  try {
    const parsed = parseJsonObject(ruleJson.value)
    if (!parsed) throw new Error('Rule must be a JSON object.')
    const family = `Unofont Rule ${props.kind} ${run}`
    const compiled = await compileLiveConfig({
      wasmUrl,
      base: 'geist',
      family,
      rules: [parsed as unknown as Rule],
    })
    if (run !== sequence) {
      URL.revokeObjectURL(compiled.blobUrl)
      return
    }
    if (!styleEl) {
      styleEl = document.createElement('style')
      document.head.appendChild(styleEl)
    }
    styleEl.textContent = `@font-face { font-family: '${family}'; src: url(${compiled.blobUrl}) format('truetype'); font-weight: ${compiled.weight}; font-style: ${compiled.style}; font-display: swap; }`
    liveFamily.value = family
    if (document.fonts?.load) {
      await document.fonts.load(`16px '${family}'`, 'Unofont').catch(() => undefined)
    }
    if (run !== sequence) {
      URL.revokeObjectURL(compiled.blobUrl)
      return
    }
    if (previousUrl) URL.revokeObjectURL(previousUrl)
    previousUrl = compiled.blobUrl
  }
  catch (cause) {
    if (run !== sequence) return
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function scheduleCompile() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    void compileLive()
  }, 240)
}

watch(ruleJson, scheduleCompile)

onMounted(() => {
  void compileLive()
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  sequence++
  if (previousUrl) URL.revokeObjectURL(previousUrl)
  styleEl?.remove()
})
</script>

<template>
  <figure class="rule-demo">
    <figcaption class="rule-demo-caption">
      {{ t('liveRuleDemo.caption') }} · <code>{{ kind }}</code>
    </figcaption>
    <div class="rule-demo-grid">
      <label class="rule-demo-field">
        <span class="rule-demo-label">{{ t('liveRuleDemo.ruleLabel') }}</span>
        <textarea
          v-model="ruleJson"
          class="rule-demo-json"
          rows="9"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          :aria-label="t('liveRuleDemo.ruleAria')"
        />
      </label>
      <label class="rule-demo-field">
        <span class="rule-demo-label">{{ t('liveRuleDemo.previewLabel') }}</span>
        <textarea
          v-model="previewText"
          class="rule-demo-preview unofont-preview"
          :style="previewStyle"
          rows="9"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          :aria-label="t('liveRuleDemo.previewAria')"
        />
      </label>
    </div>
    <p v-if="error" class="rule-demo-error">
      {{ error }}
    </p>
  </figure>
</template>

<style scoped>
.rule-demo {
  margin: 16px 0 24px;
  padding: 14px 16px 15px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 3%, transparent);
}

.rule-demo-caption {
  margin-bottom: 12px;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.rule-demo-caption code {
  color: var(--ui-fg);
  font-family: inherit;
  text-transform: none;
}

.rule-demo-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 14px;
}

.rule-demo-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.rule-demo-label {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.rule-demo-json,
.rule-demo-preview {
  display: block;
  width: 100%;
  padding: 0.7em 0.85em;
  resize: vertical;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  appearance: none;
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
  color: var(--ui-fg);
  transition: border-color var(--ui-dur) var(--ui-ease);
}

.rule-demo-json {
  font-family: var(--ui-font-meta);
  font-size: 12px;
  line-height: 1.55;
  tab-size: 2;
}

.rule-demo-preview {
  color: var(--unofont-preview-fg);
  font-size: 16px;
  line-height: 1.9;
}

.rule-demo-json:hover,
.rule-demo-preview:hover {
  border-color: var(--ui-line-strong);
}

.rule-demo-json:focus,
.rule-demo-preview:focus {
  border-color: var(--ui-accent);
  outline: none;
}

.rule-demo-error {
  margin: 10px 0 0;
  color: var(--ui-danger);
  font-family: var(--ui-font-meta);
  font-size: 12px;
  line-height: 1.55;
}

@media (max-width: 760px) {
  .rule-demo-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rule-demo-json,
  .rule-demo-preview {
    transition: none;
  }
}
</style>
