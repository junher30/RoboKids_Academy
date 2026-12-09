// Sirve los iconos y sonidos de Blockly desde nuestro dominio, no desde un servidor externo.
import { cpSync } from 'node:fs'
cpSync(new URL('../node_modules/blockly/media', import.meta.url), new URL('../public/blockly', import.meta.url), { recursive: true })

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
mkdirSync(new URL('public/python', root), { recursive: true })
const partes = ['node_modules/skulpt/dist/skulpt.min.js', 'node_modules/skulpt/dist/skulpt-stdlib.js', 'src/python/worker.js']
writeFileSync(new URL('public/python/interprete.js', root), partes.map(p => readFileSync(new URL(p, root), 'utf8')).join('\n;\n'))
