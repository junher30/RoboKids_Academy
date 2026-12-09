import * as THREE from 'three'

// Perfil del buzo: radio a cada altura (y, r). El torso se aplana en Z con `depth`.
const shirtProfile: [number, number][] = [[1.5, 1.12], [1.7, 1.24], [2.2, 1.32], [2.7, 1.36], [3.1, 1.32], [3.35, 1.12], [3.47, 0.82], [3.5, 0]]
const depth = 0.8
function shirtRadius(y: number) {
  for (let i = 1; i < shirtProfile.length; i++) {
    const [y0, r0] = shirtProfile[i - 1], [y1, r1] = shirtProfile[i]
    if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0))
  }
  return 0
}

// Pluma: gota que termina en punta sobre +Y. Con contorno se lee como una pluma dibujada.
function featherGeometry(length: number) {
  const g = new THREE.SphereGeometry(1, 32, 20)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const f = y > 0 ? 1 - y * 0.9 : 1
    p.setXYZ(i, p.getX(i) * f, y > 0 ? y * length : y * 0.8, p.getZ(i) * f * 0.55)
  }
  g.computeVertexNormals()
  return g
}

// Pico: esfera estirada hacia +Z que se afina y se curva hacia abajo en la punta.
function beakGeometry(length: number, width: number, height: number, hook: number) {
  const g = new THREE.SphereGeometry(1, 64, 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const t = Math.max(0, z)
    p.setXYZ(i,
      x * width * (1 - 0.72 * t ** 1.3),
      y * height * (1 - 0.55 * t) - hook * t ** 2.6,
      z > 0 ? z * length : z * length * 0.35)
  }
  g.computeVertexNormals()
  return g
}

