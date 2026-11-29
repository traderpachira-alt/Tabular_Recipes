import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ChevronRight, ClipboardPaste, ShieldCheck, Download, ExternalLink, Cloud, KeyRound, LogOut, RefreshCw, Trash2, Upload, Wallet } from 'lucide-react'
import { UNITS } from '../../shared/schema.js'
import { toast, useCatalog, useUser } from '../lib/store'
import { cleanToken, tokenCreateUrl } from '../lib/github'
import { ingredientName } from '../lib/describe'
import type { Recipe } from '../lib/types'
import { Combobox } from '../components/Combobox'
import { ingredientItems, UnitSelect } from '../components/EditorForms'
import { Button, Card, Input, PageHeader, Spinner } from '../components/ui'

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Ayarlar" subtitle="Hesap bağlantısı, kişisel fiyatlar ve yedekleme" />
      <Link to="/arsiv" className="block md:hidden">
        <Card className="flex items-center gap-3 p-4">
          <Archive size={20} className="text-brand-600" />
          <span className="flex-1 font-medium">Arşiv (malzemeler ve teknikler)</span>
          <ChevronRight size={18} className="text-stone-400" />
        </Card>
      </Link>
      <Link to="/yonetim" className="block md:hidden">
        <Card className="flex items-center gap-3 p-4">
          <ShieldCheck size={20} className="text-brand-600" />
          <span className="flex-1 font-medium">Yönetim paneli</span>
          <ChevronRight size={18} className="text-stone-400" />
        </Card>
      </Link>
      <GitHubCard />
      <PricesCard />
      <BackupCard />
    </div>
  )
}

