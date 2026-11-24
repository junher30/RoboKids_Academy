import * as Blockly from 'blockly'
import { pythonGenerator, Order } from 'blockly/python'
import * as Es from 'blockly/msg/es'

// Importa este módulo solo en el navegador.
Blockly.setLocale(Es as unknown as Record<string, string>)

if (!Blockly.Blocks.rk_inicio) {
  Blockly.defineBlocksWithJsonArray([
    { type: 'rk_inicio', message0: 'Al empezar', nextStatement: null, style: 'inicio', hat: 'cap' },
    { type: 'rk_avanzar', message0: 'avanzar %1 pasos', args0: [{ type: 'input_value', name: 'PASOS', check: 'Number' }], previousStatement: null, nextStatement: null, style: 'robot' },
    { type: 'rk_girar', message0: 'girar a la %1', args0: [{ type: 'field_dropdown', name: 'LADO', options: [['derecha ↻', 'DER'], ['izquierda ↺', 'IZQ']] }], previousStatement: null, nextStatement: null, style: 'robot' },
    { type: 'rk_recoger', message0: 'recoger estrella', previousStatement: null, nextStatement: null, style: 'robot' },
    { type: 'rk_pared', message0: '¿hay pared delante?', output: 'Boolean', style: 'sensor' },
    { type: 'rk_meta', message0: '¿está en la meta?', output: 'Boolean', style: 'sensor' },
    { type: 'rk_estrella', message0: '¿hay una estrella aquí?', output: 'Boolean', style: 'sensor' },
  ])
  const py = pythonGenerator.forBlock
  py.rk_inicio = () => ''
  py.rk_avanzar = (b, g) => `robot.avanzar(${g.valueToCode(b, 'PASOS', Order.NONE) || '0'})\n`
  py.rk_girar = b => `robot.girar_${b.getFieldValue('LADO') === 'IZQ' ? 'izquierda' : 'derecha'}()\n`
  py.rk_recoger = () => 'robot.recoger_estrella()\n'
  py.rk_pared = () => ['robot.hay_pared()', Order.FUNCTION_CALL]
  py.rk_meta = () => ['robot.en_la_meta()', Order.FUNCTION_CALL]
  py.rk_estrella = () => ['robot.hay_estrella()', Order.FUNCTION_CALL]
}

const style = (colourPrimary: string) => ({ colourPrimary })
const theme = Blockly.Theme.defineTheme('robokids', {
  name: 'robokids',
  base: Blockly.Themes.Classic,
  // Paleta de marca: ver globals.css.
  blockStyles: {
    inicio: style('#212121'), robot: style('#3F51B5'), sensor: style('#7B1FA2'), loop_blocks: style('#E53935'), logic_blocks: style('#7B1FA2'),
    math_blocks: style('#3F51B5'), variable_blocks: style('#212121'), procedure_blocks: style('#212121'),
  },
  categoryStyles: {
    robot: { colour: '#3F51B5' }, sensor: { colour: '#7B1FA2' }, ciclos: { colour: '#E53935' }, logica: { colour: '#7B1FA2' },
    numeros: { colour: '#3F51B5' }, variables: { colour: '#212121' }, funciones: { colour: '#212121' },
  },
  componentStyles: { workspaceBackgroundColour: '#FFFFFF', toolboxBackgroundColour: '#FFFFFF', toolboxForegroundColour: '#212121', flyoutBackgroundColour: '#E0E0E0', flyoutForegroundColour: '#212121', flyoutOpacity: 1, scrollbarColour: '#E0E0E0' },
  fontStyle: { family: 'Montserrat Variable, sans-serif', weight: '700', size: 12 },
})

const n = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } })
const block = (type: string, inputs?: object) => ({ kind: 'block', type, inputs })
const category = (name: string, categorystyle: string, contents: object[]) => ({ kind: 'category', name, categorystyle, contents })
const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    category('Robot', 'robot', [block('rk_avanzar', { PASOS: n(1) }), block('rk_girar'), block('rk_recoger')]),
    category('Sensores', 'sensor', [block('rk_pared'), block('rk_meta'), block('rk_estrella')]),
    category('Ciclos', 'ciclos', [block('controls_repeat_ext', { TIMES: n(4) }),
      { kind: 'block', type: 'controls_whileUntil', fields: { MODE: 'UNTIL' }, inputs: { BOOL: { block: { type: 'rk_meta' } } } }]),
    category('Lógica', 'logica', [block('controls_if'), { kind: 'block', type: 'controls_if', extraState: { hasElse: true } }, block('logic_compare'), block('logic_operation'), block('logic_negate'), block('logic_boolean')]),
    category('Números', 'numeros', [block('math_number'), block('math_arithmetic', { A: n(1), B: n(1) })]),
    { kind: 'category', name: 'Variables', categorystyle: 'variables', custom: 'VARIABLE' },
    { kind: 'category', name: 'Funciones', categorystyle: 'funciones', custom: 'RK_FUNCIONES' },
  ],
}

export function createWorkspace(element: HTMLElement) {
  const workspace = Blockly.inject(element, {
    toolbox, theme, renderer: 'zelos', media: '/blockly/', trashcan: true,
    zoom: { controls: true, wheel: false, startScale: 0.8 }, move: { scrollbars: true, drag: true, wheel: true },
    maxInstances: { rk_inicio: 1 },
  })
  // Solo funciones sin valor de retorno, que son las que el intérprete admite.
  workspace.registerToolboxCategoryCallback('RK_FUNCIONES', ws => [
    { kind: 'block', type: 'procedures_defnoreturn', fields: { NAME: 'mi función' } },
    ...Blockly.Procedures.allProcedures(ws as Blockly.Workspace)[0].map(([name]) => ({ kind: 'block', type: 'procedures_callnoreturn', extraState: { name, params: [] } })),
  ])
  return workspace
}

export function loadBlocks(workspace: Blockly.WorkspaceSvg, state: object | null) {
  if (state) Blockly.serialization.workspaces.load(state, workspace)
  if (!workspace.getBlocksByType('rk_inicio').length) {
    Blockly.serialization.blocks.append({ type: 'rk_inicio', x: 40, y: 40, deletable: false } as Blockly.serialization.blocks.State, workspace)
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
