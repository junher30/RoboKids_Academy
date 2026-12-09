'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DemoStage } from '@/code/DemoStage'
import { createMascot } from './mascot'

/** Qué hace el águila según el formulario. `errors` cuenta los intentos fallidos. */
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
    scene.add(new THREE.HemisphereLight('#ffffff', brand('purpura'), 2.1))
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

    const { root: robot, head, eyes, animate, dispose } = createMascot()
    robot.scale.setScalar(1.06)
    scene.add(robot)

    // Cubos del logo.
    const cubes = ([['C', '#ffffff', brand('azul')], ['E', brand('amarillo'), brand('azul')], ['A', brand('purpura'), '#ffffff'], ['IA', '#ffffff', brand('purpura')]] as const)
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
          g.font = `800 ${letter.length > 1 ? 130 : 176}px "Montserrat Variable", sans-serif`
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(letter, 128, 140)
          texture.needsUpdate = true
        }
        const side = material(color)
        const face = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45 })
        const mesh = new THREE.Mesh(box(1.5, 1.5, 1.5, 0.2), [side, side, side, side, face, side])
        // Dos a cada lado: el águila queda a la vista.
        mesh.position.set([-4.05, -2.2, 2.2, 4.05][i], 0.75, i === 1 || i === 2 ? 2.3 : 1.7)
        mesh.rotation.y = [0.28, -0.14, 0.16, -0.3][i]
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
        return { mesh, paint, height: new Spring(0, 150, 13), delay: reduced ? 0 : 0.12 + i * 0.07, tilt: mesh.rotation.y }
      })

    const s = {
      x: new Spring(0, 55, 14), yaw: new Spring(0), pitch: new Spring(0), body: new Spring(0, 90, 15),
      left: new Spring(1, 240, 26), right: new Spring(1, 240, 26), lookX: new Spring(0, 160, 22), lookY: new Spring(0, 160, 22),
    }
    let pointer = { x: 0, y: 0 }
    let wide = true
    let blinking = false
    function aim() {
      const mood = latest.current
      const open = mood === 'hidden' ? [0.1, 0.1] : mood === 'visible' ? [0.1, 1] : [1, 1]
      if (blinking) open.fill(0.1)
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
    if (!reduced) {
      s.x.value = -12
      cubes.forEach(c => { c.height.value = 9 })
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
        cubes.forEach(c => {
          if (reduced || elapsed < c.delay) return
          c.height.step(dt / steps)
          // El suelo detiene la caída con un rebote corto.
          if (c.height.value < 0) { c.height.value = 0; c.height.velocity *= -0.25 }
        })
      }
      if (reduced) { springs.forEach(v => v.snap()); cubes.forEach(c => c.height.snap()) }
      // Se mueve en reposo; con movimiento reducido se queda quieta.
      const floating = !reduced
      if (floating) flight += dt
      animate(flight)
      // De pie en el suelo; al salir da saltitos.
      robot.position.set(s.x.value, Math.abs(Math.sin(s.x.value * 1.4)) * Math.min(1, Math.abs(s.x.velocity) * 0.1) * 0.6, 0)
      robot.rotation.y = s.body.value
      // Se inclina un poco según la velocidad a la que camina.
      robot.rotation.z = reduced ? 0 : THREE.MathUtils.clamp(-s.x.velocity * 0.012, -0.12, 0.12)
      head.rotation.set(s.pitch.value, s.yaw.value, 0)
      ;[s.left, s.right].forEach((v, i) => { eyes[i].eye.scale.y = Math.max(0.08, v.value) })
      eyes.forEach(({ pupil }) => pupil.position.set(s.lookX.value, s.lookY.value, 0))
      cubes.forEach(c => {
        c.mesh.position.y = 0.75 + c.height.value
        c.mesh.rotation.y = c.tilt + c.height.value * 0.12
      })
      renderer.render(scene, camera)
      if (springs.some(v => v.moving) || cubes.some(c => c.height.moving || elapsed < c.delay) || elapsed < intro || floating) request()
      else last = 0
    }
    function request() { if (!document.hidden) frame ||= requestAnimationFrame(draw) }

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element
      if (!w || !h) return
      renderer.setSize(w, h)
      wide = matchMedia('(min-width: 1024px)').matches
      camera.aspect = w / h
      // Encuadra el ancho de los cubos y el alto del águila.
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const distance = Math.max(4 / half, 5.05 / (half * camera.aspect))
      camera.position.set(0, 2.9 + distance * 0.1, distance + 2)
      camera.lookAt(0, 3.05, 0)
      camera.updateProjectionMatrix()
      aim()
    })
    resize.observe(element)

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const rect = element.getBoundingClientRect()
      pointer = {
        x: THREE.MathUtils.clamp((e.clientX - rect.left - rect.width / 2) / rect.width, -1, 1),
        y: THREE.MathUtils.clamp((rect.top + rect.height / 2 - e.clientY) / rect.height, -1, 1),
      }
      if (latest.current === 'idle' && !reduced) aim()
    }
    const hop = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera)
      const hit = cubes.find(c => ray.intersectObject(c.mesh).length)
      if (hit && !reduced) { hit.height.velocity = 11; request() }
    }
    const visible = () => { last = 0; request() }
    addEventListener('pointermove', move)
    renderer.domElement.addEventListener('pointerdown', hop)
    document.addEventListener('visibilitychange', visible)
    control.current = {
      mood: aim,
      blink(close) { if (!reduced) { blinking = close; aim() } },
      // Niega con la cabeza: un impulso, no una animación que reinicie.
      shake() { if (!reduced) { s.yaw.velocity = 9; request() } },
    }

    let active = true
    cubes.forEach(c => c.paint())
    document.fonts.load('800 176px "Montserrat Variable"', 'CEA').then(() => {
      if (!active) return
      cubes.forEach(c => c.paint())
      request()
    }).catch(() => {})

    return () => {
      active = false
      control.current = undefined
      cancelAnimationFrame(frame)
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
