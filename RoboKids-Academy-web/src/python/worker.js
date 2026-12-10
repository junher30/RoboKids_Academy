// Cada ejecución recibe un intérprete nuevo y una lista de líneas para input().
self.onmessage = async ({ data }) => {
  let salida = ''
  const entradas = data.entrada.split('\n')
  function escribir(texto) {
    if (salida.length + texto.length > 20000) throw new Error('La salida superó los 20 000 caracteres.')
    salida += texto
  }
  Sk.configure({
    __future__: Sk.python3,
    output: escribir,
    inputfunTakesPrompt: true,
    inputfun: pregunta => {
      escribir(pregunta)
      if (!entradas.length) throw new Error('Añade otra línea en Entrada para continuar.')
      const respuesta = entradas.shift()
      escribir(respuesta + '\n')
      return respuesta
    },
    read: ruta => {
      if (!Object.hasOwn(Sk.builtinFiles.files, ruta)) throw new Error('Módulo no disponible en este laboratorio.')
      return Sk.builtinFiles.files[ruta]
    },
  })
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<programa>', false, data.codigo, true))
    postMessage(salida || 'El programa terminó sin imprimir resultados.')
  } catch (error) {
    postMessage(salida + '\n' + String(error))
  }
}
