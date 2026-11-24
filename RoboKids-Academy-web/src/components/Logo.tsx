import Image from 'next/image'

export function Logo({ className = 'h-16' }: { className?: string }) {
  return <Image src="/robokids-logo.png" width={600} height={218} alt="Robo Kids" priority className={`w-auto ${className}`} />
}
