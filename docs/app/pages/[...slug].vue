<script setup lang="ts">
import {
  Badge,
  Prose,
  ProseBlockquote,
  ProseCode,
  ProseEm,
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseH5,
  ProseH6,
  ProseHr,
  ProseImg,
  ProseLi,
  ProseOl,
  ProseP,
  ProseStrong,
  ProseTable,
  ProseTbody,
  ProseTd,
  ProseTh,
  ProseThead,
  ProseTr,
  ProseUl,
} from '@froq/ui'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ContentCodeBlock from '../components/ContentCodeBlock.vue'
import ContentLink from '../components/ContentLink.vue'
import { docsNavGroups, docsNavOrder, type DocsNavGroupKey, type DocsNavItem, type DocsNavItemKey } from '../utils/docs-nav'
import { isLocalePath, stripLocalePrefix } from '../utils/docs-locale'
import { editBaseUrl } from '../utils/site-meta'

interface TocHeading {
  id: string
  text: string
  level: 2 | 3
}

interface PagerLink {
  path: string
  title: string
}

const route = useRoute()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const groupLabels: Record<DocsNavGroupKey, () => string> = {
  start: () => t('nav.sections.start'),
  guide: () => t('nav.sections.guide'),
}
const itemLabels: Record<DocsNavItemKey, () => string> = {
  docsOverview: () => t('nav.items.docsOverview'),
  playground: () => t('nav.items.playground'),
  changelog: () => t('nav.items.changelog'),
}
const { data: page } = await useAsyncData(`docs-page-${route.path}`, () => {
  return queryCollection('docs').path(route.path).first()
})

if (!page.value) {
  throw createError({
    statusCode: 404,
    statusMessage: t('docs.pageNotFound'),
    fatal: true,
  })
}

const { data: pages } = await useAsyncData('docs-pages', () => queryCollection('docs').select('path', 'title').all())

const seoTitle = `${page.value.title} · unofont`
const seoDescription = page.value.description

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'article',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
})

const canonicalPath = computed(() => stripLocalePrefix(route.path, locale.value))
const editUrl = computed(() => `${editBaseUrl}/docs/content/${(page.value?.path ?? route.path).replace(/^\//, '')}.md`)

const section = computed(() => {
  if (canonicalPath.value === '/docs') return t('docs.overview')
  const group = docsNavGroups.find(group => group.items.some(item => item.path === canonicalPath.value))
  return group ? groupLabels[group.labelKey]() : groupLabels.guide()
})

function minimarkText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) {
    if (typeof node[0] === 'string') return node.slice(2).map(minimarkText).join('')
    return node.map(minimarkText).join('')
  }
  if (node && typeof node === 'object' && 'value' in node) {
    return minimarkText((node as { value?: unknown }).value)
  }
  return ''
}

function collectHeadings(body: unknown): TocHeading[] {
  const nodes = (body as { value?: unknown[] } | undefined)?.value
  if (!Array.isArray(nodes)) return []
  const result: TocHeading[] = []
  for (const node of nodes) {
    if (!Array.isArray(node)) continue
    const tag = node[0]
    if (tag !== 'h2' && tag !== 'h3') continue
    const props = node[1]
    if (!props || typeof props !== 'object') continue
    const id = (props as { id?: unknown }).id
    if (typeof id !== 'string' || !id) continue
    const text = node.slice(2).map(minimarkText).join('').replace(/\s+/g, ' ').trim()
    if (text) result.push({ id, text, level: tag === 'h2' ? 2 : 3 })
  }
  return result
}

const headings = computed(() => collectHeadings((page.value as { body?: unknown } | null)?.body))

const titles = computed(() => new Map((pages.value ?? [])
  .filter(item => isLocalePath(item.path, locale.value))
  .map(item => [stripLocalePrefix(item.path, locale.value), item.title])))

function pagerLink(item: DocsNavItem | undefined): PagerLink | undefined {
  if (!item) return undefined
  return {
    path: localePath(item.path),
    title: titles.value.get(item.path) ?? (item.labelKey ? itemLabels[item.labelKey]() : item.path),
  }
}

