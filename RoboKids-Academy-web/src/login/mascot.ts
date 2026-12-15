import * as THREE from 'three'
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js'

// R del logo: marco exterior y cuerpo, con su línea interior calada.
const outline = [[705, 113], [1105, 113], [1173, 187], [1173, 305], [1096, 373], [1040, 373], [1028, 360], [1090, 360], [1154, 298], [1154, 193], [1095, 142], [734, 142]]
const bodyPoints = [[727, 156], [1090, 156], [1141, 212], [1141, 300], [1093, 348], [995, 348], [1134, 494], [1103, 524], [963, 524], [830, 387], [830, 268], [1057, 268], [1075, 250], [1075, 206], [1060, 189], [835, 189], [817, 207], [817, 296], [727, 296]]
const groove = [[857, 290], [1019, 290], [1003, 306], [880, 306], [880, 365], [1012, 496], [1088, 496], [1096, 505], [1000, 505], [857, 381]]
function letterShapes() {
  const points = (list: number[][]) => list.map(([x, y]) => new THREE.Vector2((x - 939) * 0.0026, (318 - y) * 0.0026))
  const body = new THREE.Shape(points(bodyPoints))
  body.holes.push(new THREE.Path(points(groove)))
  return [new THREE.Shape(points(outline)), body]
}

// Radio del torso a cada altura: cilindro arriba y cuenco abajo.
const torsoRadius = (y: number) => y >= 2.5 ? 1.5 : 0.6 + 0.9 * Math.sqrt(Math.max(0, 1 - ((2.5 - y) / 1.02) ** 2))
const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 72)
const range = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + (to - from) * i / steps)

// Superficie curvada sobre el torso. `lift` es cuánto sobresale.
function torsoPatch(angle: number, width: number, top: number, bottom: number, corner: number, lift: number) {
  const geometry = new THREE.PlaneGeometry(2, 1, 40, 48)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = bottom + (p.getY(i) + 0.5) * (top - bottom)
    const d = Math.min(corner, y - bottom)
    // Esquinas inferiores redondeadas.
    const half = width / 2 - corner + Math.sqrt(Math.max(0, corner ** 2 - (corner - d) ** 2))
    const r = torsoRadius(y) + lift
    const a = angle + p.getX(i) * half / 1.5
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r)
  }
  geometry.computeVertexNormals()
  return geometry
}

const domeWidth = 1.6
const domeHeight = 1.98
const domeRadius = (h: number) => domeWidth * Math.sqrt(Math.max(0, 1 - (h / domeHeight) ** 2))

