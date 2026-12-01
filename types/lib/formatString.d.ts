export function formatString(
  sourceText: string,
  options?: Record<string, any>,
): Promise<{
  code: string
  errors: unknown[]
}>
