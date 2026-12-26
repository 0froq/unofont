<script setup lang="ts">
import { Badge, Button, Card, CodeBlock } from '@froq/ui'
import { highlight } from '@froq/ui/vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import { repoUrl } from '~/utils/site-meta'

definePageMeta({ layout: 'landing' })

const { t } = useI18n()
const localePath = useLocalePath()
const installCopied = ref(false)
const installCommand = 'pnpm add -D unofont @unofont/vite'
let installTimer: ReturnType<typeof setTimeout> | undefined

async function copyInstall() {
  try {
    await navigator.clipboard.writeText(installCommand)
    installCopied.value = true
    clearTimeout(installTimer)
    installTimer = setTimeout(() => { installCopied.value = false }, 1600)
  }
  catch {
    installCopied.value = false
  }
}

onBeforeUnmount(() => clearTimeout(installTimer))

const seoTitle = () => t('landing.seo.title')
const seoDescription = () => t('landing.seo.description')

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
})

const counterText = ref('##########')
const pronounceText = ref('knight · island · subtle · receipt · psychology')
const emojiCountries = computed(() => [
  { flag: '🇫🇷', name: t('landing.showcase.emojiFrance') },
  { flag: '🇯🇵', name: t('landing.showcase.emojiJapan') },
  { flag: '🇫🇮', name: t('landing.showcase.emojiFinland') },
  { flag: '🇩🇪', name: t('landing.showcase.emojiGermany') },
])
const figureFeature = ref<'onum' | 'sups' | 'subs'>('onum')
const figureFeatures = computed(() => [
  { id: 'onum' as const, label: t('landing.showcase.alternateOldstyle') },
  { id: 'sups' as const, label: t('landing.showcase.alternateSuperscript') },
  { id: 'subs' as const, label: t('landing.showcase.alternateSubscript') },
])
const palette = ref<'paper' | 'ink' | 'neon' | 'solar'>('paper')
const palettes = computed(() => [
  { id: 'paper' as const, label: t('landing.showcase.palettePaper') },
  { id: 'ink' as const, label: t('landing.showcase.paletteInk') },
  { id: 'neon' as const, label: t('landing.showcase.paletteNeon') },
  { id: 'solar' as const, label: t('landing.showcase.paletteSolar') },
])
const codeSample = [
  'const family = "unofont"',
  'export default font',
].join('\n')

const useCases = computed(() => [
  {
    label: t('landing.usage.github'),
    text: 'Thanks @0froq, this fixed the font build on macOS. Closes #12.',
    mono: false,
  },
  {
    label: t('landing.usage.release'),
    text: '# Release notes\nv0.1.0 adds multi-font configs and variable `wght` support.',
    mono: false,
  },
  {
    label: t('landing.usage.log'),
    text: 'INFO compiled 22 fonts in 842ms\nWARN slow request 280ms\nERROR retry after 1200ms',
    mono: true,
  },
])

const configCode = `import { defineConfig, presetFigures } from 'unofont'

export default defineConfig({
  base: './fonts/Geist-Variable.ttf',
  family: 'Atlas Sans',
  presets: [presetFigures()],
  rules: [
    {
      type: 'phrase',
      pattern: 'knight',
      boundary: 'both',
      boundaryEdges: true,
      parts: [
        { start: 0, end: 1, style: { color: 'silent' } },
        { start: 3, end: 5, style: { color: 'silent' } },
      ],
    },
  ],
  theme: { palettes: ['Paper', 'Ink', 'Neon', 'Solar'] },
})`

const configSpans = computed(() => highlight(configCode, 'ts'))

const capabilities = computed(() => [
  {
    index: '01',
    title: t('landing.features.stateTitle'),
    body: t('landing.features.stateBody'),
  },
  {
    index: '02',
    title: t('landing.features.featuresTitle'),
    body: t('landing.features.featuresBody'),
  },
  {
    index: '03',
    title: t('landing.features.annotateTitle'),
    body: t('landing.features.annotateBody'),
  },
])

function openPlayground() {
  return navigateTo(localePath('/playground'))
}
</script>

