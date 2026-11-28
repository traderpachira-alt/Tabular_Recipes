import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Archive, BookOpen, CheckCircle2, Cloud, CloudOff, Home, Info, Menu, Plus, Settings, ShieldCheck, X, XCircle } from 'lucide-react'
import { usePublicData, useToasts, useUser } from '../lib/store'
import { Button, Spinner, cx } from './ui'

const NAV = [
  { to: '/', label: 'Galeri', icon: Home, end: true },
  { to: '/tariflerim', label: 'Tariflerim', icon: BookOpen },
  { to: '/arsiv', label: 'Arşiv', icon: Archive },
  { to: '/yonetim', label: 'Yönetim', icon: ShieldCheck },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
]

function SyncBadge() {
  const auth = useUser((s) => s.auth)
  const status = useUser((s) => s.syncStatus)
  if (!auth)
    return (
      <Link to="/ayarlar" className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-stone-500 ring-1 ring-stone-200 hover:text-stone-800 sm:inline-flex dark:ring-stone-800">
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

function Toasts() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end">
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

export function Layout() {
  const load = usePublicData((s) => s.load)
  const error = usePublicData((s) => s.error)
  const auth = useUser((s) => s.auth)
  const sync = useUser((s) => s.sync)
  const [menu, setMenu] = useState(false)
  const loc = useLocation()

  useEffect(() => { void load() }, [load])
  // Açılışta bir kez Gist ile senkronize et
  useEffect(() => { if (auth) void sync() }, [auth?.gistId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [loc.pathname])

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-stone-50/80 backdrop-blur-lg print:hidden dark:border-stone-800/70 dark:bg-stone-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-rose-600 text-white shadow-md shadow-brand-600/25">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 6h5M4 12h5M4 18h5M9 6v6M9 12h6M15 12v6M9 18h6M15 18h5" /></svg>
            </span>
            <span className="hidden sm:inline">Tabular Tarifler</span>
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
            <Link to="/yeni" className="hidden sm:block"><Button icon={<Plus size={16} />}>Yeni tarif</Button></Link>
            <button className="rounded-lg p-2 md:hidden" onClick={() => setMenu(!menu)} aria-label="Menü">{menu ? <X /> : <Menu />}</button>
          </div>
        </div>
        {menu && (
          <nav className="border-t border-stone-200 px-4 py-2 md:hidden dark:border-stone-800">
            {[{ to: '/yeni', label: 'Yeni tarif', icon: Plus, end: false }, ...NAV].map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium', isActive && 'bg-white dark:bg-stone-900')}>
                <n.icon size={17} /> {n.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 print:p-0">
        {error && <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">Genel veriler yüklenemedi: {error}</div>}
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-stone-400 print:hidden">
        Tabular Tarifler · Besin değerleri yaklaşıktır.
      </footer>
      <Toasts />
    </div>
  )
}
