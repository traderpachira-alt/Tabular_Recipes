// Tiramisu: krema ölçüleri ve yöntemi @cakallezzetler (Instagram) paylaşımından uyarlandı.
// Gönderide olmayan kahve, montaj ve kakao adımları standart tiramisu yönteminden eklendi.
import { L, S, finish, newIngredient, recipe } from './lib.mjs'

const NEW = Object.fromEntries(
  [
    newIngredient(
      { id: 'mascarpone', name: 'Mascarpone peyniri', category: 'Süt Ürünleri', defaultUnit: 'g', unitWeights: { paket: 350 } },
      { kcal: 430, protein: 4.6, carb: 3.6, sugar: 3.6, fat: 44, satFat: 30, sodium: 40, cholesterol: 120 },
      'USDA kaydı yok; ambalaj etiketlerindeki tipik değerler (paket üzerinden kontrol edin)',
    ),
    newIngredient({ id: 'kedi-dili', name: 'Kedi dili bisküvi', category: 'Diğer', defaultUnit: 'g', unitWeights: { paket: 200, adet: 10 }, aliases: ['savoiardi', 'ladyfinger'] }, 172821),
    newIngredient({ id: 'granul-kahve', name: 'Granül kahve', category: 'Diğer', defaultUnit: 'tatli-kasigi', density: 0.2, aliases: ['hazır kahve', 'neskafe'] }, 171893),
    newIngredient({ id: 'yumurta-sarisi', name: 'Yumurta sarısı', category: 'Süt Ürünleri', defaultUnit: 'adet', unitWeights: { adet: 17 } }, 172184),
  ].map((i) => [i.id, i]),
)

const recipes = [
  recipe({
    id: 'tiramisu', title: 'Tiramisu', servings: 8, category: 'Tatlı', cuisine: 'italyan', tags: ['tatlı', 'pişmeyen', 'misafir', 'buzdolabı'], prepMin: 30, cookMin: 10,
    description: 'Sıcak şeker şurubuyla çırpılan yumurta sarılı mascarpone kreması ve kahveye batırılmış kedi dilleri. Şurup ne kadar koyu olursa krema o kadar sıkı olur.',
    attribution: { text: 'Krema ölçüleri ve yöntemi: @cakallezzetler (Instagram). Kahve, dizme ve kakao adımları standart tiramisu yönteminden eklendi.', kind: 'uyarlama' },
    ingredients: [
      L('i1', 'toz-seker', 140, 'g', { note: '≈ 8 yemek kaşığı' }), L('i2', 'su', 60, 'ml'), L('i3', 'yumurta-sarisi', 5, 'adet'),
      L('i4', 'mascarpone', 700, 'g', { note: '2 paket × 350 g' }), L('i5', 'vanilin', 1, 'paket'),
      L('i6', 'granul-kahve', 2, 'yemek-kasigi'), L('i7', 'sicak-su', 1.5, 'su-bardagi'),
      L('i8', 'kedi-dili', 300, 'g', { note: '200 g’lık paketten 1,5 paket (2 paket alın)' }), L('i9', 'kakao', 2, 'yemek-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], '=Şeker şurubu yap', { kind: 'pisirme', heat: 'kisik', note: 'mümkün olduğunca koyu; sıvı kalırsa krema cıvık olur' }),
      S('s2', ['s1', 'i3'], 'cirp', { durationMin: 5, note: 'sıcak şurubu ince akıtarak mikserle aralıksız; hacimlenip koyulaşana kadar' }),
      S('s3', ['s2', 'i4', 'i5'], 'karistir', { note: 'az, sadece birleşene kadar', then: [{ techniqueId: 'buzdolabinda-beklet' }] }),
      S('s4', ['i6', 'i7'], 'karistir', { note: 'kahve', then: [{ techniqueId: 'sogut' }] }),
      S('s5', ['i8', 's4'], '=Kahveye hızlıca batır, kaba diz', { note: 'bisküviler yumuşayıp dağılmasın' }),
      S('s6', ['s5', 's3'], '=Kat kat diz', { note: 'bisküvi, krema, bisküvi, krema', then: [{ techniqueId: 'buzdolabinda-beklet', durationMin: 360, note: 'en az 6 saat, tercihen bir gece' }] }),
      S('s7', ['s6', 'i9'], 'uzerine-serp', { note: 'servisten hemen önce, süzgeçle' }),
    ],
  }),
]

finish('tiramisu.json', recipes, NEW)