<template>
  <div class="landing">
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">
          <Badge tone="accent">
            {{ t('landing.hero.badge') }}
          </Badge>
          <span>{{ t('landing.hero.sub') }}</span>
        </p>
        <h1 class="hero-title">
          {{ t('landing.hero.titleBefore') }}<span class="accent">{{ t('landing.hero.titleAccent') }}</span>{{ t('landing.hero.titleAfter') }}
        </h1>
        <p class="hero-lede">
          {{ t('landing.hero.ledeBefore') }}<code>.woff2</code>{{ t('landing.hero.ledeAfter') }}
        </p>
        <div class="hero-actions">
          <Button
            type="button"
            @click="openPlayground"
          >
            {{ t('landing.hero.openPlayground') }}
          </Button>
          <NuxtLink
            class="text-link"
            :to="localePath('/docs')"
          >
            {{ t('landing.hero.readDocs') }}
          </NuxtLink>
        </div>
        <p class="install-line">
          <span>{{ t('landing.hero.installLabel') }}</span>
          <code>{{ installCommand }}</code>
          <button
            type="button"
            class="install-copy"
            @click="copyInstall"
          >
            {{ installCopied ? t('common.copied') : t('common.copy') }}
          </button>
        </p>
        <p class="install-note">
          <strong>{{ t('landing.hero.installUnpublished') }}</strong>
          {{ t('landing.hero.installNote') }}
          <a
            :href="repoUrl"
            target="_blank"
            rel="noreferrer"
          >{{ t('landing.hero.sourceLink') }}</a>
        </p>
      </div>

      <Card class="demo-card hero-demo">
        <template #header>
          <div class="demo-head">
            <Badge>{{ t('landing.hero.counterBadge') }}</Badge>
            <span>{{ t('landing.hero.counterHint') }}</span>
          </div>
        </template>
        <textarea
          v-model="counterText"
          class="counter-input"
          rows="3"
          spellcheck="false"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          :aria-label="t('landing.hero.counterAria')"
        />
        <p class="demo-caption">
          {{ t('landing.hero.counterCaptionBefore') }}<code>#</code>{{ t('landing.hero.counterCaptionAfter') }}
        </p>
      </Card>
    </section>

    <section class="showcase-section">
      <div class="section-head">
        <Badge>{{ t('landing.showcase.badge') }}</Badge>
        <h2>{{ t('landing.showcase.title') }}</h2>
      </div>

      <div class="showcase-grid">
        <Card class="demo-card">
          <template #header>
            <div class="demo-head">
              <Badge>{{ t('landing.showcase.phraseBadge') }}</Badge>
              <span>{{ t('landing.showcase.phraseHint') }}</span>
            </div>
          </template>
          <h3>{{ t('landing.showcase.phraseTitle') }}</h3>
          <textarea
            v-model="pronounceText"
            class="demo-input pronounce-input"
            rows="2"
            spellcheck="false"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            :aria-label="t('landing.showcase.phraseAria')"
          />
          <p class="demo-caption">
            {{ t('landing.showcase.phraseCaption') }}
          </p>
        </Card>

        <Card class="demo-card">
          <template #header>
            <div class="demo-head">
              <Badge>{{ t('landing.showcase.emojiBadge') }}</Badge>
              <span>{{ t('landing.showcase.emojiHint') }}</span>
            </div>
          </template>
          <h3>{{ t('landing.showcase.emojiTitle') }}</h3>
          <div
            class="emoji-field"
            role="img"
            :aria-label="t('landing.showcase.emojiAria')"
          >
            <span
              v-for="country in emojiCountries"
              :key="country.name"
              class="emoji-country"
            >
              <span
                class="emoji-country-flag"
                aria-hidden="true"
              >{{ country.flag }}</span>
              <span class="emoji-country-name">{{ country.name }}</span>
            </span>
          </div>
          <p class="demo-caption">
            {{ t('landing.showcase.emojiCaption') }}
          </p>
        </Card>

        <Card class="demo-card">
          <template #header>
            <div class="demo-head">
              <Badge>{{ t('landing.showcase.alternateBadge') }}</Badge>
              <span>{{ t('landing.showcase.alternateHint') }}</span>
            </div>
          </template>
          <h3>{{ t('landing.showcase.alternateTitle') }}</h3>
          <div class="chip-row">
            <button
              v-for="feature in figureFeatures"
              :key="feature.id"
              type="button"
              class="chip"
              :class="{ 'is-active': figureFeature === feature.id }"
              @click="figureFeature = feature.id"
            >
              {{ feature.label }}
            </button>
          </div>
          <p
            class="figure-sample"
            :style="{ fontFeatureSettings: `'${figureFeature}' 1` }"
          >
            0123456789
          </p>
          <p class="demo-caption">
            {{ t('landing.showcase.alternateCaptionBefore') }}<code>onum</code>{{ t('landing.showcase.alternateCaptionSep') }}<code>sups</code>{{ t('landing.showcase.alternateCaptionAnd') }}<code>subs</code>{{ t('landing.showcase.alternateCaptionAfter') }}
          </p>
        </Card>

        <Card class="demo-card">
          <template #header>
            <div class="demo-head">
              <Badge>{{ t('landing.showcase.paletteBadge') }}</Badge>
              <span>{{ t('landing.showcase.paletteHint') }}</span>
            </div>
          </template>
          <h3>{{ t('landing.showcase.paletteTitle') }}</h3>
          <div class="chip-row">
            <button
              v-for="item in palettes"
              :key="item.id"
              type="button"
              class="chip"
              :class="{ 'is-active': palette === item.id }"
              @click="palette = item.id"
            >
              {{ item.label }}
            </button>
          </div>
          <pre
            class="palette-sample"
            :class="`palette-${palette}`"
          >{{ codeSample }}</pre>
          <p class="demo-caption">
            {{ t('landing.showcase.paletteCaptionBefore') }}<code>font-palette</code>{{ t('landing.showcase.paletteCaptionAfter') }}
          </p>
        </Card>
      </div>
    </section>

    <section class="features-section">
      <div class="section-head">
        <Badge>{{ t('landing.features.badge') }}</Badge>
        <h2>{{ t('landing.features.title') }}</h2>
      </div>
      <div class="feature-grid">
        <Card
          v-for="feature in capabilities"
          :key="feature.index"
        >
          <template #header>
            <Badge>{{ feature.index }}</Badge>
          </template>
          <h3>{{ feature.title }}</h3>
          <p>{{ feature.body }}</p>
        </Card>
      </div>
    </section>

    <section class="usage-section">
      <div class="section-head">
        <Badge>{{ t('landing.usage.badge') }}</Badge>
        <h2>{{ t('landing.usage.title') }}</h2>
      </div>
      <div class="usage-grid">
        <Card
          v-for="useCase in useCases"
          :key="useCase.label"
        >
          <template #header>
            <Badge>{{ useCase.label }}</Badge>
          </template>
          <p
            class="usage-text unofont-preview"
            :class="{ 'usage-text-mono': useCase.mono }"
          >
            {{ useCase.text }}
          </p>
        </Card>
      </div>
    </section>

    <section class="config-section">
      <div class="config-copy">
        <Badge>{{ t('landing.config.badge') }}</Badge>
        <h2>{{ t('landing.config.title') }}</h2>
        <p>
          {{ t('landing.config.body') }}
        </p>
        <NuxtLink
          class="text-link"
          :to="localePath('/guide/configuration')"
        >
          {{ t('landing.config.guideLink') }}
        </NuxtLink>
      </div>
      <CodeBlock
        class="config-code"
        label="unofont.config.ts"
        :code="configCode"
        :spans="configSpans"
        :copy-label="t('common.copy')"
        :copied-label="t('common.copied')"
        :copy-error-label="t('common.copyFailed')"
      />
    </section>

    <section class="closing">
      <Badge tone="accent">
        {{ t('landing.closing.badge') }}
      </Badge>
      <h2>{{ t('landing.closing.title') }}</h2>
      <p>
        {{ t('landing.closing.body') }}
      </p>
      <div class="closing-actions">
        <Button
          type="button"
          @click="openPlayground"
        >
          {{ t('landing.hero.openPlayground') }}
        </Button>
        <NuxtLink
          class="text-link"
          :to="localePath('/guide/capabilities')"
        >
          {{ t('landing.closing.browse') }}
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.landing {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 clamp(20px, 4vw, 48px);
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: clamp(32px, 6vw, 72px);
  align-items: center;
  padding: clamp(48px, 8vw, 100px) 0 clamp(44px, 6vw, 72px);
}

.eyebrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0 0 24px;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.hero-title {
  margin: 0;
  font-family: var(--ui-font-display);
  font-size: clamp(54px, 8.2vw, 104px);
  font-weight: 400;
  letter-spacing: -0.035em;
  line-height: 0.92;
  color: var(--ui-fg);
}

.hero-title .accent {
  color: var(--ui-accent);
}

.hero-lede {
  max-width: 580px;
  margin: 26px 0 0;
  color: var(--ui-muted);
  font-size: clamp(17px, 1.5vw, 20px);
  line-height: 1.55;
}

.hero-lede code,
.demo-caption code,
.closing code {
  padding: 0.08em 0.32em;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  font-family: var(--ui-font-meta);
  font-size: 0.88em;
  color: var(--ui-fg);
}

.hero-actions,
.closing-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  margin-top: 30px;
}

.text-link {
  color: var(--ui-fg);
  font-family: var(--ui-font-meta);
  font-size: 12px;
  letter-spacing: 0.04em;
  text-decoration: underline;
  text-decoration-color: var(--ui-faint);
  text-underline-offset: 4px;
  transition: text-decoration-color var(--ui-dur) var(--ui-ease);
}

.text-link:hover {
  text-decoration-color: var(--ui-accent);
}

.install-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 28px 0 0;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.install-line code {
  padding: 0.45em 0.7em;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  color: var(--ui-fg);
  font-family: var(--ui-font-meta);
  font-size: 12px;
  letter-spacing: 0;
  text-transform: none;
}

