import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'

/**
 * Tarifi dosyaya dönüştürme. Kart, ekran dışındaki bir alanda kaydırma olmadan tam genişlikte çizilir,
 * görüntüye çevrilir; PNG olarak ya da A4 PDF içine yerleştirilerek verilir. Her şey cihazda yapılır.
 */

/** iOS Safari'de bir tuvalin en fazla ~16,7 milyon pikseli olabilir */
const MAX_PIXELS = 16_000_000

export async function renderToCanvas(element: ReactElement): Promise<HTMLCanvasElement> {
  const host = document.createElement('div')
  host.className = 'force-light'
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none;'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(element))
    await document.fonts?.ready
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const node = host.firstElementChild as HTMLElement
    const w = node.scrollWidth
    const h = node.scrollHeight
    const pixelRatio = Math.max(1, Math.min(2.5, Math.sqrt(MAX_PIXELS / (w * h))))
    const { toCanvas } = await import('html-to-image')
    const opts = { pixelRatio, backgroundColor: '#ffffff', width: w, height: h, cacheBust: true }
    // Safari bazen ilk çizimde stilleri eksik alır; ikinci çizim güvenilirdir
    await toCanvas(node, opts)
    return await toCanvas(node, opts)
  } finally {
    root.unmount()
    host.remove()
  }
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Görüntü oluşturulamadı'))), 'image/png'))
}

/** Görüntüyü A4 sayfaya yerleştirir: geniş tablolar yatay sayfaya, çok uzun olanlar birden fazla sayfaya. */
export async function canvasToPdf(canvas: HTMLCanvasElement, title: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const landscape = canvas.width > canvas.height * 1.05
  const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true })
  pdf.setProperties({ title, creator: 'Tabular Tarifler' })
  const margin = 10
  const pw = pdf.internal.pageSize.getWidth() - margin * 2
  const ph = pdf.internal.pageSize.getHeight() - margin * 2
  const byWidth = pw / canvas.width // mm / piksel
  const fitAll = Math.min(byWidth, ph / canvas.height)

  // Tek sayfaya okunaklı sığıyorsa (genişliğe göre ölçeğin en az %70'i) tek sayfa
  if (canvas.height * byWidth <= ph || fitAll >= byWidth * 0.7) {
    const w = canvas.width * fitAll
    const h = canvas.height * fitAll
    pdf.addImage(canvas, 'PNG', margin + (pw - w) / 2, margin, w, h, undefined, 'FAST')
    return pdf.output('blob')
  }

  // Çok uzun: genişliğe göre ölçekle, sayfa sayfa dilimle
  const sliceHeightPx = Math.floor(ph / byWidth)
  for (let y = 0, page = 0; y < canvas.height; y += sliceHeightPx, page++) {
    const h = Math.min(sliceHeightPx, canvas.height - y)
    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = h
    slice.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h)
    if (page > 0) pdf.addPage()
    pdf.addImage(slice, 'PNG', margin, margin, pw, h * byWidth, undefined, 'FAST')
  }
  return pdf.output('blob')
}

export const isTouchDevice = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

/** Telefonda paylaşım menüsüyle (Fotoğraflar'a kaydet, Dosyalar, WhatsApp…), bilgisayarda indirme olarak verir. */
export async function deliverFile(blob: Blob, filename: string, preferShare = isTouchDevice()): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type })
  if (preferShare && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled'
      // Paylaşım reddedildiyse indirmeye düş
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'downloaded'
}
