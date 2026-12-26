import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { defineConfig, definePreset, defineRule, resolveConfig, resolvePreset, resolvePresets } from '../packages-engine/core/src/index'
import { buildFont } from '../packages-engine/core/src/node'
import type { Preset, PrefixRule, UserConfig } from '../packages-engine/core/src/types'
import { presetMarkdown } from '../packages-presets/preset-markdown/src/index'

const baseFont = resolve(import.meta.dirname, 'fixtures/JetBrainsMono-Regular.ttf')

describe('open config API', () => {
  it('defines rules and presets as static objects or factories', () => {
    const staticRule = defineRule({
      type: 'word',
      pattern: 'TODO',
      style: { color: '#f97316' },
    })
    expect(staticRule.pattern).toBe('TODO')

    const staticPreset = definePreset({
      name: 'static',
      rules: [staticRule],
    })
    expect(staticPreset.name).toBe('static')

    const factory = definePreset((options: { color?: string } = {}) => ({
      name: 'factory',
      theme: { colors: { custom: options.color ?? '#111111' } },
      rules: [defineRule({ type: 'word', pattern: 'FIXME', style: { color: 'custom' } })],
    }))
    const configured = factory({ color: '#ff0000' })
    expect(configured.theme?.colors?.custom).toBe('#ff0000')
    expect(configured.rules?.[0]).toEqual({ type: 'word', pattern: 'FIXME', style: { color: 'custom' } })
  })

  it('resolves factories, nested presets, enforce order, duplicate names and theme overrides', () => {
    const pre: Preset = {
      name: 'pre',
      enforce: 'pre',
      theme: { colors: { a: '#111111', shared: '#111111' } },
    }
    const child: Preset = {
      name: 'child',
      theme: { colors: { b: '#222222' } },
      rules: [{ type: 'word', pattern: 'CHILD', style: { color: 'b' } }],
    }
    const wrapper: Preset = {
      name: 'wrapper',
      presets: [pre, child],
      theme: { colors: { shared: '#333333' } },
    }
    const post = definePreset(() => ({
      name: 'post',
      enforce: 'post' as const,
      theme: { colors: { c: '#444444' } },
    }))
    const config: UserConfig = {
      base: baseFont,
      presets: [post, wrapper, wrapper, presetMarkdown],
      theme: { colors: { shared: '#999999' } },
    }
    const resolved = resolveConfig(config)
    expect(resolved.presets.map(preset => preset.name)).toEqual(['pre', 'wrapper', 'child', 'markdown', 'post'])
    expect(resolved.theme.colors).toMatchObject({
      a: '#111111',
      b: '#222222',
      c: '#444444',
      shared: '#999999',
    })
    expect(resolved.rules).toEqual([])
    expect(resolvePreset(presetMarkdown).name).toBe('markdown')
    expect(resolvePresets(wrapper).map(preset => preset.name)).toEqual(['wrapper', 'pre', 'child'])
  })

  it('supports defaults and rejects bad or circular presets', () => {
    const resolved = resolveConfig({ presets: [definePreset({ name: 'default' })] }, {
      base: baseFont,
      family: 'Defaults Font',
      rules: [{ type: 'word', pattern: 'DEFAULT', style: { color: '#000000' } }],
    })
    expect(resolved.base).toBe(baseFont)
    expect(resolved.family).toBe('Defaults Font')
    expect(resolved.presets.map(preset => preset.name)).toEqual(['default'])
    expect(resolved.rules).toHaveLength(1)
    expect(() => resolvePreset({} as never)).toThrow(/non-empty name/)
    const loop: Preset = { name: 'loop' }
    loop.presets = [loop]
    expect(() => resolvePresets(loop)).toThrow(/circular preset/)
  })

  it('compiles a font from a user-defined preset and rule', async () => {
    const tone = definePreset((options: { color?: string } = {}) => ({
      name: 'custom-tone',
      rules: [defineRule({ type: 'word', pattern: 'TODO', style: { color: options.color ?? '#000000' } })],
    }))
    const config = defineConfig({
      base: baseFont,
      family: 'Custom Open API Font',
      presets: [tone({ color: '#e11d48' })],
      rules: [defineRule({ type: 'prefix', prefix: 'api_', style: { color: '#2563eb' } })]
    })
    const resolved = resolveConfig(config)
    const res = await buildFont(resolved, { skipWoff2: true })
    expect(res.ruleCount).toBe(2)
    expect(res.plan.palettes[0].some(color => color.r === 0xE1 && color.g === 0x1D && color.b === 0x48)).toBe(true)
    expect(res.plan.palettes[0].some(color => color.r === 0x25 && color.g === 0x63 && color.b === 0xEB)).toBe(true)
    const customRule = resolved.presets[0].rules?.[0]
    expect(customRule?.type).toBe('word')
    const prefixRule = (resolved.rules[0] as PrefixRule)
    expect(prefixRule.prefix).toBe('api_')
  })
})
