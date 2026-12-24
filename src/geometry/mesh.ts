/** Triangelnät i millimeter. Z är uppåt, modellen står på z = 0. */
export interface Mesh {
  /** x, y, z för varje hörn. */
  positions: number[]
  /** Tre hörnindex per triangel, moturs sett utifrån. */
  indices: number[]
}

/** En oval ring i ett vågrätt plan: halvaxel a längs Y (längd), b längs X (bredd). */
export interface Ring {
  a: number
  b: number
  z: number
}

/** Antal segment runt ovalen. Delbart med 4 så att snitten för delning går genom hörn. */
export const SEGMENTS = 144

/** Omkretsen hos den månghörning som faktiskt exporteras, för b = 1 och a = ratio. */
export function unitPerimeter(ratio: number, segments = SEGMENTS): number {
  let sum = 0
  for (let j = 0; j < segments; j++) {
    const t0 = (2 * Math.PI * j) / segments
    const t1 = (2 * Math.PI * (j + 1)) / segments
    sum += Math.hypot(Math.cos(t1) - Math.cos(t0), ratio * (Math.sin(t1) - Math.sin(t0)))
  }
  return sum
}

/**
 * Halvaxlar för en oval med given omkrets (mm) och förhållande längd/bredd.
 * Månghörningens omkrets är linjär i skalan, så lösningen är exakt.
 */
export function solveAxes(circumference: number, ratio: number, segments = SEGMENTS): { a: number; b: number } {
  const b = circumference / unitPerimeter(ratio, segments)
  return { a: b * ratio, b }
}

export interface LoftOptions {
  /** Z för en spets som sluter ytan före första ringen. */
  poleStart?: number
  /** Z för en spets som sluter ytan efter sista ringen. */
  poleEnd?: number
  /** Sista ringen kopplas till första (ringformad kropp). */
  loop?: boolean
  /** Första segment och antal segment för en del av varvet. Kräver loop; ändarna täcks. */
  from?: number
  count?: number
  segments?: number
}

/**
 * Bygger ett slutet nät genom att svepa en profil av ovala ringar runt Z-axeln.
 * Profilen måste vara konvex om bara en del av varvet sveps (ändlocken är solfjädrar).
 */
export function loft(rings: Ring[], opts: LoftOptions = {}): Mesh {
  const n = opts.segments ?? SEGMENTS
  const from = opts.from ?? 0
  const count = opts.count ?? n
  const full = count === n
  if (!full && !opts.loop) throw new Error('Delsvep kräver en sluten profil')
  const cols = full ? n : count + 1
  const positions: number[] = []
  const indices: number[] = []

  for (const ring of rings) {
    for (let c = 0; c < cols; c++) {
      const t = (2 * Math.PI * (from + c)) / n
      positions.push(ring.b * Math.cos(t), ring.a * Math.sin(t), ring.z)
    }
  }
  const at = (i: number, c: number) => i * cols + (full ? c % cols : c)

  const bands = opts.loop ? rings.length : rings.length - 1
  for (let i = 0; i < bands; i++) {
    const k = (i + 1) % rings.length
    for (let c = 0; c < count; c++) {
      const v00 = at(i, c)
      const v01 = at(i, c + 1)
      const v10 = at(k, c)
      const v11 = at(k, c + 1)
      indices.push(v00, v01, v11, v00, v11, v10)
    }
  }

  if (opts.poleStart !== undefined) {
    const p = positions.length / 3
    positions.push(0, 0, opts.poleStart)
    for (let c = 0; c < count; c++) indices.push(p, at(0, c + 1), at(0, c))
  }
  if (opts.poleEnd !== undefined) {
    const p = positions.length / 3
    const last = rings.length - 1
    positions.push(0, 0, opts.poleEnd)
    for (let c = 0; c < count; c++) indices.push(p, at(last, c), at(last, c + 1))
  }
  if (!full) {
    for (let i = 1; i < rings.length - 1; i++) {
      indices.push(at(0, 0), at(i, 0), at(i + 1, 0))
      indices.push(at(0, count), at(i + 1, count), at(i, count))
    }
  }

  const mesh = { positions, indices }
  if (signedVolume(mesh) < 0) {
    for (let t = 0; t < indices.length; t += 3) {
      const tmp = indices[t + 1]
      indices[t + 1] = indices[t + 2]
      indices[t + 2] = tmp
    }
  }
  return mesh
}

/** Volym i mm³; positiv när trianglarna är vända utåt. */
export function signedVolume(mesh: Mesh): number {
  const p = mesh.positions
  let v = 0
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t] * 3
    const b = mesh.indices[t + 1] * 3
    const c = mesh.indices[t + 2] * 3
    v +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
      p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])
  }
  return v / 6
}

export interface Bounds {
  min: [number, number, number]
  max: [number, number, number]
  size: [number, number, number]
}

export function bounds(meshes: Mesh[]): Bounds {
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const m of meshes) {
    for (let i = 0; i < m.positions.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = m.positions[i + k]
        if (v < min[k]) min[k] = v
        if (v > max[k]) max[k] = v
      }
    }
  }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
}

/** Antal kanter som inte delas av exakt två trianglar med motsatt riktning. 0 = tätt nät. */
export function openEdges(mesh: Mesh): number {
  const seen = new Map<string, number>()
  for (let t = 0; t < mesh.indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = mesh.indices[t + k]
      const b = mesh.indices[t + ((k + 1) % 3)]
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      seen.set(key, (seen.get(key) ?? 0) + (a < b ? 1 : 1000))
    }
  }
  let bad = 0
  for (const v of seen.values()) if (v !== 1001) bad++
  return bad
}
