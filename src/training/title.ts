const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'per', 'the', 'to', 'with'])

/** "Barbell back squat" becomes "Barbell Back Squat". Capitals someone typed on purpose, such as RDL, stay as they are. */
export function titleCase(s: string) {
  const parts = s.split(/([\s-]+)/)
  const first = parts.findIndex(p => /[a-z]/i.test(p))
  return parts.map((p, i) => (i !== first && i !== parts.length - 1 && SMALL.has(p) ? p : p.replace(/^([^A-Za-z0-9]*)([a-z])/, (_, a: string, b: string) => a + b.toUpperCase()))).join('')
}
