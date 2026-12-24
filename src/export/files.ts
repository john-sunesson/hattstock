import { zipSync } from 'fflate'
import type { Mesh } from '../geometry/mesh'
import { toStl } from './stl'
import { to3mf } from './threemf'

export interface ExportFile {
  name: string
  mime: string
  bytes: Uint8Array
}

/** STL: en fil för en hel stock, annars en zip med en STL per del. */
export function stlFile(parts: Mesh[], baseName: string): ExportFile {
  if (parts.length === 1) return { name: `${baseName}.stl`, mime: 'model/stl', bytes: toStl(parts) }
  const entries: Record<string, Uint8Array> = {}
  parts.forEach((m, i) => (entries[`${baseName}-del${i + 1}.stl`] = toStl([m])))
  return { name: `${baseName}-stl.zip`, mime: 'application/zip', bytes: zipSync(entries) }
}

export function threeMfFile(parts: Mesh[], baseName: string): ExportFile {
  return { name: `${baseName}.3mf`, mime: 'model/3mf', bytes: to3mf(parts, baseName) }
}
