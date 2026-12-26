import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = worker

/** The words in a PDF, line by line, with a tab where a table has a gap. */
export async function pdfText(data: ArrayBuffer) {
  const doc = await pdfjs.getDocument({ data }).promise, out: string[] = []
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) {
    const rows = new Map<number, { x: number; end: number; s: string }[]>()
    for (const it of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!('str' in it) || !it.str.trim()) continue
      const y = Math.round(it.transform[5] / 3) * 3, x = it.transform[4]
      rows.set(y, [...(rows.get(y) ?? []), { x, end: x + it.width, s: it.str.trim() }])
    }
    for (const y of [...rows.keys()].sort((a, b) => b - a)) {
      const parts = rows.get(y)!.sort((a, b) => a.x - b.x)
      out.push(parts.map((p, i) => (i ? (p.x - parts[i - 1].end > 12 ? '\t' : ' ') : '') + p.s).join(''))
    }
    out.push('')
  }
  return out.join('\n')
}
