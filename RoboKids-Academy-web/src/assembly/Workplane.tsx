'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Piece } from '@/api'
import { buildPiece, dispose } from './shapes'

export type ViewName = 'inicio' | 'frente' | 'atras' | 'arriba' | 'izquierda' | 'derecha'
export type WorkplaneApi = {
  view(name: ViewName): void
  zoom(factor: number): void
  /** Muestra la pieza que se arrastra donde el puntero toca el plano. */
  dragMove(index: number, x: number, y: number): void
  /** Termina el arrastre: dice si cayó sobre el plano y si quedó cerca de su sitio. */
  dragEnd(index: number, x: number, y: number): { inside: boolean; near: boolean }
  /** Hace caer la pieza recién colocada desde donde se soltó. */
  dropFrom(index: number, x: number, y: number): void
}
type Props = {
  pieces: Piece[]; placed: number; explode: number; preview: boolean; selected: number | null
  onSelect: (index: number | null) => void; onGhost: () => void; onCamera: (css: string) => void
}
type Item = { group: THREE.Group; center: THREE.Vector3; materials: THREE.MeshStandardMaterial[]; colors: string[]; offset: THREE.Vector3 }

const directions: Record<ViewName, THREE.Vector3> = {
  inicio: new THREE.Vector3(1, 0.85, 1.25), frente: new THREE.Vector3(0, 0.0001, 1), atras: new THREE.Vector3(0, 0.0001, -1),
  arriba: new THREE.Vector3(0, 1, 0.0001), izquierda: new THREE.Vector3(-1, 0.0001, 0), derecha: new THREE.Vector3(1, 0.0001, 0),
}

