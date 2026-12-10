import crypto from 'node:crypto'
import path from 'path'

import fs from '@magic/fs'

import { sharedConfigPath } from '../src/constants.js'
import { resolveConfig } from '../src/lib/resolveConfig.js'

const testDir = path.join(process.cwd(), 'test', '.resolveConfig')

/**
 * Creates a uniquely-named subdirectory in the shared temp dir.
 * Each test only ever removes its own directory, so parallel
 * tests never interfere with each other.
 * @param {Record<string, string>} [files]
 * @returns {Promise<string>}
 */
const createTempDir = async files => {
  const unique = crypto.randomBytes(4).toString('hex')
  const dir = path.join(testDir, unique)
  await fs.mkdir(dir, { recursive: true })
  for (const [name, content] of Object.entries(files ?? {})) {
    await fs.writeFile(path.join(dir, name), content)
  }
  return dir
}

/**
 * @typedef {(args?: Record<string, any>, cwd?: string) => Promise<{ file: string, temp: boolean }>} Resolve
 */

/**
 * Runs a test against a fresh fixture dir and always removes it again,
 * including every temp config file resolveConfig wrote for it - even
 * when the test fails.
 * @param {Record<string, string>} files
 * @param {(dir: string, resolve: Resolve) => Promise<any>} fn
 * @returns {Promise<any>}
 */
const withTempDir = async (files, fn) => {
  const dir = await createTempDir(files)
  /** @type {string[]} */
  const tempConfigs = []

  /** @type {Resolve} */
  const resolve = async (args = {}, cwd = process.cwd()) => {
    const result = await resolveConfig(args, cwd)

    if (result.temp) {
      tempConfigs.push(result.file)
    }

    return result
  }

  try {
    return await fn(dir, resolve)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })

    for (const file of tempConfigs) {
      await fs.rm(file, { force: true })
    }
  }
}

/** @type {any[]} */
export default [
  {
    fn: () =>
      withTempDir({}, async (dir, resolve) => {
        const result = await resolve({}, dir)
        return result.file === sharedConfigPath && result.temp === false
      }),
    expect: true,
    info: 'resolveConfig returns the shared config when no user config exists',
  },
  {
    fn: () =>
      withTempDir({ '.oxfmtrc.json': '{"a": 1}' }, async (dir, resolve) => {
        const result = await resolve({}, dir)
        if (result.temp !== true) {
          return false
        }
        const config = JSON.parse(await fs.readFile(result.file, 'utf8'))
        return config.a === 1 && config.semi === false
      }),
    expect: true,
    info: 'resolveConfig merges a .oxfmtrc.json user config over the shared config',
  },
  {
    fn: () =>
      withTempDir({ '.oxfmtrc.jsonc': '// comment\n{"b": 2}' }, async (dir, resolve) => {
        const result = await resolve({}, dir)
        return result.temp === true
      }),
    expect: true,
    info: 'resolveConfig merges a .oxfmtrc.jsonc user config over the shared config',
  },
  {
    fn: () =>
      withTempDir({ 'oxfmt.config.ts': 'export default { c: 3 }' }, async (dir, resolve) => {
        const result = await resolve({}, dir)
        return result.temp === false && result.file === path.join(dir, 'oxfmt.config.ts')
      }),
    expect: true,
    info: 'resolveConfig passes an unparseable .ts user config to oxfmt as-is',
  },
  {
    fn: () =>
      withTempDir(
        { '.oxfmtrc.json': '{"f": 6}', 'other-config.json': '{"g": 7}' },
        async (dir, resolve) => {
          const explicit = path.join(dir, 'other-config.json')
          const result = await resolve({ config: explicit }, dir)
          if (result.temp !== true) {
            return false
          }
          const config = JSON.parse(await fs.readFile(result.file, 'utf8'))
          return config.g === 7 && config.f === undefined
        },
      ),
    expect: true,
    info: 'resolveConfig prefers an explicit --config over the discovered one',
  },
  {
    fn: () =>
      withTempDir({ 'relative.json': '{"h": 8}' }, async (dir, resolve) => {
        const result = await resolve({ config: 'relative.json' }, dir)
        if (result.temp !== true) {
          return false
        }
        const config = JSON.parse(await fs.readFile(result.file, 'utf8'))
        return config.h === 8
      }),
    expect: true,
    info: 'resolveConfig resolves a relative --config against the cwd',
  },
]