.install-copy {
  padding: 0.4em 0.62em;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  transition: border-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease);
}

.install-copy:hover {
  border-color: var(--ui-line-strong);
  color: var(--ui-fg);
}

.install-note {
  max-width: 620px;
  margin: 10px 0 0;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  line-height: 1.6;
}

.install-note strong {
  color: var(--ui-caution-text);
  font-weight: 500;
}

.install-note a {
  color: var(--ui-fg);
  text-decoration: underline;
  text-decoration-color: var(--ui-faint);
  text-underline-offset: 3px;
}

.demo-card {
  min-width: 0;
}

.hero-demo {
  padding: 1.2em 1.3em 1.35em;
}

.demo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.demo-card h3 {
  margin: 0 0 12px;
  font-family: var(--ui-font-display);
  font-size: 25px;
  font-weight: 400;
  letter-spacing: -0.01em;
}

.demo-input,
.counter-input {
  display: block;
  width: 100%;
  resize: vertical;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  appearance: none;
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
  color: var(--unofont-preview-fg);
  transition: border-color var(--ui-dur) var(--ui-ease);
}

.demo-input:hover,
.counter-input:hover {
  border-color: var(--ui-line-strong);
}

.demo-input:focus,
.counter-input:focus {
  border-color: var(--ui-accent);
  outline: none;
}

.counter-input {
  min-height: 3.2em;
  padding: 0.35em 0.5em;
  font-family: 'Unofont Demo counter', 'Unofont Docs', var(--ui-font-meta);
  font-size: clamp(34px, 4vw, 46px);
  line-height: 1.25;
}

.demo-input {
  padding: 0.7em 0.85em;
  font-size: 14px;
  line-height: 1.7;
}

.pronounce-input {
  font-family: 'Unofont Demo pronounce', 'Unofont Docs', var(--ui-font-meta);
}

.emoji-field {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 20px 28px;
  margin: 0;
  padding: 22px 16px 16px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
}

