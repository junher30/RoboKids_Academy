import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8')
const color = name => css.match(new RegExp(`--color-${name}: (#[0-9A-F]{6})`))[1]
const luminance = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const hex = name => name.startsWith('#') ? name : color(name)
const contrast = (a, b) => {
  const [low, high] = [luminance(hex(a)), luminance(hex(b))].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

for (const [text, background, minimum] of [
  ['carbon', 'blanco', 4.5], ['blanco', 'azul', 4.5], ['azul', 'blanco', 4.5], ['blanco', 'purpura', 4.5],
  ['purpura', 'blanco', 4.5], ['carbon', 'amarillo', 4.5], ['carbon', 'naranja', 4.5], ['blanco', 'rojo', 4.5], ['blanco', 'azul', 7], ['azul', 'amarillo', 7], ['azul', 'cielo', 7], ['blanco', 'marino', 7], ['purpura', 'cielo', 4.5],
]) {
  test(`${text} sobre ${background} alcanza ${minimum}:1`, () => {
    const ratio = contrast(text, background)
    assert.ok(ratio >= minimum, ratio.toFixed(2))
  })
}
