<script setup lang="ts">
const { t, locales, locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
</script>

<template>
  <nav
    class="lang-switch"
    :aria-label="t('site.language')"
  >
    <NuxtLink
      v-for="item in locales"
      :key="typeof item === 'string' ? item : item.code"
      class="lang-link"
      :class="{ 'is-active': (typeof item === 'string' ? item : item.code) === locale }"
      :to="switchLocalePath(typeof item === 'string' ? item : item.code)"
      :lang="typeof item === 'string' ? item : item.language"
      :title="(typeof item === 'string' ? item : item.code) === 'zh' ? t('site.chinese') : t('site.english')"
    >
      {{ (typeof item === 'string' ? item : item.code) === 'zh' ? t('site.chinese') : 'EN' }}
    </NuxtLink>
  </nav>
</template>

<style scoped>
.lang-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  font-family: var(--ui-font-meta);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.lang-link {
  padding: 3px 7px;
  border-radius: calc(var(--ui-radius) - 2px);
  color: var(--ui-muted);
  transition: color var(--ui-dur) var(--ui-ease), background var(--ui-dur) var(--ui-ease);
}

.lang-link:hover {
  color: var(--ui-fg);
}

.lang-link.is-active {
  color: var(--ui-fg);
  background: color-mix(in srgb, var(--ui-fg) 8%, transparent);
}
</style>
