import { execSync } from 'node:child_process'
import crypto from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import fs from '@magic/fs'

// the system temp dir has no gitignore
const testDir = os.tmpdir()
const srcIndex = pathToFileURL(path.join(process.cwd(), 'src', 'index.js')).href
const testFileContent = 'const a=1;const b=2;'

/**
 * Runs a test against a fresh fixture dir - unique per test, so parallel
 * tests never remove each other's files - and always removes it again,
 * even when the test fails.
 * @param {(dir: string) => Promise<any>} fn
 * @returns {Promise<any>}
 */
const withFixture = async fn => {
  const unique = crypto.randomBytes(4).toString('hex')
  const dir = path.join(testDir, `.magic-format-test-no-gitignore-${unique}`)
  const testFile = path.join(dir, 'test.js')

  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(testFile, testFileContent)

  try {
    return await fn(dir)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
}

/**
 * @param {string} dir
 * @param {Record<string, unknown>} [args]
 */
const runFormatInDir = (dir, args = {}) => {
  try {
    const argsStr = Object.entries(args)
      .map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`)
      .join(',\n')

    const code = `
import { format } from '${srcIndex}';
const result = await format({
  include: '${dir}',
  fileTypes: ['js'],
${argsStr}
});
console.log(JSON.stringify({ isArray: Array.isArray(result) }));
`.trim()

    const result = execSync(
      `cd "${dir}" && node --input-type=module -e "${code.replace(/"/g, '\\"')}"`,
      {
        encoding: 'utf8',
        timeout: 10000,
      },
    )

    const parsed = JSON.parse(result.trim())
    return parsed.isArray
  } catch {
    return false
  }
}

export default [
  {
    fn: () => withFixture(dir => runFormatInDir(dir)),
    expect: true,
    info: 'format uses default exclude when no gitignore exists',
  },
  {
    fn: () => withFixture(dir => runFormatInDir(dir, { exclude: ['custom-exclude'] })),
    expect: true,
    info: 'format merges exclude with default when no gitignore',
  },
]
