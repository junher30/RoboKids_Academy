'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Piece } from '@/api'

type Props = { pieces: Piece[]; placed: number; explode: number; active: boolean; onTarget: () => void }
type Item = { group: THREE.Group; center: THREE.Vector3; materials: THREE.MeshStandardMaterial[]; colors: string[] }

function geometry(part: Piece['partes'][number]) {
  const [a, b = 1, c = 1] = part.tamano
  if (part.forma === 'cilindro') return new THREE.CylinderGeometry(a, a, b, 40)
  if (part.forma === 'esfera') return new THREE.SphereGeometry(a, 32, 20)
  return new THREE.BoxGeometry(a, b, c)
}

export function Scene(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const refresh = useRef<() => void>(undefined)
  const [failed, setFailed] = useState(false)
  const { pieces } = props

  useEffect(() => {
    latest.current = props
    refresh.current?.()
  })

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
    const color = (name: string) => css.getPropertyValue('--color-' + name).trim() || '#E0E0E0'
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    element.append(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200)
    camera.position.set(8.5, 8, 11)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0.5, 2, 0)
    controls.minDistance = 8
    controls.maxDistance = 40
    controls.maxPolarAngle = Math.PI * 0.9
    scene.add(new THREE.HemisphereLight('#ffffff', '#bbbbbb', 2.2))
    const sun = new THREE.DirectionalLight('#ffffff', 2)
    sun.position.set(8, 14, 6)
    scene.add(sun, new THREE.GridHelper(20, 20, '#9e9e9e', '#E0E0E0'))

    const items: Item[] = pieces.map(piece => {
      const group = new THREE.Group()
      const materials: THREE.MeshStandardMaterial[] = []
      for (const part of piece.partes) {
        const material = new THREE.MeshStandardMaterial({ roughness: 0.55 })
        const mesh = new THREE.Mesh(geometry(part), material)
        mesh.position.set(...part.posicion)
        mesh.rotation.set(...part.rotacion.map(THREE.MathUtils.degToRad) as [number, number, number])
        materials.push(material)
        group.add(mesh)
      }
      const center = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
      scene.add(group)
      return { group, center, materials, colors: piece.partes.map(p => color(p.color)) }
    })
    const middle = new THREE.Vector3(0.5, 2.2, 0)

    let frame = 0
    let previous = -1
    let lastTime = 0
    const draw = (time: number) => {
      frame = 0
      // El avance depende del tiempo, no de los fotogramas por segundo.
      const ease = 1 - Math.exp(-(lastTime ? Math.min(time - lastTime, 1000) : 16) / 110)
      let moving = controls.update()
      const { placed, explode, active } = latest.current
      items.forEach(({ group, center, materials, colors }, i) => {
        const isPlaced = i < placed
        const isTarget = i === placed
        group.visible = isPlaced || isTarget
        materials.forEach((m, k) => {
          m.color.set(isPlaced ? colors[k] : color(active ? 'purpura' : 'amarillo'))
          m.transparent = !isPlaced
          m.opacity = isPlaced ? 1 : 0.35
          m.depthWrite = isPlaced
        })
        const goal = center.clone().sub(middle).multiplyScalar(isPlaced ? explode : 0)
        // Una pieza recién colocada cae desde arriba hasta su sitio.
        if (previous >= 0 && isPlaced && i >= previous && !reduced) group.position.y += 4
        if (reduced) group.position.copy(goal)
        else group.position.lerp(goal, ease)
        if (group.position.distanceTo(goal) > 0.01) moving = true
        else group.position.copy(goal)
      })
      previous = placed
      renderer.render(scene, camera)
      lastTime = moving ? time : 0
      if (moving) request()
    }
    const request = () => { frame ||= requestAnimationFrame(draw) }
    refresh.current = request
    controls.addEventListener('change', request)

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element
      renderer.setSize(w, h)
      camera.aspect = w / Math.max(h, 1)
      // En pantallas estrechas se aleja la cámara para que quepa el modelo.
      camera.fov = camera.aspect < 1.2 ? 52 : 40
      camera.updateProjectionMatrix()
      request()
    })
    resize.observe(element)

    // Un toque sin arrastre sobre la silueta coloca la pieza elegida.
    let down = [0, 0]
    const start = (e: PointerEvent) => { down = [e.clientX, e.clientY] }
    const end = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return
      const rect = renderer.domElement.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera)
      const target = items[latest.current.placed]
      if (target && ray.intersectObject(target.group).length) latest.current.onTarget()
    }
    renderer.domElement.addEventListener('pointerdown', start)
    renderer.domElement.addEventListener('pointerup', end)

    return () => {
      cancelAnimationFrame(frame)
      refresh.current = undefined
      resize.disconnect()
      controls.dispose()
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          object.geometry.dispose()
          object.material.dispose()
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [pieces])

  return <div ref={host} className="relative h-80 touch-none overflow-hidden rounded-2xl border-2 border-gris md:h-[34rem]">
    {failed && <p className="p-6">Este dispositivo no puede mostrar el modelo 3D. Puedes seguir el armado con las instrucciones y los botones.</p>}
  </div>
}
