<script setup lang="ts">
import { Button } from '@froq/ui'
import wasmUrl from '@unofont/core/wasm?url'
import type { ExtractedFont } from 'unofont'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import RuleInspector from '~/components/RuleInspector.vue'
import { compilePresetFont } from '~/utils/live-font'
import { formatInlineJson, parseJsonObject, readPlaygroundHash, writePlaygroundHash } from '~/utils/playground-hash'
import { presetPlaygrounds } from '~/utils/preset-playground'

const props = defineProps<{ preset: string }>()
const { t } = useI18n()

const def = presetPlaygrounds[props.preset]
const defaultJson = def ? JSON.stringify(def.options, null, 2) : '{}'

const optionsJson = ref(defaultJson)
const previewText = ref(def?.text ?? '')
const activeFeature = ref(def?.features?.[0] ?? '')
const status = ref<'idle' | 'compiling' | 'compiled' | 'error'>('idle')
const error = ref('')
const ruleCount = ref(0)
const compileMs = ref(0)
const cached = ref(false)
const liveFamily = ref('')
const fontUrl = ref('')
const extracted = ref<ExtractedFont | null>(null)
const glyphLabels = ref<Record<number, string>>({})
const configCopied = ref(false)
const mounted = ref(false)

const parsedOptions = computed(() => parseJsonObject(optionsJson.value))

function buildCall(options: Record<string, unknown>): string {
  if (!def) return ''
  return Object.keys(options).length ? `${def.factory}(${formatInlineJson(options)})` : `${def.factory}()`
}

const lastValidCall = ref('')
const currentCall = computed(() => {
  if (!def) return ''
  return parsedOptions.value ? buildCall(parsedOptions.value) : lastValidCall.value
})

watch(currentCall, (value) => {
  if (value) lastValidCall.value = value
}, { immediate: true })

function buildConfigText(options: Record<string, unknown>): string {
  if (!def) return ''
  const baseFile = def.base === 'mono' ? 'JetBrainsMono-Variable.ttf' : 'Geist-Variable.ttf'
  return `import { defineConfig, ${def.factory} } from 'unofont'

export default defineConfig({
  base: './fonts/${baseFile}',
  family: 'Unofont Sample ${props.preset}',
  presets: [${buildCall(options)}],
})`
}

const lastValidConfig = ref('')
const configText = computed(() => {
  if (!def) return ''
  if (!parsedOptions.value) return lastValidConfig.value
  return buildConfigText(parsedOptions.value)
})

watch(configText, (value) => {
  if (value) lastValidConfig.value = value
}, { immediate: true })

const statusLabel = computed(() => {
  if (status.value === 'compiling') return t('playground.status.compiling')
  if (status.value === 'compiled') {
    const base = t('playground.status.compiled', { count: ruleCount.value, ms: compileMs.value })
    return cached.value ? `${base}${t('playground.status.cached')}` : base
  }
  if (status.value === 'error') return t('playground.status.error')
  return t('presetPlayground.buildTime')
})

const previewStyle = computed(() => ({
  fontFamily: liveFamily.value
    ? `'${liveFamily.value}', 'Unofont Sample ${props.preset}', var(--ui-font-meta)`
    : `'Unofont Sample ${props.preset}', var(--ui-font-meta)`,
  fontFeatureSettings: activeFeature.value ? `'${activeFeature.value}' 1` : undefined,
}))

let timer: ReturnType<typeof setTimeout> | undefined
let hashTimer: ReturnType<typeof setTimeout> | undefined
let copyTimer: ReturnType<typeof setTimeout> | undefined
let sequence = 0
let styleEl: HTMLStyleElement | undefined
let previousUrl: string | undefined
let suppressCompile = false

function clearLiveFont() {
  if (styleEl) styleEl.textContent = ''
  if (previousUrl) {
    URL.revokeObjectURL(previousUrl)
    previousUrl = undefined
  }
  liveFamily.value = ''
  fontUrl.value = ''
  extracted.value = null
  glyphLabels.value = {}
}

