// El iframe tiene un origen opaco. Su worker puede detenerse incluso dentro de un bucle.
const documento = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'"><script>
onmessage = event => {
  if (event.source !== parent) return
  const { runtime, codigo, entrada } = event.data
  const port = event.ports[0]
  const url = URL.createObjectURL(new Blob([runtime], {type: 'text/javascript'}))
  const worker = new Worker(url)
  worker.onmessage = e => { if (typeof e.data === 'string') port.postMessage(e.data.slice(0, 21000)) }
  worker.onerror = () => port.postMessage('No se pudo ejecutar el intérprete.')
  worker.postMessage({ codigo, entrada })
}
</script>`

export async function ejecutar(codigo: string, entrada: string, signal: AbortSignal): Promise<string> {
  const respuesta = await fetch('/python/interprete.js', { signal })
  if (!respuesta.ok) throw new Error('No se pudo cargar la consola.')
  const runtime = await respuesta.text()
  signal.throwIfAborted()
  const frame = document.createElement('iframe')
  frame.hidden = true
  frame.setAttribute('sandbox', 'allow-scripts')
  const channel = new MessageChannel()
  let cleanup = () => {}
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => resolve('Tiempo agotado. Revisa la condición de tus ciclos.'), 8000)
      const abort = () => reject(new Error('Ejecución detenida.'))
      signal.addEventListener('abort', abort, { once: true })
      cleanup = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
      }
      channel.port1.onmessage = e => { cleanup(); resolve(e.data) }
      frame.onload = () => frame.contentWindow?.postMessage({ runtime, codigo, entrada }, '*', [channel.port2])
      frame.srcdoc = documento
      document.body.append(frame)
    })
  } finally {
    cleanup()
    channel.port1.close()
    frame.remove()
  }
}