// Contorno de dibujo: la cara trasera, desplazada a lo largo de la normal en espacio de vista.
// Así el grosor es el mismo en todas las piezas, aunque estén escaladas.
function outlineMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { thickness: { value: 0.042 } },
    vertexShader: `uniform float thickness;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        view.xyz += normalize(normalMatrix * normal) * thickness;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.09, 0.06, 0.05, 1.0); }',
  })
}

/** Águila de CEA en estilo ilustración: de pie, pulgar arriba y buzo del colegio.
 *  El origen está en el suelo, entre las patas. */
export function createMascot() {
  // Sombreado por tonos, como un dibujo animado.
  const ramp = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 185, 185, 185, 255, 235, 235, 235, 255, 255, 255, 255, 255]), 4, 1)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.needsUpdate = true
  const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: ramp })
  const brown = toon('#8E6440')
  const brownDark = toon('#6A4529')
  const palm = toon('#A87A52')
  const brownDeep = toon('#4F331F')
  const white = toon('#FFFFFF')
  const whiteShade = toon('#D9E1EE')
  const beak = toon('#FFC21F')
  const beakDark = toon('#F0A01A')
  const legs = toon('#FFC21F')
  const ink = new THREE.MeshBasicMaterial({ color: '#17120F' })
  const mouth = toon('#7A1C1C')
  const tongue = toon('#EE5A6B')
  const jersey = toon('#2B63D6')
  const gold = toon('#FFD73E')
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const line = outlineMaterial()

  const plain = new Set<THREE.Mesh>()
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, outline = true) => {
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    if (!outline) plain.add(mesh)
    parent.add(mesh)
    return mesh
  }
  const sphere = (r: number) => new THREE.SphereGeometry(r, 48, 32)
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const up = v(0, 1, 0)
  function limb(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, r2 = r) {
    const dir = b.clone().sub(a)
    const geometry = r === r2 ? new THREE.CapsuleGeometry(r, dir.length(), 8, 24) : new THREE.CylinderGeometry(r2, r, dir.length(), 32)
    const mesh = add(parent, geometry, mat)
    mesh.position.copy(a).add(b).multiplyScalar(0.5)
    mesh.quaternion.setFromUnitVectors(up, dir.normalize())
    return mesh
  }
  const featherCache = new Map<number, THREE.BufferGeometry>()
  /** Pluma en `at`, apuntando hacia `dir`. */
  function feather(parent: THREE.Object3D, mat: THREE.Material, at: THREE.Vector3, dir: THREE.Vector3, size: number, length = 1.8) {
    if (!featherCache.has(length)) featherCache.set(length, featherGeometry(length))
    const mesh = add(parent, featherCache.get(length)!, mat)
    mesh.position.copy(at)
    mesh.quaternion.setFromUnitVectors(up, dir.clone().normalize())
    mesh.scale.setScalar(size)
    return mesh
  }
  const root = new THREE.Group()

  // Patas: calzón de plumas, pata amarilla con anillos, tres dedos y garras blancas.
  for (const side of [-1, 1]) {
    const x = side * 0.52
    limb(root, v(x, 0.22, 0.05), v(x, 0.9, 0.05), 0.17, legs)
    for (const y of [0.45, 0.62]) add(root, new THREE.TorusGeometry(0.17, 0.025, 8, 32), beakDark, x, y, 0.05, false).rotation.x = Math.PI / 2
    limb(root, v(x * 1.05, 0.98, 0.05), v(x * 1.1, 1.42, 0), 0.38, brown)
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 2.4
      feather(root, brown, v(x + Math.sin(a) * 0.3, 0.98, 0.05 + Math.cos(a) * 0.3), v(Math.sin(a) * 0.4, -1, Math.cos(a) * 0.4), 0.16, 1.8)
    }
    for (const spread of [-0.5, 0, 0.5]) {
      const end = v(x + Math.sin(spread) * 0.52, 0.13, 0.1 + Math.cos(spread) * 0.52)
      limb(root, v(x, 0.16, 0.05), end, 0.13, legs)
      const claw = add(root, new THREE.ConeGeometry(0.075, 0.2, 14), white, end.x + Math.sin(spread) * 0.13, 0.1, end.z + Math.cos(spread) * 0.13)
      claw.rotation.set(Math.PI / 2 + 0.3, 0, -spread)
    }
    limb(root, v(x, 0.15, 0.05), v(x, 0.13, -0.35), 0.11, legs)
  }

  // Cadera y cola de plumas blancas.
  add(root, sphere(1), brown, 0, 1.45, 0).scale.set(1.1, 0.6, 0.92)
  const tail = new THREE.Group()
  tail.position.set(-0.25, 1.5, -0.7)
  root.add(tail)
  ;[-0.7, -0.35, 0, 0.35].forEach((a, i) => feather(tail, i % 2 ? whiteShade : white, v(0, 0, 0), v(Math.sin(a - 0.6), -0.25, -Math.cos(a - 0.6)), 0.3, 2.6))

  // Buzo azul con cuello, ribete y puños amarillos.
  add(root, new THREE.LatheGeometry(shirtProfile.map(([y, r]) => new THREE.Vector2(r, y)), 72), jersey).scale.z = depth
  const hem = add(root, new THREE.TorusGeometry(1.13, 0.08, 12, 72), gold, 0, 1.53, 0)
  hem.rotation.x = Math.PI / 2
  hem.scale.set(1, depth, 1)
  const collar = add(root, new THREE.TorusGeometry(0.86, 0.1, 12, 72), gold, 0, 3.43, 0)
  collar.rotation.x = Math.PI / 2
  collar.scale.set(1, depth, 1)

  // Letras CEA sobre una superficie que sigue la curva del buzo.
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const letters = new THREE.CanvasTexture(canvas)
  letters.colorSpace = THREE.SRGBColorSpace
  letters.anisotropy = 4
  const paint = () => {
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, 512, 256)
    g.font = '900 188px "Montserrat Variable", "Arial Black", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 30
    g.strokeStyle = '#012768'
    g.strokeText('CEA', 256, 138)
    g.fillStyle = '#FFD73E'
    g.fillText('CEA', 256, 138)
    letters.needsUpdate = true
  }
  paint()
  document.fonts?.load('900 188px "Montserrat Variable"', 'CEA').then(paint).catch(() => {})
  const patch = new THREE.PlaneGeometry(1, 1, 48, 24)
  const pp = patch.attributes.position
  for (let i = 0; i < pp.count; i++) {
    const y = 2.2 + (pp.getY(i) + 0.5) * 0.85
    const a = pp.getX(i) * 1.3
    const r = shirtRadius(y) + 0.015
    pp.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r * depth)
  }
  patch.computeVertexNormals()
  add(root, patch, new THREE.MeshBasicMaterial({ map: letters, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, 0, false)

  // Escama de pluma: gota plana de baja resolución, porque se repite muchas veces.
  const scaleGeometry = (() => {
    const g = new THREE.SphereGeometry(1, 16, 10)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      const f = y > 0 ? 1 - y * 0.85 : 1
      p.setXYZ(i, p.getX(i) * f, y > 0 ? y * 1.5 : y * 0.7, p.getZ(i) * f * 0.5)
    }
    g.computeVertexNormals()
    return g
  })()
  const basis = new THREE.Matrix4()
  /** Cubre el tramo a→b con filas de plumas superpuestas que apuntan hacia b, por el frente y los lados. */
  function plumage(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, rows: number, perRow: number) {
    const axis = b.clone().sub(a).normalize()
    const front = v(0, 0, 1).addScaledVector(axis, -axis.z).normalize()
    const sideways = axis.clone().cross(front)
    for (let row = 0; row < rows; row++) {
      const t = (row + 0.6) / rows
      const center = a.clone().lerp(b, t)
      const r = ra + (rb - ra) * t
      for (let k = 0; k < perRow; k++) {
        const angle = (k / (perRow - 1) - 0.5) * 3.6 + (row % 2) * 0.25
        const normal = front.clone().multiplyScalar(Math.cos(angle)).addScaledVector(sideways, Math.sin(angle))
        const tip = axis.clone().addScaledVector(normal, 0.3).normalize()
        const flat = normal.clone().addScaledVector(tip, -normal.dot(tip)).normalize()
        const mesh = add(parent, scaleGeometry, row % 2 ? brownDark : brown, 0, 0, 0, false)
        mesh.position.copy(center).addScaledVector(normal, r * 0.92)
        mesh.quaternion.setFromRotationMatrix(basis.makeBasis(tip.clone().cross(flat), tip, flat))
        mesh.scale.set(0.19, 0.22, 0.19)
      }
    }
  }

  // Brazos: manga azul, puño amarillo, brazo de plumas con puntas y puño cerrado.
  function arm(side: number, elbow: THREE.Vector3, wrist: THREE.Vector3, thumbUp: boolean) {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 1.18, 3.05, 0)
    root.add(shoulder)
    const sleeveEnd = elbow.clone().multiplyScalar(0.42)
    limb(shoulder, v(0, 0.05, 0), sleeveEnd, 0.5, jersey, 0.46)
    add(shoulder, sphere(0.5), jersey, 0, 0.05, 0)
    const cuff = add(shoulder, new THREE.TorusGeometry(0.45, 0.075, 12, 48), gold)
    cuff.position.copy(sleeveEnd)
    cuff.quaternion.setFromUnitVectors(v(0, 0, 1), sleeveEnd.clone().normalize())
    limb(shoulder, sleeveEnd, elbow, 0.32, brown, 0.36)
    add(shoulder, sphere(0.33), brown, elbow.x, elbow.y, elbow.z)
    limb(shoulder, elbow, wrist, 0.3, brown, 0.22)
    // Plumaje: escamas de plumas que bajan del codo a la muñeca y terminan en un puño dentado.
    plumage(shoulder, sleeveEnd, elbow, 0.34, 0.33, 1, 6)
    plumage(shoulder, elbow, wrist, 0.32, 0.25, 3, 6)
    // Ala: plumas largas en abanico por el borde exterior, más largas hacia la muñeca.
    const out = v(side, 0, -0.15).normalize()
    for (let i = 0; i < 5; i++) {
      const at = elbow.clone().lerp(wrist, 0.05 + i * 0.2).addScaledVector(out, 0.2)
      const dir = out.clone().multiplyScalar(0.8).add(v(0, -1, -0.1)).add(elbow.clone().sub(wrist).normalize().multiplyScalar(0.3))
      const f = feather(shoulder, i % 2 ? brownDark : brownDeep, at, dir, 0.17 + i * 0.025, 2.6 + i * 0.25)
      f.scale.z *= 0.45
    }
    // Mano: palma redonda, tres dedos cerrados que se asoman al frente y pulgar en dos partes.
    const hand = new THREE.Group()
    hand.position.set(wrist.x + (thumbUp ? 0 : side * 0.05), wrist.y + (thumbUp ? 0.2 : 0), wrist.z)
    shoulder.add(hand)
    add(hand, sphere(0.37), palm).scale.set(1, 1.05, 0.88)
    const sizes = thumbUp ? [0.13, 0.125, 0.115] : [0.12, 0.13, 0.12]
    sizes.forEach((r, i) => {
      // Con el pulgar arriba los dedos van uno sobre otro; en reposo, uno al lado del otro.
      const offset = (i - 1) * 0.21
      const knuckle = add(hand, new THREE.CapsuleGeometry(r * 1.1, 0.16, 6, 18), palm, thumbUp ? -side * 0.06 : offset, thumbUp ? -offset - 0.02 : -0.08, 0.31)
      knuckle.rotation.set(thumbUp ? 0 : Math.PI / 2, 0, thumbUp ? Math.PI / 2 : 0)
      if (!thumbUp) knuckle.rotation.x = Math.PI / 2 - 0.5
    })
    if (thumbUp) {
      const base = v(-side * 0.02, 0.22, 0.08)
      const mid = v(-side * 0.06, 0.5, 0.05)
      const tip = v(-side * 0.04, 0.72, 0.02)
      limb(hand, base, mid, 0.155, palm, 0.145)
      limb(hand, mid, tip, 0.14, palm)
      add(hand, sphere(0.14), palm, tip.x, tip.y, tip.z)
    } else {
      limb(hand, v(-side * 0.2, 0.12, 0.15), v(-side * 0.02, 0.2, 0.34), 0.12, palm)
    }
    return shoulder
  }
  const raised = arm(1, v(0.9, -0.75, 0.3), v(0.58, 0.5, 0.68), true)
  const resting = arm(-1, v(-0.85, -0.8, 0.3), v(0.18, -1.02, 1.08), false)

  // Cabeza: gira desde el cuello.
  const head = new THREE.Group()
  head.position.y = 3.35
  root.add(head)
  const R = 1.22
  const cy = 1.05
  add(head, sphere(R), white, 0, cy, 0).scale.set(1.04, 0.98, 0.96)
  const onHead = (x: number, y: number, lift = 0) => Math.sqrt(Math.max(0, ((R + lift) * 0.96) ** 2 - x * x - (y - cy) ** 2))
  // Plumas blancas: copete, nuca, mejillas y las que caen sobre el buzo.
  ;[[-0.28, -0.25], [0.02, 0], [0.32, 0.22]].forEach(([x, lean]) => feather(head, white, v(x, cy + R * 0.82, -0.25), v(lean, 0.8, -0.7), 0.26, 2.2))
  ;[-0.45, 0, 0.45].forEach(x => feather(head, white, v(x, 0.85, -0.95), v(x * 0.6, -0.35, -1), 0.3, 2))
  for (const side of [-1, 1]) {
    feather(head, white, v(side * 0.95, 0.55, 0.2), v(side, -0.75, 0.15), 0.3, 1.9)
    feather(head, white, v(side * 1.02, 0.95, -0.1), v(side, -0.2, -0.3), 0.27, 1.9)
  }
  ;[-0.5, -0.17, 0.17, 0.5].forEach(x => feather(head, white, v(x, 0.25, 0.72), v(x * 0.35, -1, 0.45), 0.24, 1.8))

  // Ojos grandes. La escena los cierra escalando `eye` en Y y mueve `pupil`.
  const eyes = [-1, 1].map(side => {
    const x = side * 0.43
    const y = 1.3
    const holder = new THREE.Group()
    holder.position.set(x, y, onHead(x, y) - 0.05)
    holder.rotation.set(-0.15, x * 0.45, 0)
    head.add(holder)
    const eye = new THREE.Group()
    holder.add(eye)
    add(eye, sphere(0.36), white, 0, 0, 0).scale.set(0.85, 1.12, 0.4)
    const pupil = new THREE.Group()
    add(pupil, sphere(0.2), ink, 0.03, -0.03, 0.1, false).scale.set(1, 1.2, 0.35)
    add(pupil, sphere(0.065), shine, 0.1, 0.07, 0.17, false)
    add(pupil, sphere(0.03), shine, -0.03, -0.12, 0.17, false)
    eye.add(pupil)
    // Ceja negra en arco; la derecha un poco más alta: gesto pícaro.
    const arc = Math.PI * 0.55
    const by = side > 0 ? 1.83 : 1.76
    const brow = add(head, new THREE.TorusGeometry(0.21, 0.06, 10, 28, arc), ink, side * 0.45, by, onHead(side * 0.45, by + 0.1, 0.02), false)
    brow.rotation.set(-0.45, side * 0.4, Math.PI / 2 - arc / 2 + side * 0.12)
    return { eye, pupil }
  })

  // Pico ganchudo abierto en sonrisa, con lengua.
  const z0 = onHead(0, 0.85)
  add(head, sphere(1), mouth, 0, 0.7, z0 - 0.08, false).scale.set(0.42, 0.16, 0.42)
  add(head, sphere(1), tongue, 0, 0.64, z0 + 0.1, false).scale.set(0.22, 0.06, 0.24)
  const upper = add(head, beakGeometry(0.85, 0.5, 0.26, 0.24), beak, 0, 0.93, z0 - 0.18)
  upper.rotation.x = 0.05
  const jaw = add(head, beakGeometry(0.6, 0.4, 0.11, -0.04), beakDark, 0, 0.6, z0 - 0.14)
  jaw.rotation.x = 0.22
  // Fosas nasales.
  for (const side of [-1, 1]) add(head, sphere(0.04), ink, side * 0.14, 1.02, z0 + 0.36, false).scale.set(1.4, 0.7, 0.6)

  // Contornos: una copia de cada pieza con la cara trasera engrosada.
  const outlined: THREE.Mesh[] = []
  root.traverse(object => { if (object instanceof THREE.Mesh && !plain.has(object)) outlined.push(object) })
  for (const mesh of outlined) {
    const edge = new THREE.Mesh(mesh.geometry, line)
    edge.castShadow = false
    mesh.add(edge)
  }

  /** Movimiento en reposo: respira, mueve el pulgar y la cola. `t` en segundos. */
  function animate(t: number) {
    const breath = Math.sin(t * 2.2)
    raised.rotation.z = 0.04 + Math.sin(t * 3.1) * 0.05
    raised.rotation.x = Math.sin(t * 1.6) * 0.04
    resting.rotation.z = breath * 0.02
    tail.rotation.y = Math.sin(t * 2.6) * 0.14
    head.position.y = 3.35 + breath * 0.025
  }
  animate(0.4)
  return { root, head, eyes, animate, dispose: () => { letters.dispose(); ramp.dispose(); line.dispose() } }
}
