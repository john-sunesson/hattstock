import type { Ring } from './mesh'

/** Takets stigning i mm per mm inåt. 1,15 ger ca 41° överhäng, med marginal till de 45° som går att skriva ut utan stöd. */
export const CEILING_RISE = 1.15
/** Tunnare gods än så här räknas som massiv stock. */
export const MIN_WALL = 3
/** Djup på hylsan för ställ i urholkningens tak. Taket sänks lika mycket, så den är grundare än hålet i en massiv stock. */
export const SOCKET_DEPTH = 20

export interface Cavity {
  /** Urholkningens ringar uppifrån och ner; den sista ligger på z = 0. */
  rings: Ring[]
  /** Z för takets spets. */
  apex: number
}

/**
 * Krymper en konvex profil av punkter (radie, z) med `wall` mm, vinkelrätt mot ytan.
 * För en konvex profil är det exakt snittet av kanternas inflyttade halvplan.
 * Undersidan (z = 0) räknas inte som en kant – där är urholkningen öppen.
 */
function inset(profile: [number, number][], wall: number): { limit: (z: number) => number; top: number } {
  const edges: { nr: number; nz: number; d: number }[] = []
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, z0] = profile[i]
    const [r1, z1] = profile[i + 1]
    const len = Math.hypot(r1 - r0, z1 - z0)
    if (len < 1e-9) continue
    const nr = (z1 - z0) / len
    const nz = (r0 - r1) / len
    edges.push({ nr, nz, d: nr * r0 + nz * z0 - wall })
  }
  let top = Infinity
  for (const e of edges) if (e.nz > 1e-9) top = Math.min(top, e.d / e.nz)
  const limit = (z: number) => {
    let r = Infinity
    for (const e of edges) if (e.nr > 1e-9) r = Math.min(r, (e.d - e.nz * z) / e.nr)
    return r
  }
  return { limit, top }
}

/**
 * Urholkning i undersidan av en kullstock med ytterprofilen `outer` (nerifrån och upp, sluten i en spets på `height`).
 * Den lämnar `wall` mm gods (mätt vid ovalens axlar; mellan dem upp till ett par procent mindre) och har ett koniskt tak som inte kräver stöd. Med `socketRadius` får taket
 * en rak hylsa för ett ställ. Ger null när godset är för tunt eller för tjockt för att det ska bli något hål.
 */
export function cavity(outer: Ring[], height: number, wall: number, socketRadius = 0): Cavity | null {
  if (wall < MIN_WALL) return null
  const along = inset([...outer.map((r): [number, number] => [r.a, r.z]), [0, height]], wall)
  const across = inset([...outer.map((r): [number, number] => [r.b, r.z]), [0, height]], wall)
  const apex = Math.min(along.top, across.top)
  if (!(apex >= 10)) return null

  // Hylsan sitter mellan z = bottom och z = top, en bit ner i konen där den har hylsans radie.
  let socket = 0
  let top = apex
  let bottom = apex
  if (socketRadius >= 5) {
    const start = apex - socketRadius * CEILING_RISE
    const depth = Math.min(SOCKET_DEPTH, start - 15)
    if (depth >= 10) {
      socket = socketRadius
      top = start
      bottom = start - depth
    }
  }
  const roof = (z: number) =>
    z > top ? (apex - z) / CEILING_RISE : z >= bottom ? socket : socket + (bottom - z) / CEILING_RISE

  const n = Math.min(64, Math.max(12, Math.round(apex / 3)))
  let levels = Array.from({ length: n }, (_, i) => (apex * i) / n)
  if (socket > 0) levels = [...levels.filter((z) => z === 0 || (Math.abs(z - top) > 0.5 && Math.abs(z - bottom) > 0.5)), top, bottom]
  levels.sort((x, y) => y - x)

  const rings = levels
    .map((z) => ({ a: Math.min(along.limit(z), roof(z)), b: Math.min(across.limit(z), roof(z)), z }))
    .filter((r) => r.z === 0 || Math.min(r.a, r.b) > 0.2)
  if (Math.min(rings[rings.length - 1].a, rings[rings.length - 1].b) < 5) return null
  return { rings, apex }
}
