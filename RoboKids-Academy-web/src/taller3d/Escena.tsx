'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import { liberar, leerMalla, malla } from './formas'
import { PLANO, type Modelo, type Pieza } from './modelo'

export type Vista = 'inicio' | 'frente' | 'atras' | 'arriba' | 'izquierda' | 'derecha'
export type Modo = 'mover' | 'rotar' | 'escalar'
export type EscenaApi = {
  vista(nombre: Vista): void
  zoom(factor: number): void
  /** Altura del punto más bajo de la selección, en milímetros. */
  alturaMinima(ids: string[]): number | null
  /** El modelo en STL binario, con el eje Z hacia arriba como esperan las impresoras 3D. */
  stl(): Blob | null
}
type Props = {
  modelo: Modelo; seleccion: string[]; modo: Modo; ajustar: boolean
  onSeleccionar: (id: string | null, sumar: boolean) => void
  /** Al soltar las manijas: la nueva posición, giro y medidas de cada pieza movida. */
  onTransformar: (cambios: Map<string, Pick<Pieza, 'posicion' | 'rotacion' | 'tamano'>>) => void
  onCamara: (css: string) => void
}

const direcciones: Record<Vista, THREE.Vector3> = {
  inicio: new THREE.Vector3(0.75, 0.7, 1), frente: new THREE.Vector3(0, 0.0001, 1), atras: new THREE.Vector3(0, 0.0001, -1),
  arriba: new THREE.Vector3(0, 1, 0.0001), izquierda: new THREE.Vector3(-1, 0.0001, 0), derecha: new THREE.Vector3(1, 0.0001, 0),
}
const modos = { mover: 'translate', rotar: 'rotate', escalar: 'scale' } as const

