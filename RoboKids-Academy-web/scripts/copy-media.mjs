// Sirve los iconos y sonidos de Blockly desde nuestro dominio, no desde un servidor externo.
import { cpSync } from 'node:fs'
cpSync(new URL('../node_modules/blockly/media', import.meta.url), new URL('../public/blockly', import.meta.url), { recursive: true })