function GitHubCard() {
  const auth = useUser((s) => s.auth)
  const login = useUser((s) => s.login)
  const logout = useUser((s) => s.logout)
  const sync = useUser((s) => s.sync)
  const status = useUser((s) => s.syncStatus)
  const lastSync = useUser((s) => s.lastSync)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [admin, setAdmin] = useState(false)
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  const paste = async () => {
    try {
      setToken(await navigator.clipboard.readText())
      setError(null)
    } catch {
      setError('Pano okunamadı. Kutucuğa uzun basıp "Yapıştır"ı seç.')
    }
  }

  const connect = async () => {
    const t = cleanToken(token)
    if (!/^(ghp_|github_pat_|gho_)[A-Za-z0-9_]{20,}$/.test(t)) {
      setError('Bu bir GitHub anahtarına benzemiyor. "ghp_" veya "github_pat_" ile başlayan yazının tamamını kopyaladığından emin ol.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await login(t)
      setToken('')
      toast('success', 'GitHub hesabı bağlandı, tarifler senkronize edildi.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Cloud size={20} /> GitHub bağlantısı</h2>
      {auth ? (
        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-3">
            <img src={auth.avatar} alt="" className="size-11 rounded-full ring-2 ring-white dark:ring-stone-800" />
            <div>
              <div className="font-semibold">@{auth.login}</div>
              <div className="text-sm text-stone-500">
                {status === 'syncing' ? 'Senkronize ediliyor…' : status === 'error' ? 'Son senkronizasyon başarısız' : lastSync ? `Son senkronizasyon: ${new Date(lastSync).toLocaleString('tr-TR')}` : ''}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={status === 'syncing' ? <Spinner /> : <RefreshCw size={16} />} onClick={() => sync()} disabled={status === 'syncing'}>
              Şimdi senkronize et
            </Button>
            <a href={`https://gist.github.com/${auth.gistId}`} target="_blank" rel="noreferrer">
              <Button variant="ghost" icon={<ExternalLink size={16} />}>Gist'i aç</Button>
            </a>
            <Button variant="ghost" icon={<LogOut size={16} />} onClick={() => { logout(); toast('info', 'Bağlantı kesildi. Tarifler bu tarayıcıda kalmaya devam eder.') }}>
              Bağlantıyı kes
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-5">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Tariflerin GitHub hesabındaki <strong>gizli bir Gist</strong>'te saklanır. Böylece telefon ve bilgisayardan aynı tariflere ulaşır,
            bağlantıyla paylaşabilirsin. Bağlanmak için GitHub'dan bir <strong>anahtar (token)</strong> alman gerekiyor; 1 dakika sürer.
          </p>

          <ol className="space-y-4">
            <li className="flex gap-3">
              <StepNo n={1} />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium">GitHub'da anahtar oluştur</p>
                <a href={tokenCreateUrl(admin)} target="_blank" rel="noreferrer" className="block">
                  <Button variant="secondary" className="w-full sm:w-auto" icon={<ExternalLink size={16} />}>
                    GitHub'da token oluştur
                  </Button>
                </a>
                <p className="text-xs leading-relaxed text-stone-500">
                  Açılan sayfada GitHub şifreni sorabilir. İzinler hazır işaretli gelir; sadece <strong>Expiration</strong> (süre) seç
                  (ör. 90 gün veya "No expiration") ve en alttaki yeşil <strong>Generate token</strong> düğmesine bas.
                </p>
                <label className="flex items-start gap-2 text-xs text-stone-500">
                  <input type="checkbox" className="mt-0.5 accent-brand-600" checked={admin} onChange={(e) => setAdmin(e.target.checked)} />
                  <span>Öneri onaylayan yöneticiyim (uygulamadan onay/ret yapabilmek için ek "public_repo" izni ekler)</span>
                </label>
              </div>
            </li>
            <li className="flex gap-3">
              <StepNo n={2} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Oluşan anahtarı kopyala</p>
                <p className="mt-1 text-xs text-stone-500">
                  <code className="rounded bg-stone-100 px-1 dark:bg-stone-800">ghp_</code> ile başlayan uzun yazının yanındaki kopyala simgesine bas.
                  GitHub bu yazıyı sadece bir kez gösterir.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <StepNo n={3} />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium">Buraya yapıştır ve bağlan</p>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <Input
                    className="pl-9 pr-24 font-mono"
                    value={token}
                    onChange={(e) => { setToken(e.target.value); setError(null) }}
                    placeholder="ghp_…"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  {canPaste && (
                    <button
                      type="button"
                      onClick={paste}
                      className="absolute right-1.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200"
                    >
                      <ClipboardPaste size={13} /> Yapıştır
                    </button>
                  )}
                </div>
                {error && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>
                )}
                <Button size="lg" className="w-full sm:w-auto" onClick={connect} disabled={!cleanToken(token) || busy} icon={busy ? <Spinner /> : <Cloud size={18} />}>
                  {busy ? 'Bağlanıyor…' : 'Bağlan'}
                </Button>
              </div>
            </li>
          </ol>

          <p className="text-xs text-stone-500">
            Anahtar yalnızca bu cihazda saklanır ve sadece GitHub'a gönderilir. Her cihazda bir kez bağlanman yeterli; aynı anahtarı
            telefonda ve bilgisayarda kullanabilirsin. Ortak bir bilgisayarda işin bitince bağlantıyı kes.
          </p>
          <details className="text-xs text-stone-500">
            <summary className="cursor-pointer font-medium">Fine-grained token kullanmak istiyorum</summary>
            <p className="mt-2 leading-relaxed">
              <a className="underline" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Fine-grained token sayfasında</a>{' '}
              <strong>Permissions → Account → Gists</strong> iznini <strong>Read and write</strong> yap. Yöneticiysen{' '}
              <strong>Repository access → Only select repositories → Tabular_Recipes</strong> seçip{' '}
              <strong>Permissions → Repositories → Issues: Read and write</strong> ekle.
            </p>
          </details>
        </div>
      )}
    </Card>
  )
}

function StepNo({ n }: { n: number }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{n}</span>
  )
}

function PricesCard() {
  const catalog = useCatalog()
  const prices = useUser((s) => s.prices)
  const setPrice = useUser((s) => s.setPrice)
  const recipes = useUser((s) => s.recipes)
  const items = useMemo(() => ingredientItems(catalog).filter((i) => !prices[i.id]), [catalog, prices])
  const used = useMemo(() => {
    const s = new Set<string>()
    Object.values(recipes).forEach((r) => r.ingredients.forEach((l) => s.add(l.ingredientId)))
    return [...s].filter((id) => !prices[id] && catalog.ingredients.has(id))
  }, [recipes, prices, catalog])

  const add = (id: string) => {
    const ing = catalog.ingredients.get(id)
    const per = ing && UNITS[ing.defaultUnit]?.type === 'count' ? ing.defaultUnit : ing && UNITS[ing.defaultUnit]?.type === 'volume' ? 'l' : 'kg'
    setPrice(id, { price: 0, per })
  }

  return (
    <Card id="fiyatlar" className="scroll-mt-24 p-5 sm:p-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold"><Wallet size={20} /> Malzeme fiyatları</h2>
      <p className="mb-4 text-sm text-stone-500">Maliyet hesabı için kullanılır. Fiyatlar kişiseldir, sadece sende görünür.</p>
      <div className="mb-4 max-w-md">
        <Combobox items={items} value={null} onChange={add} placeholder="Fiyat eklemek için malzeme seç…" />
      </div>
      {used.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-stone-500">Tariflerinde kullanılan, fiyatı girilmemiş:</span>
          {used.slice(0, 20).map((id) => (
            <button key={id} onClick={() => add(id)} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs hover:bg-brand-50 hover:text-brand-700 dark:bg-stone-800">
              + {ingredientName(catalog, id)}
            </button>
          ))}
        </div>
      )}
      {Object.keys(prices).length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200 dark:divide-stone-800 dark:ring-stone-800">
          {Object.entries(prices)
            .sort(([a], [b]) => ingredientName(catalog, a).localeCompare(ingredientName(catalog, b), 'tr'))
            .map(([id, p]) => (
              <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
                <span className="min-w-36 flex-1 text-sm font-medium">{ingredientName(catalog, id)}</span>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Input
                    className="w-24 text-right sm:w-28"
                    inputMode="decimal"
                    defaultValue={p.price || ''}
                    placeholder="0"
                    onBlur={(e) => setPrice(id, { ...p, price: Number(e.target.value.replace(',', '.')) || 0 })}
                    aria-label="Fiyat"
                  />
                  <span className="text-sm text-stone-500">₺ /</span>
                  <UnitSelect className="min-w-0 flex-1 sm:w-36 sm:flex-none" value={p.per} onChange={(per) => setPrice(id, { ...p, per })} />
                  <Button size="sm" variant="ghost" onClick={() => setPrice(id, null)} icon={<Trash2 size={14} />} aria-label="Kaldır" />
                </div>
              </li>
            ))}
        </ul>
      )}
    </Card>
  )
}

