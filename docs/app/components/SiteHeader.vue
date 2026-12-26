<script setup lang="ts">
import { Badge, Toggle } from '@froq/ui'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSiteTheme } from '~/composables/useSiteTheme'
import { npmUrl, repoUrl, unofontVersion } from '~/utils/site-meta'
import DocSearch from './DocSearch.vue'
import LanguageSwitcher from './LanguageSwitcher.vue'

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const { dark } = useSiteTheme()
const root = ref<HTMLElement>()
const menuOpen = ref(false)

function closeMenu() {
  menuOpen.value = false
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!menuOpen.value) return
  if (!root.value || root.value.contains(event.target as Node)) return
  closeMenu()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

watch(() => route.fullPath, closeMenu)

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <header
    ref="root"
    class="site-head"
  >
    <NuxtLink
      class="site-brand"
      :to="localePath('/')"
    >
      <img
        class="site-brand-mark"
        src="/favicon.svg"
        alt=""
        width="24"
        height="24"
      >
      <span class="site-brand-word">unofont<span class="site-brand-dot">.</span></span>
    </NuxtLink>
    <DocSearch class="site-search" />
    <div class="site-head-right">
      <Badge>{{ t('site.badge') }}</Badge>
      <nav
        class="site-topnav"
        :aria-label="t('site.primaryNav')"
      >
        <NuxtLink :to="localePath('/docs')">
          {{ t('nav.docs') }}
        </NuxtLink>
        <NuxtLink :to="localePath('/guide/presets')">
          {{ t('nav.presets') }}
        </NuxtLink>
        <NuxtLink :to="localePath('/playground')">
          {{ t('nav.playground') }}
        </NuxtLink>
      </nav>
      <nav
        class="site-extnav"
        :aria-label="t('site.externalNav')"
      >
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
      </nav>
      <LanguageSwitcher />
      <Toggle
        v-model="dark"
        :label="t('site.theme')"
        :off-label="t('site.light')"
        :on-label="t('site.dark')"
      />
      <button
        type="button"
        class="site-menu-toggle"
        :aria-expanded="menuOpen"
        aria-controls="site-mobile-nav"
        :aria-label="menuOpen ? t('site.closeMenu') : t('site.openMenu')"
        @click="menuOpen = !menuOpen"
      >
        <span class="site-menu-lines" :class="{ 'is-open': menuOpen }" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
    </div>

    <nav
      v-if="menuOpen"
      id="site-mobile-nav"
      class="site-mobile-nav"
      :aria-label="t('site.mobileNav')"
      @click="closeMenu"
    >
      <div class="site-mobile-group">
        <span class="site-mobile-label">{{ t('site.primaryNav') }}</span>
        <NuxtLink :to="localePath('/docs')">
          {{ t('nav.docs') }}
        </NuxtLink>
        <NuxtLink :to="localePath('/guide/presets')">
          {{ t('nav.presets') }}
        </NuxtLink>
        <NuxtLink :to="localePath('/playground')">
          {{ t('nav.playground') }}
        </NuxtLink>
      </div>
      <div class="site-mobile-group">
        <span class="site-mobile-label">{{ t('site.externalNav') }}</span>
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
      </div>
    </nav>
  </header>
</template>

<style scoped>
.site-menu-toggle {
  display: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-fg);
  cursor: pointer;
}

.site-menu-lines {
  position: relative;
  display: block;
  width: 14px;
  height: 10px;
}

.site-menu-lines span {
  position: absolute;
  left: 0;
  right: 0;
  height: 1.5px;
  background: currentColor;
  transition: transform var(--ui-dur) var(--ui-ease), opacity var(--ui-dur) var(--ui-ease);
}

.site-menu-lines span:nth-child(1) { top: 0; }
.site-menu-lines span:nth-child(2) { top: 4.25px; }
.site-menu-lines span:nth-child(3) { top: 8.5px; }

.site-menu-lines.is-open span:nth-child(1) {
  transform: translateY(4.25px) rotate(45deg);
}

.site-menu-lines.is-open span:nth-child(2) {
  opacity: 0;
}

.site-menu-lines.is-open span:nth-child(3) {
  transform: translateY(-4.25px) rotate(-45deg);
}

.site-mobile-nav {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 35;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
  padding: 16px clamp(20px, 4vw, 48px) 18px;
  border-bottom: 1px solid var(--ui-line);
  background: var(--ui-bg);
  font-family: var(--ui-font-meta);
  font-size: 12px;
  letter-spacing: 0.04em;
}

.site-mobile-group {
  display: grid;
  gap: 9px;
  align-content: start;
}

.site-mobile-label {
  color: var(--ui-muted);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.site-mobile-group a {
  color: var(--ui-fg);
}

@media (max-width: 900px) {
  .site-extnav {
    display: none;
  }

  .site-menu-toggle {
    display: inline-flex;
  }
}

@media (max-width: 480px) {
  .site-mobile-nav {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-menu-lines span {
    transition: none;
  }
}
</style>
