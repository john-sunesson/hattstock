import { bounds, type Mesh } from './geometry/mesh'

export interface Printer {
  name: string
  /** Byggvolym x, y, z i mm. */
  volume: [number, number, number]
}

/** X2D avser huvudmunstycket; med båda munstyckena krymper X till 235,5 mm. */
export const PRINTERS: Printer[] = [
  { name: 'Bambu Lab P1S', volume: [256, 256, 256] },
  { name: 'Bambu Lab X2D', volume: [256, 256, 260] },
]

/** Den minsta volymen – det som får plats här får plats på båda skrivarna. */
export const BUILD_VOLUME: [number, number, number] = [256, 256, 256]

/** Marginal mot plattans kant, totalt per riktning. */
export const PLATE_MARGIN = 4

export interface FitResult {
  fits: boolean
  /** Storlek per del, x, y, z i mm. */
  parts: { size: [number, number, number]; fits: boolean }[]
}

export function checkFit(parts: Mesh[], volume = BUILD_VOLUME): FitResult {
  const res = parts.map((m) => {
    const size = bounds([m]).size
    const [x, y, z] = size
    const [vx, vy] = [volume[0] - PLATE_MARGIN, volume[1] - PLATE_MARGIN]
    const flat = (x <= vx && y <= vy) || (y <= vx && x <= vy)
    return { size, fits: flat && z <= volume[2] }
  })
  return { fits: res.every((r) => r.fits), parts: res }
}
