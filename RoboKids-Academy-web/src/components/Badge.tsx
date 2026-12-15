import { useId, type ReactNode } from 'react'
import { designFor, recognitions, type Design, type SchoolDesign, type TeacherDesign } from './badges'

type Point = [number, number]
type Look = { shape: Point[]; frame: string; panel: string; wings: string; ribbon: string; ink: string; emblem: string; label: string }

// Solo colores de la paleta (globals.css). Las luces y sombras se mezclan a partir de ellos.
const color = (name: string) => `var(--color-${name})`
const mix = (base: string, other: string, amount: number) => `color-mix(in srgb, ${base}, ${color(other)} ${Math.round(amount * 100)}%)`
/** Sombra: los dorados tiran a naranja y el naranja a rojo, para que no se vean sucios; el resto, a carbón. */
const shadow = (base: string, amount: number) => base === color('amarillo') ? mix(mix(base, 'naranja', Math.min(1, amount * 2.6)), 'carbon', amount * 0.3)
  : base === color('naranja') ? mix(mix(base, 'rojo', amount * 1.5), 'carbon', amount * 0.35) : mix(base, 'carbon', amount)
const silver = mix(color('blanco'), 'azul', 0.24)

const ring = (count: number, radius: (i: number) => number, turn = 0): Point[] => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * Math.PI * 2 - Math.PI / 2 + turn
  return [+(Math.cos(angle) * radius(i)).toFixed(2), +(Math.sin(angle) * radius(i)).toFixed(2)]
})

const shield: Point[] = [[0, -57], [44, -46], [49, -38], [47, 8], [27, 42], [0, 57], [-27, 42], [-47, 8], [-49, -38], [-44, -46]]
const chip: Point[] = [[-32, -51], [32, -51], [50, -33], [50, 33], [32, 51], [-32, 51], [-50, 33], [-50, -33]]
const teeth: Point[] = ring(40, i => i % 4 < 2 ? 60 : 51, -Math.PI / 40)

const medal: Point[] = ring(48, i => 53 + 4 * Math.cos(i / 48 * Math.PI * 2 * 12))
const square: Point[] = [[-40, -50], [40, -50], [50, -40], [50, 34], [0, 58], [-50, 34], [-50, -40]]
const hexagon: Point[] = ring(6, () => 58)
const octagon: Point[] = ring(8, () => 56, Math.PI / 8)
const school = (shape: Point[], frame: string, panel: string, ribbon: string, emblem: string, label: string): Look => ({
  shape, frame, panel: color(panel), wings: frame, ribbon: color(ribbon), emblem: color(emblem), label,
  ink: color(ribbon === 'amarillo' || ribbon === 'naranja' ? 'carbon' : 'blanco'),
})

