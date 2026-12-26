import { defineConfig } from '@x18n/cli'

export default defineConfig({
  sourceLocale: 'en',
  resources: [
    { pattern: 'i18n/locales/{locale}.{ext}' },
  ],
  presets: ['nuxt-i18n'],
})
