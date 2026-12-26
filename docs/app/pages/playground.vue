<script setup lang="ts">
import { Badge, Button, Card, CodeBlock } from '@froq/ui'
import { highlight } from '@froq/ui/vue'
import wasmUrl from '@unofont/core/wasm?url'
import type { ExtractedFont, Rule } from 'unofont'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import RuleInspector from '~/components/RuleInspector.vue'
import { compileLiveConfig } from '~/utils/live-font'
import { parseJsonArray, parseJsonObject, readPlaygroundHash, writePlaygroundHash } from '~/utils/playground-hash'
import { playgroundRecipes } from '~/utils/playground-recipes'

definePageMeta({ layout: 'landing' })

const { t } = useI18n()

const seoTitle = () => t('playground.seo.title')
const seoDescription = () => t('playground.seo.description')

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
})

const recipeId = ref(playgroundRecipes[0]!.id)
const recipe = computed(() => playgroundRecipes.find(item => item.id === recipeId.value) ?? playgroundRecipes[0]!)
const optionsJson = ref(recipe.value.options)
const previewText = ref(recipe.value.previewText)
const extraRulesJson = ref('[]')
const extraRulesPlaceholder = '[ { "type": "word", "pattern": "TODO", "style": { "color": "#f97316" } } ]'
const status = ref<'idle' | 'compiling' | 'compiled' | 'error'>('idle')
const error = ref('')
const ruleCount = ref(0)
const compileMs = ref(0)
const cached = ref(false)
const liveFamily = ref('')
const liveFeatureSettings = ref('')
const livePaletteIndex = ref<number | undefined>(undefined)
const fontUrl = ref('')
const extracted = ref<ExtractedFont | null>(null)
const glyphLabels = ref<Record<number, string>>({})
const configCopied = ref(false)
const mounted = ref(false)

const parsedOptions = computed(() => parseJsonObject(optionsJson.value))
const parsedExtraRules = computed(() => parseJsonArray(extraRulesJson.value) as Rule[] | undefined)
const lastValidCode = ref('')
const codeText = computed(() => {
  const options = parsedOptions.value
  const extra = parsedExtraRules.value
  if (!options || !extra) return lastValidCode.value
  try {
    return recipe.value.code(options, extra)
  }
  catch {
    return lastValidCode.value
  }
})
watch(codeText, (value) => {
  if (value) lastValidCode.value = value
}, { immediate: true })
const codeSpans = computed(() => highlight(codeText.value, 'ts'))

const statusLabel = computed(() => {
  if (status.value === 'compiling') return t('playground.status.compiling')
  if (status.value === 'compiled') {
    const base = t('playground.status.compiled', { count: ruleCount.value, ms: compileMs.value })
    return cached.value ? `${base}${t('playground.status.cached')}` : base
  }
  if (status.value === 'error') return t('playground.status.error')
  return t('playground.status.ready')
})

const recipeText = computed<Record<string, { label: string, title: string, description: string }>>(() => ({
  counter: {
    label: t('playground.recipes.counter.label'),
    title: t('playground.recipes.counter.title'),
    description: t('playground.recipes.counter.description'),
  },
  pronunciation: {
    label: t('playground.recipes.pronunciation.label'),
    title: t('playground.recipes.pronunciation.title'),
    description: t('playground.recipes.pronunciation.description'),
  },
  figures: {
    label: t('playground.recipes.figures.label'),
    title: t('playground.recipes.figures.title'),
    description: t('playground.recipes.figures.description'),
  },
  palettes: {
    label: t('playground.recipes.palettes.label'),
    title: t('playground.recipes.palettes.title'),
    description: t('playground.recipes.palettes.description'),
  },
}))

function recipeCopy(id: string) {
  return recipeText.value[id] ?? { label: id, title: id, description: '' }
}

const currentRecipeText = computed(() => recipeCopy(recipe.value.id))

