import crypto from 'node:crypto'
import path from 'node:path'

import fs from '@magic/fs'

import { format } from '../src/index.js'

const testDir = path.join(process.cwd(), 'test', '.index')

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

export default [
  {
    fn: () =>
      withFixture({ 'test.js': 'const a=1;const b=2;' }, async dir => {
        const result = await format({
          include: dir,
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: false,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format returns array of changed files',
  },
  {
    fn: () =>
      withFixture({ 'test.js': 'const a=1;const b=2;' }, async dir => {
        const result = await format({
          include: dir,
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: true,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format with write returns array of changed files',
  },
  {
    fn: () =>
      withFixture({ 'test.js': 'const a=1;const b=2;' }, async dir => {
        const result = await format({
          include: [dir],
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: false,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format handles array include parameter',
  },
  {
    fn: async () => {
      const result = await format({
        include: 'nonexistent',
        fileTypes: ['js'],
      })
      return Array.isArray(result)
    },
    expect: true,
    info: 'format handles nonexistent directory',
  },
  {
    fn: () =>
      withFixture(
        { 'test.js': 'const a=1;const b=2;', '.gitignore': 'ignored-dir\nignored-file.js' },
        async dir => {
          const result = await format({
            include: dir,
            exclude: 'string-exclude',
            fileTypes: ['js'],
            write: false,
          })
          return Array.isArray(result)
        },
      ),
    expect: true,
    info: 'format handles gitignore with string exclude',
  },
  {
    fn: async () => {
      // Test case where no .gitignore exists and no args.exclude is provided
      const result = await format({
        include: 'nonexistent',
        fileTypes: ['js'],
        exclude: undefined,
      })
      return Array.isArray(result)
    },
    expect: true,
    info: 'format handles no gitignore and no exclude',
  },
  {
    fn: () =>
      withFixture({ 'test.js': 'const a=1;const b=2;' }, async dir => {
        const result = await format({
          include: dir,
          exclude: ['node_modules'],
          fileTypes: ['js'],
          write: false,
        })
        return Array.isArray(result)
      }),
    expect: true,
    info: 'format handles string include parameter',
  },
  {
    fn: async () => {
      const result = await format({
        fileTypes: ['js'],
      })
      return Array.isArray(result)
    },
    expect: true,
    info: 'format uses cwd when include not provided',
  },
]
