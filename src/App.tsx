import { createHashRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import { HomePage, MyRecipesPage } from './pages/HomePage'
import { RecipeRoute, SharedRecipeRoute } from './pages/RecipePage'
import EditorPage from './pages/EditorPage'
import ImportPage from './pages/ImportPage'
import CatalogPage from './pages/CatalogPage'
import SettingsPage from './pages/SettingsPage'
import AdminPage from './pages/AdminPage'
import LogPage from './pages/LogPage'
import CollectionPage from './pages/CollectionPage'
import GalleryEditPage from './pages/GalleryEditPage'
import SuggestionEditPage from './pages/SuggestionEditPage'
import { CookRoute, SharedCookRoute } from './pages/CookPage'
import { EmptyState } from './components/ui'
import { RouteError } from './components/ErrorBoundary'

// GitHub Pages'te sunucu tarafı yönlendirme olmadığından hash tabanlı yönlendirme kullanılır.
const router = createHashRouter([
  // Pişirme modu tam ekran: üst menü ve alt gezinme olmadan
  { path: '/pisir/:id', element: <CookRoute />, errorElement: <RouteError /> },
  { path: '/paylasim/:gistId/:recipeId/pisir', element: <SharedCookRoute />, errorElement: <RouteError /> },
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/tariflerim', element: <MyRecipesPage /> },
      { path: '/koleksiyon/:id', element: <CollectionPage /> },
      { path: '/gunluk', element: <LogPage /> },
      { path: '/yeni', element: <EditorPage /> },
      { path: '/ice-aktar', element: <ImportPage /> },
      { path: '/duzenle/:id', element: <EditorPage key="edit" /> },
      { path: '/tarif/:id', element: <RecipeRoute /> },
      { path: '/paylasim/:gistId/:recipeId', element: <SharedRecipeRoute /> },
      { path: '/arsiv', element: <CatalogPage /> },
      { path: '/ayarlar', element: <SettingsPage /> },
      { path: '/yonetim', element: <AdminPage /> },
      { path: '/yonetim/oneri/:number', element: <SuggestionEditPage /> },
      { path: '/yonetim/galeri/:id', element: <GalleryEditPage /> },
      { path: '*', element: <EmptyState icon="🤷" title="Sayfa bulunamadı" /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
