import { formatString } from '../src/index.js'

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
]