.emoji-country {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding-top: 1.9em;
  color: var(--unofont-preview-fg);
}

.emoji-country-flag {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
  font-size: 24px;
  line-height: 1;
}

.emoji-country-name {
  font-family: 'Unofont Docs', var(--ui-font-meta);
  font-size: 18px;
  line-height: 1.2;
}

.demo-caption {
  margin: 10px 0 0;
  color: var(--ui-muted);
  font-size: 12.5px;
  line-height: 1.55;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

.chip {
  padding: 5px 10px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  cursor: pointer;
  transition: border-color var(--ui-dur) var(--ui-ease), color var(--ui-dur) var(--ui-ease);
}

.chip:hover,
.chip.is-active {
  border-color: var(--ui-line-strong);
  color: var(--ui-fg);
}

.chip.is-active {
  background: var(--ui-wash);
}

.figure-sample {
  margin: 0;
  padding: 16px 14px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
  color: var(--unofont-preview-fg);
  font-family: 'Unofont Sample figures', 'Unofont Docs', var(--ui-font-meta);
  font-size: clamp(30px, 4vw, 42px);
  line-height: 1.2;
  letter-spacing: 0.04em;
}

.palette-sample {
  margin: 0;
  padding: 16px 14px;
  overflow-x: auto;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 3%, var(--ui-bg));
  font-family: 'Unofont Demo palettes', 'Unofont Docs', var(--ui-font-meta);
  font-size: 14px;
  line-height: 1.75;
}

.showcase-section,
.features-section,
.usage-section,
.config-section {
  padding: clamp(42px, 6vw, 72px) 0;
  border-top: 1px solid var(--ui-line);
}

.showcase-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.showcase-grid .demo-card {
  padding: 1.2em 1.3em 1.35em;
}

.usage-grid,
.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.usage-text {
  margin: 0;
  color: var(--unofont-preview-fg);
  font-family: 'Unofont Docs', var(--ui-font-meta);
  font-size: 14px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.usage-text-mono {
  font-family: 'Unofont Sample log-colors', 'Geist Mono Variable', monospace;
}

.section-head {
  display: grid;
  gap: 12px;
  justify-items: start;
  margin-bottom: 28px;
}

.section-head h2,
.config-copy h2,
.closing h2 {
  margin: 0;
  font-family: var(--ui-font-display);
  font-size: clamp(34px, 4.4vw, 54px);
  font-weight: 400;
  letter-spacing: -0.02em;
  line-height: 1;
  color: var(--ui-fg);
}

.feature-grid h3 {
  margin: 0 0 8px;
  font-family: var(--ui-font-display);
  font-size: 26px;
  font-weight: 400;
  letter-spacing: -0.01em;
}

.feature-grid p,
.config-copy p {
  margin: 0;
  color: var(--ui-muted);
  font-size: 14px;
  line-height: 1.65;
}

.config-section {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: clamp(28px, 5vw, 64px);
  align-items: start;
}

.config-copy {
  display: grid;
  gap: 16px;
  justify-items: start;
}

.config-code {
  min-width: 0;
}

.closing {
  display: grid;
  gap: 18px;
  justify-items: center;
  margin: 8px 0 clamp(48px, 7vw, 88px);
  padding: clamp(32px, 5vw, 64px) clamp(20px, 4vw, 48px);
  border: 1px solid var(--ui-line-strong);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-bg);
  box-shadow: 0 2px 0 var(--ui-line-strong);
  text-align: center;
}

.closing h2 {
  font-size: clamp(38px, 5vw, 62px);
}

.closing p {
  max-width: 620px;
  margin: 0;
  color: var(--ui-muted);
  font-size: 15px;
}

.closing-actions {
  margin-top: 8px;
}

@media (max-width: 960px) {
  .hero,
  .config-section {
    grid-template-columns: 1fr;
  }

  .showcase-grid,
  .feature-grid,
  .usage-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .text-link,
  .demo-input,
  .counter-input,
  .chip {
    transition: none;
  }
}
</style>
