export const defaultLocale = 'en'

export function localePrefix(locale: string): string {
  return locale === defaultLocale ? '' : `/${locale}`
}

export function stripLocalePrefix(path: string, locale: string): string {
  const prefix = localePrefix(locale)
  if (!prefix) return path
  if (path === prefix) return '/'
  if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length)
  return path
}

export function isLocalePath(path: string, locale: string): boolean {
  const prefix = localePrefix(locale)
  if (!prefix) return path !== `/${locale}` && !path.startsWith(`/${locale}/`)
  return path === prefix || path.startsWith(`${prefix}/`)
}
