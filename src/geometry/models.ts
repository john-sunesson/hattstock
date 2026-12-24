import { loft, solveAxes, SEGMENTS, type Mesh, type Ring } from './mesh'
import { cavity } from './hollow'
import { checkFit } from '../printers'

export interface ParamDef {
  key: string
  label: string
  unit: string
  min: number
  max: number
  step: number
  default: number
  help?: string
  /** Fasta val i stället för reglage. */
  options?: { value: number; label: string }[]
}

export interface HeadSize {
  /** Huvudomkrets i mm – stockens omkrets vid hattbandet. */
  circumference: number
  /** Längd delat med bredd på ovalen. */
  ratio: number
}

export interface ModelDef {
  id: string
  name: string
  blurb: string
  params: ParamDef[]
  /** En eller flera delar, alla i samma koordinatsystem (hopsatt läge). */
  build(head: HeadSize, p: Record<string, number>): Mesh[]
}

const STAND_DEPTH = 40
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const standParam: ParamDef = {
  key: 'stand',
  label: 'Hål för ställ',
  unit: 'mm',
  min: 0,
  max: 40,
  step: 1,
  default: 0,
  help: 'Diameter på ett hål mitt i undersidan. Under 10 mm = inget hål. I en urgröpt stock blir det en hylsa i urholkningens tak.',
}

const wallParam: ParamDef = {
  key: 'wall',
  label: 'Urgröpt botten',
  unit: 'mm',
  min: 0,
  max: 30,
  step: 1,
  default: 0,
  help: 'Godstjocklek runt en urholkning i undersidan. Taket är koniskt och kräver inget stöd. Under 3 mm = massiv stock.',
}

/**
 * Sluter en kullstock nedtill. `outer` är ytterprofilen nerifrån och upp, med första ringen på z = 0.
 * Urgröpt: en urholkning med koniskt tak, och ställets hål blir en grundare hylsa i taket.
 * Annars plan botten, eventuellt med ett hål med konisk topp. Inget av det kräver stöd.
 */
function crown(outer: Ring[], height: number, standDiameter: number, wall: number): Mesh[] {
  const r = standDiameter / 2
  const hollow = cavity(outer, height, wall, r)
  if (hollow) return [loft([...hollow.rings, ...outer], { poleStart: hollow.apex, poleEnd: height })]
  if (r < 5) return [loft(outer, { poleStart: 0, poleEnd: height })]
  const depth = Math.min(STAND_DEPTH, height - r - 15)
  const hole: Ring[] = [
    { a: r, b: r, z: depth },
    { a: r, b: r, z: 0 },
  ]
  return [loft([...hole, ...outer], { poleStart: depth + r, poleEnd: height })]
}

/** Kulle med rak sida nedtill och en kupol (superellips med exponent n) upptill. */
function domeCrown(head: HeadSize, height: number, straight: number, n: number, stand: number, wall: number): Mesh[] {
  const { a, b } = solveAxes(head.circumference, head.ratio)
  const hs = clamp(straight, 10, height - 20)
  const rings: Ring[] = [{ a, b, z: 0 }]
  const steps = 36
  for (let i = 0; i < steps; i++) {
    const phi = (i / steps) * (Math.PI / 2)
    const c = Math.pow(Math.cos(phi), 2 / n)
    const s = Math.pow(Math.sin(phi), 2 / n)
    rings.push({ a: a * c, b: b * c, z: hs + (height - hs) * s })
  }
  return crown(rings, height, stand, wall)
}

function flatCrown(head: HeadSize, height: number, radius: number, stand: number, wall: number): Mesh[] {
  const { a, b } = solveAxes(head.circumference, head.ratio)
  const r = clamp(radius, 1, Math.min(height - 10, b - 25))
  const rings: Ring[] = [{ a, b, z: 0 }]
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const phi = (i / steps) * (Math.PI / 2)
    const inset = r * (1 - Math.cos(phi))
    rings.push({ a: a - inset, b: b - inset, z: height - r + r * Math.sin(phi) })
  }
  return crown(rings, height, stand, wall)
}

