<script setup lang="ts">
import 'virtual:unofont.css'

const { t } = useI18n()
const route = useRoute()
const head = useLocaleHead({ dir: true, lang: true, seo: true })
const siteUrl = 'https://unofont.dev'
const ogImage = `${siteUrl}/og.png`

useHead(() => ({
  htmlAttrs: head.value.htmlAttrs,
  link: head.value.link,
  meta: head.value.meta,
}))

useSeoMeta({
  ogSiteName: 'unofont',
  ogType: 'website',
  ogUrl: () => `${siteUrl}${route.path === '/' ? '/' : route.path}`,
  ogImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: () => t('site.ogImageAlt'),
  twitterCard: 'summary_large_image',
  twitterImage: ogImage,
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