function BackupCard() {
  const recipes = useUser((s) => s.recipes)
  const saveRecipe = useUser((s) => s.saveRecipe)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportAll = () => {
    const s = useUser.getState()
    const data = { version: 1, exportedAt: new Date().toISOString(), recipes: Object.values(s.recipes), customIngredients: s.customIngredients, customTechniques: s.customTechniques, prices: s.prices }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `tabular-tarifler-yedek-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importFile = async (file: File) => {
    try {
      const data = JSON.parse(await file.text())
      const s = useUser.getState()
      ;(data.customIngredients ?? []).forEach(s.addCustomIngredient)
      ;(data.customTechniques ?? []).forEach(s.addCustomTechnique)
      Object.entries(data.prices ?? {}).forEach(([id, p]) => s.setPrice(id, p as never))
      ;(data.recipes ?? []).forEach((r: Recipe) => saveRecipe(r))
      toast('success', `${(data.recipes ?? []).length} tarif içe aktarıldı.`)
    } catch {
      toast('error', 'Dosya okunamadı.')
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-1 text-lg font-semibold">Yedekleme</h2>
      <p className="mb-4 text-sm text-stone-500">{Object.keys(recipes).length} tarif · Tüm kişisel verilerini JSON dosyası olarak indir veya geri yükle.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={<Download size={16} />} onClick={exportAll}>Dışa aktar</Button>
        <Button variant="secondary" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>İçe aktar</Button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
      </div>
    </Card>
  )
}
