<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isLocalePath } from '~/utils/docs-locale'

interface SearchHit {
  id: string
  title: string
  titles?: string[]
  content?: string
}

const SUPPORTED_OPERATORS = new Set(['path', 'title', 'section'])

const { t, locale } = useI18n()
const isMac = ref(false)
const shortcutLabel = computed(() => isMac.value ? '⌘K' : 'Ctrl+K')

const root = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
const query = ref('')
const open = ref(false)
const activeIndex = ref(0)
const results = ref<SearchHit[]>([])

const { status, search, init } = useSearchCollection('docs', { immediate: false })
const { data: pages } = await useAsyncData('docs-search-pages', () => {
  return queryCollection('docs').select('path', 'title', 'description').all()
})

const hasQuery = computed(() => query.value.trim().length > 0)

function sectionFor(path: string): string {
  return path.split('/').filter(Boolean)[0]?.toLowerCase() ?? ''
}

function parseQuery(raw: string) {
  const operators: Record<string, string> = {}
  const text = raw.replace(/([a-zA-Z][\w-]*):(?:"([^"]+)"|(\S+))/g, (match, name: string, quoted?: string, simple?: string) => {
    const key = name.toLowerCase()
    if (!SUPPORTED_OPERATORS.has(key)) return match
    const value = quoted ?? simple ?? ''
    if (value) operators[key] = value
    return ' '
  }).replace(/\s+/g, ' ').trim()
  return { text, operators }
}

function matchesOperators(id: string, title: string, titles: string[], operators: Record<string, string>): boolean {
  const path = operators.path?.toLowerCase()
  if (path && !id.toLowerCase().includes(path)) return false
  const titleFilter = operators.title?.toLowerCase()
  if (titleFilter && !`${title} ${titles.join(' ')}`.toLowerCase().includes(titleFilter)) return false
  const section = operators.section?.toLowerCase()
  if (section && !sectionFor(id).includes(section)) return false
  return true
}

function snippet(content: string | undefined): string {
  const text = (content ?? '').replace(/\s+/g, ' ').trim()
  return text.length > 140 ? `${text.slice(0, 137)}...` : text
}

let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0

async function runSearch() {
  const run = ++sequence
  const raw = query.value.trim()
  if (!raw) {
    results.value = []
    open.value = false
    return
  }
  const { text, operators } = parseQuery(raw)
  let hits: SearchHit[] = []
  if (text) {
    try {
      await init()
      hits = await search(text, { limit: 12 }) as SearchHit[]
    }
    catch {
      hits = []
    }
  }
  else {
    hits = (pages.value ?? []).filter(page => isLocalePath(page.path, locale.value)).map(page => ({
      id: page.path,
      title: page.title,
      titles: [],
      content: page.description ?? '',
    }))
  }
  if (run !== sequence) return
  results.value = hits.filter(hit => isLocalePath(hit.id, locale.value) && matchesOperators(hit.id, hit.title, hit.titles ?? [], operators))
  activeIndex.value = 0
  open.value = true
}

watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => void runSearch(), 180)
})

function focusSearch() {
  input.value?.focus()
  void init()
}

function onFocus() {
  void init()
  if (hasQuery.value) open.value = true
}

function close() {
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    close()
    input.value?.blur()
    return
  }
  if (!open.value || !results.value.length) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % results.value.length
  }
  else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + results.value.length) % results.value.length
  }
  else if (event.key === 'Enter') {
    const hit = results.value[activeIndex.value]
    if (hit) {
      event.preventDefault()
      close()
      void navigateTo(hit.id)
    }
  }
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    focusSearch()
  }
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!root.value || root.value.contains(event.target as Node)) return
  close()
}

onMounted(() => {
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform
    || navigator.platform
    || navigator.userAgent
  isMac.value = /mac|iphone|ipad|ipod/i.test(platform)
  document.addEventListener('keydown', onDocumentKeydown)
  document.addEventListener('pointerdown', onDocumentPointerDown)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('keydown', onDocumentKeydown)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
})
</script>

<template>
  <div
    ref="root"
    class="doc-search"
    :class="{ 'is-open': open && hasQuery }"
  >
    <label class="doc-search-box">
      <span class="doc-search-label">{{ t('search.label') }}</span>
      <input
        ref="input"
        v-model="query"
        class="doc-search-input"
        type="search"
        :placeholder="t('search.placeholder')"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        :aria-label="t('search.aria')"
        @focus="onFocus"
        @keydown="onKeydown"
      >
      <kbd class="doc-search-kbd" :aria-keyshortcuts="isMac ? 'Meta+K' : 'Control+K'">{{ shortcutLabel }}</kbd>
    </label>

    <div
      v-if="open && hasQuery"
      class="doc-search-panel"
      role="listbox"
    >
      <p
        v-if="status === 'loading' && !results.length"
        class="doc-search-state"
      >
        {{ t('search.searching') }}
      </p>
      <p
        v-else-if="!results.length"
        class="doc-search-state"
      >
        {{ t('search.noMatches', { query: query.trim() }) }}
      </p>
      <ul
        v-else
        class="doc-search-list"
      >
        <li
          v-for="(result, index) in results"
          :key="result.id"
        >
          <NuxtLink
            class="doc-search-result"
            :class="{ 'is-active': index === activeIndex }"
            :to="result.id"
            @click="close"
          >
            <span class="doc-search-result-head">
              <span class="doc-search-result-title">{{ result.title }}</span>
              <span class="doc-search-result-path">{{ result.id }}</span>
            </span>
            <span
              v-if="result.content"
              class="doc-search-result-snippet"
            >{{ snippet(result.content) }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>