/** Mascota de Robo Kids. El origen está en el suelo, bajo el propulsor. */
export function createMascot(brand: (name: string) => string) {
  const material = (color: string, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness })
  const white = material('#fbfbfc')
  const gray = material('#8b8d90', 0.38)
  const steel = material('#55575b', 0.4)
  const dark = material(brand('carbon'))
  const red = material('#D9182B', 0.28)
  const amber = material('#F2A516', 0.35)
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = shadow
    parent.add(mesh)
    return mesh
  }
  const sphere = (r: number) => new THREE.SphereGeometry(r, 44, 32)
  const tube = (points: number[][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p as [number, number, number]))), 40, r, 12)
  const root = new THREE.Group()

  // Torso: mitad blanca recta y mitad gris redondeada.
  add(root, lathe(range(1.48, 2.5, 30).map(y => [torsoRadius(y) * 0.992, y])), steel)
  add(root, lathe([[1.492, 2.48], [1.5, 2.5], [1.5, 3.44], [1.47, 3.52], [1.38, 3.56], [0, 3.56]]), white)
  add(root, lathe([[0, 1.48], [0.62, 1.48]]), steel)
  add(root, lathe([[1.32, 3.5], [1.36, 3.58], [1.36, 3.74], [1.3, 3.8]]), dark)

  // Escudo rojo con borde blanco, desplazado como en la mascota, y la R encima.
  const shieldAngle = -0.2
  add(root, torsoPatch(shieldAngle, 1.6, 3.5, 1.74, 0.62, 0.035), white)
  add(root, torsoPatch(shieldAngle, 1.46, 3.53, 1.81, 0.56, 0.075), red)
  add(root, torsoPatch(shieldAngle, 1.46, 3.53, 3.4, 0.01, 0.082), material('#F0707C', 0.25), 0, 0, 0, false)
  const letter = new TessellateModifier(0.14, 6).modify(new THREE.ExtrudeGeometry(letterShapes(), { depth: 0.03, bevelEnabled: false }))
  const p = letter.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = 2.72 + p.getY(i)
    const r = torsoRadius(y) + 0.085 + p.getZ(i)
    const a = shieldAngle + p.getX(i) / 1.5
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r)
  }
  letter.computeVertexNormals()
  add(root, letter, white, 0, 0, 0, false)
  // Luz roja y línea de panel.
  add(root, torsoPatch(0.5, 0.25, 3.22, 2.68, 0.1, 0.02), gray, 0, 0, 0, false)
  add(root, torsoPatch(0.5, 0.18, 3.18, 2.72, 0.08, 0.045), red, 0, 0, 0, false)
  add(root, torsoPatch(0.8, 0.07, 3.0, 2.05, 0.034, 0.02), white, 0, 0, 0, false)

  // Brazos: articulación, antebrazo redondo con franja negra y puño.
  // Cada brazo cuelga de su hombro, para poder levantarlo.
  const arms = [-1, 1].map(side => {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 1.47, 3.1, 0.1)
    root.add(shoulder)
    const limb = new THREE.Group()
    limb.position.copy(shoulder.position).negate()
    shoulder.add(limb)
    const socket = add(root, new THREE.CylinderGeometry(0.36, 0.36, 0.14, 40), dark, side * 1.47, 3.1, 0.1)
    socket.rotation.z = Math.PI / 2
    add(limb, tube([[side * 1.4, 3.1, 0.1], [side * 1.75, 3.06, 0.14], [side * 2.05, 2.9, 0.18]], 0.17), gray)
    const arm = new THREE.Group()
    arm.position.set(side * 2.14, 2.5, 0.22)
    arm.rotation.set(-0.12, 0, side * 0.2)
    limb.add(arm)
    add(arm, sphere(1), white, 0, 0.2, 0).scale.set(0.53, 0.62, 0.55)
    const fist = add(arm, sphere(1), white, -side * 0.05, -0.28, 0.08)
    fist.scale.set(0.5, 0.56, 0.56)
    const band = add(arm, new THREE.TorusGeometry(0.515, 0.035, 12, 56), dark, 0, 0.03, 0.03)
    band.rotation.set(Math.PI / 2 - 0.2, side * 0.18, 0)
    band.scale.set(1.01, 1.06, 1)
    // Dedos cerrados.
    for (let i = 0; i < 3; i++) add(arm, sphere(0.2), white, -side * 0.32 + (i - 1) * 0.03, -0.5 + i * 0.1, 0.34 - i * 0.24)
    add(arm, sphere(0.2), white, -side * 0.36, -0.12, 0.4)
    return shoulder
  })

  // Cabeza: cúpula con borde.
  const head = new THREE.Group()
  head.position.y = 3.8
  root.add(head)
  add(head, lathe([[0, 0.0], [1.5, 0], [1.6, 0.04], [1.62, 0.1], [1.6, 0.16], ...range(0.2, domeHeight, 40).map(h => [domeRadius(h), h] as [number, number])]), white)
  add(head, lathe([[1.607, 0.17], [1.612, 0.19], [1.6, 0.21]]), gray, 0, 0, 0, false)

  // Franja roja sobre la frente, curvada con la cúpula.
  const stripe = new THREE.PlaneGeometry(0.62, 1, 16, 40)
  const sp = stripe.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const phi = THREE.MathUtils.degToRad(48 + (sp.getY(i) + 0.5) * 84)
    const k = Math.sqrt(1 - (x / domeWidth) ** 2) * 1.012
    sp.setXYZ(i, x, domeHeight * Math.sin(phi) * k, domeWidth * Math.cos(phi) * k)
  }
  stripe.computeVertexNormals()
  add(head, stripe, new THREE.MeshStandardMaterial({ color: '#D9182B', roughness: 0.28, side: THREE.DoubleSide }), 0, 0, 0, false)

  // Gafas: la lente derecha de la imagen es mayor, rasgo propio de la mascota.
  const lenses = [{ x: -0.62, y: 0.83, r: 0.44, tube: 0.15 }, { x: 0.42, y: 0.93, r: 0.6, tube: 0.16 }]
  const eyes = lenses.map(({ x, y, r, tube: t }) => {
    const lens = new THREE.Group()
    lens.position.set(x, y, Math.sqrt(domeRadius(y) ** 2 - x * x) + 0.02)
    lens.rotation.set(-0.16, x * 0.42, 0)
    head.add(lens)
    const housing = add(lens, new THREE.CylinderGeometry(r + t * 0.95, r + t * 1.15, 0.7, 56), gray, 0, 0, -0.32)
    housing.rotation.x = Math.PI / 2
    add(lens, new THREE.TorusGeometry(r + t * 0.35, t, 24, 72), gray, 0, 0, 0.06)
    const disc = add(lens, new THREE.CylinderGeometry(r, r, 0.04, 56), steel, 0, 0, 0.04, false)
    disc.rotation.x = Math.PI / 2
    const eye = new THREE.Group()
    eye.position.z = 0.06
    lens.add(eye)
    add(eye, sphere(r * 0.98), white, 0, 0, 0, false).scale.z = 0.26
    add(eye, new THREE.TorusGeometry(r * 0.84, 0.022, 10, 56), material('#c9ccd1'), 0, 0, r * 0.13, false)
    const pupil = new THREE.Group()
    const z = r * 0.26
    add(pupil, sphere(r * 0.46), material('#38A9F0', 0.2), 0, 0, z - 0.05, false).scale.z = 0.22
    add(pupil, sphere(r * 0.3), material('#1C5FB0', 0.2), 0, 0, z - 0.005, false).scale.z = 0.2
    add(pupil, sphere(r * 0.2), dark, 0, 0, z + 0.03, false).scale.z = 0.2
    add(pupil, sphere(r * 0.14), new THREE.MeshBasicMaterial({ color: '#ffffff' }), r * 0.2, r * 0.18, z + 0.05, false).scale.z = 0.2
    eye.add(pupil)
    return { eye, pupil }
  })

  // Sonrisa lateral.
  const smile = new THREE.Group()
  smile.position.set(Math.sin(0.86) * domeRadius(0.5) * 1.005, 0.5, Math.cos(0.86) * domeRadius(0.5) * 1.005)
  smile.rotation.set(-0.1, 0.86, 0, 'YXZ')
  head.add(smile)
  add(smile, tube([[-0.3, -0.12, 0.03], [-0.05, -0.14, 0.03], [0.14, 0.02, 0.01], [0.18, 0.26, -0.04]], 0.032), dark, 0, 0, 0, false)
  add(smile, tube([[-0.36, -0.06, 0.02], [-0.3, -0.12, 0.03], [-0.3, -0.18, 0.03]], 0.026), dark, 0, 0, 0, false)

  // Orejas y antenas curvas.
  for (const side of [-1, 1]) {
    const cup = add(head, sphere(0.4), side < 0 ? steel : gray, side * 1.46, 1.0, 0.1)
    cup.scale.set(0.62, 1, 0.95)
    const knob = add(head, sphere(0.29), material('#E2264D', 0.22), side * 1.66, 1.08, 0.12)
    knob.scale.set(0.66, 0.95, 0.9)
    add(head, tube([[side * 1.46, 1.3, 0.06], [side * 1.42, 1.72, 0], [side * 1.12, 2.12, -0.02], [side * 0.78, 2.3, 0]], 0.032), steel)
    add(head, sphere(0.12), red, side * 0.74, 2.31, 0)
  }

  // Propulsor: corona de toberas.
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2
    const nozzle = add(root, new THREE.CylinderGeometry(0.17, 0.23, 0.46, 24), amber, Math.sin(a) * 0.52, 1.3, Math.cos(a) * 0.52)
    nozzle.rotation.set(-Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16)
  }
  add(root, new THREE.CylinderGeometry(0.5, 0.42, 0.4, 40), amber, 0, 1.32, 0)

  // Llama suave: un degradado que siempre mira a la cámara.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  const image = g.createImageData(128, 128)
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const v = y / 127
    const width = 0.62 * (1 - v ** 1.7) + 0.02
    const u = Math.abs(x / 63.5 - 1) / width
    const a = Math.max(0, 1 - u * u) ** 0.55 * (1 - v ** 3) * Math.min(1, v * 9)
    image.data.set([255, 205 + 45 * (1 - u), 70 + 120 * Math.max(0, 1 - u * 1.8), a * 245], (y * 128 + x) * 4)
  }
  g.putImageData(image, 0, 0)
  const flameTexture = new THREE.CanvasTexture(canvas)
  flameTexture.colorSpace = THREE.SRGBColorSpace
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture, depthWrite: false }))
  flame.center.set(0.5, 1)
  flame.position.set(0, 1.2, 0.1)
  root.add(flame)
  const rings = [0, 1, 2].map(() => {
    const ring = add(root, new THREE.TorusGeometry(0.62, 0.04, 12, 64), new THREE.MeshBasicMaterial({ color: '#A9D8FF', transparent: true, depthWrite: false }), 0, 0, 0, false)
    ring.rotation.x = Math.PI / 2
    return ring
  })

  /** Mueve la llama y los anillos. `t` en segundos. */
  function thrust(t: number) {
    const flicker = 1 + Math.sin(t * 17) * 0.05 + Math.sin(t * 29) * 0.03
    flame.scale.set(2.1, 1.4 * flicker, 1)
    rings.forEach((ring, i) => {
      const k = (t * 0.45 + i / 3) % 1
      ring.position.y = 0.98 - k * 0.95
      ring.scale.setScalar(0.95 + k * k * 1.05)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4) * 0.85
    })
  }
  thrust(0.4)
  return { root, head, eyes, arms, thrust, dispose: () => { flameTexture.dispose(); flame.material.dispose() } }
}
