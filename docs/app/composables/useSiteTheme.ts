import { onMounted, ref, watch } from 'vue'

export function useSiteTheme() {
  const dark = ref(false)

  onMounted(() => {
    dark.value = document.documentElement.dataset.theme === 'dark'
  })

  watch(dark, value => {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.theme = value ? 'dark' : 'light'
    document.documentElement.classList.toggle('dark', value)
    localStorage.setItem('unofont-theme', value ? 'dark' : 'light')
  })

  return { dark }
}
