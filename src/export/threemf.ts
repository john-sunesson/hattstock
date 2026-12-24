import { zipSync, strToU8 } from 'fflate'
import { bounds, type Mesh } from '../geometry/mesh'

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`

const num = (v: number) => String(Math.round(v * 1e5) / 1e5)

/** XML-delen av en 3MF: ett objekt per del. Flera delar sprids isär något så att de inte ligger kant i kant. */
export function modelXml(meshes: Mesh[], title: string): string {
  const out: string[] = []
  out.push('<?xml version="1.0" encoding="UTF-8"?>')
  out.push('<model unit="millimeter" xml:lang="sv-SE" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">')
  out.push(` <metadata name="Title">${title.replace(/[<&>]/g, '')}</metadata>`)
  out.push(' <resources>')
  meshes.forEach((m, i) => {
    out.push(`  <object id="${i + 1}" type="model" name="del ${i + 1}">`, '   <mesh>', '    <vertices>')
    for (let k = 0; k < m.positions.length; k += 3) {
      out.push(`     <vertex x="${num(m.positions[k])}" y="${num(m.positions[k + 1])}" z="${num(m.positions[k + 2])}"/>`)
    }
    out.push('    </vertices>', '    <triangles>')
    for (let k = 0; k < m.indices.length; k += 3) {
      out.push(`     <triangle v1="${m.indices[k]}" v2="${m.indices[k + 1]}" v3="${m.indices[k + 2]}"/>`)
    }
    out.push('    </triangles>', '   </mesh>', '  </object>')
  })
  out.push(' </resources>', ' <build>')
  const all = bounds(meshes)
  const cx = (all.min[0] + all.max[0]) / 2
  const cy = (all.min[1] + all.max[1]) / 2
  meshes.forEach((m, i) => {
    let dx = 0
    let dy = 0
    if (meshes.length > 1) {
      const b = bounds([m])
      dx = Math.sign(Math.round((b.min[0] + b.max[0]) / 2 - cx)) * 10
      dy = Math.sign(Math.round((b.min[1] + b.max[1]) / 2 - cy)) * 10
    }
    out.push(`  <item objectid="${i + 1}" transform="1 0 0 0 1 0 0 0 1 ${dx} ${dy} 0"/>`)
  })
  out.push(' </build>', '</model>')
  return out.join('\n')
}

export function to3mf(meshes: Mesh[], title: string): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(RELS),
    '3D/3dmodel.model': strToU8(modelXml(meshes, title)),
  })
}
