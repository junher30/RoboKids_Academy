import * as Blockly from 'blockly'
import { pythonGenerator, Order } from 'blockly/python'
import * as Es from 'blockly/msg/es'

// Importa este módulo solo en el navegador.
Blockly.setLocale(Es as unknown as Record<string, string>)

// Bandera verde del bloque de inicio, como la de Scratch.
const flag = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 21V3" stroke="#2E7D32" stroke-width="2.5" stroke-linecap="round"/><path d="M6 4c4-2 6 2 12 0v9c-6 2-8-2-12 0Z" fill="#4CBF56" stroke="#2E7D32" stroke-width="1.5"/></svg>')
const seconds = { type: 'input_value', name: 'SEGUNDOS', check: 'Number' }
const statement = { previousStatement: null, nextStatement: null }

if (!Blockly.Blocks.rk_inicio) {
  Blockly.defineBlocksWithJsonArray([
    { type: 'rk_inicio', message0: 'al hacer clic en %1', args0: [{ type: 'field_image', src: flag, width: 24, height: 24, alt: 'bandera verde' }], nextStatement: null, style: 'eventos', hat: 'cap' },
    { type: 'rk_avanzar', message0: 'avanzar %1 pasos', args0: [{ type: 'input_value', name: 'PASOS', check: 'Number' }], ...statement, style: 'movimiento' },
    { type: 'rk_girar', message0: 'girar %1', args0: [{ type: 'field_dropdown', name: 'LADO', options: [['a la derecha', 'DER'], ['a la izquierda', 'IZQ']] }], ...statement, style: 'movimiento' },
    { type: 'rk_orientar', message0: 'apuntar hacia el %1', args0: [{ type: 'field_dropdown', name: 'RUMBO', options: [['este', 'este'], ['sur', 'sur'], ['oeste', 'oeste'], ['norte', 'norte']] }], ...statement, style: 'movimiento' },
    { type: 'rk_salida', message0: 'ir a la salida', ...statement, style: 'movimiento' },
    { type: 'rk_recoger', message0: 'recoger estrella', ...statement, style: 'movimiento' },
    { type: 'rk_decir', message0: 'decir %1', args0: [{ type: 'field_input', name: 'TEXTO', text: '¡Hola!' }], ...statement, style: 'apariencia' },
    { type: 'rk_decir_por', message0: 'decir %1 durante %2 segundos', args0: [{ type: 'field_input', name: 'TEXTO', text: '¡Hola!' }, seconds], ...statement, style: 'apariencia' },
    { type: 'rk_mostrar', message0: 'mostrar valor %1', args0: [{ type: 'input_value', name: 'VALOR' }], ...statement, style: 'apariencia' },
    { type: 'rk_sonido', message0: 'tocar sonido %1', args0: [{ type: 'field_dropdown', name: 'SONIDO', options: [['bip', 'bip'], ['pop', 'pop'], ['fanfarria', 'fanfarria']] }], ...statement, style: 'sonido' },
    { type: 'rk_esperar', message0: 'esperar %1 segundos', args0: [seconds], ...statement, style: 'loop_blocks' },
    { type: 'rk_siempre', message0: 'por siempre %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], previousStatement: null, style: 'loop_blocks' },
    { type: 'rk_detener', message0: 'detener todo', previousStatement: null, style: 'loop_blocks' },
    { type: 'rk_leer', message0: '%1', args0: [{ type: 'field_dropdown', name: 'DATO', options: [['columna del robot', 'columna'], ['fila del robot', 'fila'], ['estrellas pendientes', 'pendientes'], ['casillas libres delante', 'distancia_libre']] }], output: 'Number', style: 'sensores' },
    { type: 'rk_pared', message0: '¿hay pared delante?', output: 'Boolean', style: 'sensores' },
    { type: 'rk_meta', message0: '¿está en la meta?', output: 'Boolean', style: 'sensores' },
    { type: 'rk_estrella', message0: '¿hay una estrella aquí?', output: 'Boolean', style: 'sensores' },
  ])
  const py = pythonGenerator.forBlock
  const time = (b: Blockly.Block, g: typeof pythonGenerator) => g.valueToCode(b, 'SEGUNDOS', Order.NONE) || '0'
  py.rk_inicio = () => ''
  py.rk_avanzar = (b, g) => `robot.avanzar(${g.valueToCode(b, 'PASOS', Order.NONE) || '0'})\n`
  py.rk_girar = b => `robot.girar_${b.getFieldValue('LADO') === 'IZQ' ? 'izquierda' : 'derecha'}()\n`
  py.rk_orientar = b => 'robot.apuntar(' + JSON.stringify(b.getFieldValue('RUMBO')) + ')\n'
  py.rk_salida = () => 'robot.ir_a_la_salida()\n'
  py.rk_recoger = () => 'robot.recoger_estrella()\n'
  py.rk_decir = b => 'robot.decir(' + JSON.stringify(String(b.getFieldValue('TEXTO'))) + ')\n'
  py.rk_decir_por = (b, g) => 'robot.decir(' + JSON.stringify(String(b.getFieldValue('TEXTO'))) + ', ' + time(b, g) + ')\n'
  py.rk_mostrar = (b, g) => 'print(' + (g.valueToCode(b, 'VALOR', Order.NONE) || '0') + ')\n'
  py.rk_sonido = b => 'robot.sonar(' + JSON.stringify(b.getFieldValue('SONIDO')) + ')\n'
  py.rk_esperar = (b, g) => 'time.sleep(' + time(b, g) + ')\n'
  py.rk_siempre = (b, g) => 'while True:\n' + (g.statementToCode(b, 'DO') || g.INDENT + 'pass\n')
  py.rk_detener = () => 'raise SystemExit\n'
  py.rk_leer = b => ['robot.' + b.getFieldValue('DATO') + '()', Order.FUNCTION_CALL]
  py.rk_pared = () => ['robot.hay_pared()', Order.FUNCTION_CALL]
  py.rk_meta = () => ['robot.en_la_meta()', Order.FUNCTION_CALL]
  py.rk_estrella = () => ['robot.hay_estrella()', Order.FUNCTION_CALL]
}

// Familias de color de Scratch, oscurecidas lo justo para que el texto blanco se lea.
export const families = {
  movimiento: ['Movimiento', '#3D74D6'], apariencia: ['Apariencia', '#7C55D6'], sonido: ['Sonido', '#B04CB0'], eventos: ['Eventos', '#B07F00'],
  control: ['Control', '#C26A00'], sensores: ['Sensores', '#2A86A8'], operadores: ['Operadores', '#3A8F45'], variables: ['Variables', '#C45A00'],
  bloques: ['Mis bloques', '#C8385C'],
} as const
const style = (colourPrimary: string) => ({ colourPrimary })
const f = families
const theme = Blockly.Theme.defineTheme('robokids', {
  name: 'robokids',
  base: Blockly.Themes.Classic,
  blockStyles: {
    movimiento: style(f.movimiento[1]), apariencia: style(f.apariencia[1]), sonido: style(f.sonido[1]), eventos: style(f.eventos[1]),
    loop_blocks: style(f.control[1]), logic_blocks: style(f.operadores[1]), sensores: style(f.sensores[1]), math_blocks: style(f.operadores[1]),
    variable_blocks: style(f.variables[1]), procedure_blocks: style(f.bloques[1]),
  },
  categoryStyles: Object.fromEntries(Object.entries(f).map(([key, [, colour]]) => [key, { colour }])),
  componentStyles: { workspaceBackgroundColour: '#F9F9FB', toolboxBackgroundColour: '#FFFFFF', toolboxForegroundColour: '#575E75', flyoutBackgroundColour: '#F0F1F5', flyoutForegroundColour: '#575E75', flyoutOpacity: 1, scrollbarColour: '#CED3DD' },
  fontStyle: { family: 'Montserrat Variable, sans-serif', weight: '700', size: 12 },
})

const n = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } })
const block = (type: string, inputs?: object, fields?: object) => ({ kind: 'block', type, inputs, fields })
const label = (text: string) => ({ kind: 'label', text })
const category = (key: keyof typeof families, contents: object[], custom?: string) => ({
  kind: 'category', name: families[key][0], categorystyle: key,
  // Una categoría dinámica no lleva contenido propio, y una fija no lleva `custom`.
  ...(custom ? { custom } : { contents }),
  // Círculo de color sobre el nombre, como en la columna de categorías de Scratch.
  cssconfig: { row: 'blocklyToolboxCategory rk-cat rk-cat-' + key, icon: 'blocklyToolboxCategoryIcon rk-dot' },
})
const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    category('movimiento', [block('rk_avanzar', { PASOS: n(1) }), block('rk_girar'), block('rk_orientar'), block('rk_salida'), block('rk_recoger')]),
    category('apariencia', [block('rk_decir_por', { SEGUNDOS: n(2) }), block('rk_decir'), block('rk_mostrar', { VALOR: n(1) })]),
    category('sonido', [block('rk_sonido')]),
    category('eventos', [block('rk_inicio')]),
    category('control', [block('rk_esperar', { SEGUNDOS: n(1) }), block('controls_repeat_ext', { TIMES: n(10) }), block('rk_siempre'),
      block('controls_if'), { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
      block('controls_whileUntil', { BOOL: { block: { type: 'rk_meta' } } }, { MODE: 'UNTIL' }), block('rk_detener')]),
    category('sensores', [block('rk_pared'), block('rk_meta'), block('rk_estrella'), block('rk_leer')]),
    category('operadores', [block('math_arithmetic', { A: n(1), B: n(1) }, { OP: 'ADD' }), block('math_arithmetic', { A: n(1), B: n(1) }, { OP: 'MINUS' }),
      block('math_arithmetic', { A: n(1), B: n(1) }, { OP: 'MULTIPLY' }), block('math_arithmetic', { A: n(1), B: n(1) }, { OP: 'DIVIDE' }),
      label('Al azar'), block('math_random_int', { FROM: n(1), TO: n(10) }), label('Comparar'),
      block('logic_compare', { A: n(1), B: n(50) }, { OP: 'GT' }), block('logic_compare', { A: n(1), B: n(50) }, { OP: 'LT' }), block('logic_compare', { A: n(1), B: n(50) }, { OP: 'EQ' }),
      block('logic_operation', undefined, { OP: 'AND' }), block('logic_operation', undefined, { OP: 'OR' }), block('logic_negate'), block('math_number')]),
    category('variables', [], 'VARIABLE'),
    category('bloques', [], 'RK_FUNCIONES'),
  ],
}

