const paths = {
  inicio: 'M4 11 12 4l8 7v9h-6v-6h-4v6H4Z',
  kits: 'm12 3 8 4.500v9L12 21l-8-4.500v-9Zm0 9 8-4.500M12 12v9m0-9L4 7.500',
  programar: 'M4 5h9v3h3V5h4v6H4Zm0 8h4v3h3v-3h9v6H4Z',
  actividades: 'M6 3h12v18H6Zm3 5h6m-6 4h6m-6 4h3',
  logros: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm-4-1-2 7 6-3 6 3-2-7',
  horario: 'M4 6h16v14H4Zm0 4h16M8 3v5m8-5v5m-8 6h3v3H8Z',
  python: 'm8 8-4 4 4 4m8-8 4 4-4 4m-2-10-4 12',
  video: 'M4 5h16v14H4Zm6 4v6l5-3Z',
  cubo: 'm12 3 8 4.500v9L12 21l-8-4.500v-9Zm0 9 8-4.500M12 12v9m0-9L4 7.500',
  robotica: 'M8 8h8v8H8Zm-3 1h3m-3 6h3m8-6h3m-3 6h3M9 5v3m6-3v3m-6 8v3m6-3v3M5 5h14v14H5Z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  escuela: 'M3 10 12 5l9 5-9 5Zm4 2.5V17c3 2 7 2 10 0v-4.5M21 10v5',
  cerrar: 'm6 6 12 12M18 6 6 18',
  flecha: 'm9 6 6 6-6 6',
  nota: 'M5 4h14v16H5Zm4 6 2 2 4-4m-6 7h6',
  parcial: 'M4 20h16M7 16v-4m5 4V7m5 9v-6',
  comentario: 'M4 5h16v11H10l-6 4Zm4 4h8m-8 3h5',
  tablero: 'M4 4h7v7H4Zm9 0h7v4h-7Zm0 7h7v9h-7ZM4 14h7v6H4Z',
  agenda: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Zm0 13a3 3 0 0 1 3-3h11M9 8h6',
  bandeja: 'M4 13 6 5h12l2 8v6H4Zm0 0h5l1 2h4l1-2h5',
  enviar: 'M3 11 21 3l-7 18-3-7Zm8 3 10-11',
  lectura: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  circular: 'M4 10v4h3l8 4V6l-8 4Zm14-1a4 4 0 0 1 0 6M7 14l1 5h3l-1-4',
  alerta: 'M12 4 2 20h20Zm0 6v4m0 3v.5',
  clave: 'M6 11h12v10H6Zm3 0V8a3 3 0 0 1 6 0v3m-3 4v2',
  ausente: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 10c0-4 3-6 6-6s6 2 6 6m2-10h5',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2',
  persona: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-7 7-7s7 3 7 7',
  balanza: 'M12 4v16m-5 0h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0Zm14 0-3 6a3 3 0 0 0 6 0Z',
  lupa: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  imprimir: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 13h10v8H7Z',
  plan: 'M9 3h6v3H9ZM9 4.500H6V21h12V4.500h-3M9 11h6m-6 4h4',
  reporte: 'M12 3v9h9a9 9 0 1 1-9-9Zm3-1a7 7 0 0 1 7 7h-7Z',
  escudo: 'M12 3 4 6v6c0 5 3.500 8 8 9 4.500-1 8-4 8-9V6Zm-3 9 2 2 4-4',
  usuarios: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Zm-6 9c0-3.500 2.500-6 6-6s6 2.500 6 6m1-9a3 3 0 1 0 0-6m2 15c0-3-1.500-5-4-5.500',
  silencio: 'M4 10v4h3l5 4V6l-5 4Zm12-1 5 6m0-6-5 6',
  bloqueo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM6 6l12 12',
  historial: 'M3 12a9 9 0 1 0 3-6.700M3 4v4h4m5-1v5l3 2',
  mas: 'M12 5v14M5 12h14',
  check: 'm5 12.500 4.500 4.500L19 7.500',
}
export type IconName = keyof typeof paths

export function Icon({ name, className = 'size-6', draw = false }: { name: IconName; className?: string; draw?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={'shrink-0 ' + className} fill="none" stroke="currentColor" strokeWidth={name === 'check' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} pathLength={draw ? 1 : undefined} className={draw ? 'draw' : undefined} />
  </svg>
}