async function compileLive() {
  if (!def) return
  const run = ++sequence
  error.value = ''
  status.value = 'compiling'
  try {
    let parsed: unknown
    try {
      parsed = JSON.parse(optionsJson.value || '{}')
    }
    catch (cause) {
      throw new Error(`Options are not valid JSON: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Options must be a JSON object.')
    }

    const family = `Unofont Live ${props.preset} ${run}`
    const compiled = await compilePresetFont({
      wasmUrl,
      base: def.base,
      family,
      factory: def.factory,
      presetOptions: parsed as Record<string, unknown>,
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
      await document.fonts.load(`15px '${family}'`, 'Unofont').catch(() => undefined)
    }
    if (run !== sequence) {
      URL.revokeObjectURL(compiled.blobUrl)
      return
    }
    if (previousUrl) URL.revokeObjectURL(previousUrl)
    previousUrl = compiled.blobUrl
    fontUrl.value = compiled.blobUrl
    extracted.value = compiled.extracted
    glyphLabels.value = compiled.glyphLabels
    ruleCount.value = compiled.ruleCount
    compileMs.value = compiled.compileMs
    cached.value = compiled.cached === true
    status.value = 'compiled'
  }
  catch (cause) {
    if (run !== sequence) return
    status.value = 'error'
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function scheduleCompile() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    void compileLive()
  }, 280)
}

function scheduleHashWrite(delay = 180) {
  if (!mounted.value) return
  clearTimeout(hashTimer)
  hashTimer = setTimeout(() => {
    writePlaygroundHash({
      preset: props.preset,
      options: optionsJson.value,
      preview: previewText.value,
      feature: activeFeature.value || undefined,
    })
  }, delay)
}

function resetPlayground() {
  clearTimeout(timer)
  sequence++
  suppressCompile = true
  optionsJson.value = defaultJson
  previewText.value = def?.text ?? ''
  activeFeature.value = def?.features?.[0] ?? ''
  status.value = 'idle'
  error.value = ''
  cached.value = false
  clearLiveFont()
  void nextTick(() => { suppressCompile = false })
  scheduleCompile()
  scheduleHashWrite(0)
}

function downloadFont() {
  if (!fontUrl.value) return
  const link = document.createElement('a')
  link.href = fontUrl.value
  link.download = `unofont-${props.preset}.ttf`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(configText.value)
    configCopied.value = true
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { configCopied.value = false }, 1600)
  }
  catch {
    configCopied.value = false
  }
}

watch(optionsJson, () => {
  if (!suppressCompile) scheduleCompile()
  scheduleHashWrite()
})
watch(previewText, () => scheduleHashWrite())
watch(activeFeature, () => scheduleHashWrite())

onMounted(() => {
  suppressCompile = true
  const state = readPlaygroundHash()
  if (state.preset === props.preset) {
    if (state.options !== undefined) optionsJson.value = state.options
    if (state.preview !== undefined) previewText.value = state.preview
    if (state.feature !== undefined && def?.features?.includes(state.feature)) {
      activeFeature.value = state.feature
    }
  }
  mounted.value = true
  void nextTick(() => { suppressCompile = false })
  void compileLive()
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(hashTimer)
  clearTimeout(copyTimer)
  sequence++
  if (previousUrl) URL.revokeObjectURL(previousUrl)
  styleEl?.remove()
})
</script>

<template>
  <figure
    v-if="def"
    class="preset-playground"
  >
    <figcaption class="preset-playground-head">
      <span class="preset-playground-caption">{{ t('presetPlayground.caption', { preset }) }}</span>
      <span class="preset-playground-actions">
        <span
          class="preset-playground-status"
          :class="`is-${status}`"
          role="status"
        >{{ statusLabel }}</span>
        <Button
          type="button"
          @click="resetPlayground"
        >
          {{ t('playground.reset') }}
        </Button>
        <Button
          type="button"
          :disabled="!fontUrl"
          @click="downloadFont"
        >
          {{ t('playground.download') }}
        </Button>
        <Button
          type="button"
          @click="copyConfig"
        >
          {{ configCopied ? t('common.copied') : t('playground.copyConfig') }}
        </Button>
      </span>
    </figcaption>

    <div
      v-if="def.features?.length"
      class="preset-playground-features"
      role="tablist"
      :aria-label="t('presetPlayground.featureAria')"
    >
      <button
        v-for="feature in def.features"
        :key="feature"
        type="button"
        class="preset-playground-feature"
        :class="{ 'is-active': activeFeature === feature }"
        role="tab"
        :aria-selected="activeFeature === feature"
        @click="activeFeature = feature"
      >
        {{ feature }}
      </button>
    </div>

    <div class="preset-playground-grid">
      <label class="preset-playground-field">
        <span class="preset-playground-label">{{ t('playground.optionsLabel') }}</span>
        <textarea
          v-model="optionsJson"
          class="preset-playground-json"
          rows="7"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          :aria-label="t('presetPlayground.optionsAria')"
        />
      </label>
      <label class="preset-playground-field">
        <span class="preset-playground-label">{{ t('playground.previewLabel') }}</span>
        <textarea
          v-model="previewText"
          class="preset-playground-preview unofont-preview"
          :style="previewStyle"
          rows="7"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          :aria-label="t('presetPlayground.previewAria')"
        />
      </label>
    </div>

    <p
      v-if="error"
      class="preset-playground-error"
    >
      {{ error }}
    </p>
    <p
      v-else
      class="preset-playground-note"
    >
      {{ t('presetPlayground.noteBefore') }}<code>{{ currentCall }}</code>{{ t('presetPlayground.noteAfter') }}
    </p>

    <details class="preset-playground-inspect">
      <summary>{{ t('presetPlayground.inspect') }}</summary>
      <RuleInspector
        :extracted="extracted"
        :glyph-labels="glyphLabels"
      />
    </details>
  </figure>
</template>

<style scoped>
.preset-playground {
  margin: 16px 0 24px;
  padding: 14px 16px 15px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 3%, transparent);
}

.preset-playground-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  margin-bottom: 12px;
}

.preset-playground-caption,
.preset-playground-label {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.preset-playground-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.preset-playground-actions :deep(button:disabled) {
  opacity: 0.45;
  cursor: not-allowed;
}

.preset-playground-inspect {
  margin-top: 12px;
  font-family: var(--ui-font-meta);
  font-size: 11px;
}

.preset-playground-inspect > summary {
  color: var(--ui-muted);
  cursor: pointer;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.preset-playground-inspect :deep(.inspector) {
  margin-top: 10px;
}

.preset-playground-status {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10.5px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.preset-playground-status.is-compiled {
  color: var(--ui-success);
}

.preset-playground-status.is-error {
  color: var(--ui-danger);
}

.preset-playground-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 14px;
}

.preset-playground-features {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.preset-playground-feature {
  padding: 4px 9px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: border-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease);
}

.preset-playground-feature:hover,
.preset-playground-feature.is-active {
  border-color: var(--ui-line-strong);
  color: var(--ui-fg);
}

.preset-playground-feature.is-active {
  background: var(--ui-wash);
}

.preset-playground-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.preset-playground-json,
.preset-playground-preview {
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

.preset-playground-json {
  min-height: 9em;
  font-family: var(--ui-font-meta);
  font-size: 12px;
  line-height: 1.55;
  tab-size: 2;
}

.preset-playground-preview {
  min-height: 9em;
  color: var(--unofont-preview-fg);
  font-size: 14px;
  line-height: 1.8;
}

.preset-playground-json:hover,
.preset-playground-preview:hover {
  border-color: var(--ui-line-strong);
}

.preset-playground-json:focus,
.preset-playground-preview:focus {
  border-color: var(--ui-accent);
  outline: none;
}

.preset-playground-note,
.preset-playground-error {
  margin: 10px 0 0;
  color: var(--ui-muted);
  font-size: 12px;
  line-height: 1.55;
}

.preset-playground-error {
  color: var(--ui-danger);
  font-family: var(--ui-font-meta);
}

.preset-playground-note code {
  padding: 0.08em 0.3em;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  font-family: var(--ui-font-meta);
  font-size: 0.92em;
  color: var(--ui-fg);
}

@media (max-width: 760px) {
  .preset-playground-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .preset-playground-json,
  .preset-playground-preview {
    transition: none;
  }
}
</style>
