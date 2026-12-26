<script setup lang="ts">
import type { ExtractedFont, ExtractedLookup, ExtractedSubtable, PaletteColor } from 'unofont'
import { computed, ref } from 'vue'

const props = withDefaults(defineProps<{
  extracted?: ExtractedFont | null
  glyphLabels?: Record<number, string>
  defaultTab?: 'gsub' | 'colr' | 'cpal'
}>(), {
  extracted: null,
  glyphLabels: () => ({}),
  defaultTab: 'gsub',
})

const { t } = useI18n()
const active = ref<'gsub' | 'colr' | 'cpal'>(props.defaultTab)

const features = computed(() => props.extracted?.features ?? [])
const lookups = computed(() => props.extracted?.lookups ?? [])
const colr = computed(() => props.extracted?.colr ?? [])
const cpal = computed(() => props.extracted?.cpal ?? [])

const counts = computed(() => ({
  gsub: features.value.length,
  colr: colr.value.length,
  cpal: cpal.value.length,
}))

function glyph(id: number): string {
  return props.glyphLabels[id] ?? `#${id}`
}

function glyphTitle(id: number): string {
  return `#${id}`
}

function glyphSequence(ids: number[]): string {
  return ids.map(glyph).join(' ')
}

function lookupTypeName(type: number): string {
  switch (type) {
    case 1:
      return 'Single'
    case 2:
      return 'Multiple'
    case 3:
      return 'Alternate'
    case 4:
      return 'Ligature'
    case 5:
      return 'Context'
    case 6:
      return 'Chain'
    case 8:
      return 'Reverse'
    default:
      return `Type ${type}`
  }
}

function subtableSummary(subtable: ExtractedSubtable): string {
  switch (subtable.kind) {
    case 'single': {
      const sample = subtable.map.slice(0, 4).map(([from, to]) => `${glyph(from)} → ${glyph(to)}`).join(', ')
      const rest = subtable.map.length > 4 ? ` +${subtable.map.length - 4}` : ''
      return `${subtable.map.length}: ${sample}${rest}`
    }
    case 'ligature': {
      const sample = subtable.rules.slice(0, 3).map(rule => `${glyphSequence(rule.input)} → ${glyph(rule.to)}`).join(', ')
      const rest = subtable.rules.length > 3 ? ` +${subtable.rules.length - 3}` : ''
      return `${sample}${rest}`
    }
    case 'chain': {
      const parts: string[] = []
      if (subtable.backtrack.length) parts.push(`back [${subtable.backtrack.map(glyphSequence).join(' ')}]`)
      parts.push(`in [${subtable.input.map(glyphSequence).join(' ')}]`)
      if (subtable.lookahead.length) parts.push(`ahead [${subtable.lookahead.map(glyphSequence).join(' ')}]`)
      const subs = subtable.substitutions.map(item => `@${item.index}→${item.lookup}`).join(' ')
      if (subs) parts.push(subs)
      return parts.join(' · ')
    }
    case 'reverse': {
      const map = subtable.map.slice(0, 4).map(([from, to]) => `${glyph(from)} → ${glyph(to)}`).join(', ')
      return `in ${glyphSequence(subtable.input)}${subtable.backtrack.length ? ` · back ${subtable.backtrack.map(glyphSequence).join(' ')}` : ''}${subtable.lookahead.length ? ` · ahead ${subtable.lookahead.map(glyphSequence).join(' ')}` : ''} → ${map}`
    }
  }
}

function lookupSummary(lookup: ExtractedLookup): string {
  if (!lookup.subtables.length) return '—'
  return lookup.subtables.map(subtableSummary).join(' | ')
}

function colorParts(color: PaletteColor): [number, number, number, number] {
  return [color.r, color.g, color.b, color.a]
}

function colorCss(color: PaletteColor): string {
  const [r, g, b, a] = colorParts(color)
  return `rgba(${r}, ${g}, ${b}, ${a / 255})`
}

function colorHex(color: PaletteColor): string {
  const [r, g, b, a] = colorParts(color)
  const hex = `#${[r, g, b].map(value => value.toString(16).padStart(2, '0')).join('')}`
  return a === 255 ? hex : `${hex}${a.toString(16).padStart(2, '0')}`
}

