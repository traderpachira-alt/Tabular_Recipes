import { validateIngredient, validateRecipe } from '../../shared/schema.js'
import type { Recipe } from './types'

/** Tarifi bağlantıya gömer: #/ice-aktar?d=<base64url(JSON)> */
export function encodeImport(recipe: Recipe): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, recipe }))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Bağlantıdaki tarifi çözer ve yapısını doğrular (arşiv kontrolü yapılmaz; malzemeler sonra eklenir). */
export function decodeImport(d: string): Recipe {
  if (d.length > 60000) throw new Error('Bağlantı çok uzun.')
  let data: unknown
  try {
    const bin = atob(d.replace(/-/g, '+').replace(/_/g, '/'))
    data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
  } catch {
    throw new Error('Bağlantı bozuk ya da eksik kopyalanmış.')
  }
  const recipe = (data as { v?: number; recipe?: Recipe })?.recipe
  if ((data as { v?: number })?.v !== 1 || !recipe) throw new Error('Bağlantıda tarif bulunamadı.')
  const errs = validateRecipe({ ...recipe, id: recipe.id || 'ice-aktarilan' })
  if (errs.length) throw new Error(`Tarif geçersiz: ${errs[0]}`)
  for (const i of recipe.customIngredients ?? []) {
    const e = validateIngredient(i)
    if (e.length) throw new Error(`Malzeme geçersiz (${i?.name ?? '?'}): ${e[0]}`)
  }
  return recipe
}
