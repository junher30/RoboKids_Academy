import * as THREE from 'three'
import type { Forma, Pieza } from './modelo'

// Cada forma cabe en un cubo de 1 × 1 × 1 centrado en el origen; la malla se escala con las medidas de la pieza.
function cuna() {
  const perfil = new THREE.Shape([new THREE.Vector2(-0.5, -0.5), new THREE.Vector2(0.5, -0.5), new THREE.Vector2(-0.5, 0.5)])
  const geometria = new THREE.ExtrudeGeometry(perfil, { depth: 1, bevelEnabled: false })
  geometria.translate(0, 0, -0.5)
  return geometria
}

function crear(forma: Forma): THREE.BufferGeometry {
  if (forma === 'cilindro') return new THREE.CylinderGeometry(0.5, 0.5, 1, 48)
  if (forma === 'esfera') return new THREE.SphereGeometry(0.5, 40, 24)
  if (forma === 'cono') return new THREE.ConeGeometry(0.5, 1, 48)
  // Cono de cuatro lados girado: base cuadrada de lado 1.
  if (forma === 'piramide') return new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4)
  if (forma === 'cuna') return cuna()
  // Aro acostado; se estira en Y para que su grosor sea el alto de la pieza.
  if (forma === 'toro') return new THREE.TorusGeometry(0.35, 0.15, 20, 48).rotateX(Math.PI / 2).scale(1, 1 / 0.3, 1)
  return new THREE.BoxGeometry(1, 1, 1)
}

// Las geometrías se comparten entre piezas de la misma forma.
const cache = new Map<Forma, THREE.BufferGeometry>()
export const geometria = (forma: Forma) => cache.get(forma) ?? cache.set(forma, crear(forma)).get(forma)!

export function malla(pieza: Pieza) {
  const material = new THREE.MeshStandardMaterial({ color: pieza.color, roughness: 0.55, metalness: 0.05 })
  const mesh = new THREE.Mesh(geometria(pieza.forma), material)
  aplicar(mesh, pieza)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.userData.id = pieza.id
  return mesh
}

export function aplicar(mesh: THREE.Object3D, pieza: Pieza) {
  mesh.position.set(...pieza.posicion)
  mesh.rotation.set(...pieza.rotacion.map(THREE.MathUtils.degToRad) as [number, number, number])
  mesh.scale.set(...pieza.tamano)
}

/** Lee de una malla, ya en coordenadas del mundo, la posición, el giro y las medidas. */
export function leerMalla(mesh: THREE.Object3D): Pick<Pieza, 'posicion' | 'rotacion' | 'tamano'> {
  const posicion = new THREE.Vector3(), giro = new THREE.Quaternion(), escala = new THREE.Vector3()
  mesh.matrixWorld.decompose(posicion, giro, escala)
  const euler = new THREE.Euler().setFromQuaternion(giro)
  return {
    posicion: posicion.toArray(),
    rotacion: [euler.x, euler.y, euler.z].map(THREE.MathUtils.radToDeg) as Pieza['rotacion'],
    tamano: [Math.abs(escala.x), Math.abs(escala.y), Math.abs(escala.z)],
  }
}

/** Solo libera los materiales: las geometrías son compartidas. */
export function liberar(object: THREE.Object3D) {
  object.traverse(o => { if (o instanceof THREE.Mesh) [o.material].flat().forEach((m: THREE.Material) => m.dispose()) })
}

/** Miniatura de cada forma para la bandeja. */
export function miniaturas(formas: { forma: Forma; color: string; tamano: [number, number, number] }[], size = 112) {
  let renderer: THREE.WebGLRenderer
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }) } catch { return {} }
  renderer.setSize(size, size)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa3b5', 2.4))
  const sol = new THREE.DirectionalLight('#ffffff', 1.8)
  sol.position.set(4, 8, 6)
  scene.add(sol)
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  camera.position.set(1.1, 0.9, 1.3).normalize().multiplyScalar(3.1)
  camera.lookAt(0, 0, 0)
  const out: Partial<Record<Forma, string>> = {}
  for (const { forma, color, tamano } of formas) {
    const mesh = new THREE.Mesh(geometria(forma), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }))
    const mayor = Math.max(...tamano)
    mesh.scale.set(tamano[0] / mayor, tamano[1] / mayor, tamano[2] / mayor)
    scene.add(mesh)
    renderer.render(scene, camera)
    out[forma] = renderer.domElement.toDataURL('image/png')
    scene.remove(mesh)
    mesh.material.dispose()
  }
  renderer.dispose()
  return out
}
