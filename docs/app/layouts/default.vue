<script setup lang="ts">
import type { SidebarCurrent, SidebarGroup } from '@froq/ui'
import { Paper, Sidebar } from '@froq/ui'
import { computed, ref, watch } from 'vue'
import SiteFooter from '../components/SiteFooter.vue'
import SiteHeader from '../components/SiteHeader.vue'
import { docsNavGroups, type DocsNavGroupKey, type DocsNavItemKey } from '../utils/docs-nav'
import { isLocalePath, stripLocalePrefix } from '../utils/docs-locale'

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
const active = ref(route.path)
watch(() => route.path, path => { active.value = path })

const { data: pages } = await useAsyncData('docs-navigation', () => queryCollection('docs').select('path', 'title').all())
const titles = computed(() => new Map((pages.value ?? [])
  .filter(page => isLocalePath(page.path, locale.value))
  .map(page => [stripLocalePrefix(page.path, locale.value), page.title])))

const groups = computed<SidebarGroup[]>(() => docsNavGroups.map(group => ({
  label: groupLabels[group.labelKey](),
  items: group.items.map(item => ({
    value: localePath(item.path),
    href: localePath(item.path),
    label: item.labelKey ? itemLabels[item.labelKey]() : titles.value.get(item.path) ?? item.path,
  })),
})))

const isCurrent: SidebarCurrent = item => item.href === route.path ? 'page' : undefined
</script>

<template>
  <Paper class="ui site-paper">
    <div class="site-frame">
      <SiteHeader />
      <div class="site-body">
        <aside class="site-aside">
          <p class="site-aside-label">
            {{ t('docs.sidebarTitle') }}
          </p>
          <Sidebar
            v-model="active"
            :groups="groups"
            :current="isCurrent"
          >
            <template #link="{ item, props: linkProps }">
              <NuxtLink
                :class="linkProps.class"
                :to="item.href || localePath('/docs')"
                :aria-current="linkProps['aria-current']"
                @click="linkProps.onClick"
              >
                {{ item.label }}
              </NuxtLink>
            </template>
          </Sidebar>
        </aside>
        <main class="site-main">
          <slot />
        </main>
      </div>
      <SiteFooter />
    </div>
  </Paper>
</template>
