<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ href?: string }>()
const localePath = useLocalePath()

const external = computed(() => {
  const href = props.href ?? ''
  return /^[a-z]+:/i.test(href) || href.startsWith('//')
})

const to = computed(() => {
  const href = props.href || '/'
  if (!href.startsWith('/')) return href
  const hashIndex = href.indexOf('#')
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : ''
  const base = hashIndex >= 0 ? href.slice(0, hashIndex) : href
  const queryIndex = base.indexOf('?')
  const search = queryIndex >= 0 ? base.slice(queryIndex) : ''
  const path = queryIndex >= 0 ? base.slice(0, queryIndex) : base
  return `${localePath(path)}${search}${hash}`
})
</script>

<template>
  <a
    v-if="external"
    class="doc-link"
    :href="props.href"
    target="_blank"
    rel="noreferrer"
  ><slot /></a>
  <NuxtLink
    v-else
    class="doc-link"
    :to="to"
  ><slot /></NuxtLink>
</template>

<style scoped>
.doc-link {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--ui-faint);
  text-underline-offset: 3px;
  transition: text-decoration-color var(--ui-dur) var(--ui-ease);
}

.doc-link:hover {
  text-decoration-color: var(--ui-fg);
}

@media (prefers-reduced-motion: reduce) {
  .doc-link {
    transition: none;
  }
}
</style>
