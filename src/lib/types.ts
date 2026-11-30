/** Eski verilerde birleştirme/bekletme de bulunabilir; görüntülemede hazırlık sayılır */
export type TechniqueKind = 'hazirlik' | 'birlestirme' | 'pisirme' | 'bekletme'
export type TechniqueParam = 'temp' | 'duration' | 'heat'
export type HeatLevel = 'kisik' | 'orta' | 'yuksek'
export type ItemStatus = 'approved' | 'pending'

/** 100 g başına. Enerji kcal; sodyum ve kolesterol mg; diğerleri g. */
export interface Nutrition {
  kcal?: number
  protein?: number
  carb?: number
  fat?: number
  fiber?: number
  sugar?: number
  satFat?: number
  sodium?: number
  cholesterol?: number
}

export interface NutritionSource {
  /** usda-fdc: USDA FoodData Central; tahmini: kaynaksız yaklaşık değer; kullanici: öneren kişinin girdiği */
  db: 'usda-fdc' | 'tahmini' | 'kullanici' | 'tarif'
  fdcId?: number
  description?: string
  note?: string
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
  nutritionSource?: NutritionSource
  aliases?: string[]
  status?: ItemStatus
  /** Temel tariften türetilmiş sanal malzeme ise o tarifin id'si */
  baseRecipeId?: string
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
  /** Yenen kısım (%). ör. kızartma yağının ~%15'i yemeğe geçer. Boşsa %100. Maliyete etki etmez. */
  eatenPct?: number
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
  /** Uyarlandığı kaynak ve lisans, ör. { text: "Wikibooks Cookbook katkıcıları", url, license: "CC BY-SA 4.0" } */
  attribution?: Attribution
  /** Yönetici tarifi denedi ve güncelledi */
  review?: Review
  /** Pişmiş yemeğin toplam ağırlığı (g); verilirse "100 g yemekte" değerleri hesaplanır */
  cookedWeightG?: number
  /** Temel tariflerde verim, ör. { amount: 1, unit: 'l' }; toplam ağırlık cookedWeightG'dir */
  yield?: { amount: number; unit: string }
  /** Ait olduğu koleksiyon (collections.json) */
  collection?: string
  ingredients: RecipeIngredient[]
  steps: RecipeStep[]
  author?: string
  createdAt: string
  updatedAt: string
  /** Paylaşım için: tarifte kullanılan, henüz onaylanmamış kişisel arşiv kayıtları */
  customIngredients?: Ingredient[]
  customTechniques?: Technique[]
}

export interface Attribution {
  text: string
  url?: string
  license?: string
  /** uyarlama: tarif kaynaktan uyarlandı (varsayılan); esinlenme: tarif değişti, kaynak sadece ilham */
  kind?: 'uyarlama' | 'esinlenme'
}

export interface Review {
  /** Onaylayan yönetici (GitHub kullanıcı adı; onay Action'ı yazar) */
  by: string
  /** ISO tarih */
  at: string
  note?: string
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
  /** Temel tarifler (sanal malzemelerin kaynağı) */
  recipes?: Map<string, Recipe>
}

/** Galeri koleksiyonu (set); üyelik tarifteki collection alanıyla */
export interface Collection {
  id: string
  title: string
  description?: string
  icon?: string
  /** Koleksiyon sayfasında gruplama: mutfağa göre ya da düz liste */
  groupBy?: 'cuisine' | 'none'
  /** Her grupta hedeflenen tarif sayısı (ilerleme göstergesi için) */
  perGroup?: number
}
