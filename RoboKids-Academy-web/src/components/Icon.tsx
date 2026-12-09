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
  check: 'm5 12.500 4.500 4.500L19 7.500',
}
export type IconName = keyof typeof paths

export function Icon({ name, className = 'size-6', draw = false }: { name: IconName; className?: string; draw?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={'shrink-0 ' + className} fill="none" stroke="currentColor" strokeWidth={name === 'check' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} pathLength={draw ? 1 : undefined} className={draw ? 'draw' : undefined} />
  </svg>
}