/** Platt brättestock: oval ring vars hål har huvudets omkrets. Kan delas för att få plats på plattan. */
function brimBlock(head: HeadSize, width: number, thickness: number, edge: number, parts: number): Mesh[] {
  const { a, b } = solveAxes(head.circumference, head.ratio)
  const r = clamp(edge, 0.5, Math.min(thickness - 1, width - 5))
  const rings: Ring[] = [
    { a, b, z: 0 },
    { a, b, z: thickness },
  ]
  const steps = 10
  for (let i = 0; i <= steps; i++) {
    const phi = (i / steps) * (Math.PI / 2)
    const d = width - r + r * Math.sin(phi)
    rings.push({ a: a + d, b: b + d, z: thickness - r + r * Math.cos(phi) })
  }
  rings.push({ a: a + width, b: b + width, z: 0 })

  // Med två delar går snittet tvärs över längden, så att varje halva blir så kort som möjligt.
  const split = (n: number) =>
    n === 1
      ? [loft(rings, { loop: true })]
      : Array.from({ length: n }, (_, k) => loft(rings, { loop: true, from: (k * SEGMENTS) / n, count: SEGMENTS / n }))
  if (parts === 1 || parts === 2 || parts === 4) return split(parts)
  // Automatiskt: minsta antal delar som får plats på byggplattan.
  for (const n of [1, 2]) {
    const candidate = split(n)
    if (checkFit(candidate).fits) return candidate
  }
  return split(4)
}

export const MODELS: ModelDef[] = [
  {
    id: 'rund',
    name: 'Rund kulle',
    blurb: 'Klassisk kupolformad kullstock för filthattar, plommonstop och mössor.',
    params: [
      { key: 'height', label: 'Höjd', unit: 'mm', min: 70, max: 200, step: 1, default: 130 },
      { key: 'straight', label: 'Rak sida nedtill', unit: 'mm', min: 10, max: 120, step: 1, default: 50, help: 'Höjden innan kupolen börjar runda av.' },
      standParam,
      wallParam,
    ],
    build: (head, p) => domeCrown(head, p.height, p.straight, 2, p.stand, p.wall),
  },
  {
    id: 'platt',
    name: 'Platt kulle',
    blurb: 'Rak kulle med plan topp och rundad kant – för pillerburk, boater och cylinder.',
    params: [
      { key: 'height', label: 'Höjd', unit: 'mm', min: 40, max: 200, step: 1, default: 100 },
      { key: 'radius', label: 'Kantradie', unit: 'mm', min: 1, max: 45, step: 1, default: 20 },
      standParam,
      wallParam,
    ],
    build: (head, p) => flatCrown(head, p.height, p.radius, p.stand, p.wall),
  },
  {
    id: 'cloche',
    name: 'Cloche',
    blurb: 'Djup, fyllig kulle som går långt ner över huvudet – för klockhattar.',
    params: [
      { key: 'height', label: 'Höjd', unit: 'mm', min: 110, max: 230, step: 1, default: 170 },
      { key: 'straight', label: 'Rak sida nedtill', unit: 'mm', min: 10, max: 120, step: 1, default: 40 },
      { key: 'fullness', label: 'Fyllighet', unit: '', min: 2, max: 4, step: 0.1, default: 2.8, help: '2 = rund kupol, högre = fyrkantigare skuldra.' },
      standParam,
      wallParam,
    ],
    build: (head, p) => domeCrown(head, p.height, p.straight, p.fullness, p.stand, p.wall),
  },
  {
    id: 'bratte',
    name: 'Brättestock',
    blurb: 'Platt oval ring att forma brättet på. Hålet har samma omkrets som huvudet.',
    params: [
      { key: 'width', label: 'Brättets bredd', unit: 'mm', min: 20, max: 130, step: 1, default: 40 },
      { key: 'thickness', label: 'Tjocklek', unit: 'mm', min: 10, max: 50, step: 1, default: 20 },
      { key: 'edge', label: 'Kantradie', unit: 'mm', min: 1, max: 40, step: 1, default: 8 },
      {
        key: 'parts',
        label: 'Delning',
        unit: '',
        min: 0,
        max: 4,
        step: 1,
        default: 0,
        help: 'Automatiskt väljer minsta antal delar som får plats på byggplattan. Delarna limmas ihop.',
        options: [
          { value: 0, label: 'Automatiskt' },
          { value: 1, label: 'Hel' },
          { value: 2, label: '2 halvor' },
          { value: 4, label: '4 delar' },
        ],
      },
    ],
    build: (head, p) => brimBlock(head, p.width, p.thickness, p.edge, p.parts),
  },
]

export function defaultParams(model: ModelDef): Record<string, number> {
  return Object.fromEntries(model.params.map((d) => [d.key, d.default]))
}

export function getModel(id: string): ModelDef {
  const m = MODELS.find((x) => x.id === id)
  if (!m) throw new Error(`Okänd modell: ${id}`)
  return m
}
