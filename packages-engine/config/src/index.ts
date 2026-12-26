import { dirname, resolve } from 'node:path'
import process from 'node:process'
import type { UserConfig } from '@unofont/core'
import { createConfigLoader } from 'unconfig'

export interface LoadConfigOptions {
  cwd?: string
  configFile?: string
}

export interface LoadedConfig {
  config: UserConfig
  sources: string[]
  dependencies: string[]
  cwd: string
  configDir: string
}

export async function loadConfig(options: LoadConfigOptions = {}): Promise<LoadedConfig> {
  const cwd = options.cwd ?? process.cwd()
  const sources = options.configFile
    ? [{ files: options.configFile, extensions: [] }]
    : [{ files: ['unofont.config'] }]

  const loader = createConfigLoader<UserConfig>({
    sources,
    cwd,
  })
  const result = await loader.load()
  if (!result.config || typeof result.config !== 'object') {
    const where = options.configFile
      ? resolve(cwd, options.configFile)
      : resolve(cwd, 'unofont.config.ts')
    throw new Error(`unofont config not found: ${where}`)
  }
  const sourcesList = result.sources ?? []
  const firstSource = sourcesList[0]
    ?? (options.configFile ? resolve(cwd, options.configFile) : undefined)
  return {
    config: result.config,
    sources: sourcesList,
    dependencies: result.dependencies ?? [],
    cwd,
    configDir: firstSource ? dirname(resolve(cwd, firstSource)) : cwd,
  }
}
