import type { Color } from '../training/types'

export const COLORS: [Color, string, string][] = [['green', 'Green', '#2b7a4b'], ['blue', 'Blue', '#2f66c4'], ['purple', 'Purple', '#7a4fc4']]
const KEY = 'training-color'

/** Remembered on the device too, so the right color shows before the account loads. */
export function savedColor(): Color | undefined {
  try { return COLORS.find(c => c[0] === localStorage.getItem(KEY))?.[0] } catch { return undefined }
}
export function applyColor(color: Color = 'green') {
  document.documentElement.dataset.color = color
  try { localStorage.setItem(KEY, color) } catch { /* storage blocked: the account still remembers */ }
}
