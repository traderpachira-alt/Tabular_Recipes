/** Eski verilerde birleştirme/bekletme de bulunabilir; görüntülemede hazırlık sayılır */
export type TechniqueKind = 'hazirlik' | 'birlestirme' | 'pisirme' | 'bekletme'
export type TechniqueParam = 'temp' | 'duration' | 'heat'
export type HeatLevel = 'kisik' | 'orta' | 'yuksek'
export type ItemStatus = 'approved' | 'pending'

export interface Nutrition {
  /** 100 g başına */
  kcal?: number
  protein?: number
  carb?: number
  fat?: number
}

export interface Ingredient {
  id: string
  name: string
  category: string
  defaultUnit: string
  /** g/ml — hacim ↔ ağırlık dönüşümü için */
  density?: number
  /** adet, diş, dilim… başına gram */
  unitWeights?: Record<string, number>
  nutrition?: Nutrition
  aliases?: string[]
  status?: ItemStatus
}

export interface Technique {
  id: string
  name: string
  kind: TechniqueKind
  params: TechniqueParam[]
  description?: string
  status?: ItemStatus
}

/** Ağacın yaprağı: tarifteki bir malzeme satırı */
export interface RecipeIngredient {
  id: string
  ingredientId: string
  amount: number | null
  unit: string
  note?: string
}

/** Tek bir işlem: arşivdeki bir teknik (techniqueId) ya da serbest yazılmış işlem (label) + ayarları */
export interface StepAction {
  techniqueId?: string
  /** Serbest yazılmış işlem adı (arşivde yoksa) */
  label?: string
  /** Serbest işlemin türü; boşsa hazırlık sayılır */
  kind?: 'hazirlik' | 'pisirme'
  tempC?: number | null
  durationMin?: number | null
  heat?: HeatLevel | null
  note?: string
}

/** Ağacın iç düğümü: girdileri (malzeme satırları veya önceki adımlar) birleştiren işlem */
export interface RecipeStep extends StepAction {
  id: string
  inputs: string[]
  /** Aynı hücrede, ilk işlemden sonra sırayla yapılan ek işlemler (ör. Şekil ver → Fırında pişir) */
  then?: StepAction[]
}

export interface Recipe {
  id: string
  title: string
  description?: string
  servings: number
  category?: string
  /** Mutfak: turk, italyan, kore… (CUISINES) */
  cuisine?: string
  /** Türk mutfağı için yöre: ege, karadeniz… (TURKISH_REGIONS) */
  region?: string
  tags?: string[]
  prepMin?: number
  cookMin?: number
  ingredients: RecipeIngredient[]
  steps: RecipeStep[]
  author?: string
  createdAt: string
  updatedAt: string
  /** Paylaşım için: tarifte kullanılan, henüz onaylanmamış kişisel arşiv kayıtları */
  customIngredients?: Ingredient[]
  customTechniques?: Technique[]
}

export interface Price {
  price: number
  /** fiyatın verildiği birim: kg, l, adet… */
  per: string
}

export type UnitMode = 'orijinal' | 'metrik' | 'gram'

export interface Catalog {
  ingredients: Map<string, Ingredient>
  techniques: Map<string, Technique>
}
