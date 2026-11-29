import { create } from 'zustand'
import { APPROVE_LABEL } from '../../shared/suggestion.js'
import { approvalIssues } from '../../shared/schema.js'
import type { SuggestionPayload } from '../../shared/suggestion.js'
import { addLabel, createSuggestionIssue, suggestionUrl } from './github'
import { toast, useUser } from './store'
import type { Ingredient, Technique } from './types'

/**
 * Öneri gönderme. Token'ın issue açma izni varsa doğrudan API ile gönderir;
 * yoksa (veya izin reddedilirse) kullanıcıya GitHub'ın hazır doldurulmuş "yeni issue" sayfasını açtırır.
 */

export const itemKey = (type: 'ingredient' | 'technique', id: string) => `${type}:${id}`

/** API ile gönderilemeyen öneriler için gösterilecek bağlantı (iOS, beklemeden sonra açılan pencereleri engeller). */
export const useSuggestFallback = create<{ url: string | null; title: string; set: (url: string | null, title?: string) => void }>((set) => ({
  url: null,
  title: '',
  set: (url, title = '') => set({ url, title }),
}))

function payloadFor(type: 'ingredient' | 'technique', item: Ingredient | Technique): SuggestionPayload {
  const { status: _s, ...clean } = item
  return { type, item: clean } as SuggestionPayload
}

/** Tek bir kişisel kaydı onaya gönderir. approve: yöneticiysen hemen onay etiketini de ekler. */
export async function submitItem(type: 'ingredient' | 'technique', item: Ingredient | Technique, opts: { approve?: boolean } = {}) {
  const { auth, markSubmitted } = useUser.getState()
  const payload = payloadFor(type, item)
  if (!auth) {
    // Hesap bağlı değil: GitHub sayfasını hemen (kullanıcı dokunuşuyla) aç
    window.open(suggestionUrl(payload), '_blank', 'noopener')
    return false
  }
  try {
    const issue = await createSuggestionIssue(payload, auth.token)
    markSubmitted(itemKey(type, item.id), { number: issue.number, url: issue.html_url })
    if (opts.approve) {
      await addLabel(issue.number, APPROVE_LABEL, auth.token)
      toast('success', `"${item.name}" onaylandı. Birkaç dakika içinde ortak arşive eklenir.`)
    } else toast('success', `"${item.name}" yöneticiye gönderildi (#${issue.number}).`)
    return true
  } catch {
    if (opts.approve) {
      toast('error', 'Onaylamak için token\'ın depoda issue izni olmalı. Ayarlar\'dan "yöneticiyim" kutusunu işaretleyip yeni token oluştur.')
      return false
    }
    useSuggestFallback.getState().set(suggestionUrl(payload), item.name)
    return false
  }
}

/** Yöneticinin kendi kaydını reddetmesi: ortak arşive gönderilmez, sadece kişisel arşivde kalır. */
export function keepPersonal(type: 'ingredient' | 'technique', item: Ingredient | Technique) {
  useUser.getState().markSubmitted(itemKey(type, item.id), { number: 0, url: '' })
  toast('info', `"${item.name}" ortak arşive eklenmeyecek; sadece senin tariflerinde kalır.`)
}

/** Kişisel kaydı günceller (aynı id ile değiştirir). */
export function saveCustom(type: 'ingredient' | 'technique', item: Ingredient | Technique) {
  const s = useUser.getState()
  if (type === 'ingredient') s.addCustomIngredient(item as Ingredient)
  else s.addCustomTechnique(item as Technique)
}

/** Yönetici: arşivdeki malzemenin düzeltmesini öneri olarak açar ve hemen onaylar (Action arşivi günceller). */
export async function publishIngredientEdit(item: Ingredient): Promise<boolean> {
  const { auth, markSubmitted } = useUser.getState()
  if (!auth) {
    toast('error', 'Önce Ayarlar\'dan GitHub hesabını bağla.')
    return false
  }
  const { status: _s, ...clean } = item
  try {
    const issue = await createSuggestionIssue({ type: 'ingredient-edit', item: clean as Ingredient }, auth.token)
    await addLabel(issue.number, APPROVE_LABEL, auth.token)
    markSubmitted(`ingredient-edit:${item.id}`, { number: issue.number, url: issue.html_url })
    toast('success', `"${item.name}" güncellendi; birkaç dakika içinde herkesin arşivinde görünür.`)
    return true
  } catch {
    toast('error', 'Yayınlanamadı: token\'ın depoda issue izni olmalı (Ayarlar\'da "yöneticiyim" kutusuyla oluşturulan token).')
    return false
  }
}

export interface DataTask {
  ingredient: Ingredient
  reasons: string[]
}

/** Ortak arşivde bakım gerektiren malzemeler: eksik besin/gram bilgisi ya da kaynaksız tahmini değer */
export function findDataTasks(ingredients: Ingredient[]): DataTask[] {
  return ingredients
    .map((ingredient) => {
      const reasons = [...approvalIssues(ingredient)]
      const src = ingredient.nutritionSource
      if (ingredient.nutrition && (!src || src.db === 'tahmini')) reasons.push('Kaynaksız tahmini değer: TÜRKOMP/USDA ile kontrol et')
      return { ingredient, reasons }
    })
    .filter((t) => t.reasons.length > 0)
}

export const dismissKey = (id: string) => `gorev-kapat:${id}`