export function createWorkspace(element: HTMLElement) {
  const workspace = Blockly.inject(element, {
    toolbox, theme, renderer: 'zelos', media: '/blockly/', trashcan: true, sounds: false,
    zoom: { controls: true, wheel: false, startScale: 0.9 }, grid: { spacing: 40, length: 2, colour: '#E1E4EC', snap: false }, move: { scrollbars: true, drag: true, wheel: true },
    maxInstances: { rk_inicio: 1 },
  })
  // Solo funciones sin valor de retorno, que son las que el intérprete admite.
  workspace.registerToolboxCategoryCallback('RK_FUNCIONES', ws => [
    { kind: 'block', type: 'procedures_defnoreturn', fields: { NAME: 'mi función' } },
    ...Blockly.Procedures.allProcedures(ws as Blockly.Workspace)[0].map(([name]) => ({ kind: 'block', type: 'procedures_callnoreturn', extraState: { name, params: [] } })),
  ])
  // La bandeja queda abierta, como en Scratch: arrastrar un bloque no la cierra.
  const flyout = workspace.getFlyout()
  if (flyout) flyout.autoClose = false
  const box = workspace.getToolbox() as Blockly.Toolbox | null
  const first = box?.getToolboxItems()[0]
  if (box && first) box.setSelectedItem(first)
  return workspace
}

export function loadBlocks(workspace: Blockly.WorkspaceSvg, state: object | null) {
  if (state) Blockly.serialization.workspaces.load(state, workspace)
  if (!workspace.getBlocksByType('rk_inicio').length) {
    Blockly.serialization.blocks.append({ type: 'rk_inicio', x: 60, y: 60, deletable: false } as Blockly.serialization.blocks.State, workspace)
  }
}

export const saveBlocks = (workspace: Blockly.Workspace) => Blockly.serialization.workspaces.save(workspace)

export function toPython(workspace: Blockly.Workspace) {
  pythonGenerator.init(workspace)
  const main = workspace.getBlocksByType('rk_inicio')[0]?.getNextBlock()
  for (const definition of workspace.getBlocksByType('procedures_defnoreturn')) pythonGenerator.blockToCode(definition)
  const code = main ? pythonGenerator.blockToCode(main) : ''
  return pythonGenerator.finish(typeof code === 'string' ? code : code[0]).trim()
}
export type { WorkspaceSvg } from 'blockly'
export const isUiEvent = (event: Blockly.Events.Abstract) => event.isUiEvent
