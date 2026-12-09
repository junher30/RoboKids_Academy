import * as THREE from 'three'
import type { Piece } from '@/api'

type Part = Piece['partes'][number]

// Rueda dentada plana; el eje queda en Y, como en un cilindro.
function gear(radius: number, depth: number, teeth: number) {
  const shape = new THREE.Shape()
  const inner = radius * 0.82
  for (let i = 0; i < teeth * 4; i++) {
    const a = i / (teeth * 4) * Math.PI * 2
    const r = i % 4 < 2 ? radius : inner
    const point = [Math.cos(a) * r, Math.sin(a) * r] as const
    if (i) shape.lineTo(...point)
    else shape.moveTo(...point)
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, radius * 0.16, 0, Math.PI * 2, true))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 })
  geometry.translate(0, 0, -depth / 2)
  geometry.rotateX(Math.PI / 2)
  return geometry
}

export function geometry(part: Part) {
  const [a, b = 1, c = 1] = part.tamano
  if (part.forma === 'cilindro') return new THREE.CylinderGeometry(a, a, b, 40)
  if (part.forma === 'esfera') return new THREE.SphereGeometry(a, 32, 20)
  if (part.forma === 'toro') return new THREE.TorusGeometry(a, b, 16, 40)
  if (part.forma === 'engranaje') return gear(a, b, Math.max(6, Math.round(c)))
  return new THREE.BoxGeometry(a, b, c)
}

/** Color de una parte: un hexadecimal o un nombre de la paleta. */
export function colorOf(part: Part) {
  if (part.color.startsWith('#')) return part.color
  return getComputedStyle(document.documentElement).getPropertyValue('--color-' + part.color).trim() || '#E0E0E0'
}

export function buildPiece(piece: Piece) {
  const group = new THREE.Group()
  const materials: THREE.MeshStandardMaterial[] = []
  for (const part of piece.partes) {
    const material = new THREE.MeshStandardMaterial({ color: colorOf(part), roughness: 0.5 })
    const mesh = new THREE.Mesh(geometry(part), material)
    mesh.position.set(...part.posicion)
    mesh.rotation.set(...part.rotacion.map(THREE.MathUtils.degToRad) as [number, number, number])
    mesh.castShadow = mesh.receiveShadow = true
    materials.push(material)
    group.add(mesh)
  }
  return { group, materials, colors: piece.partes.map(colorOf) }
}

export function dispose(object: THREE.Object3D) {
  object.traverse(child => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose()
      ;[child.material].flat().forEach((m: THREE.Material) => m.dispose())
    }
  })
}

/** Miniaturas de cada pieza, como en la bandeja de formas de un editor 3D. */
export function thumbnails(pieces: Piece[], size = 160) {
  let renderer: THREE.WebGLRenderer
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }) } catch { return {} }
  renderer.setSize(size, size)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa3b5', 2.4))
  const sun = new THREE.DirectionalLight('#ffffff', 1.8)
  sun.position.set(4, 8, 6)
  scene.add(sun)
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  const out: Record<string, string> = {}
  for (const piece of pieces) {
    const { group } = buildPiece(piece)
    const box = new THREE.Box3().setFromObject(group)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    group.position.sub(sphere.center)
    scene.add(group)
    const distance = sphere.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.05
    camera.position.set(1, 0.8, 1.2).normalize().multiplyScalar(distance)
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
    out[piece.id] = renderer.domElement.toDataURL('image/png')
    scene.remove(group)
    dispose(group)
  }
  renderer.dispose()
  return out
}
