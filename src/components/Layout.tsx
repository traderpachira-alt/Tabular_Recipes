import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { RefreshCw, Archive, BookOpen, NotebookPen, CheckCircle2, Cloud, CloudOff, Home, Info, Plus, Settings, ShieldCheck, X, XCircle } from 'lucide-react'
import { usePublicData, useToasts, useUser } from '../lib/store'
import { Button, Spinner, cx } from './ui'
import { SuggestFallbackModal } from './UnsentPanel'
import { reloadFresh, useUpdateAvailable } from '../lib/version'

const NAV = [
  { to: '/', label: 'Galeri', icon: Home, end: true },
  { to: '/tariflerim', label: 'Tariflerim', icon: BookOpen },
  { to: '/gunluk', label: 'Günlük', icon: NotebookPen },
  { to: '/arsiv', label: 'Arşiv', icon: Archive },
  { to: '/yonetim', label: 'Yönetim', icon: ShieldCheck },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
]

function SyncBadge() {
  const auth = useUser((s) => s.auth)
  const status = useUser((s) => s.syncStatus)
  if (!auth)
    return (
      <Link to="/ayarlar" className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-stone-500 ring-1 ring-stone-200 hover:text-stone-800 dark:ring-stone-800">
        <CloudOff size={13} /> Yerel
      </Link>
    )
  return (
    <Link to="/ayarlar" className="inline-flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2.5 text-xs font-medium ring-1 ring-stone-200 dark:ring-stone-800" title="GitHub Gist ile senkronize">
      <img src={auth.avatar} alt="" className="size-6 rounded-full" />
      {status === 'syncing' ? <Spinner className="size-3" /> : status === 'error' ? <XCircle size={13} className="text-red-500" /> : <Cloud size={13} className="text-emerald-600" />}
      <span className="hidden sm:inline">{auth.login}</span>
    </Link>
  )
}

export function Toasts() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:top-auto md:items-end max-md:[&>*:not(:last-child)]:hidden">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-sm text-white shadow-2xl dark:bg-white dark:text-stone-900"
        >
          {t.kind === 'success' ? <CheckCircle2 size={18} className="shrink-0 text-emerald-400 dark:text-emerald-600" /> : t.kind === 'error' ? <XCircle size={18} className="shrink-0 text-red-400" /> : <Info size={18} className="shrink-0 text-sky-400 dark:text-sky-600" />}
          <span className="flex-1">{t.text}</span>
          <button onClick={() => dismiss(t.id)} className="opacity-60 hover:opacity-100" aria-label="Kapat"><X size={16} /></button>
        </div>
      ))}
    </div>
  )
}

const MOBILE_NAV = [
  { to: '/', label: 'Galeri', icon: Home, end: true },
  { to: '/tariflerim', label: 'Tariflerim', icon: BookOpen },
  { to: '/yeni', label: 'Yeni', icon: Plus, primary: true },
  { to: '/gunluk', label: 'Günlük', icon: NotebookPen },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
]

/** Telefonda uygulama tarzı alt gezinme çubuğu. */
function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/80 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden dark:border-stone-800 dark:bg-stone-950/90">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {MOBILE_NAV.map((n) =>
          n.primary ? (
            <NavLink key={n.to} to={n.to} className="flex flex-col items-center justify-center py-1.5" aria-label="Yeni tarif">
              <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-rose-600 text-white shadow-lg shadow-brand-600/30">
                <n.icon size={22} strokeWidth={2.5} />
              </span>
            </NavLink>
          ) : (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cx('flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-600 dark:text-brand-400' : 'text-stone-500')
              }
            >
              <n.icon size={21} />
              {n.label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}

export function Layout() {
  const load = usePublicData((s) => s.load)
  const error = usePublicData((s) => s.error)
  const auth = useUser((s) => s.auth)
  const sync = useUser((s) => s.sync)
  const loc = useLocation()
  const updateAvailable = useUpdateAvailable()
  const inEditor = loc.pathname.startsWith('/yeni') || loc.pathname.startsWith('/duzenle')

  useEffect(() => { void load() }, [load])
  // Açılışta bir kez Gist ile senkronize et
  useEffect(() => { if (auth) void sync() }, [auth?.gistId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-stone-50/80 backdrop-blur-lg print:hidden dark:border-stone-800/70 dark:bg-stone-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <img src={`${import.meta.env.BASE_URL}icons/icon.svg?v=2`} alt="" className="size-9 rounded-xl shadow-md shadow-brand-600/25" />
            <span className="text-[15px] sm:text-base">Tabular Tarifler</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cx('rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:text-white dark:ring-stone-800' : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white')
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <SyncBadge />
            <Link to="/yeni" className="hidden md:block"><Button icon={<Plus size={16} />}>Yeni tarif</Button></Link>
          </div>
        </div>
      </header>
      {updateAvailable && (
        <div className="sticky top-16 z-30 bg-sky-600 text-white print:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 text-sm">
            <RefreshCw size={16} className="shrink-0" />
            <span className="flex-1">Uygulamanın yeni sürümü hazır.</span>
            <button onClick={reloadFresh} className="rounded-lg bg-white px-3 py-1 font-semibold text-sky-700">Yenile</button>
          </div>
        </div>
      )}
      <main className={cx('mx-auto max-w-6xl px-4 py-6 sm:py-8 print:p-0', !inEditor && 'pb-28 md:pb-8')}>
        {error && <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">Genel veriler yüklenemedi: {error}</div>}
        <Outlet />
      </main>
      <footer className="mx-auto hidden max-w-6xl px-4 pb-10 pt-4 text-xs text-stone-400 md:block print:hidden">
        Tabular Tarifler · Besin değerleri yaklaşıktır; kaynak: <a className="underline" href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">USDA FoodData Central</a> (CC0).
      </footer>
      {!inEditor && <BottomNav />}
      <SuggestFallbackModal />
      <Toasts />
    </div>
  )
}
