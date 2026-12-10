import fs from '@magic/fs'
import log from '@magic/log'

import { format } from 'oxfmt'
import { sharedConfigPath } from '../constants.js'
import { default as sharedConfig } from '../oxfmt.config.js'
import { resolveConfig } from './resolveConfig.js'

/**
 * Formats a source string with oxfmt.
 *
 * This is the oxfmt programmatic `format()` api wrapped with @magic/format's
 * shared config resolution: a user's oxfmt config (or config discovered in the
 * project) is merged over the shared config and passed through. Options given
 * here take precedence over config files.
 *
 * Returns `{ code: string, errors: OxcError[] }`. `code` is the formatted
 * source. `errors` contains any parse/format errors.
 *
 * oxfmt's programmatic api has no config file loader, so a config we cannot
 * read here (e.g. a typescript config) is not applied - it is reported with a
 * warning and the source is formatted with oxfmt's defaults.
 *
 * @param {string} sourceText - source code to format
 * @param {Record<string, any>} [options] - oxfmt format options, plus:
 *   - `fileName?: string` filename used to infer the parser (default 'script.js')
 *   - `config?: string` path to a custom oxfmt config file
 * @returns {Promise<{code: string, errors: unknown[]}>}
 */
export const formatString = async (sourceText, options = {}) => {
  const { fileName = 'script.js', config: configFilePath, ...formatOptions } = options

  const cwd = process.cwd()
  const { file: resolvedConfigFile, temp } = await resolveConfig(
    { ...formatOptions, config: configFilePath },
    cwd,
  )

  try {
    /** @type {Record<string, any>|undefined} */
    let config

    if (temp) {
      config = JSON.parse(await fs.readFile(resolvedConfigFile, 'utf8'))
    } else if (resolvedConfigFile === sharedConfigPath) {
      config = sharedConfig
    } else {
      // resolveConfig only returns a file it could not parse, so the
      // config cannot be applied here - say so instead of failing silently
      log.warn(
        'FORMAT_WARN',
        `config ${resolvedConfigFile} could not be read, formatting with oxfmt defaults`,
      )
    }

    return await format(fileName, sourceText, {
      ...config,
      ...formatOptions,
    })
  } finally {
    if (temp) {
      await fs.unlink(resolvedConfigFile).catch(() => {})
    }
  }
}