function paletteColor(index: number, palette = 0): PaletteColor | undefined {
  if (index === 0xFFFF) return undefined
  return cpal.value[palette]?.[index]
}

function paletteSwatches(palette: PaletteColor[]): PaletteColor[] {
  return palette.slice(0, 64)
}
</script>

<template>
  <section class="inspector">
    <header class="inspector-head">
      <span class="inspector-title">{{ t('playground.inspectorTitle') }}</span>
      <div
        class="inspector-tabs"
        role="tablist"
        :aria-label="t('playground.inspectorTitle')"
      >
        <button
          type="button"
          role="tab"
          class="inspector-tab"
          :class="{ 'is-active': active === 'gsub' }"
          :aria-selected="active === 'gsub'"
          @click="active = 'gsub'"
        >
          GSUB <span class="inspector-count">{{ counts.gsub }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="inspector-tab"
          :class="{ 'is-active': active === 'colr' }"
          :aria-selected="active === 'colr'"
          @click="active = 'colr'"
        >
          COLR <span class="inspector-count">{{ counts.colr }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="inspector-tab"
          :class="{ 'is-active': active === 'cpal' }"
          :aria-selected="active === 'cpal'"
          @click="active = 'cpal'"
        >
          CPAL <span class="inspector-count">{{ counts.cpal }}</span>
        </button>
      </div>
    </header>

    <div v-if="active === 'gsub'" class="inspector-panel">
      <p v-if="!features.length && !lookups.length" class="inspector-empty">
        {{ t('playground.inspectorEmpty') }}
      </p>
      <template v-else>
        <table v-if="features.length" class="inspector-table">
          <thead>
            <tr>
              <th>{{ t('playground.inspectorFeature') }}</th>
              <th>{{ t('playground.inspectorLookup') }}</th>
              <th>{{ t('playground.inspectorType') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="feature in features" :key="feature.tag">
              <td><code>{{ feature.tag }}</code></td>
              <td>{{ feature.lookups.map(lookup => lookup.index).join(', ') }}</td>
              <td>{{ [...new Set(feature.lookups.map(lookup => lookupTypeName(lookup.type)))].join(' / ') || '—' }}</td>
            </tr>
          </tbody>
        </table>
        <details class="inspector-lookups">
          <summary>
            {{ t('playground.inspectorLookups', { count: lookups.length }) }}
          </summary>
          <div class="inspector-lookup-list">
            <div
              v-for="lookup in lookups"
              :key="lookup.index"
              class="inspector-lookup-row"
            >
              <div class="inspector-lookup-head">
                <span class="inspector-lookup-index">#{{ lookup.index }}</span>
                <span class="inspector-lookup-type">{{ lookupTypeName(lookup.type) }} ({{ lookup.type }})</span>
                <span class="inspector-lookup-count">{{ t('playground.inspectorSubtables', { count: lookup.subtables.length }) }}</span>
              </div>
              <code class="inspector-lookup-summary">{{ lookupSummary(lookup) }}</code>
            </div>
          </div>
        </details>
      </template>
    </div>

    <div v-else-if="active === 'colr'" class="inspector-panel">
      <p v-if="!colr.length" class="inspector-empty">
        {{ t('playground.inspectorEmpty') }}
      </p>
      <table v-else class="inspector-table">
        <thead>
          <tr>
            <th>{{ t('playground.inspectorGlyph') }}</th>
            <th>{{ t('playground.inspectorLayers') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in colr" :key="entry.glyph">
            <td>
              <span class="inspector-glyph" :title="glyphTitle(entry.glyph)">{{ glyph(entry.glyph) }}</span>
            </td>
            <td>
              <span class="inspector-layer-list">
                <span
                  v-for="(layer, layerIndex) in entry.layers"
                  :key="`${entry.glyph}-${layerIndex}`"
                  class="inspector-layer"
                >
                  <span
                    class="inspector-swatch"
                    :class="{ 'is-foreground': layer[1] === 0xFFFF }"
                    :style="paletteColor(layer[1]) ? { background: colorCss(paletteColor(layer[1])!) } : undefined"
                    :title="layer[1] === 0xFFFF ? t('playground.inspectorForeground') : `palette ${layer[1]}`"
                  />
                  <span class="inspector-layer-glyph" :title="glyphTitle(layer[0])">{{ glyph(layer[0]) }}</span>
                  <span class="inspector-layer-index">{{ layer[1] === 0xFFFF ? t('playground.inspectorForeground') : `p${layer[1]}` }}</span>
                </span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else class="inspector-panel">
      <p v-if="!cpal.length" class="inspector-empty">
        {{ t('playground.inspectorEmpty') }}
      </p>
      <div v-else class="inspector-palettes">
        <div
          v-for="(palette, paletteIndex) in cpal"
          :key="paletteIndex"
          class="inspector-palette"
        >
          <div class="inspector-palette-head">
            <span class="inspector-lookup-index">{{ t('playground.inspectorPalette', { index: paletteIndex }) }}</span>
            <span class="inspector-palette-count">{{ palette.length }}</span>
          </div>
          <div class="inspector-swatches">
            <span
              v-for="(color, colorIndex) in paletteSwatches(palette)"
              :key="colorIndex"
              class="inspector-swatch"
              :style="{ background: colorCss(color) }"
              :title="`${colorIndex}: ${colorHex(color)}`"
            />
            <span v-if="palette.length > 64" class="inspector-palette-more">+{{ palette.length - 64 }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.inspector {
  margin-top: 18px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-fg) 2.5%, transparent);
  overflow: hidden;
}

.inspector-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--ui-line);
}

.inspector-title {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.inspector-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.inspector-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.04em;
  cursor: pointer;
}

.inspector-tab:hover {
  color: var(--ui-fg);
}

.inspector-tab.is-active {
  border-color: var(--ui-line);
  background: var(--ui-wash);
  color: var(--ui-fg);
}

.inspector-count {
  color: var(--ui-faint);
  font-size: 9px;
}

.inspector-panel {
  padding: 10px 12px 12px;
  overflow-x: auto;
}

.inspector-empty {
  margin: 0;
  color: var(--ui-muted);
  font-size: 12px;
}

.inspector-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--ui-font-meta);
  font-size: 11px;
  line-height: 1.5;
}

.inspector-table th {
  padding: 0 10px 6px 0;
  color: var(--ui-muted);
  font-weight: 400;
  letter-spacing: 0.06em;
  text-align: left;
  text-transform: uppercase;
  font-size: 9px;
}

.inspector-table td {
  padding: 5px 10px 5px 0;
  border-top: 1px solid var(--ui-line);
  color: var(--ui-fg);
  vertical-align: top;
}

.inspector-table code {
  color: var(--ui-accent);
  font-family: inherit;
}

.inspector-glyph {
  color: var(--ui-fg);
}

.inspector-lookups {
  margin-top: 10px;
  font-family: var(--ui-font-meta);
  font-size: 11px;
}

.inspector-lookups summary {
  color: var(--ui-muted);
  cursor: pointer;
  font-size: 10px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.inspector-lookup-list {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}

.inspector-lookup-row {
  padding: 6px 8px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sm);
}

.inspector-lookup-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-bottom: 4px;
}

.inspector-lookup-index {
  color: var(--ui-fg);
}

.inspector-lookup-type {
  color: var(--ui-muted);
}

.inspector-lookup-count {
  color: var(--ui-faint);
  font-size: 10px;
}

.inspector-lookup-summary {
  display: block;
  overflow-wrap: anywhere;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10.5px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.inspector-layer-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.inspector-layer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.inspector-layer-index {
  color: var(--ui-faint);
}

.inspector-swatch {
  display: inline-block;
  width: 11px;
  height: 11px;
  flex: none;
  border: 1px solid var(--ui-line);
  border-radius: 2px;
}

.inspector-swatch.is-foreground {
  background: var(--ui-fg);
  border-style: dashed;
}

.inspector-palettes {
  display: grid;
  gap: 10px;
}

.inspector-palette-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 5px;
  font-family: var(--ui-font-meta);
  font-size: 10.5px;
}

.inspector-palette-count {
  color: var(--ui-faint);
}

.inspector-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  align-items: center;
}

.inspector-palette-more {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 10px;
}
</style>