const previewStyle = computed(() => ({
  fontFamily: liveFamily.value
    ? `'${liveFamily.value}', 'Unofont Docs', var(--ui-font-meta)`
    : `'Unofont Docs', var(--ui-font-meta)`,
  fontFeatureSettings: liveFeatureSettings.value || undefined,
  fontPalette: livePaletteIndex.value === undefined ? undefined : '--uf-live-palette',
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
  fontUrl.value = ''
  liveFamily.value = ''
  liveFeatureSettings.value = ''
  livePaletteIndex.value = undefined
  extracted.value = null
  glyphLabels.value = {}
}

async function compileLive() {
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
    if (!parsedExtraRules.value) {
      throw new Error('Extra rules must be a JSON array.')
    }

    const built = await recipe.value.compile(parsed as Record<string, unknown>)
    if (run !== sequence) return
    const family = `Unofont Playground ${recipe.value.id} ${run}`
    const compiled = await compileLiveConfig({
      wasmUrl,
      base: 'geist',
      family,
      presets: built.presets,
      rules: [...(built.rules ?? []), ...parsedExtraRules.value],
      theme: built.theme,
    })
    if (run !== sequence) {
      URL.revokeObjectURL(compiled.blobUrl)
      return
    }
    if (!styleEl) {
      styleEl = document.createElement('style')
      document.head.appendChild(styleEl)
    }
    let css = `@font-face { font-family: '${family}'; src: url(${compiled.blobUrl}) format('truetype'); font-weight: ${compiled.weight}; font-style: ${compiled.style}; font-display: swap; }`
    if (built.paletteIndex !== undefined) {
      css += `\n@font-palette-values --uf-live-palette { font-family: '${family}'; base-palette: ${built.paletteIndex}; }`
    }
    styleEl.textContent = css
    liveFamily.value = family
    liveFeatureSettings.value = built.fontFeatureSettings ?? ''
    livePaletteIndex.value = built.paletteIndex
    if (document.fonts?.load) {
      await document.fonts.load(`18px '${family}'`, 'Unofont').catch(() => undefined)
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

function scheduleCompile(delay = 280) {
  clearTimeout(timer)
  timer = setTimeout(() => {
    void compileLive()
  }, delay)
}

function scheduleHashWrite(delay = 180) {
  if (!mounted.value) return
  clearTimeout(hashTimer)
  hashTimer = setTimeout(() => {
    writePlaygroundHash({
      recipe: recipeId.value,
      options: optionsJson.value,
      preview: previewText.value,
      rules: extraRulesJson.value.trim() && extraRulesJson.value.trim() !== '[]' ? extraRulesJson.value : undefined,
    })
  }, delay)
}

function selectRecipe(id: string) {
  if (recipeId.value === id) return
  clearTimeout(timer)
  sequence++
  suppressCompile = true
  recipeId.value = id
  optionsJson.value = recipe.value.options
  previewText.value = recipe.value.previewText
  extraRulesJson.value = '[]'
  status.value = 'idle'
  error.value = ''
  cached.value = false
  clearLiveFont()
  void nextTick(() => { suppressCompile = false })
  scheduleCompile(30)
  scheduleHashWrite(0)
}

function resetRecipe() {
  clearTimeout(timer)
  sequence++
  suppressCompile = true
  optionsJson.value = recipe.value.options
  previewText.value = recipe.value.previewText
  extraRulesJson.value = '[]'
  status.value = 'idle'
  error.value = ''
  cached.value = false
  clearLiveFont()
  void nextTick(() => { suppressCompile = false })
  scheduleCompile(20)
  scheduleHashWrite(0)
}

function downloadFont() {
  if (!fontUrl.value) return
  const link = document.createElement('a')
  link.href = fontUrl.value
  link.download = `unofont-playground-${recipeId.value}.ttf`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(codeText.value)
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
watch(extraRulesJson, () => {
  if (!suppressCompile) scheduleCompile()
  scheduleHashWrite()
})
watch(previewText, () => scheduleHashWrite())
watch(recipeId, () => scheduleHashWrite())

onMounted(() => {
  suppressCompile = true
  const state = readPlaygroundHash()
  if (state.recipe && playgroundRecipes.some(item => item.id === state.recipe)) {
    recipeId.value = state.recipe
  }
  if (state.options !== undefined) optionsJson.value = state.options
  if (state.preview !== undefined) previewText.value = state.preview
  if (state.rules !== undefined) extraRulesJson.value = state.rules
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
  <div class="playground-page">
    <header class="playground-head">
      <p class="eyebrow">
        <Badge tone="accent">
          {{ t('playground.badge') }}
        </Badge>
        <span>{{ t('playground.sub') }}</span>
      </p>
      <h1>{{ t('playground.title') }}</h1>
      <p class="lede">
        {{ t('playground.lede') }}
      </p>
    </header>

    <div class="recipe-tabs" role="tablist" :aria-label="t('playground.tabsAria')">
      <button
        v-for="item in playgroundRecipes"
        :key="item.id"
        type="button"
        class="recipe-tab"
        :class="{ 'is-active': recipeId === item.id }"
        role="tab"
        :aria-selected="recipeId === item.id"
        @click="selectRecipe(item.id)"
      >
        {{ recipeCopy(item.id).label }}
      </button>
    </div>

    <Card class="lab-card">
      <template #header>
        <div class="lab-head">
          <div>
            <Badge>{{ currentRecipeText.label }}</Badge>
            <h2>{{ currentRecipeText.title }}</h2>
          </div>
          <div class="lab-actions">
            <span
              class="lab-status"
              :class="`is-${status}`"
              role="status"
            >{{ statusLabel }}</span>
            <Button
              type="button"
              @click="resetRecipe"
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
          </div>
        </div>
      </template>

      <p class="lab-description">
        {{ currentRecipeText.description }}
      </p>

      <div class="lab-grid">
        <div class="lab-controls">
          <label class="lab-field">
            <span class="lab-label">{{ t('playground.optionsLabel') }}</span>
            <textarea
              v-model="optionsJson"
              class="lab-json"
              rows="10"
              spellcheck="false"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              :aria-label="t('playground.optionsAria')"
            />
          </label>

          <label class="lab-field">
            <span class="lab-label">{{ t('playground.extraRulesLabel') }}</span>
            <textarea
              v-model="extraRulesJson"
              class="lab-json"
              rows="6"
              spellcheck="false"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              :aria-label="t('playground.extraRulesAria')"
              :placeholder="extraRulesPlaceholder"
            />
          </label>

          <p
            v-if="error"
            class="lab-error"
          >
            {{ error }}
          </p>
          <p
            v-else
            class="lab-note"
          >
            {{ t('playground.editNote') }} {{ recipe.id === 'counter' ? t('playground.noteCounter') : t('playground.noteText') }}
          </p>

          <CodeBlock
            class="lab-code"
            label="unofont.config.ts"
            :code="codeText"
            :spans="codeSpans"
            :copy-label="t('common.copy')"
            :copied-label="t('common.copied')"
            :copy-error-label="t('common.copyFailed')"
          />
        </div>

        <div class="lab-preview">
          <label class="lab-field">
            <span class="lab-label">{{ t('playground.previewLabel') }}</span>
            <textarea
              v-model="previewText"
              class="lab-preview-input unofont-preview"
              :style="previewStyle"
              rows="15"
              spellcheck="false"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              :aria-label="t('playground.previewAria')"
            />
          </label>
          <p class="lab-note">
            {{ t('playground.previewNoteBefore') }}<code>@font-face</code>{{ t('playground.previewNoteAfter') }}
          </p>
        </div>
      </div>

      <RuleInspector
        :extracted="extracted"
        :glyph-labels="glyphLabels"
      />
    </Card>
  </div>
</template>

<style scoped>
.playground-page {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: clamp(36px, 6vw, 68px) clamp(20px, 4vw, 48px) clamp(48px, 7vw, 88px);
}

.playground-head {
  max-width: 780px;
  margin-bottom: 26px;
}

.eyebrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0 0 18px;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-family: var(--ui-font-display);
  font-size: clamp(42px, 5.8vw, 76px);
  font-weight: 400;
  letter-spacing: -0.03em;
  line-height: 0.95;
}

.lede {
  margin: 20px 0 0;
  color: var(--ui-muted);
  font-size: 16px;
  line-height: 1.6;
}

.recipe-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.recipe-tab {
  padding: 7px 13px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.03em;
  cursor: pointer;
  transition: border-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease), background var(--ui-dur) var(--ui-ease);
}

.recipe-tab:hover,
.recipe-tab.is-active {
  border-color: var(--ui-line-strong);
  color: var(--ui-fg);
}

.recipe-tab.is-active {
  background: var(--ui-wash);
}

.lab-card {
  padding: 1.2em 1.35em 1.35em;
}

.lab-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.lab-head h2 {
  margin: 0.45em 0 0;
  font-family: var(--ui-font-display);
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 400;
  letter-spacing: -0.015em;
  line-height: 1.05;
}

.lab-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}

.lab-actions :deep(button:disabled) {
  opacity: 0.45;
  cursor: not-allowed;
}

.lab-status {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.lab-status.is-compiled {
  color: var(--ui-success);
}

.lab-status.is-error {
  color: var(--ui-danger);
}

.lab-description {
  margin: 14px 0 18px;
  color: var(--ui-muted);
  font-size: 14px;
  line-height: 1.6;
}

.lab-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: 18px;
}

.lab-controls,
.lab-preview {
  display: grid;
  align-content: start;
  gap: 12px;
  min-width: 0;
}

.lab-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.lab-label {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.lab-json,
.lab-preview-input {
  display: block;
  width: 100%;
  padding: 0.75em 0.9em;
  resize: vertical;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  appearance: none;
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
  color: var(--ui-fg);
  transition: border-color var(--ui-dur) var(--ui-ease);
}

.lab-json {
  font-family: var(--ui-font-meta);
  font-size: 12px;
  line-height: 1.55;
  tab-size: 2;
}

.lab-preview-input {
  min-height: 13em;
  color: var(--unofont-preview-fg);
  font-size: 18px;
  line-height: 2.05;
}

.lab-json:hover,
.lab-preview-input:hover {
  border-color: var(--ui-line-strong);
}

.lab-json:focus,
.lab-preview-input:focus {
  border-color: var(--ui-accent);
  outline: none;
}

.lab-note,
.lab-error {
  margin: 0;
  color: var(--ui-muted);
  font-size: 12px;
  line-height: 1.55;
}

.lab-error {
  color: var(--ui-danger);
  font-family: var(--ui-font-meta);
}

.lab-note code {
  padding: 0.08em 0.3em;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  font-family: var(--ui-font-meta);
  font-size: 0.92em;
  color: var(--ui-fg);
}

.lab-code {
  margin-top: 4px;
}

@media (max-width: 820px) {
  .lab-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .recipe-tab,
  .lab-json,
  .lab-preview-input {
    transition: none;
  }
}
</style>
