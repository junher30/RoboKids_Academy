'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { createMascot } from '@/login/mascot'

export type Mascot3DProps = {
  className?: string
  animate?: boolean
  rotationY?: number
  onReady?: (root: THREE.Group) => void
}

/** Mascota Robo Kids lista para incrustar en páginas y experiencias Three.js. */
export function Mascot3D({ className = '', animate = true, rotationY = 0, onReady }: Mascot3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef({ animate, rotationY, onReady })
  latest.current = { animate, rotationY, onReady }

  useEffect(() => {
    const element = host.current
    if (!element) return
    const css = getComputedStyle(document.documentElement)
    const brand = (name: string) => css.getPropertyValue(`--color-${name}`).trim() || '#22252a'
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }) }
    catch { return }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.className = 'absolute inset-0 size-full'
    element.append(renderer.domElement)

    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight('#ffffff', '#a6bfd2', 2.2))
    const key = new THREE.DirectionalLight('#ffffff', 3)
    key.position.set(-4, 8, 9)
    scene.add(key)
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
    camera.position.set(0, 4.1, 13.4)
    camera.lookAt(0, 3.15, 0)
    const { root, thrust } = createMascot(brand)
    scene.add(root)
    latest.current.onReady?.(root)

    let raf = 0
    const clock = new THREE.Clock()
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      // Encaja el modelo en cualquier relación de aspecto.
      camera.position.z = Math.max(9, 12.5 * Math.max(1, 0.78 / camera.aspect))
    })
    resize.observe(element)
    const draw = () => {
      const t = clock.getElapsedTime()
      root.rotation.y = latest.current.rotationY + (latest.current.animate ? Math.sin(t * 0.35) * 0.12 : 0)
      root.position.y = latest.current.animate ? Math.sin(t * 1.8) * 0.08 : 0
      thrust(latest.current.animate ? t : 0.4)
      renderer.render(scene, camera)
      if (latest.current.animate) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      resize.disconnect()
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        object.geometry.dispose()
        ;[object.material].flat().forEach(material => material.dispose())
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={host} className={`relative size-full overflow-hidden ${className}`} aria-label="Mascota 3D de Robo Kids" role="img" />
}
