import type { Mesh } from './mesh'

/**
 * Längden på nätets snitt med planet z, uppdelat efter om ytan vetter
 * ut från mittaxeln ('outer') eller in mot den ('inner', t.ex. ett hål).
 * Plana snittytor genom axeln räknas inte.
 */
export function slicePerimeter(mesh: Mesh, z: number, side: 'outer' | 'inner'): number {
  const p = mesh.positions
  let total = 0
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const v = [0, 1, 2].map((k) => {
      const i = mesh.indices[t + k] * 3
      return [p[i], p[i + 1], p[i + 2]]
    })
    const pts: number[][] = []
    for (let k = 0; k < 3; k++) {
      const a = v[k]
      const b = v[(k + 1) % 3]
      if (a[2] < z !== b[2] < z) {
        const f = (z - a[2]) / (b[2] - a[2])
        pts.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])])
      }
    }
    if (pts.length !== 2) continue
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2]
    const wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2]
    const nx = uy * wz - uz * wy
    const ny = uz * wx - ux * wz
    const nl = Math.hypot(nx, ny) || 1
    const mx = (pts[0][0] + pts[1][0]) / 2
    const my = (pts[0][1] + pts[1][1]) / 2
    const ml = Math.hypot(mx, my) || 1
    const radial = (nx * mx + ny * my) / (nl * ml)
    if (Math.abs(radial) < 0.5) continue
    if (radial > 0 === (side === 'outer')) total += Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1])
  }
  return total
}
