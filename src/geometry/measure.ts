import type { Mesh } from './mesh'

type Vec = [number, number, number]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Kortaste avståndet från punkten p till triangeln abc. */
export function pointTriangleDistance(p: Vec, a: Vec, b: Vec, c: Vec): number {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a)
  const d1 = dot(ab, ap), d2 = dot(ac, ap)
  let s: number, t: number
  if (d1 <= 0 && d2 <= 0) { s = 0; t = 0 }
  else {
    const bp = sub(p, b)
    const d3 = dot(ab, bp), d4 = dot(ac, bp)
    if (d3 >= 0 && d4 <= d3) { s = 1; t = 0 }
    else {
      const cp = sub(p, c)
      const d5 = dot(ab, cp), d6 = dot(ac, cp)
      const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4
      if (d6 >= 0 && d5 <= d6) { s = 0; t = 1 }
      else if (vc <= 0 && d1 >= 0 && d3 <= 0) { s = d1 / (d1 - d3); t = 0 }
      else if (vb <= 0 && d2 >= 0 && d6 <= 0) { s = 0; t = d2 / (d2 - d6) }
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t = (d4 - d3) / (d4 - d3 + (d5 - d6)); s = 1 - t }
      else { const k = 1 / (va + vb + vc); s = vb * k; t = vc * k }
    }
  }
  return Math.hypot(ap[0] - s * ab[0] - t * ac[0], ap[1] - s * ab[1] - t * ac[1], ap[2] - s * ab[2] - t * ac[2])
}

/**
 * Minsta godstjocklek mellan en urholkning i undersidan och stockens utsida, mätt i nätet.
 * Ytor som vetter in mot mittaxeln eller nedåt hör till urholkningen; ytor på z = 0 räknas inte.
 * `stride` glesar ut mätpunkterna. Ger Infinity om nätet saknar urholkning.
 */
export function minWall(mesh: Mesh, stride = 1): number {
  const p = mesh.positions
  const at = (i: number): Vec => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]
  const inner = new Set<number>()
  const outer: [Vec, Vec, Vec][] = []
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const ids = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]]
    const [a, b, c] = ids.map(at)
    if (a[2] === 0 && b[2] === 0 && c[2] === 0) continue
    const u = sub(b, a), v = sub(c, a)
    const n: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const len = Math.hypot(...n)
    if (len < 1e-12) continue
    const radial = (n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1])) / len
    if (radial < -1e-6 || n[2] / len < -1e-6) ids.forEach((i) => inner.add(i))
    else outer.push([a, b, c])
  }
  let min = Infinity
  let k = 0
  for (const i of inner) {
    if (k++ % stride) continue
    const q = at(i)
    if (q[2] === 0) continue
    for (const [a, b, c] of outer) {
      const d = pointTriangleDistance(q, a, b, c)
      if (d < min) min = d
    }
  }
  return min
}
