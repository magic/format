import crypto from 'node:crypto'
import path from 'node:path'

import fs from '@magic/fs'

import { format } from '../src/index.js'

const testDir = path.join(process.cwd(), 'test', '.indexError')

/**
 * Runs a test against a fresh fixture dir - unique per test, so parallel
 * tests never remove each other's files - and always removes it again,
 * even when the test fails.
 * @param {Record<string, string>} files
 * @param {(dir: string) => Promise<any>} fn
 * @returns {Promise<any>}
 */
const withFixture = async (files, fn) => {
  const unique = crypto.randomBytes(4).toString('hex')
  const dir = path.join(testDir, unique)

  await fs.mkdir(dir, { recursive: true })

  for (const [name, content] of Object.entries(files)) {
    await fs.writeFile(path.join(dir, name), content)
  }

  try {
    return await fn(dir)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
}

// a file oxfmt cannot parse
const invalid = { 'invalid.js': `const a = ${String.fromCharCode(123)}` }

export default [
  {
    fn: () =>
      withFixture(invalid, async dir => {
        const result = await format({
          include: dir,
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: false,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format handles parse error gracefully',
  },
  {
    fn: () =>
      withFixture(invalid, async dir => {
        const result = await format({
          include: dir,
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: true,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format with write handles parse error',
  },
  {
    fn: async () => {
      const result = await format({
        include: path.join(testDir, 'never-created'),
        fileTypes: ['js'],
      })
      return Array.isArray(result)
    },
    expect: true,
    info: 'format handles non-existent directory without error',
  },
]
