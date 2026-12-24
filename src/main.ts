import { MODELS, defaultParams, getModel, type ParamDef } from './geometry/models'
import { bounds, signedVolume, type Mesh } from './geometry/mesh'
import { BUILD_VOLUME, PLATE_MARGIN, PRINTERS, checkFit } from './printers'
import { stlFile, threeMfFile, type ExportFile } from './export/files'
import { Viewer, renderThumbnails } from './viewer'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const HEAD_PARAMS: ParamDef[] = [
  {
    key: 'circumference',
    label: 'Huvudomkrets',
    unit: 'cm',
    min: 48,
    max: 66,
    step: 0.1,
    default: 57,
    help: 'Stockens omkrets där hatten sitter mot huvudet.',
  },
  {
    key: 'ratio',
    label: 'Ovalens form (längd ÷ bredd)',
    unit: '',
    min: 1.05,
    max: 1.4,
    step: 0.01,
    default: 1.23,
    help: 'Rund oval ≈ 1,15 · normal oval ≈ 1,23 · lång oval ≈ 1,32. Det finns ingen fast standard – mät gärna en hatt som passar.',
  },
]

const state = {
  modelId: MODELS[0].id,
  head: { circumference: 57, ratio: 1.23 } as Record<string, number>,
  params: Object.fromEntries(MODELS.map((m) => [m.id, defaultParams(m)])) as Record<string, Record<string, number>>,
}
let parts: Mesh[] = []

const viewer = new Viewer($('viewer'), BUILD_VOLUME[0])
const fmt = (v: number, digits = 0) => v.toLocaleString('sv-SE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const headSize = () => ({ circumference: state.head.circumference * 10, ratio: state.head.ratio })

function control(def: ParamDef, values: Record<string, number>, onChange: () => void): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'control'
  const id = `p-${def.key}`
  const label = document.createElement('label')
  label.htmlFor = id
  label.append(def.label)
  wrap.append(label)

  if (def.options) {
    const select = document.createElement('select')
    select.id = id
    for (const o of def.options) select.add(new Option(o.label, String(o.value)))
    select.value = String(values[def.key])
    select.addEventListener('change', () => {
      values[def.key] = Number(select.value)
      onChange()
    })
    wrap.append(select)
  } else {
    const digits = (String(def.step).split('.')[1] ?? '').length
    const number = document.createElement('input')
    number.type = 'number'
    number.id = id
    const range = document.createElement('input')
    range.type = 'range'
    range.setAttribute('aria-label', def.label)
    for (const el of [number, range]) {
      el.min = String(def.min)
      el.max = String(def.max)
      el.step = String(def.step)
      el.value = values[def.key].toFixed(digits)
    }
    const set = (raw: number, from: HTMLInputElement) => {
      if (!Number.isFinite(raw)) return
      const v = Math.min(def.max, Math.max(def.min, raw))
      values[def.key] = v
      if (from !== number) number.value = v.toFixed(digits)
      if (from !== range) range.value = String(v)
      onChange()
    }
    number.addEventListener('input', () => set(number.valueAsNumber, number))
    number.addEventListener('change', () => (number.value = values[def.key].toFixed(digits)))
    range.addEventListener('input', () => set(range.valueAsNumber, range))
    const value = document.createElement('span')
    value.className = 'value'
    value.append(number, def.unit)
    label.append(value)
    wrap.append(range)
  }
  if (def.help) {
    const small = document.createElement('small')
    small.textContent = def.help
    wrap.append(small)
  }
  return wrap
}

