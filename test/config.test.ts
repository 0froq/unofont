import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfig } from '../packages-engine/config/src/index'
import { resolveConfigs } from '../packages-engine/core/src/index'

describe('config loader', () => {
  it('loads unofont.config.ts and resolves presets', async () => {
    const cwd = resolve(import.meta.dirname, '..')
    const loaded = await loadConfig({ cwd, configFile: 'docs/unofont.config.ts' })
    const configs = resolveConfigs(loaded.config)
    expect(configs).toHaveLength(21)
    expect(configs[0].family).toBe('Unofont Docs')
    expect(configs[0].presets.length).toBe(16)
    const markdown = configs.find(config => config.family === 'Unofont Sample markdown')
    expect(markdown?.presets).toHaveLength(1)
    const logs = configs.find(config => config.family === 'Unofont Sample log-colors')
    expect(logs?.base).toContain('JetBrainsMono-Variable.ttf')
    expect(loaded.configDir).toBe(resolve(cwd, 'docs'))
  })
})