const currentIndex = computed(() => docsNavOrder.findIndex(item => item.path === canonicalPath.value))
const previous = computed(() => pagerLink(docsNavOrder[currentIndex.value - 1]))
const next = computed(() => pagerLink(docsNavOrder[currentIndex.value + 1]))

const activeHeading = ref('')
let observer: IntersectionObserver | undefined

function disconnectObserver() {
  observer?.disconnect()
  observer = undefined
}

function observeHeadings() {
  disconnectObserver()
  if (typeof document === 'undefined' || !headings.value.length) return
  const elements = headings.value
    .map(heading => document.getElementById(heading.id))
    .filter((element): element is HTMLElement => Boolean(element))
  if (!elements.length) return
  const visible = new Map<string, number>()
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top)
      else visible.delete(entry.target.id)
    }
    if (visible.size) {
      activeHeading.value = [...visible.entries()].sort((a, b) => a[1] - b[1])[0][0]
    }
  }, { rootMargin: '-88px 0px -70% 0px', threshold: 0 })
  elements.forEach(element => observer?.observe(element))
  activeHeading.value = headings.value[0]?.id ?? ''
}

onMounted(() => observeHeadings())
watch(headings, () => nextTick(observeHeadings))
onBeforeUnmount(disconnectObserver)

const contentComponents = {
  a: ContentLink,
  blockquote: ProseBlockquote,
  code: ProseCode,
  em: ProseEm,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  hr: ProseHr,
  img: ProseImg,
  li: ProseLi,
  ol: ProseOl,
  p: ProseP,
  pre: ContentCodeBlock,
  strong: ProseStrong,
  table: ProseTable,
  tbody: ProseTbody,
  td: ProseTd,
  th: ProseTh,
  thead: ProseThead,
  tr: ProseTr,
  ul: ProseUl,
}
</script>

<template>
  <div
    v-if="page"
    class="doc-shell"
    :class="{ 'has-outline': headings.length }"
  >
    <article class="doc-page">
      <header class="doc-head">
        <Badge>{{ section }}</Badge>
        <h1>{{ page.title }}</h1>
        <p
          v-if="page.description"
          class="doc-lede"
        >
          {{ page.description }}
        </p>
        <a
          class="doc-edit-link"
          :href="editUrl"
          target="_blank"
          rel="noreferrer"
        >
          {{ t('docs.editOnGitHub') }} ↗
        </a>
      </header>

      <Prose class="doc-prose">
        <ContentRenderer
          :value="page"
          :components="contentComponents"
        />
      </Prose>

      <nav
        v-if="previous || next"
        class="doc-pager"
        :aria-label="t('docs.pager')"
      >
        <NuxtLink
          v-if="previous"
          class="doc-pager-link is-prev"
          :to="previous.path"
        >
          <span class="doc-pager-label">{{ t('docs.previous') }}</span>
          <span class="doc-pager-title">{{ previous.title }}</span>
        </NuxtLink>
        <span v-else />

        <NuxtLink
          v-if="next"
          class="doc-pager-link is-next"
          :to="next.path"
        >
          <span class="doc-pager-label">{{ t('docs.next') }}</span>
          <span class="doc-pager-title">{{ next.title }}</span>
        </NuxtLink>
      </nav>
    </article>

    <aside
      v-if="headings.length"
      class="doc-outline"
      :aria-label="t('docs.onThisPage')"
    >
      <p class="doc-outline-label">
        {{ t('docs.onThisPage') }}
      </p>
      <nav class="doc-outline-nav">
        <a
          v-for="heading in headings"
          :key="heading.id"
          class="doc-outline-link"
          :class="[`is-h${heading.level}`, { 'is-active': activeHeading === heading.id }]"
          :href="`#${heading.id}`"
          @click="activeHeading = heading.id"
        >
          {{ heading.text }}
        </a>
      </nav>
    </aside>
  </div>
</template>
