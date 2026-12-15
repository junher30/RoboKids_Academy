'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DemoStage } from '@/code/DemoStage'
import { drop, resting, step, word, type Cube } from './cubes'
import { createMascot } from './mascot'

/** Qué hace el robot según el formulario. `errors` cuenta los intentos fallidos. */
export type Mood = 'idle' | 'email' | 'hidden' | 'visible' | 'success'

// Muelle con velocidad propia: se puede redirigir a mitad de camino sin saltos.
class Spring {
  value: number
  velocity = 0
  target: number
  constructor(value: number, private stiffness = 120, private damping = 17) { this.value = this.target = value }
  step(dt: number) {
    this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * dt
    this.value += this.velocity * dt
  }
  snap() { this.value = this.target; this.velocity = 0 }
  get moving() { return Math.abs(this.target - this.value) > 0.002 || Math.abs(this.velocity) > 0.01 }
}

export function LoginScene({ mood, errors }: { mood: Mood; errors: number }) {
  const host = useRef<HTMLDivElement>(null)
  const control = useRef<{ mood(value: Mood): void; shake(): void; blink(close: boolean): void }>(undefined)
  const latest = useRef(mood)
  const [failed, setFailed] = useState(false)

  useEffect(() => { latest.current = mood; control.current?.mood(mood) }, [mood])
  // Parpadeo mientras espera.
  useEffect(() => {
    let open: ReturnType<typeof setTimeout>
    const timer = setInterval(() => {
      control.current?.blink(true)
      open = setTimeout(() => control.current?.blink(false), 160)
    }, 4200)
    return () => { clearInterval(timer); clearTimeout(open); control.current?.blink(false) }
  }, [])
  useEffect(() => { if (errors) control.current?.shake() }, [errors])

  useEffect(() => {
    const element = host.current!
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    const css = getComputedStyle(document.documentElement)
    const brand = (name: string) => css.getPropertyValue('--color-' + name).trim()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.domElement.className = 'absolute inset-0'
    element.append(renderer.domElement)

    const textures: THREE.Texture[] = []
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
    scene.add(new THREE.HemisphereLight('#ffffff', brand('azul'), 2.1))
    const sun = new THREE.DirectionalLight('#ffffff', 2.4)
    sun.position.set(-5, 10, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.radius = 5
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -5 })
    scene.add(sun)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.28 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const material = (color: string, roughness = 0.45) => new THREE.MeshStandardMaterial({ color, roughness })
    const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 5, r)

    const { root: robot, head, eyes, arms, thrust, dispose } = createMascot(brand)
    robot.scale.setScalar(1.06)
    scene.add(robot)

    // Cubos del logo.
    const cubes = ([['K', '#ffffff', brand('azul')], ['I', brand('rojo'), '#ffffff'], ['D', brand('naranja'), '#ffffff'], ['S', brand('purpura'), '#ffffff']] as const)
      .map(([letter, color, ink], i) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 256
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        textures.push(texture)
        const paint = () => {
          const g = canvas.getContext('2d')!
          g.fillStyle = color
          g.fillRect(0, 0, 256, 256)
          g.fillStyle = ink
          g.font = '800 176px "Montserrat Variable", sans-serif'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(letter, 128, 140)
          texture.needsUpdate = true
        }
        const side = material(color)
        const face = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45 })
        const mesh = new THREE.Mesh(box(1.5, 1.5, 1.5, 0.2), [side, side, side, side, face, side])
        // Dos a cada lado: el propulsor queda a la vista.
        mesh.position.set([-4.05, -2.2, 2.2, 4.05][i], 0.75, i === 1 || i === 2 ? 2.3 : 1.7)
        mesh.rotation.y = [0.28, -0.14, 0.16, -0.3][i]
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
        const body: Cube = { letter, x: mesh.position.x, y: reduced ? 0 : 9, vx: 0, vy: 0, delay: reduced ? 0 : 0.12 + i * 0.07 }
        return { mesh, paint, body, tilt: mesh.rotation.y }
      })

    const bodies = cubes.map(c => c.body)
    let limit = 4.1
    const s = {
      jump: new Spring(0, 95, 9), spin: new Spring(0, 34, 10), armLeft: new Spring(0, 90, 13), armRight: new Spring(0, 90, 13),
      x: new Spring(0, 55, 14), yaw: new Spring(0), pitch: new Spring(0), body: new Spring(0, 90, 15),
      left: new Spring(1, 240, 26), right: new Spring(1, 240, 26), lookX: new Spring(0, 160, 22), lookY: new Spring(0, 160, 22),
    }
    let pointer = { x: 0, y: 0 }
    let wide = true
    let blinking = false
    let laughing = false
    function aim() {
      const mood = latest.current
      const open = mood === 'hidden' ? [0.1, 0.1] : mood === 'visible' ? [0.1, 1] : [1, 1]
      if (blinking || laughing) open.fill(0.1)
      s.left.target = open[0]
      s.right.target = open[1]
      if (mood === 'idle') {
        s.yaw.target = pointer.x * 0.45
        s.pitch.target = -pointer.y * 0.18
        s.lookX.target = pointer.x * 0.11
        s.lookY.target = pointer.y * 0.08
      } else if (mood === 'hidden') {
        // Aparta la cara mientras se escribe la contraseña.
        s.yaw.target = wide ? -0.6 : -0.35
        s.pitch.target = -0.12
        s.lookX.target = s.lookY.target = 0
      } else {
        s.yaw.target = wide ? 0.5 : 0
        s.pitch.target = wide ? 0.06 : 0.26
        s.lookX.target = wide ? 0.11 : 0
        s.lookY.target = wide ? -0.02 : -0.1
      }
      s.body.target = s.yaw.target * 0.3
      s.x.target = mood === 'success' ? 14 : 0
      request()
    }

    let frame = 0
    let last = 0
    let elapsed = 0
    let flight = 0.4
    const intro = reduced ? 0 : 0.6
    if (!reduced) s.x.value = -12

    // Reacciones del robot: ríe con los ojos cerrados y, según dónde lo toquen, salta, saluda o da una vuelta.
    let calm: ReturnType<typeof setTimeout>
    const waving = [0, 0]
    function react(part: 'head' | 'body' | 0 | 1) {
      if (latest.current === 'success') return
      laughing = true
      clearTimeout(calm)
      calm = setTimeout(() => { laughing = false; aim() }, 650)
      if (!reduced) {
        s.jump.velocity = part === 'body' ? 11 : 6
        if (part === 'head') s.pitch.velocity = 5
        else if (part === 'body') s.spin.target += Math.PI * 2
        else waving[part] = elapsed + 1.6
      }
      aim()
    }
    // Si desordenan las letras y vuelven a formar KIDS, el robot celebra.
    let scrambled = false
    function checkWord() {
      const now = word(bodies)
      if (now && now !== 'KIDS') scrambled = true
      else if (now && scrambled) {
        scrambled = false
        react('body')
        waving.fill(elapsed + 2.2)
      }
    }
    function draw() {
      frame = 0
      const now = performance.now()
      // Los pasos internos son fijos: un equipo lento pierde fotogramas, no tiempo.
      const dt = last ? Math.min((now - last) / 1000, 2) : 1 / 60
      last = now
      elapsed += dt
      const springs = Object.values(s)
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
      for (let i = 0; i < steps; i++) {
        springs.forEach(v => { if (!reduced) v.step(dt / steps) })
        if (!reduced) step(bodies, dt / steps, limit)
      }
      if (reduced) {
        // Sin animación: los cubos van directo a donde terminarían.
        springs.forEach(v => v.snap())
        for (let i = 0; i < 600; i++) step(bodies, 1 / 120, limit)
      }
      checkWord()
      s.armLeft.target = elapsed < waving[0] ? 1 : 0
      s.armRight.target = elapsed < waving[1] ? 1 : 0
      // Flota en el sitio; con movimiento reducido se queda quieta.
      const floating = !reduced
      if (floating) flight += dt
      thrust(flight)
      robot.position.set(s.x.value, 0.25 + Math.sin(flight * 1.9) * 0.12 + Math.max(-0.2, s.jump.value), 0)
      robot.rotation.y = s.body.value + s.spin.value
      ;[s.armLeft, s.armRight].forEach((v, i) => { arms[i].rotation.z = (i ? 1 : -1) * v.value * (1.3 + Math.sin(flight * 13) * 0.28) })
      // Se inclina un poco según la velocidad a la que vuela.
      robot.rotation.z = reduced ? 0 : THREE.MathUtils.clamp(-s.x.velocity * 0.012, -0.12, 0.12)
      head.rotation.set(s.pitch.value, s.yaw.value, 0)
      ;[s.left, s.right].forEach((v, i) => { eyes[i].eye.scale.y = Math.max(0.08, v.value) })
      eyes.forEach(({ pupil }) => pupil.position.set(s.lookX.value, s.lookY.value, 0))
      cubes.forEach(c => {
        const { x, y, vx } = c.body
        c.mesh.position.x = x
        c.mesh.position.y = 0.75 + y
        // Gira un poco al subir y se inclina según la velocidad.
        c.mesh.rotation.y = c.tilt + y * 0.12
        c.mesh.rotation.z = reduced ? 0 : THREE.MathUtils.clamp(-vx * 0.02, -0.3, 0.3)
      })
      renderer.render(scene, camera)
      if (springs.some(v => v.moving) || bodies.some(c => !resting(c)) || elapsed < intro || floating) request()
      else last = 0
    }
    function request() { if (!document.hidden) frame ||= requestAnimationFrame(draw) }

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element
      if (!w || !h) return
      renderer.setSize(w, h)
      wide = matchMedia('(min-width: 1024px)').matches
      camera.aspect = w / h
      // Encuadra el ancho de los cubos y el alto del robot.
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const distance = Math.max(4 / half, 5.05 / (half * camera.aspect))
      camera.position.set(0, 2.9 + distance * 0.1, distance + 2)
      camera.lookAt(0, 3.05, 0)
      camera.updateProjectionMatrix()
      // Los cubos no salen de la vista: medio ancho visible a su distancia, menos medio cubo.
      limit = Math.max(4.06, half * camera.aspect * (camera.position.z - 2.3) - 0.95)
      aim()
    })
    resize.observe(element)

    const canvas = renderer.domElement
    const ray = new THREE.Raycaster()
    const aimRay = (e: { clientX: number; clientY: number }) => {
      const rect = canvas.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera)
    }
    const cubeAt = (e: { clientX: number; clientY: number }) => {
      aimRay(e)
      const hit = ray.intersectObjects(cubes.map(c => c.mesh), false)[0]
      return hit && cubes.find(c => c.mesh === hit.object)
    }
    function robotPart(): 'head' | 'body' | 0 | 1 | undefined {
      const hit = ray.intersectObject(robot, true).find(h => h.object instanceof THREE.Mesh)
      for (let o: THREE.Object3D | null | undefined = hit?.object; o; o = o.parent) {
        if (o === head) return 'head'
        if (o === arms[0]) return 0
        if (o === arms[1]) return 1
        if (o === robot) return 'body'
      }
    }
    // El cubo agarrado se mueve sobre un plano de frente, a su misma profundidad.
    let grab: { cube: (typeof cubes)[number]; id: number; dx: number; dy: number; moved: boolean; fromX: number; fromY: number } | undefined
    const plane = new THREE.Plane(), point = new THREE.Vector3()
    const onPlane = (e: PointerEvent, z: number) => {
      aimRay(e)
      plane.set(new THREE.Vector3(0, 0, 1), -z)
      return ray.ray.intersectPlane(plane, point)
    }

    const move = (e: PointerEvent) => {
      if (grab?.id === e.pointerId) {
        const at = onPlane(e, grab.cube.mesh.position.z)
        if (Math.hypot(e.clientX - grab.fromX, e.clientY - grab.fromY) > 6) grab.moved = true
        if (at && grab.moved) grab.cube.body.held = { x: THREE.MathUtils.clamp(at.x - grab.dx, -limit, limit), y: THREE.MathUtils.clamp(at.y - grab.dy, 0, 5.2) }
        request()
      } else if (e.pointerType !== 'mouse') return
      else if (e.target === canvas) canvas.style.cursor = cubeAt(e) ? 'grab' : robotPart() !== undefined ? 'pointer' : ''
      const rect = element.getBoundingClientRect()
      pointer = {
        x: THREE.MathUtils.clamp((e.clientX - rect.left - rect.width / 2) / rect.width, -1, 1),
        y: THREE.MathUtils.clamp((rect.top + rect.height / 2 - e.clientY) / rect.height, -1, 1),
      }
      if (latest.current === 'idle' && !reduced) aim()
    }
    const press = (e: PointerEvent) => {
      if (grab || e.button !== 0) return
      const cube = cubeAt(e)
      if (!cube) {
        const part = robotPart()
        if (part !== undefined) react(part)
        return
      }
      const at = onPlane(e, cube.mesh.position.z)
      if (!at) return
      const { x, y } = cube.body
      grab = { cube, id: e.pointerId, dx: at.x - x, dy: at.y - y, moved: false, fromX: e.clientX, fromY: e.clientY }
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
    }
    const release = (e: PointerEvent) => {
      if (grab?.id !== e.pointerId) return
      const { cube, moved } = grab
      grab = undefined
      drop(cube.body)
      // Un toque sin arrastrar lo hace saltar.
      if (!moved && e.type === 'pointerup' && !reduced) cube.body.vy = 11
      canvas.style.cursor = ''
      if (e.pointerType !== 'mouse') { pointer = { x: 0, y: 0 }; aim() }
      request()
    }
    // Con el dedo sobre un cubo se arrastra el cubo; en el resto de la escena la página se desplaza normal.
    const touch = (e: TouchEvent) => { if (e.touches.length === 1 && cubeAt(e.touches[0]!)) e.preventDefault() }
    const visible = () => { last = 0; request() }
    addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', press)
    canvas.addEventListener('pointerup', release)
    canvas.addEventListener('pointercancel', release)
    canvas.addEventListener('touchstart', touch, { passive: false })
    document.addEventListener('visibilitychange', visible)
    control.current = {
      mood: aim,
      blink(close) { if (!reduced) { blinking = close; aim() } },
      // Niega con la cabeza: un impulso, no una animación que reinicie.
      shake() { if (!reduced) { s.yaw.velocity = 9; request() } },
    }

    let active = true
    cubes.forEach(c => c.paint())
    document.fonts.load('800 176px "Montserrat Variable"', 'KIDS').then(() => {
      if (!active) return
      cubes.forEach(c => c.paint())
      request()
    }).catch(() => {})

    return () => {
      active = false
      control.current = undefined
      cancelAnimationFrame(frame)
      clearTimeout(calm)
      resize.disconnect()
      removeEventListener('pointermove', move)
      document.removeEventListener('visibilitychange', visible)
      textures.forEach(t => t.dispose())
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        object.geometry.dispose()
        ;[object.material].flat().forEach((m: THREE.Material) => m.dispose())
      })
      dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={host} aria-hidden="true" className="relative size-full min-h-0">
    {failed && <div className="mx-auto grid h-full max-w-md place-items-center p-4"><div className="w-full rounded-2xl bg-blanco p-4"><DemoStage /></div></div>}
  </div>
}