export const Workplane = forwardRef<WorkplaneApi, Props>(function Workplane(props, ref) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const api = useRef<WorkplaneApi>(null)
  const refresh = useRef<() => void>(undefined)
  const [failed, setFailed] = useState(false)
  const { pieces } = props

  useImperativeHandle(ref, () => ({
    view: name => api.current?.view(name), zoom: f => api.current?.zoom(f),
    dragMove: (i, x, y) => api.current?.dragMove(i, x, y),
    dragEnd: (i, x, y) => api.current?.dragEnd(i, x, y) ?? { inside: false, near: false },
    dropFrom: (i, x, y) => api.current?.dropFrom(i, x, y),
  }), [])

  useEffect(() => {
    latest.current = props
    refresh.current?.()
  })

  useEffect(() => {
    const element = host.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { setFailed(true); return }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.setClearColor('#F3F6FB')
    renderer.domElement.setAttribute('aria-hidden', 'true')
    renderer.domElement.className = 'block size-full touch-none'
    element.prepend(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = !reduced
    controls.maxPolarAngle = Math.PI * 0.495
    controls.minDistance = 4
    controls.maxDistance = 60
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9d3e3', 2.2))
    const sun = new THREE.DirectionalLight('#ffffff', 1.9)
    sun.position.set(6, 14, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 })
    scene.add(sun)

    // Plano de trabajo azul con cuadrícula, como en los editores 3D escolares.
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ color: '#CFE2F7', roughness: 0.9 }))
    plane.rotation.x = -Math.PI / 2
    plane.receiveShadow = true
    scene.add(plane)
    const fine = new THREE.GridHelper(24, 48, '#A9C6EA', '#B9D2EF')
    const bold = new THREE.GridHelper(24, 12, '#3F6FB5', '#7FA3D6')
    fine.position.y = bold.position.y = 0.003
    scene.add(fine, bold)
    const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(24, 0, 24)), new THREE.LineBasicMaterial({ color: '#2B5797' }))
    scene.add(border)

    const items: Item[] = pieces.map(piece => {
      const built = buildPiece(piece)
      scene.add(built.group)
      const center = new THREE.Box3().setFromObject(built.group).getCenter(new THREE.Vector3())
      return { ...built, center, offset: new THREE.Vector3() }
    })
    const model = new THREE.Box3()
    items.forEach(item => model.expandByObject(item.group))
    const middle = model.getCenter(new THREE.Vector3())

    // Pieza fantasma que sigue al puntero durante el arrastre.
    let drag: { index: number; group: THREE.Group } | null = null
    const ray = new THREE.Raycaster()
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    function pointOnPlane(x: number, y: number) {
      const rect = renderer.domElement.getBoundingClientRect()
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null
      ray.setFromCamera(new THREE.Vector2((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2), camera)
      return ray.ray.intersectPlane(floor, new THREE.Vector3())
    }

    let frame = 0
    let last = 0
    const draw = () => {
      frame = 0
      const now = performance.now()
      const ease = 1 - Math.exp(-(last ? Math.min(now - last, 1000) : 16) / 110)
      let moving = controls.update()
      const { placed, explode, preview, selected, onCamera } = latest.current
      items.forEach((item, i) => {
        const isPlaced = preview || i < placed
        const isTarget = !preview && i === placed
        item.group.visible = isPlaced || isTarget
        item.group.children.forEach(mesh => { mesh.castShadow = isPlaced })
        item.materials.forEach((m, k) => {
          m.color.set(isPlaced ? item.colors[k] : '#7B1FA2')
          m.transparent = !isPlaced
          m.opacity = isPlaced ? 1 : 0.22
          m.depthWrite = isPlaced
          m.emissive.set(selected === i ? '#3F51B5' : '#000000')
          m.emissiveIntensity = selected === i ? 0.35 : 0
        })
        const goal = item.center.clone().sub(middle).multiplyScalar(isPlaced ? explode : 0)
        if (reduced) item.offset.set(0, 0, 0)
        else item.offset.lerp(new THREE.Vector3(), ease)
        if (item.offset.lengthSq() > 0.0001) moving = true
        item.group.position.copy(goal).add(item.offset)
      })
      renderer.render(scene, camera)
      const e = new THREE.Matrix4().extractRotation(camera.matrixWorldInverse).elements
      const n = (v: number) => Math.abs(v) < 1e-10 ? 0 : v
      // De la cámara al CSS: el eje Y de la pantalla apunta hacia abajo.
      onCamera(`matrix3d(${n(e[0])},${n(-e[1])},${n(e[2])},0,${n(-e[4])},${n(e[5])},${n(-e[6])},0,${n(e[8])},${n(-e[9])},${n(e[10])},0,0,0,0,1)`)
      last = moving ? now : 0
      if (moving) request()
    }
    const request = () => { frame ||= requestAnimationFrame(draw) }
    refresh.current = request
    controls.addEventListener('change', request)

    function frameView(name: ViewName, animate = true) {
      const sphere = model.getBoundingSphere(new THREE.Sphere())
      const half = THREE.MathUtils.degToRad(camera.fov / 2)
      const fit = Math.min(half, Math.atan(Math.tan(half) * camera.aspect))
      const distance = sphere.radius * 1.08 / Math.sin(fit)
      const target = sphere.center.clone().setY(Math.max(1, sphere.center.y * 0.7))
      const end = target.clone().addScaledVector(directions[name].clone().normalize(), distance)
      if (!animate || reduced) {
        controls.target.copy(target)
        camera.position.copy(end)
        controls.update()
        return request()
      }
      const start = camera.position.clone()
      const from = controls.target.clone()
      const t0 = performance.now()
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 320)
        const s = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
        camera.position.lerpVectors(start, end, s)
        controls.target.lerpVectors(from, target, s)
        controls.update()
        renderer.render(scene, camera)
        if (k < 1) requestAnimationFrame(step)
        else request()
      }
      step()
    }

    api.current = {
      view: name => frameView(name),
      zoom(factor) {
        const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor)
        if (offset.length() < controls.minDistance || offset.length() > controls.maxDistance) return
        camera.position.copy(controls.target).add(offset)
        controls.update()
        request()
      },
      dragMove(index, x, y) {
        const point = pointOnPlane(x, y)
        if (!drag || drag.index !== index) {
          if (drag) { scene.remove(drag.group); dispose(drag.group) }
          drag = { index, group: buildPiece(pieces[index]).group }
          drag.group.traverse(o => { if (o instanceof THREE.Mesh) { o.material.transparent = true; o.material.opacity = 0.85 } })
          scene.add(drag.group)
        }
        drag.group.visible = Boolean(point)
        // La pieza se apoya sobre el plano donde está el puntero.
        if (point) drag.group.position.set(point.x - items[index].center.x, 0.4, point.z - items[index].center.z)
        request()
      },
      dragEnd(index, x, y) {
        if (drag) { scene.remove(drag.group); dispose(drag.group); drag = null }
        const point = pointOnPlane(x, y)
        request()
        if (!point) return { inside: false, near: false }
        const target = items[index].center
        return { inside: true, near: Math.hypot(point.x - target.x, point.z - target.z) < 2.2 }
      },
      dropFrom(index, x, y) {
        const point = pointOnPlane(x, y) ?? items[index].center.clone().setY(0)
        const item = items[index]
        item.offset.set(point.x - item.center.x, 3, point.z - item.center.z)
        request()
      },
    }

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      request()
    })
    resize.observe(element)
    camera.aspect = element.clientWidth / Math.max(1, element.clientHeight)
    frameView('inicio', false)

    // Un toque sin arrastre: sobre la silueta coloca la pieza elegida; sobre una pieza, la selecciona.
    let down = [0, 0]
    const start = (e: PointerEvent) => { down = [e.clientX, e.clientY] }
    const end = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
      const rect = renderer.domElement.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera)
      const { placed, preview, onGhost, onSelect } = latest.current
      const ghost = !preview && items[placed]
      if (ghost && ray.intersectObject(ghost.group).length) return onGhost()
      const hit = items.findIndex((item, i) => (preview || i < placed) && ray.intersectObject(item.group).length)
      onSelect(hit >= 0 ? hit : null)
    }
    renderer.domElement.addEventListener('pointerdown', start)
    renderer.domElement.addEventListener('pointerup', end)

    return () => {
      api.current = null
      refresh.current = undefined
      cancelAnimationFrame(frame)
      resize.disconnect()
      controls.dispose()
      dispose(scene)
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [pieces])

  return <div ref={host} className="relative size-full">
    {failed && <p className="p-6">Este dispositivo no puede mostrar el modelo 3D. Puedes seguir el armado con las instrucciones y la lista de piezas.</p>}
  </div>
})
