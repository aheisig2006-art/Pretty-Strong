import type { Color } from '../training/types'

export const COLORS: [Color, string, string][] = [
  ['pink', 'Hot pink', '#ff2e93'], ['mint', 'Mint green', '#7df0c0'], ['blue', 'Baby blue', '#8fd3ff'], ['purple', 'Bright purple', '#a855f7'], ['lilac', 'Light purple', '#cdb4ff'],
]
/** The person's choice, or hot pink if they have none (or had a color that is no longer offered). */
export const colorOf = (color?: string): Color => COLORS.find(c => c[0] === color)?.[0] ?? 'pink'
const KEY = 'training-color'

/** Remembered on the device too, so the right color shows before the account loads. */
export function savedColor(): Color {
  try { return colorOf(localStorage.getItem(KEY) ?? '') } catch { return 'pink' }
}
export function applyColor(choice?: Color) {
  const color = colorOf(choice)
  document.documentElement.dataset.color = color
  try { localStorage.setItem(KEY, color) } catch { /* storage blocked: the account still remembers */ }
}
