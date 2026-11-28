import { Component, type ReactNode } from 'react'
import { useRouteError } from 'react-router-dom'

/** Beklenmeyen bir hata tüm uygulamayı beyaz ekrana çevirmesin; hatayı ve çözüm düğmelerini göster. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return <ErrorScreen message={error.message} />
  }
}

/** Yönlendirici içindeki hatalar için (React Router errorElement) */
export function RouteError() {
  const err = useRouteError() as { message?: string; statusText?: string } | undefined
  return <ErrorScreen message={err?.message ?? err?.statusText ?? String(err)} />
}

function ErrorScreen({ message }: { message: string }) {
    return (
      <div className="mx-auto mt-[12vh] max-w-md px-6">
        <div className="text-4xl">🍲</div>
        <h1 className="mt-2 text-xl font-semibold">Bir şeyler ters gitti</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Sayfayı yeniden yüklemeyi dene. Sorun devam ederse aşağıdaki mesajı ilet.
        </p>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {message}
        </pre>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => location.reload()}>
            Yeniden yükle
          </button>
          <button
            className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 ring-1 ring-stone-300 dark:text-stone-300 dark:ring-stone-700"
            onClick={() => {
              location.hash = '#/'
              location.reload()
            }}
          >
            Ana sayfaya dön
          </button>
        </div>
      </div>
    )
}