const looks: Record<Design | SchoolDesign | TeacherDesign, Look> = {
  inspirador: school(medal, color('amarillo'), 'azul', 'rojo', 'blanco', 'INSPIRADOR'),
  innovador: school(hexagon, silver, 'purpura', 'naranja', 'blanco', 'INNOVADOR'),
  dedicacion: school(shield, color('amarillo'), 'marino', 'rojo', 'rojo', 'DEDICACIÓN'),
  puntualidad: school(octagon, silver, 'azul', 'amarillo', 'blanco', 'PUNTUAL'),
  equipo: school(square, color('amarillo'), 'purpura', 'azul', 'amarillo', 'EN EQUIPO'),
  liderazgo: school(shield, color('naranja'), 'rojo', 'purpura', 'amarillo', 'LIDERAZGO'),
  guia: school(medal, silver, 'marino', 'azul', 'blanco', 'GRAN GUÍA'),
  comunicacion: school(octagon, color('amarillo'), 'rojo', 'azul', 'blanco', 'COMUNICA'),
  excelencia: school(medal, color('amarillo'), 'purpura', 'rojo', 'amarillo', 'EXCELENCIA'),
  destacado: school(medal, silver, 'azul', 'amarillo', 'amarillo', 'DESTACADO'),
  responsable: school(shield, color('amarillo'), 'azul', 'purpura', 'blanco', 'RESPONSABLE'),
  superacion: school(hexagon, color('amarillo'), 'rojo', 'azul', 'amarillo', 'SUPERACIÓN'),
  constancia: school(shield, silver, 'purpura', 'naranja', 'naranja', 'CONSTANCIA'),
  matematicas: school(square, color('amarillo'), 'azul', 'rojo', 'blanco', 'MATEMÁTICAS'),
  lenguaje: school(square, color('naranja'), 'purpura', 'amarillo', 'blanco', 'LENGUAJE'),
  ciencias: school(octagon, silver, 'marino', 'purpura', 'amarillo', 'CIENCIAS'),
  ingles: school(octagon, color('amarillo'), 'rojo', 'azul', 'blanco', 'INGLÉS'),
  sociales: school(medal, color('naranja'), 'azul', 'amarillo', 'amarillo', 'SOCIALES'),
  tecnologia: school(chip, color('amarillo'), 'purpura', 'azul', 'blanco', 'TECNOLOGÍA'),
  arte: school(square, silver, 'naranja', 'purpura', 'blanco', 'ARTE'),
  deporte: school(octagon, color('naranja'), 'marino', 'rojo', 'blanco', 'DEPORTE'),
  valores: school(hexagon, silver, 'purpura', 'rojo', 'rojo', 'VALORES'),
  velocidad: { shape: shield, frame: color('amarillo'), panel: color('rojo'), wings: color('amarillo'), ribbon: color('naranja'), ink: color('carbon'), emblem: color('blanco'), label: 'VELOZ' },
  energia: { shape: ring(6, () => 58), frame: color('naranja'), panel: color('purpura'), wings: color('naranja'), ribbon: color('azul'), ink: color('blanco'), emblem: color('amarillo'), label: 'ENERGÍA' },
  invento: { shape: ring(20, () => 51, Math.PI / 20), frame: color('amarillo'), panel: color('azul'), wings: silver, ribbon: color('purpura'), ink: color('blanco'), emblem: color('amarillo'), label: 'INVENTO' },
  codigo: { shape: chip, frame: silver, panel: color('marino'), wings: silver, ribbon: color('amarillo'), ink: color('carbon'), emblem: color('blanco'), label: 'CÓDIGO' },
  construccion: { shape: ring(5, () => 60), frame: silver, panel: color('naranja'), wings: silver, ribbon: color('azul'), ink: color('blanco'), emblem: color('amarillo'), label: 'TALLER' },
  robot: { shape: ring(10, i => i % 2 ? 45 : 63), frame: color('amarillo'), panel: color('azul'), wings: color('amarillo'), ribbon: color('rojo'), ink: color('blanco'), emblem: color('blanco'), label: 'ROBOT' },
}

const points = (list: Point[]) => list.map(p => p.join(',')).join(' ')
const scaled = (list: Point[], k: number): Point[] => list.map(([x, y]) => [+(x * k).toFixed(2), +(y * k).toFixed(2)])

/** Marco biselado, como el escudo del logo: cada cara se aclara u oscurece según hacia dónde mira (luz arriba a la izquierda). */
function Bevel({ shape, from, to, base }: { shape: Point[]; from: number; to: number; base: string }) {
  const outer = scaled(shape, from), inner = scaled(shape, to)
  return <>{outer.map((a, i) => {
    const j = (i + 1) % outer.length, b = outer[j]!
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const light = ((b[1] - a[1]) * -0.45 + (b[0] - a[0]) * 0.89) / length
    const fill = light > 0 ? mix(base, 'blanco', light * 0.5) : shadow(base, -light * 0.34)
    return <polygon key={i} points={points([a, b, inner[j]!, inner[i]!])} fill={fill} stroke={fill} strokeWidth=".5" strokeLinejoin="round" />
  })}</>
}

