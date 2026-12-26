import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'
import { unofont } from '@unofont/vite'
import ligLightPaper from './shiki/lig-light-paper.json'
import ligDarkPaper from './shiki/lig-dark-paper.json'

const rootDir = dirname(fileURLToPath(import.meta.url))

const themeScript = `try{var t=localStorage.getItem('unofont-theme');var dark=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.classList.toggle('dark',dark)}catch(e){}`

export default defineNuxtConfig({
  compatibilityDate: '2026-12-23',
  modules: ['@nuxtjs/i18n', '@nuxt/content'],
  i18n: {
    defaultLocale: 'en',
    baseUrl: 'https://unofont.dev',
    strategy: 'prefix_except_default',
    langDir: 'locales',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'zh', language: 'zh-CN', name: '中文', file: 'zh.json' },
    ],
    detectBrowserLanguage: false,
  },
  content: {
    build: {
      markdown: {
        highlight: {
          theme: {
            default: ligLightPaper,
            dark: ligDarkPaper,
          },
        },
      },
    },
  },
  css: [
    '@froq/ui/tokens.css',
    '@fontsource-variable/geist/index.css',
    '@fontsource-variable/geist-mono/index.css',
    '@fontsource/instrument-serif/400.css',
    '~/assets/css/main.css',
  ],
  build: {
    transpile: ['@froq/ui'],
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'color-scheme', content: 'light dark' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      ],
      script: [
        { tagPosition: 'head', innerHTML: themeScript },
      ],
    },
  },
  devtools: { enabled: false },
  vite: {
    plugins: [
      unofont({ configFile: resolve(rootDir, 'unofont.config.ts') }),
    ],
  },
} as Parameters<typeof defineNuxtConfig>[0])
