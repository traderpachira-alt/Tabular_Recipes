import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

declare global {
  interface Window {
    __appMounted?: boolean
    __bootClear?: () => void
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

// Açılış korumasına uygulamanın başladığını bildir (index.html)
requestAnimationFrame(() => {
  window.__appMounted = true
  window.__bootClear?.()
  document.getElementById('boot-error')?.remove()
})