const blades: Point[][] = [
  [[40, -22], [84, -52], [95, -52], [82, -28], [44, -6]],
  [[42, -6], [80, -24], [91, -23], [78, -4], [44, 8]],
  [[42, 8], [74, 0], [84, 2], [71, 16], [42, 20]],
]
/** Alas de placas mecánicas con la línea de circuito del logo. */
function Wing({ base, flip }: { base: string; flip?: boolean }) {
  return <g transform={flip ? 'scale(-1 1)' : undefined}>{blades.map((b, i) => <g key={i}>
    <polygon points={points(b)} fill={shadow(base, 0.24)} />
    <polygon points={points([b[0]!, b[1]!, b[2]!, [(b[2]![0] + b[3]![0]) / 2 - 5, (b[2]![1] + b[3]![1]) / 2], [b[4]![0], (b[0]![1] + b[4]![1]) / 2]])} fill={mix(base, 'blanco', 0.3)} />
    <circle cx={b[1]![0] - 1} cy={b[1]![1] + 7} r="2.6" fill={shadow(base, 0.42)} />
  </g>)}</g>
}

/** Laurel de la plataforma escolar, en lugar de las alas de Robótica. */
function Laurel({ base, flip }: { base: string; flip?: boolean }) {
  return <g transform={flip ? 'scale(-1 1)' : undefined}>
    <path d="M52 34Q84 4 66-44" fill="none" stroke={shadow(base, 0.3)} strokeWidth="3" strokeLinecap="round" />
    {[[66, 20, 62], [74, 3, 40], [76, -15, 20], [73, -32, 2], [67, -48, -18]].map(([x, y, turn]) => <g key={y} transform={`translate(${x} ${y})`}>
      {[turn!, turn! - 62].map((angle, i) => <g key={i} transform={`rotate(${angle})`}>
        <path d="M0 0C-8-7-7-16 0-23 7-16 8-7 0 0Z" fill={shadow(base, 0.16)} /><path d="M0 0C-8-7-7-16 0-23Z" fill={mix(base, 'blanco', 0.3)} />
      </g>)}
    </g>)}
  </g>
}

const star = ring(10, i => i % 2 ? 0.45 : 1)
/** Estrellas de los reconocimientos para docentes. */
function Stars({ base, flip }: { base: string; flip?: boolean }) {
  return <g transform={flip ? 'scale(-1 1)' : undefined}>{([[65, -44, 9], [76, -18, 13], [72, 12, 10]] as const).map(([x, y, size]) => <g key={y} transform={`translate(${x} ${y})`}>
    <polygon points={points(scaled(star, size))} fill={mix(base, 'blanco', 0.25)} stroke={shadow(base, 0.25)} strokeWidth="1.500" strokeLinejoin="round" />
    <polygon points={points(scaled(star, size).filter(([px]) => px >= -0.01))} fill={shadow(base, 0.12)} />
  </g>)}</g>
}

