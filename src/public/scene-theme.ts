// Token warna scene 3D per tema. Sumber satu tempat agar canvas
// ikut dark/light — bukan dikaitkan ke prefers-reduced-motion.
export type SceneTheme = {
  background: string
  fog: string
  dirLight: string
  dirIntensity: number
  pointLight: string
  pointIntensity: number
}

export function sceneTheme(dark: boolean): SceneTheme {
  return dark
    ? {
        background: '#080a08',
        fog: '#0a140a',
        dirLight: '#eefeee',
        dirIntensity: 2.8,
        pointLight: '#d0f0d0',
        pointIntensity: 1.6,
      }
    : {
        background: '#fcfdfc',
        fog: '#f0f7f0',
        dirLight: '#ffffff',
        dirIntensity: 1.8,
        pointLight: '#ffffff',
        pointIntensity: 1.2,
      }
}
