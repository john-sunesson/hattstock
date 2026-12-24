import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { bounds, type Mesh } from './geometry/mesh'

const PART_COLORS = [0xc9a06c, 0xb98a58, 0xd6b383, 0xa97c4c]

function toGeometry(mesh: Mesh): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3))
  geo.setIndex(mesh.indices)
  return toCreasedNormals(geo, 0.6)
}

function addLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.5))
  const key = new THREE.DirectionalLight(0xffffff, 2.0)
  key.position.set(-200, -300, 400)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0xffffff, 0.6)
  fill.position.set(300, 200, 150)
  scene.add(fill)
}

function partsGroup(parts: Mesh[]): THREE.Group {
  const group = new THREE.Group()
  parts.forEach((m, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: PART_COLORS[i % PART_COLORS.length], roughness: 0.65, metalness: 0 })
    group.add(new THREE.Mesh(toGeometry(m), mat))
  })
  return group
}

function disposeGroup(group: THREE.Group) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    }
  })
}

function frame(camera: THREE.PerspectiveCamera, parts: Mesh[], target: THREE.Vector3) {
  const b = bounds(parts)
  target.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.size[2] / 2)
  const radius = Math.hypot(...b.size) / 2
  const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * 1.05
  const dir = new THREE.Vector3(0.75, -1, 0.62).normalize()
  camera.position.copy(target).addScaledVector(dir, dist)
  camera.lookAt(target)
}

export class Viewer {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(32, 1, 1, 5000)
  private controls: OrbitControls
  private group: THREE.Group | null = null
  private framed = ''

  constructor(private host: HTMLElement, plateSize: number) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.appendChild(this.renderer.domElement)
    this.camera.up.set(0, 0, 1)
    addLights(this.scene)

    const plateColor = getComputedStyle(document.documentElement).getPropertyValue('--plate').trim() || '#cfc4b2'
    const grid = new THREE.GridHelper(plateSize, 16, plateColor, plateColor)
    grid.rotation.x = Math.PI / 2
    this.scene.add(grid)
    const half = plateSize / 2
    const outline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-half, -half, 0), new THREE.Vector3(half, -half, 0),
        new THREE.Vector3(half, half, 0), new THREE.Vector3(-half, half, 0),
      ]),
      new THREE.LineBasicMaterial({ color: plateColor }),
    )
    this.scene.add(outline)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = Math.PI * 0.95
    this.controls.addEventListener('change', () => this.render())
    new ResizeObserver(() => this.resize()).observe(host)
    this.resize()
    const tick = () => {
      this.controls.update()
      requestAnimationFrame(tick)
    }
    tick()
  }

  /** Visar delarna. Kameran ställs om bara när frameKey ändras (t.ex. vid modellbyte). */
  show(parts: Mesh[], frameKey: string) {
    if (this.group) {
      this.scene.remove(this.group)
      disposeGroup(this.group)
    }
    this.group = partsGroup(parts)
    this.scene.add(this.group)
    if (frameKey !== this.framed) {
      this.framed = frameKey
      frame(this.camera, parts, this.controls.target)
    } else {
      this.controls.target.z = bounds(parts).size[2] / 2
    }
    this.render()
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.render()
  }

  private render() {
    this.renderer.render(this.scene, this.camera)
  }
}

/** Renderar små bilder av flera modeller med en tillfällig renderare. */
export function renderThumbnails(items: Mesh[][], width = 320, height = 240): string[] {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(width, height)
  const camera = new THREE.PerspectiveCamera(30, width / height, 1, 5000)
  camera.up.set(0, 0, 1)
  const urls = items.map((parts) => {
    const scene = new THREE.Scene()
    addLights(scene)
    const group = partsGroup(parts)
    scene.add(group)
    frame(camera, parts, new THREE.Vector3())
    renderer.render(scene, camera)
    const url = renderer.domElement.toDataURL('image/png')
    disposeGroup(group)
    return url
  })
  renderer.dispose()
  renderer.forceContextLoss()
  return urls
}
