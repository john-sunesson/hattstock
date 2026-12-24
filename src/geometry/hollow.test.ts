import { describe, expect, it } from 'vitest'
import { cavity, CEILING_RISE, MIN_WALL, SOCKET_DEPTH } from './hollow'

const cylinder = (r: number, h: number) => [{ a: r, b: r, z: 0 }, { a: r, b: r, z: h }]

describe('cavity', () => {
  it('ger ingen urholkning för tunt eller för tjockt gods', () => {
    expect(cavity(cylinder(80, 100), 100, MIN_WALL - 0.5)).toBeNull()
    expect(cavity(cylinder(80, 100), 100, 95)).toBeNull()
  })

  it('lämnar godset mot sidan och toppen och följer takets lutning däremellan', () => {
    const c = cavity(cylinder(50, 100), 100, 10)!
    expect(c.apex).toBeCloseTo(90, 9)
    const rings = c.rings
    expect(rings[rings.length - 1]).toEqual({ a: 40, b: 40, z: 0 })
    for (let i = 0; i + 1 < rings.length; i++) {
      expect(rings[i].z).toBeGreaterThan(rings[i + 1].z)
      expect(rings[i].a).toBeLessThanOrEqual(Math.min(40, (90 - rings[i].z) / CEILING_RISE) + 1e-9)
    }
  })

  it('ger en rak hylsa för ställ i taket', () => {
    const c = cavity(cylinder(80, 150), 150, 10, 12)!
    const socket = c.rings.filter((r) => r.a === 12 && r.b === 12)
    expect(socket[0].z - socket[socket.length - 1].z).toBeCloseTo(SOCKET_DEPTH, 9)
    expect(socket[0].z).toBeCloseTo(140 - 12 * CEILING_RISE, 9)
  })
})
