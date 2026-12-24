import { describe, expect, it } from 'vitest'
import { loft, openEdges, signedVolume, solveAxes, unitPerimeter, SEGMENTS } from './mesh'

describe('solveAxes', () => {
  it.each([[570, 1.23], [480, 1.05], [660, 1.4]])('ger en månghörning med omkrets %d', (c, ratio) => {
    const { a, b } = solveAxes(c, ratio)
    expect(a / b).toBeCloseTo(ratio, 12)
    expect(b * unitPerimeter(ratio)).toBeCloseTo(c, 9)
  })

  it('närmar sig cirkelns omkrets för ratio 1', () => {
    const { a } = solveAxes(2 * Math.PI * 100, 1)
    expect(a).toBeGreaterThan(100)
    expect(a).toBeLessThan(100.02)
  })
})

describe('loft', () => {
  it('ger en tät cylinder med rätt volym', () => {
    const m = loft([{ a: 50, b: 50, z: 0 }, { a: 50, b: 50, z: 10 }], { poleStart: 0, poleEnd: 10 })
    expect(openEdges(m)).toBe(0)
    const area = 0.5 * SEGMENTS * 2500 * Math.sin((2 * Math.PI) / SEGMENTS)
    expect(signedVolume(m)).toBeCloseTo(area * 10, 6)
  })

  it('delar av en ring summerar till hela ringens volym', () => {
    const rings = [{ a: 50, b: 40, z: 0 }, { a: 50, b: 40, z: 10 }, { a: 80, b: 70, z: 10 }, { a: 80, b: 70, z: 0 }]
    const whole = signedVolume(loft(rings, { loop: true }))
    let sum = 0
    for (let k = 0; k < 4; k++) {
      const part = loft(rings, { loop: true, from: k * 36, count: 36 })
      expect(openEdges(part)).toBe(0)
      sum += signedVolume(part)
    }
    expect(sum).toBeCloseTo(whole, 6)
    expect(whole).toBeGreaterThan(0)
  })
})