function renderControls() {
  const model = getModel(state.modelId)
  $('model-name').textContent = model.name
  $('model-blurb').textContent = model.blurb
  $('head-controls').replaceChildren(...HEAD_PARAMS.map((d) => control(d, state.head, update)))
  $('shape-controls').replaceChildren(...model.params.map((d) => control(d, state.params[model.id], update)))
  for (const card of document.querySelectorAll<HTMLElement>('.model-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.id === model.id))
  }
}

function baseName(): string {
  const cm = String(state.head.circumference).replace('.', '_')
  return `hattstock-${state.modelId}-${cm}cm`
}

function update() {
  const model = getModel(state.modelId)
  const p = state.params[model.id]
  parts = model.build(headSize(), p)
  viewer.show(parts, `${model.id}/${parts.length}`)

  const size = bounds(parts).size
  const volumeOf = (ms: Mesh[]) => ms.reduce((s, m) => s + signedVolume(m), 0) / 1000
  const volume = volumeOf(parts)
  const solid = p.wall > 0 ? volumeOf(model.build(headSize(), { ...p, wall: 0 })) : volume
  const hollow = solid - volume > 0.5
  const rows: [string, string][] = [
    [model.id === 'bratte' ? 'Hålets omkrets' : 'Omkrets vid hattbandet', `${fmt(state.head.circumference, 1)} cm`],
    ['Längd × bredd × höjd', `${fmt(size[1])} × ${fmt(size[0])} × ${fmt(size[2])} mm`],
    hollow
      ? ['Volym (urgröpt)', `${fmt(volume)} cm³, ${fmt(100 * (1 - volume / solid))} % mindre än massiv`]
      : ['Volym (massiv)', `${fmt(volume)} cm³`],
  ]
  const fit = checkFit(parts)
  if (parts.length > 1) {
    const s = fit.parts[0].size
    rows.push(['Varje del', `${parts.length} st, ca ${fmt(Math.max(s[0], s[1]))} × ${fmt(Math.min(s[0], s[1]))} × ${fmt(s[2])} mm`])
  }
  const summary = $('summary')
  summary.replaceChildren()
  for (const [k, v] of rows) {
    const dt = document.createElement('dt')
    dt.textContent = k
    const dd = document.createElement('dd')
    dd.textContent = v
    summary.append(dt, dd)
  }

  const fitEl = $('fit')
  fitEl.replaceChildren()
  const names = PRINTERS.filter((pr) => checkFit(parts, pr.volume).fits).map((pr) => pr.name.replace('Bambu Lab ', ''))
  if (fit.fits) {
    fitEl.className = 'fit ok'
    fitEl.textContent = `✓ Får plats på ${names.join(' och ')}${parts.length > 1 ? ' (en del i taget eller utlagda på plattan)' : ''}.`
  } else {
    fitEl.className = 'fit bad'
    fitEl.append(`✗ För stor för byggplattan (${BUILD_VOLUME[0]} × ${BUILD_VOLUME[1]} mm, ${PLATE_MARGIN / 2} mm marginal runt om). `)
    const next = model.id === 'bratte' ? [2, 4].find((n) => n > p.parts && checkFit(model.build(headSize(), { ...p, parts: n })).fits) : undefined
    if (next) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'link'
      btn.textContent = `Dela i ${next} delar`
      btn.addEventListener('click', () => {
        p.parts = next
        renderControls()
        update()
      })
      fitEl.append(btn)
    } else {
      fitEl.append('Minska måtten.')
    }
  }
  $<HTMLButtonElement>('dl-stl').disabled = !fit.fits
  $<HTMLButtonElement>('dl-3mf').disabled = !fit.fits
  $('dl-stl').textContent = parts.length > 1 ? 'Ladda ner STL (zip)' : 'Ladda ner STL'
  $('file-note').textContent = `Filnamn: ${baseName()} · mått i millimeter · öppnas direkt i Bambu Studio.`
}

function download(file: ExportFile) {
  const url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: file.mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

$('dl-stl').addEventListener('click', () => download(stlFile(parts, baseName())))
$('dl-3mf').addEventListener('click', () => download(threeMfFile(parts, baseName())))

const thumbs = renderThumbnails(MODELS.map((m) => m.build({ circumference: 570, ratio: 1.23 }, defaultParams(m))))
$('models').replaceChildren(
  ...MODELS.map((m, i) => {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'model-card'
    card.dataset.id = m.id
    const img = document.createElement('img')
    img.src = thumbs[i]
    img.alt = ''
    const name = document.createElement('span')
    name.textContent = m.name
    card.append(img, name)
    card.addEventListener('click', () => {
      state.modelId = m.id
      renderControls()
      update()
    })
    return card
  }),
)

renderControls()
update()

// Används av tester i webbläsaren för att kontrollera exakt det som laddas ner.
Object.assign(window, { hattstock: { state, files: () => ({ stl: stlFile(parts, baseName()), threeMf: threeMfFile(parts, baseName()) }) } })