/** Plano de trabajo con las piezas y las manijas para mover, girar y escalar la selección. */
export const Escena = forwardRef<EscenaApi, Props>(function Escena(props, ref) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const api = useRef<EscenaApi & { sincronizar(): void }>(null)
  const [fallo, setFallo] = useState(false)

  useImperativeHandle(ref, () => ({
    vista: n => api.current?.vista(n), zoom: f => api.current?.zoom(f),
    alturaMinima: ids => api.current?.alturaMinima(ids) ?? null, stl: () => api.current?.stl() ?? null,
  }), [])

  useEffect(() => {
    latest.current = props
    api.current?.sincronizar()
  }, [props])

  useEffect(() => {
    const element = host.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { setFallo(true); return }
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.setClearColor('#EEF1F8')
    renderer.domElement.setAttribute('aria-hidden', 'true')
    renderer.domElement.className = 'block size-full touch-none'
    element.prepend(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000)
    const orbit = new OrbitControls(camera, renderer.domElement)
    orbit.enableDamping = !reducido
    orbit.maxPolarAngle = Math.PI * 0.495
    orbit.minDistance = 40
    orbit.maxDistance = 900
    scene.add(new THREE.HemisphereLight('#ffffff', '#c9d3e3', 2.3))
    const sol = new THREE.DirectionalLight('#ffffff', 1.8)
    sol.position.set(120, 260, 160)
    sol.castShadow = true
    sol.shadow.mapSize.set(2048, 2048)
    Object.assign(sol.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, far: 700 })
    scene.add(sol)

    // Plano azul con cuadrícula de 10 mm y líneas fuertes cada 50 mm.
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(PLANO, PLANO), new THREE.MeshStandardMaterial({ color: '#CFE0F7', roughness: 0.9 }))
    plano.rotation.x = -Math.PI / 2
    plano.receiveShadow = true
    const fina = new THREE.GridHelper(PLANO, PLANO / 10, '#A9C2E8', '#B6CDEE')
    const gruesa = new THREE.GridHelper(PLANO, PLANO / 50, '#3F51B5', '#6F86C9')
    fina.position.y = gruesa.position.y = 0.05
    scene.add(plano, fina, gruesa)

    const piezas = new THREE.Group()
    scene.add(piezas)
    const pivote = new THREE.Group()
    const transform = new TransformControls(camera, renderer.domElement)
    transform.setSize(0.9)
    scene.add(transform.getHelper())
    let mallas = new Map<string, THREE.Mesh>()
    let elegidas: THREE.Mesh[] = []

    let frame = 0
    const dibujar = () => {
      frame = 0
      const moviendo = orbit.update()
      renderer.render(scene, camera)
      const e = new THREE.Matrix4().extractRotation(camera.matrixWorldInverse).elements
      const n = (v: number) => Math.abs(v) < 1e-10 ? 0 : v
      latest.current.onCamara(`matrix3d(${n(e[0])},${n(-e[1])},${n(e[2])},0,${n(-e[4])},${n(e[5])},${n(-e[6])},0,${n(e[8])},${n(-e[9])},${n(e[10])},0,0,0,0,1)`)
      if (moviendo) pedir()
    }
    const pedir = () => { frame ||= requestAnimationFrame(dibujar) }
    orbit.addEventListener('change', pedir)
    transform.addEventListener('change', pedir)

    /** Vuelve a construir las piezas desde el modelo y coloca las manijas sobre la selección. */
    function sincronizar() {
      const { modelo, seleccion, modo, ajustar } = latest.current
      if (transform.dragging) return
      transform.detach()
      scene.remove(pivote)
      pivote.position.set(0, 0, 0); pivote.rotation.set(0, 0, 0); pivote.scale.set(1, 1, 1)
      for (const m of mallas.values()) { m.removeFromParent(); liberar(m) }
      mallas = new Map(modelo.piezas.map(p => [p.id, malla(p)]))
      for (const m of mallas.values()) piezas.add(m)
      elegidas = seleccion.flatMap(id => mallas.get(id) ?? [])
      for (const m of elegidas) (m.material as THREE.MeshStandardMaterial).emissive.set('#3F51B5').multiplyScalar(0.35)

      transform.setMode(modos[modo])
      if (elegidas.length === 1) {
        // Una pieza: las manijas giran y escalan en sus propios ejes; se mueve en los ejes del plano.
        transform.setSpace(modo === 'mover' ? 'world' : 'local')
        transform.attach(elegidas[0])
      } else if (elegidas.length > 1) {
        // Varias: un pivote en el centro de la selección las lleva juntas.
        const caja = new THREE.Box3()
        elegidas.forEach(m => caja.expandByObject(m))
        caja.getCenter(pivote.position)
        scene.add(pivote)
        pivote.updateMatrixWorld()
        elegidas.forEach(m => pivote.attach(m))
        transform.setSpace('world')
        transform.attach(pivote)
      }
      transform.setTranslationSnap(ajustar ? 5 : null)
      transform.setRotationSnap(ajustar ? THREE.MathUtils.degToRad(15) : null)
      transform.setScaleSnap(ajustar ? (elegidas.length > 1 ? 0.1 : 1) : null)
      pedir()
    }

    transform.addEventListener('objectChange', () => {
      // Con varias piezas, escalar es proporcional para no deformar las que están giradas.
      if (transform.mode === 'scale' && transform.object === pivote) {
        const s = pivote.scale
        const factor = [s.x, s.y, s.z].reduce((a, b) => Math.abs(b - 1) > Math.abs(a - 1) ? b : a, 1)
        s.setScalar(Math.max(0.05, factor))
      }
      // Una pieza no se escala hasta desaparecer.
      if (transform.mode === 'scale' && transform.object !== pivote && transform.object) {
        const s = transform.object.scale
        s.set(Math.max(1, s.x), Math.max(1, s.y), Math.max(1, s.z))
      }
    })
    transform.addEventListener('dragging-changed', event => {
      orbit.enabled = !event.value
      if (event.value) return
      scene.updateMatrixWorld(true)
      latest.current.onTransformar(new Map(elegidas.map(m => [m.userData.id as string, leerMalla(m)])))
    })

    function encuadre(nombre: Vista, animar = true) {
      const caja = new THREE.Box3().setFromObject(piezas)
      const esfera = caja.isEmpty() ? new THREE.Sphere(new THREE.Vector3(0, 10, 0), PLANO * 0.55) : caja.getBoundingSphere(new THREE.Sphere())
      esfera.radius = Math.max(esfera.radius, 60)
      const mitad = THREE.MathUtils.degToRad(camera.fov / 2)
      const ajuste = Math.min(mitad, Math.atan(Math.tan(mitad) * camera.aspect))
      const distancia = esfera.radius * 1.15 / Math.sin(ajuste)
      const fin = esfera.center.clone().addScaledVector(direcciones[nombre].clone().normalize(), distancia)
      if (!animar || reducido) {
        orbit.target.copy(esfera.center); camera.position.copy(fin); orbit.update(); return pedir()
      }
      const desde = camera.position.clone(), objetivo = orbit.target.clone(), t0 = performance.now()
      const paso = () => {
        const k = Math.min(1, (performance.now() - t0) / 320)
        const s = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
        camera.position.lerpVectors(desde, fin, s)
        orbit.target.lerpVectors(objetivo, esfera.center, s)
        orbit.update()
        renderer.render(scene, camera)
        if (k < 1) requestAnimationFrame(paso)
        else pedir()
      }
      paso()
    }

    api.current = {
      sincronizar,
      vista: encuadre,
      zoom(factor) {
        const offset = camera.position.clone().sub(orbit.target).multiplyScalar(factor)
        if (offset.length() < orbit.minDistance || offset.length() > orbit.maxDistance) return
        camera.position.copy(orbit.target).add(offset)
        orbit.update()
        pedir()
      },
      alturaMinima(ids) {
        const caja = new THREE.Box3()
        scene.updateMatrixWorld(true)
        ids.forEach(id => { const m = mallas.get(id); if (m) caja.expandByObject(m, true) })
        return caja.isEmpty() ? null : caja.min.y
      },
      stl() {
        if (!mallas.size) return null
        // Three usa Y hacia arriba; las impresoras, Z. Se gira el conjunto solo para exportarlo.
        const antes = piezas.rotation.x
        piezas.rotation.x = Math.PI / 2
        scene.updateMatrixWorld(true)
        const datos = new STLExporter().parse(piezas, { binary: true }) as DataView
        piezas.rotation.x = antes
        scene.updateMatrixWorld(true)
        return new Blob([datos.buffer as ArrayBuffer], { type: 'model/stl' })
      },
    }

    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = element
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      pedir()
    })
    resize.observe(element)
    camera.aspect = element.clientWidth / Math.max(1, element.clientHeight)
    sincronizar()
    encuadre('inicio', false)

    // Un toque sin arrastre elige la pieza; con Mayús la suma a la selección; en el vacío, la quita.
    const ray = new THREE.Raycaster()
    let abajo = [0, 0]
    const inicio = (e: PointerEvent) => { abajo = [e.clientX, e.clientY] }
    const fin = (e: PointerEvent) => {
      if (transform.dragging || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 5) return
      const rect = renderer.domElement.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2), camera)
      const hit = ray.intersectObjects([...mallas.values()], false)[0]
      latest.current.onSeleccionar(hit ? hit.object.userData.id as string : null, e.shiftKey)
    }
    renderer.domElement.addEventListener('pointerdown', inicio)
    renderer.domElement.addEventListener('pointerup', fin)

    return () => {
      api.current = null
      cancelAnimationFrame(frame)
      resize.disconnect()
      renderer.domElement.removeEventListener('pointerdown', inicio)
      renderer.domElement.removeEventListener('pointerup', fin)
      transform.detach()
      transform.dispose()
      orbit.dispose()
      for (const m of mallas.values()) liberar(m)
      plano.geometry.dispose(); (plano.material as THREE.Material).dispose()
      fina.dispose(); gruesa.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return <div ref={host} className="relative size-full">
    {fallo && <p className="p-6">Este dispositivo no puede mostrar el plano 3D. Prueba en otro navegador o en un computador.</p>}
  </div>
})
