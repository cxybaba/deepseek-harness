/** Declarative preset configuration and YAML validation. */
import type { EntryOptions, JsExpr } from '@deepseek-ai/cordis-plugin-loader'

/** Identity, display fields and child Cordis plugins of one preset. */
export interface PresetDefinition {
  readonly id: string
  readonly name?: string
  readonly description?: string
  readonly order?: number
  readonly plugins: readonly (Omit<EntryOptions, 'id' | 'disabled'> & { id?: string; disabled?: EntryOptions['disabled'] | JsExpr })[]
}

/** Validate a parsed Cordis entry list, including nested groups.
 * @param rows Parsed YAML value.
 * @param at Diagnostic prefix.
 * @returns The first invalid row, or undefined.
 */
export function entryListProblem(rows: unknown, at = ''): string | undefined {
  if (!Array.isArray(rows)) {
    return at === ''
      ? 'the composition must be a top-level list of plugin rows'
      : `group ${at} must hold a list of plugin rows`
  }
  for (const [index, row] of rows.entries()) {
    const label = at === '' ? `row ${String(index + 1)}` : `${at} row ${String(index + 1)}`
    if (typeof row !== 'object' || row === null || Array.isArray(row)) {
      return `${label} is not a plugin row (expected a map with a "name")`
    }
    const { name, group, config } = row as { name?: unknown; group?: unknown; config?: unknown }
    if (typeof name !== 'string' || name === '') {
      return `${label} names no plugin (a "name" string is required)`
    }
    if (group === true) {
      const nested = entryListProblem(config, label)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}

/** Apply deployment flags without changing a declaration or adding plugins.
 * @param definition Validated preset declaration.
 * @param flags Boolean config fields by existing plugin row id.
 * @returns The effective declaration, or the original when no flags apply.
 */
export function withPluginFlags(definition: PresetDefinition, flags?: Record<string, Record<string, boolean>>): PresetDefinition {
  if (!flags) return definition
  const plugins = structuredClone(definition.plugins)
  const pending = new Set(Object.keys(flags))
  const visit = (rows: PresetDefinition['plugins']): void => {
    for (const row of rows) {
      if (row.group) visit(row.config as PresetDefinition['plugins'])
      if (!row.id || !Object.hasOwn(flags, row.id)) continue
      if (!pending.delete(row.id)) throw new Error(`Ambiguous pluginFlags row ${row.id} in preset ${definition.id}`)
      const config: unknown = row.config
      if (row.group || (config !== undefined && (!config || typeof config !== 'object' || Array.isArray(config) || '__jsExpr' in config))) {
        throw new Error(`pluginFlags requires an object config for ${definition.id}/${row.id}`)
      }
      row.config = { ...config, ...flags[row.id] }
    }
  }
  visit(plugins)
  if (pending.size) throw new Error(`Missing pluginFlags rows in preset ${definition.id}: ${[...pending].join(', ')}`)
  return { ...definition, plugins }
}
