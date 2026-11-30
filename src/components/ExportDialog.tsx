import { useEffect, useMemo, useState } from 'react'
import { Check, Download, FileImage, FileText, Printer, Share2 } from 'lucide-react'
import { slugify } from '../../shared/schema.js'
import { computeNutrition } from '../lib/calc'
import { attributionLabel, cuisineLabel, formatDuration, lineQuantity } from '../lib/describe'
import { usedBaseRecipes } from '../lib/base'
import { canvasToPdf, canvasToPng, deliverFile, isTouchDevice, renderToCanvas } from '../lib/exporter'
import type { Catalog, Recipe, UnitMode } from '../lib/types'
import { KindLegend, TabularView } from './TabularView'
import { Button, Modal, Segmented, Spinner, cx } from './ui'

const UNIT_LABEL: Record<UnitMode, string> = { orijinal: 'orijinal ölçüler', metrik: 'metrik ölçüler', gram: 'gram cinsinden' }

/** Dosyaya dönüştürülen tarif kartı: kaydırma olmadan, tablonun tamamı görünür. */
export function RecipeExportCard({ recipe, catalog, unitMode }: { recipe: Recipe; catalog: Catalog; unitMode: UnitMode }) {
  const kcal = Math.round(computeNutrition(recipe, catalog).perServing.kcal)
  const meta = [
    `${recipe.servings} kişilik`,
    recipe.category,
    cuisineLabel(recipe),
    recipe.prepMin ? `Hazırlık ${formatDuration(recipe.prepMin)}` : null,
    recipe.cookMin ? `Pişirme ${formatDuration(recipe.cookMin)}` : null,
    kcal > 0 ? `1 porsiyon ≈ ${kcal} kcal` : null,
  ].filter(Boolean)
  return (
    <div className="w-max min-w-[640px] bg-white p-10 font-sans text-stone-900" style={{ maxWidth: 2400 }}>
      <div className="mb-6 flex items-start justify-between gap-8">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-bold tracking-tight">{recipe.title}</h1>
          {recipe.description && <p className="mt-2 text-lg text-stone-600">{recipe.description}</p>}
          <p className="mt-3 text-sm text-stone-500">{meta.join('  ·  ')}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-sm font-semibold text-stone-500">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="size-8 rounded-lg" />
          Tabular Tarifler
        </div>
      </div>
      <TabularView recipe={recipe} catalog={catalog} unitMode={unitMode} />
      {usedBaseRecipes(recipe, catalog).map(({ line, base, scaled }) => (
        <div key={line.id} className="mt-8">
          <h2 className="mb-2 text-xl font-semibold">Önce hazırla: {base.title} <span className="text-base font-normal text-stone-500">({lineQuantity(line, catalog, unitMode)} için)</span></h2>
          <TabularView recipe={scaled} catalog={catalog} unitMode={unitMode} compact />
        </div>
      ))}
      <div className="mt-4 flex items-center justify-between gap-6 text-xs text-stone-400">
        <KindLegend showPending={false} />
        <span>
          Miktarlar {UNIT_LABEL[unitMode]}{recipe.author ? ` · ${recipe.author}` : ''}
          {recipe.review ? ` · Denendi: ${recipe.review.by}` : ''}
          {recipe.attribution ? ` · ${attributionLabel(recipe.attribution)}: ${recipe.attribution.text}${recipe.attribution.license ? ` (${recipe.attribution.license})` : ''}` : ''}
        </span>
      </div>
    </div>
  )
}

type Format = 'pdf' | 'png'
interface Result {
  blob: Blob
  filename: string
  preview: string
}

export function ExportDialog({
  open,
  onClose,
  recipe,
  catalog,
  unitMode,
}: {
  open: boolean
  onClose: () => void
  recipe: Recipe
  catalog: Catalog
  unitMode: UnitMode
}) {
  const [format, setFormat] = useState<Format>('pdf')
  const [status, setStatus] = useState<'idle' | 'working' | 'ready' | 'error'>('idle')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [delivered, setDelivered] = useState(false)
  const touch = useMemo(() => isTouchDevice(), [])

  // Seçimler değişince önceki dosya geçersiz
  useEffect(() => {
    setStatus('idle')
    setResult(null)
    setDelivered(false)
  }, [open, format, recipe, unitMode])

  const create = async () => {
    setStatus('working')
    setError('')
    try {
      const canvas = await renderToCanvas(<RecipeExportCard recipe={recipe} catalog={catalog} unitMode={unitMode} />)
      const base = `${slugify(recipe.title) || 'tarif'}-${recipe.servings}-kisilik`
      const blob = format === 'pdf' ? await canvasToPdf(canvas, recipe.title) : await canvasToPng(canvas)
      const preview = canvas.toDataURL('image/jpeg', 0.7)
      const r = { blob, filename: `${base}.${format}`, preview }
      setResult(r)
      setStatus('ready')
      // Bilgisayarda hemen indir; telefonda paylaşım menüsü yeni bir dokunuş gerektirdiği için düğmeyle
      if (!touch) {
        await deliverFile(r.blob, r.filename, false)
        setDelivered(true)
      }
    } catch (e) {
      setError((e as Error).message || 'Dosya oluşturulamadı')
      setStatus('error')
    }
  }

  const save = async () => {
    if (!result) return
    const r = await deliverFile(result.blob, result.filename)
    if (r !== 'cancelled') setDelivered(true)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tarifi indir"
      footer={
        <>
          <Button
            variant="ghost"
            icon={<Printer size={16} />}
            onClick={() => {
              onClose()
              setTimeout(() => window.print(), 150)
            }}
          >
            Yazdır
          </Button>
          {status === 'ready' ? (
            <Button onClick={save} icon={delivered ? <Check size={16} /> : touch ? <Share2 size={16} /> : <Download size={16} />}>
              {touch ? 'Kaydet / Paylaş' : delivered ? 'Tekrar indir' : 'İndir'}
            </Button>
          ) : (
            <Button onClick={create} disabled={status === 'working'} icon={status === 'working' ? <Spinner /> : <Download size={16} />}>
              {status === 'working' ? 'Hazırlanıyor…' : `${format.toUpperCase()} oluştur`}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Segmented
          value={format}
          onChange={setFormat}
          options={[
            { value: 'pdf', label: <><FileText size={15} /> PDF</> },
            { value: 'png', label: <><FileImage size={15} /> Resim (PNG)</> },
          ]}
        />
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Tablonun tamamı, kesilmeden {format === 'pdf' ? 'A4 sayfaya sığdırılır (geniş tablolar yatay sayfaya)' : 'tek bir resim olarak kaydedilir'}.
          Şu anki seçimlerin kullanılır: <strong>{recipe.servings} kişilik</strong>, <strong>{UNIT_LABEL[unitMode]}</strong>.
        </p>
        {touch && (
          <p className="text-xs text-stone-500">
            Telefonda "Kaydet / Paylaş" ile paylaşım menüsü açılır: {format === 'png' ? '"Resmi Kaydet" ile Fotoğraflar\'a,' : ''} "Dosyalar'a Kaydet" ya da WhatsApp gibi uygulamalara gönderebilirsin.
          </p>
        )}
        {result && (
          <div className={cx('overflow-hidden rounded-xl ring-1 ring-stone-200 dark:ring-stone-700', 'bg-white')}>
            <img src={result.preview} alt="Önizleme" className="max-h-72 w-full object-contain" />
          </div>
        )}
        {status === 'ready' && delivered && !touch && (
          <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <Check size={16} /> {result?.filename} indirildi.
          </p>
        )}
        {status === 'error' && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}
