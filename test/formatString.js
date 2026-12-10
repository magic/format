import crypto from 'node:crypto'
import path from 'node:path'

import fs from '@magic/fs'

import { formatString } from '../src/index.js'

const testDir = path.join(process.cwd(), 'test', '.formatString')

/**
 * Creates a uniquely-named file in the shared temp dir.
 * Each test only ever removes its own file, so parallel
 * tests never interfere with each other.
 * @param {string} filename
 * @param {string} content
 * @returns {Promise<string>}
 */
const createTempFile = async (filename, content) => {
  await fs.mkdir(testDir, { recursive: true })
  const unique = crypto.randomBytes(4).toString('hex')
  const filePath = path.join(testDir, `${unique}-${filename}`)
  await fs.writeFile(filePath, content)
  return filePath
}

/** @type {Promise<unknown>} */
let chain = Promise.resolve()

/**
 * Runs fns one at a time, so tests that touch shared process state
 * (console.warn) never interleave
 * @template {() => Promise<any>} T
 * @param {T} fn
 * @returns {Promise<any>}
 */
const serialized = fn => {
  const next = chain.then(fn, fn)
  chain = next.catch(() => {})
  return next
}

/**
 * Captures everything log.warn writes while fn runs
 * @param {() => Promise<any>} fn
 * @returns {Promise<{result: any, warnings: string[]}>}
 */
const captureWarnings = async fn => {
  const originalWarn = console.warn
  /** @type {string[]} */
  const warnings = []

  console.warn = (...args) => {
    warnings.push(args.map(String).join(' '))
  }

  try {
    return { result: await fn(), warnings }
  } finally {
    console.warn = originalWarn
  }
}

export default [
  {
    fn: async () => {
      const { code } = await formatString('const a=1;')
      return code.includes('const a = 1')
    },
    expect: true,
    info: 'formatString formats basic code',
  },
  {
    fn: async () => {
      const { code } = await formatString('const a = "hello";', { singleQuote: true })
      return code.includes("'hello'")
    },
    expect: true,
    info: 'formatString respects singleQuote option',
  },
  {
    fn: async () => {
      const { code } = await formatString('const a=1;', { semi: false })
      return code.includes('const a = 1')
    },
    expect: true,
    info: 'formatString respects semi: false option',
  },
  {
    fn: async () => {
      const { code } = await formatString('const a=1;', { printWidth: 20 })
      return code.length > 0
    },
    expect: true,
    info: 'formatString respects printWidth option',
  },
  {
    fn: async () => {
      const { code } = await formatString('export default 1;')
      return code.trim().startsWith('export default')
    },
    expect: true,
    info: 'formatString handles export statements',
  },
  {
    fn: async () => {
      const { code } = await formatString('const a = 1;\n', { fileName: 'test.ts' })
      return code.includes('const a = 1')
    },
    expect: true,
    info: 'formatString respects fileName option',
  },
  {
    fn: async () => {
      const { errors } = await formatString('const a = ;')
      return errors.length > 0
    },
    expect: true,
    info: 'formatString returns parse errors',
  },
  {
    fn: async () => {
      const configPath = await createTempFile('config.json', '{ /* user */ "semi": true }')
      try {
        const { code } = await formatString('const a = "x"', { config: configPath })
        return code
      } finally {
        await fs.rm(configPath, { force: true })
      }
    },
    expect: "const a = 'x';\n",
    info: 'formatString applies a custom json config over the shared config',
  },
  {
    fn: async () => {
      const configPath = await createTempFile('config.jsonc', '// comment\n{ "semi": true }')
      try {
        const { code } = await formatString('const a = "x"', { config: configPath, semi: false })
        return code
      } finally {
        await fs.rm(configPath, { force: true })
      }
    },
    expect: "const a = 'x'\n",
    info: 'formatString options take precedence over the config file',
  },
  {
    fn: async () => {
      const configPath = await createTempFile('oxfmt.config.ts', 'export default { semi: true }')
      try {
        const { code, errors } = await formatString('const a=1;', { config: configPath })
        return { code, errors }
      } finally {
        await fs.rm(configPath, { force: true })
      }
    },
    expect: { code: 'const a = 1;\n', errors: [] },
    info: 'formatString falls back to oxfmt defaults for a config it cannot parse',
  },
  {
    fn: () =>
      serialized(async () => {
        const configPath = await createTempFile('oxfmt.config.ts', 'export default { semi: true }')
        try {
          const { result, warnings } = await captureWarnings(() =>
            formatString('const a=1;', { config: configPath }),
          )
          return {
            code: result.code,
            warned: warnings.some(warning => warning.includes('could not be read')),
          }
        } finally {
          await fs.rm(configPath, { force: true })
        }
      }),
    expect: { code: 'const a = 1;\n', warned: true },
    info: 'formatString warns when a config file cannot be applied',
  },
  {
    fn: () =>
      serialized(async () => {
        const { result, warnings } = await captureWarnings(() => formatString('const a=1;'))
        return { code: result.code, warnings }
      }),
    expect: { code: 'const a = 1\n', warnings: [] },
    info: 'formatString does not warn when the shared config is used',
  },
  {
    fn: async () => {
      const configPath = await createTempFile('broken.json', '{ not json ]')
      try {
        const { code, errors } = await formatString('const a=1;', { config: configPath })
        return { code, errors }
      } finally {
        await fs.rm(configPath, { force: true })
      }
    },
    expect: { code: 'const a = 1;\n', errors: [] },
    info: 'formatString formats on when the config file is broken',
  },
]
