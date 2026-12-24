import type { Mesh } from '../geometry/mesh'

/** Binär STL av ett eller flera nät (slås ihop i samma fil). */
export function toStl(meshes: Mesh[]): Uint8Array {
  const triCount = meshes.reduce((s, m) => s + m.indices.length / 3, 0)
  const buf = new ArrayBuffer(84 + triCount * 50)
  const view = new DataView(buf)
  const header = 'Hattstock - parametrisk modell, enhet mm'
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i))
  view.setUint32(80, triCount, true)
  let o = 84
  for (const m of meshes) {
    const p = m.positions
    for (let t = 0; t < m.indices.length; t += 3) {
      const a = m.indices[t] * 3
      const b = m.indices[t + 1] * 3
      const c = m.indices[t + 2] * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const len = Math.hypot(nx, ny, nz) || 1
      nx /= len; ny /= len; nz /= len
      for (const v of [nx, ny, nz]) { view.setFloat32(o, v, true); o += 4 }
      for (const i of [a, b, c]) {
        for (let k = 0; k < 3; k++) { view.setFloat32(o, p[i + k], true); o += 4 }
      }
      view.setUint16(o, 0, true); o += 2
    }
  }
  return new Uint8Array(buf)
}

/** Läser en binär STL tillbaka till ett nät med sammanslagna hörn. */
export function parseStl(bytes: Uint8Array): Mesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const triCount = view.getUint32(80, true)
  if (bytes.byteLength !== 84 + triCount * 50) throw new Error('Ogiltig STL-längd')
  const positions: number[] = []
  const indices: number[] = []
  const lookup = new Map<string, number>()
  let o = 84
  for (let t = 0; t < triCount; t++) {
    o += 12
    for (let k = 0; k < 3; k++) {
      const x = view.getFloat32(o, true), y = view.getFloat32(o + 4, true), z = view.getFloat32(o + 8, true)
      o += 12
      const key = `${x},${y},${z}`
      let idx = lookup.get(key)
      if (idx === undefined) {
        idx = positions.length / 3
        positions.push(x, y, z)
        lookup.set(key, idx)
      }
      indices.push(idx)
    }
    o += 2
  }
  return { positions, indices }
}
