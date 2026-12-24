import { Given, When, Then } from 'quickpickle'
import { expect } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import { getModel, defaultParams, type HeadSize, type ModelDef } from '../src/geometry/models'
import { bounds, openEdges, signedVolume, type Mesh } from '../src/geometry/mesh'
import { parseStl } from '../src/export/stl'
import { stlFile, threeMfFile } from '../src/export/files'
import { checkFit } from '../src/printers'
import { slicePerimeter } from '../src/geometry/slice'
import { minWall } from '../src/geometry/measure'

interface World {
  model: ModelDef
  head: HeadSize
  params: Record<string, number>
  /** Delarna så som de lästs tillbaka ur den nedladdade filen. */
  downloaded: Mesh[]
  threeMf: string
}

const build = (w: World) => w.model.build(w.head, w.params)

Given('modellen {string} med huvudomkrets {float} cm och ovalförhållande {float}', (w: World, id: string, cm: number, ratio: number) => {
  w.model = getModel(id)
  w.head = { circumference: cm * 10, ratio }
  w.params = defaultParams(w.model)
})

Given('parametern {string} är {float}', (w: World, key: string, value: number) => {
  expect(w.params).toHaveProperty(key)
  w.params[key] = value
})

When('jag laddar ner STL-filen', (w: World) => {
  const file = stlFile(build(w), 'test')
  if (file.name.endsWith('.zip')) {
    w.downloaded = Object.values(unzipSync(file.bytes)).map(parseStl)
  } else {
    w.downloaded = [parseStl(file.bytes)]
  }
})

When('jag laddar ner 3MF-filen', (w: World) => {
  const files = unzipSync(threeMfFile(build(w), 'test').bytes)
  expect(Object.keys(files).sort()).toEqual(['3D/3dmodel.model', '[Content_Types].xml', '_rels/.rels'])
  w.threeMf = strFromU8(files['3D/3dmodel.model'])
})

Then('är ytterkonturens omkrets {int} mm över botten {float} cm inom 0,1 mm', (w: World, z: number, cm: number) => {
  const total = w.downloaded.reduce((s, m) => s + slicePerimeter(m, z, 'outer'), 0)
  expect(Math.abs(total - cm * 10)).toBeLessThan(0.1)
})

Then('är hålets omkrets {int} mm över botten {float} cm inom 0,1 mm', (w: World, z: number, cm: number) => {
  const total = w.downloaded.reduce((s, m) => s + slicePerimeter(m, z, 'inner'), 0)
  expect(Math.abs(total - cm * 10)).toBeLessThan(0.1)
})

Then('är stockens längd {float} gånger bredden', (w: World, ratio: number) => {
  const [x, y] = bounds(w.downloaded).size
  expect(y / x).toBeCloseTo(ratio, 3)
})

Then('är varje del en tät kropp med positiv volym', (w: World) => {
  expect(w.downloaded.length).toBeGreaterThan(0)
  for (const m of w.downloaded) {
    expect(openEdges(m)).toBe(0)
    expect(signedVolume(m)).toBeGreaterThan(1000)
  }
})

Then('varje del står plant på z = 0', (w: World) => {
  for (const m of w.downloaded) {
    expect(bounds([m]).min[2]).toBe(0)
    // Ingen yta får luta nedåt utan att ligga på plattan eller i ställhålets koniska tak.
    const p = m.positions
    for (let t = 0; t < m.indices.length; t += 3) {
      const [a, b, c] = [m.indices[t] * 3, m.indices[t + 1] * 3, m.indices[t + 2] * 3]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      const len = Math.hypot(n[0], n[1], n[2])
      if (len < 1e-9) continue
      const down = -n[2] / len
      const onBed = p[a + 2] === 0 && p[b + 2] === 0 && p[c + 2] === 0
      if (!onBed) expect(down).toBeLessThan(0.72) // högst 45° överhäng
    }
  }
})

Then('får alla delar plats på byggplattan', (w: World) => {
  expect(checkFit(build(w)).fits).toBe(true)
})

Then('får stocken inte plats på byggplattan', (w: World) => {
  expect(checkFit(build(w)).fits).toBe(false)
})

Then('innehåller 3MF-filen {int} objekt med samma antal trianglar som delarna', (w: World, count: number) => {
  const parts = build(w)
  const objects = w.threeMf.split('<object ').slice(1)
  expect(objects.length).toBe(count)
  expect(w.threeMf.match(/<item /g)?.length).toBe(count)
  objects.forEach((xml, i) => {
    expect(xml.match(/<triangle /g)?.length).toBe(parts[i].indices.length / 3)
    expect(xml.match(/<vertex /g)?.length).toBe(parts[i].positions.length / 3)
  })
})

Then('består nedladdningen av {int} delar', (w: World, count: number) => {
  expect(w.downloaded.length).toBe(count)
})

Then('är godset runt urholkningen som tunnast {float} mm med högst 2 % avvikelse', (w: World, wall: number) => {
  for (const m of w.downloaded) {
    // Var sjunde mätpunkt räcker: 7 delar inte antalet segment, så alla vinklar runt ovalen kommer med.
    const thinnest = minWall(m, 7)
    expect(thinnest).toBeGreaterThan(wall * 0.98)
    expect(thinnest).toBeLessThan(wall * 1.02)
  }
})

Then('är volymen högst {int} % av den massiva stockens', (w: World, percent: number) => {
  const volume = (parts: Mesh[]) => parts.reduce((s, m) => s + signedVolume(m), 0)
  const solid = volume(w.model.build(w.head, { ...w.params, wall: 0 }))
  expect((100 * volume(w.downloaded)) / solid).toBeLessThanOrEqual(percent)
})

Then('är volymen densamma som den massiva stockens', (w: World) => {
  const volume = (parts: Mesh[]) => parts.reduce((s, m) => s + signedVolume(m), 0)
  const solid = volume(w.model.build(w.head, { ...w.params, wall: 0 }))
  expect(volume(w.downloaded) / solid).toBeCloseTo(1, 5)
})