function emblem(design: Design | SchoolDesign | TeacherDesign, main: string, cut: string): ReactNode {
  const shade = shadow(main, 0.22)
  const stroke = { fill: 'none', stroke: main, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  switch (design) {
    case 'inspirador': return <>
      <path d="M0-22 30-9 0 4-30-9Z" fill={main} /><path d="M-17 0v12c9 8 25 8 34 0V0L0 8Z" fill={shade} />
      <path d="M23-8V8" {...stroke} stroke={color('amarillo')} strokeWidth="3" /><circle cx="23" cy="11" r="4" fill={color('amarillo')} />
    </>
    case 'innovador': return <g transform="rotate(38)">
      <path d="M-8 8-17 17v-12l8-9ZM8 8l9 9v-12l-8-9Z" fill={color('rojo')} /><path d="M-6 13Q0 34 6 13Z" fill={color('amarillo')} />
      <path d="M0-30C13-18 12 0 8 13H-8C-12 0-13-18 0-30Z" fill={main} /><circle cy="-8" r="5" fill={cut} />
    </g>
    case 'dedicacion': return <>
      <path d="M0-11c-7-6-23-5-23 10C-23 13-11 24 0 19 11 24 23 13 23-1 23-16 7-17 0-11Z" fill={main} stroke={color('blanco')} strokeWidth="2.500" />
      <path d="M0-12q0-8 4-12" {...stroke} stroke={color('blanco')} strokeWidth="3.500" /><path d="M5-17q4-10 15-8-3 10-15 8Z" fill={color('amarillo')} />
      <path d="M-15-3q-1 6 2 10" {...stroke} stroke={color('blanco')} strokeWidth="3" />
    </>
    case 'puntualidad': return <>
      <circle cy="-1" r="23" fill={main} /><circle cy="-1" r="17.500" fill={mix(cut, 'blanco', 0.85)} />
      <path d="M0-13V-1l8 6" {...stroke} stroke={cut} strokeWidth="4.500" /><circle cy="-1" r="3" fill={color('rojo')} />
    </>
    case 'equipo': return <>
      <circle cx="-14" cy="-9" r="7.500" fill={shade} /><circle cx="14" cy="-9" r="7.500" fill={shade} />
      <path d="M-28 17c0-13 5-18 14-18s14 5 14 18ZM0 17c0-13 5-18 14-18s14 5 14 18Z" fill={shade} />
      <circle cy="-13" r="9" fill={main} stroke={cut} strokeWidth="2.500" /><path d="M-16 20C-16 5-10-2 0-2S16 5 16 20Z" fill={main} stroke={cut} strokeWidth="2.500" />
    </>
    case 'liderazgo': return <>
      <path d="m-25-14 13 11L0-22l12 19 13-11-5 25h-40Z" fill={main} /><path d="m0-22 12 19 13-11-5 25H0Z" fill={shade} />
      <path d="M-20 15h40v5h-40Z" fill={main} /><circle cx="-25" cy="-15" r="3" fill={main} /><circle cx="25" cy="-15" r="3" fill={main} /><circle cy="-23" r="3.500" fill={main} /><circle cy="4" r="4" fill={color('blanco')} />
    </>
    case 'guia': return <>
      <circle cy="-1" r="22" fill={cut} stroke={main} strokeWidth="5" />
      <path d="M11-12 4 3-4-5Z" fill={color('rojo')} stroke={color('rojo')} strokeWidth="1.500" strokeLinejoin="round" /><path d="M-11 10 4 3-4-5Z" fill={main} /><circle cy="-1" r="2.500" fill={color('amarillo')} />
    </>
    case 'comunicacion': return <>
      <path d="M-22-8h11l20-13v34L-11 4h-11q-4 0-4-4v-4q0-4 4-4Z" fill={main} /><path d="M-17 4h9l3 15h-8Z" fill={shade} />
      <path d="M15-10q6 6 0 13M21-16q11 12 0 25" {...stroke} stroke={color('amarillo')} strokeWidth="3.500" />
    </>
    case 'excelencia': return <>
      <path d="M-12-19h-9c0 11 4 16 12 17M12-19h9c0 11-4 16-12 17" {...stroke} strokeWidth="4" />
      <path d="M-14-24h28c0 16-3 27-14 30-11-3-14-14-14-30Z" fill={main} /><path d="M0-24h14c0 16-3 27-14 30Z" fill={shade} />
      <path d="M-3 5h6v8h-6ZM-11 13h22v6h-22Z" fill={main} />
    </>
    case 'destacado': return <><polygon points={points(ring(10, i => i % 2 ? 11 : 26))} fill={main} /><polygon points={points(ring(10, i => i % 2 ? 11 : 26).filter(([x]) => x >= -0.01))} fill={shade} /></>
    case 'responsable': return <>
      <rect x="-18" y="-21" width="36" height="42" rx="5" fill={main} /><rect x="-9" y="-26" width="18" height="9" rx="3" fill={color('amarillo')} />
      <path d="m-12-8 3 3 5-6M-12 7l3 3 5-6M2-7h10M2 8h10" {...stroke} stroke={cut} strokeWidth="3.500" />
    </>
    case 'superacion': return <>
      <path d="M-24 19V7h12V-3H0v-10h12v32Z" fill={main} /><path d="M0 19V-13h12v32Z" fill={shade} />
      <path d="m-22-6 18-16m-11-1 12 0v11" {...stroke} stroke={color('blanco')} strokeWidth="4" />
    </>
    case 'constancia': return <>
      <path d="M2-27c3 10 17 15 17 31a19 19 0 0 1-38 1c0-9 6-13 8-20 4 2 6 5 6 8 5-5 8-12 7-20Z" fill={main} />
      <path d="M1-5c2 6 9 8 9 15a10 10 0 0 1-20 0C-10 3-1 2 1-5Z" fill={color('amarillo')} />
    </>
    case 'matematicas': return <path d="M-21-13h14M-14-20v14M8-13h13M-19 6l10 10M-9 6l-10 10M8 7h13M8 15h13" {...stroke} />
    case 'lenguaje': return <>
      <path d="M0-14c-7-6-16-7-26-6v34c10-1 19 0 26 6Z" fill={main} /><path d="M0-14c7-6 16-7 26-6v34c-10-1-19 0-26 6Z" fill={shade} />
      <path d="M-20-10c5 0 10 1 14 3M-20-1c5 0 10 1 14 3M20-10c-5 0-10 1-14 3M20-1c-5 0-10 1-14 3" {...stroke} stroke={cut} strokeWidth="2.500" />
    </>
    case 'ciencias': return <>
      <path d="M-7-23V-7l-14 22q-2 6 4 6h34q6 0 4-6L7-7v-16Z" fill={color('blanco')} /><path d="M-12 1h24l9 14q2 6-4 6h-34q-6 0-4-6Z" fill={main} />
      <path d="M-11-24h22" {...stroke} stroke={color('blanco')} /><circle cx="-5" cy="12" r="3" fill={cut} /><circle cx="6" cy="8" r="2.200" fill={cut} />
    </>
    case 'ingles': return <>
      <path d="M-20-21h40q6 0 6 6V6q0 6-6 6H-4l-11 10V12h-5q-6 0-6-6v-21q0-6 6-6Z" fill={main} />
      <path d="M-13-13V4M-1-13V4M-13-4.500H-1M11-5V4M11-12v.1" {...stroke} stroke={cut} strokeWidth="4.500" />
    </>
    case 'sociales': return <>
      <circle r="23" cy="-1" fill={main} /><path d="M0-24a23 23 0 0 1 0 46Z" fill={shade} />
      <path d="M-23-1h46M0-24v46M0-24c-14 13-14 33 0 46M0-24c14 13 14 33 0 46" {...stroke} stroke={cut} strokeWidth="2.800" />
    </>
    case 'tecnologia': return <>
      <rect x="-25" y="-21" width="50" height="33" rx="5" fill={main} /><rect x="-20" y="-16" width="40" height="23" rx="2" fill={cut} />
      <path d="M-3 12h6v6h-6ZM-13 17h26v4h-26Z" fill={main} /><path d="m-12-9 5 5-5 5M-1 2h9" {...stroke} stroke={color('amarillo')} strokeWidth="3.500" />
    </>
    case 'arte': return <>
      <path d="M0-23c-15 0-26 9-26 21S-14 20-2 20c7 0 4-6 3-9-1-4 2-6 7-6h7c7 0 11-4 11-9 0-11-11-19-26-19Z" fill={main} />
      <circle cx="-15" cy="-5" r="4" fill={color('rojo')} /><circle cx="-5" cy="-14" r="4" fill={color('azul')} /><circle cx="8" cy="-13" r="4" fill={color('amarillo')} /><circle cx="17" cy="-5" r="4" fill={color('purpura')} />
    </>
    case 'deporte': return <>
      <circle r="23" cy="-1" fill={main} /><polygon points={points(ring(5, () => 9).map(([x, y]): Point => [x, y - 1]))} fill={cut} />
      <path d={ring(5, () => 1).map(([x, y]) => `M${(x * 9).toFixed(1)} ${(y * 9 - 1).toFixed(1)}L${(x * 18).toFixed(1)} ${(y * 18 - 1).toFixed(1)}`).join('')} {...stroke} stroke={cut} strokeWidth="3" />
      <path d={ring(5, () => 23).map(([x, y], i) => { const t = (i / 5) * 360; return `M${x} ${y - 1}m${(Math.cos((t + 180) * Math.PI / 180) * 8).toFixed(1)} ${(Math.sin((t + 180) * Math.PI / 180) * 8).toFixed(1)}L${(x * 0.76).toFixed(1)} ${(y * 0.76 - 1).toFixed(1)}L${(x + Math.cos(t * Math.PI / 180) * 8).toFixed(1)} ${(y - 1 + Math.sin(t * Math.PI / 180) * 8).toFixed(1)}Z` }).join('')} fill={cut} />
    </>
    case 'valores': return <><path d="M0 21C-40-4-22-32 0-14 22-32 40-4 0 21Z" fill={main} stroke={color('blanco')} strokeWidth="3" /><path d="M-15-11c-4 3-4 8-1 12" {...stroke} stroke={color('blanco')} strokeWidth="3.500" /></>
    case 'velocidad': return <>
      <path d="M-17-22v44" stroke={main} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M-14-21c12-5 20 5 34 0v25c-14 5-22-5-34 0Z" fill={main} />
      <path d="M-5.500-22.500c3 .5 6 1.500 8.500 2.200v8.300c-2.500-.7-5.500-1.700-8.500-2.200ZM11.500-19.500c2.700 0 5.500-.4 8.500-1.500v8.300c-3 1.100-5.800 1.500-8.500 1.500ZM-14-12.700c3-1.200 5.800-1.500 8.500-1.500v8.300c-2.700 0-5.500.3-8.500 1.500ZM3-12c2.900.7 5.700.9 8.500.8v8.300C8.700-2.800 5.900-3 3-3.700ZM-5.500-5.900c3 .5 6 1.500 8.500 2.200v8.300C.5 3.900-2.500 2.900-5.500 2.400ZM11.500-2.900c2.700 0 5.500-.4 8.500-1.500V4c-3 1.100-5.800 1.500-8.500 1.500Z" fill={cut} />
    </>
    case 'energia': return <><path d="M6-26-17 4h13l-5 22L17-7H3Z" fill={main} /><path d="M6-26-17 4h13L3-7Z" fill={mix(main, 'blanco', 0.4)} /></>
    case 'invento': return <>
      <path d="M0-25a17 17 0 0 0-9.500 31.100V11h19V6.100A17 17 0 0 0 0-25Z" fill={main} />
      <path d="M0-25a17 17 0 0 0-9.500 31.100V11H0Z" fill={mix(main, 'blanco', 0.35)} />
      <path d="M-6-8 0-2l6-6M0-2V10" fill="none" stroke={cut} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-8 15H8M-5 21H5" stroke={main} strokeWidth="4" strokeLinecap="round" />
    </>
    case 'codigo': return <path d="m-13-13-13 13 13 13M13-13 26 0 13 13M6-19-6 19" fill="none" stroke={main} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    case 'construccion': return <>
      <path d="M0-25 22-13 0-1-22-13Z" fill={mix(main, 'blanco', 0.5)} /><path d="M-22-13 0-1v25l-22-12Z" fill={main} /><path d="M22-13 0-1v25l22-12Z" fill={shade} />
      <ellipse cx="0" cy="-13" rx="8" ry="4.300" fill={main} />
    </>
    case 'robot': return <>
      <path d="M0-16v-7" stroke={main} strokeWidth="4" /><circle cy="-24" r="4" fill={color('amarillo')} />
      <rect x="-26" y="-7" width="8" height="15" rx="3" fill={shade} /><rect x="18" y="-7" width="8" height="15" rx="3" fill={shade} />
      <rect x="-21" y="-17" width="42" height="35" rx="10" fill={main} /><rect x="-15" y="-10" width="30" height="20" rx="7" fill={cut} />
      <path d="M-9 1a3.500 3.500 0 0 1 7 0M2 1a3.500 3.500 0 0 1 7 0" fill="none" stroke={color('amarillo')} strokeWidth="3" strokeLinecap="round" />
    </>
  }
}

/** Insignia: con `name` elige un diseño de Robótica; con `design`, uno de la plataforma escolar o un reconocimiento para docentes. Es decorativa: el nombre siempre va escrito al lado. Sin ganar, conserva la forma en gris. */
export function Badge({ earned, className = 'w-28', ...which }: { earned: boolean; className?: string } & ({ name: string } | { design: SchoolDesign | TeacherDesign })) {
  const id = useId()
  const design = 'design' in which ? which.design : designFor(which.name)
  const Side = !('design' in which) ? Wing : recognitions.some(r => r.design === design) ? Stars : Laurel
  const gray = color('gris'), look = looks[design]
  const c = earned ? look : { ...look, frame: gray, wings: gray, panel: mix(gray, 'carbon', 0.3), ribbon: gray, ink: color('carbon'), emblem: color('blanco') }
  const right = scaled(c.shape, 0.8).filter(([x]) => x >= -0.01)
  const dark = shadow(c.ribbon, 0.2), edge = mix(c.ribbon, 'blanco', 0.45)
  return <svg viewBox="-98 -76 196 146" aria-hidden="true" className={`h-auto shrink-0 ${earned ? '' : 'opacity-80 grayscale'} ${className}`}>
    <Side base={c.wings} /><Side base={c.wings} flip />
    <g transform="translate(0 -8)">
      {design === 'invento' && <polygon points={points(teeth)} fill={shadow(c.frame, 0.2)} stroke={shadow(c.frame, 0.2)} strokeWidth="3" strokeLinejoin="round" />}
      {design === 'codigo' && [-21, -7, 7, 21].map(x => <path key={x} d={`M${x}-59V59`} stroke={shadow(c.frame, 0.3)} strokeWidth="6" strokeLinecap="round" />)}
      <polygon points={points(c.shape)} fill={shadow(c.frame, 0.3)} stroke={shadow(c.frame, 0.3)} strokeWidth="4" strokeLinejoin="round" />
      <Bevel shape={c.shape} from={1} to={0.88} base={c.frame} />
      <Bevel shape={scaled(c.shape, -1).map(([x, y]): Point => [-x, -y])} from={0.88} to={0.8} base={c.frame} />
      <polygon points={points(scaled(c.shape, 0.8))} fill={mix(c.panel, 'blanco', 0.05)} />
      <polygon points={points(right)} fill={shadow(c.panel, 0.12)} />
      <g transform="translate(0 -10)">{emblem(design, c.emblem, c.panel)}</g>
    </g>
    <path d="M-56 30-82 36l10 12-6 15 34-9V38ZM56 30 82 36 72 48l6 15-34-9V38Z" fill={dark} stroke={edge} strokeWidth="2" strokeLinejoin="round" />
    <path d="M-44 54-58 46V38ZM44 54 58 46V38Z" fill={shadow(c.ribbon, 0.55)} />
    <path d="M-60 22Q0 10 60 22V47Q0 35-60 47Z" fill={c.ribbon} stroke={edge} strokeWidth="2.500" strokeLinejoin="round" />
    <path id={id} d="M-58 40.500Q0 28.500 58 40.500" fill="none" />
    <text fill={c.ink} fontSize={Math.min(17, 138 / c.label.length)} fontWeight="800" textAnchor="middle" letterSpacing={c.label.length > 8 ? 0.4 : 1}><textPath href={'#' + id} startOffset="50%">{c.label}</textPath></text>
  </svg>
}
