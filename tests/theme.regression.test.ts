// Regression: warna scene 3D harus mengikuti tema aktif, bukan prefers-reduced-motion.
import assert from 'node:assert/strict'
import { sceneTheme } from '../src/public/scene-theme.ts'

const lum = (hex: string) => {
  const [r, g, b] = hex.slice(1).match(/../g)!.map((v) => {
    const c = parseInt(v, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const dark = sceneTheme(true)
const light = sceneTheme(false)

assert.ok(lum(dark.background) < 0.05, `dark canvas too bright: ${dark.background}`)
assert.ok(lum(dark.fog) < 0.08, `dark fog too bright: ${dark.fog}`)
assert.ok(lum(light.background) > 0.85, `light canvas too dark: ${light.background}`)
assert.ok(lum(light.fog) > 0.8, `light fog too dark: ${light.fog}`)
assert.notEqual(dark.background, light.background)
assert.equal(light.background, '#fcfdfc')
assert.equal(light.fog, '#f0f7f0')
console.log('scene theme regression: PASS')
