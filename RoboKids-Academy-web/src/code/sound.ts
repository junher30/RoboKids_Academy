// Sonidos cortos generados en el navegador: no se descarga ningún archivo.
let context: AudioContext | null = null

export function play(name: string) {
  try {
    context ??= new AudioContext()
    const notes = name === 'fanfarria' ? [523, 659, 784, 1047] : name === 'pop' ? [880] : [660]
    notes.forEach((frequency, i) => {
      const at = context!.currentTime + i * 0.11
      const oscillator = context!.createOscillator()
      const gain = context!.createGain()
      oscillator.type = name === 'pop' ? 'triangle' : 'square'
      oscillator.frequency.setValueAtTime(frequency, at)
      if (name === 'pop') oscillator.frequency.exponentialRampToValueAtTime(220, at + 0.12)
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.14)
      oscillator.connect(gain).connect(context!.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.16)
    })
  } catch {
    // Sin audio disponible, el programa sigue sin sonido.
  }
}
