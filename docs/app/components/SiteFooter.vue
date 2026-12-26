<script setup lang="ts">
import { npmUrl, repoUrl, unofontVersion } from '~/utils/site-meta'

const { t } = useI18n()
const localePath = useLocalePath()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="site-foot">
    <span>{{ t('site.footerTagline') }}</span>
    <span class="site-foot-links">
      <a
        :href="repoUrl"
        target="_blank"
        rel="noreferrer"
      >GitHub</a>
      <a
        :href="npmUrl"
        target="_blank"
        rel="noreferrer"
      >npm</a>
      <NuxtLink :to="localePath('/changelog')">
        v{{ unofontVersion }}
      </NuxtLink>
    </span>
    <span>{{ t('site.footerBuilt', { year }) }}</span>
  </footer>
</template>
