import { useEffect, useState } from 'react'

declare const __APP_VERSION__: string
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev'

/**
 * Yayındaki sürümü düzenli aralıklarla kontrol eder. Ana ekrana eklenmiş uygulamalar (özellikle iPhone)
 * eski sürümde takılı kalabildiğinden, yeni sürüm varsa kullanıcıya yenileme önerilir.
 */
export function useUpdateAvailable(): boolean {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (APP_VERSION === 'dev') return
    let stopped = false
    const check = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const { version } = (await res.json()) as { version?: string }
        if (!stopped && version && version !== APP_VERSION) setAvailable(true)
      } catch {
        /* çevrimdışı olabilir */
      }
    }
    void check()
    const timer = setInterval(check, 5 * 60_000)
    const onVisible = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return available
}

/** Önbelleği atlayarak sayfayı yeniden yükler. */
export function reloadFresh() {
  location.replace(`${location.pathname}?v=${Date.now()}${location.hash}`)
}
