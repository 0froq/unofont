export type DocsNavGroupKey = 'start' | 'guide'
export type DocsNavItemKey = 'docsOverview' | 'playground' | 'changelog'

export interface DocsNavItem {
  path: string
  labelKey?: DocsNavItemKey
}

export interface DocsNavGroup {
  labelKey: DocsNavGroupKey
  items: DocsNavItem[]
}

export const docsNavGroups: DocsNavGroup[] = [
  {
    labelKey: 'start',
    items: [
      { path: '/docs', labelKey: 'docsOverview' },
      { path: '/playground', labelKey: 'playground' },
      { path: '/changelog', labelKey: 'changelog' },
    ],
  },
  {
    labelKey: 'guide',
    items: [
      { path: '/guide/configuration' },
      { path: '/guide/rules' },
      { path: '/guide/capabilities' },
      { path: '/guide/web-apps' },
      { path: '/guide/presets' },
      { path: '/guide/vite' },
      { path: '/guide/cli' },
      { path: '/guide/how-it-works' },
      { path: '/guide/limits' },
    ],
  },
]

export const docsNavOrder = docsNavGroups.flatMap(group => group.items)
