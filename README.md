# Tabular Tarifler

Tarifleri **tabular (tablo) formatında** oluşturmak, saklamak ve paylaşmak için web uygulaması.
Malzemeler solda alt alta, işlemler sağa doğru akar; birlikte işlenen malzemelerin hücreleri birleşir.

```
| 2 yk Tereyağı |           | Kavur |       |                    |
| 1 adet Soğan  | Küp doğra |       | Kavur | Kısık ateşte pişir |
| 1 yk Un       |                   |       |                    |
| ...           |                           |                    |
```

## Özellikler (Faz 1)

- **Sihirbaz:** Tarifi alışılmış şekilde (bilgiler → malzemeler → adımlar) gir, tablo canlı oluşsun.
- **Tablo editörü:** Kullanılmamış hücreleri seç, bir teknikle birleştir; hücreye tıklayıp düzenle.
- **Çoktan seçmeli arşiv:** Malzeme ve teknikler (hazırlık, birleştirme, pişirme, bekletme) arşivden seçilir.
  Bulunamayan kayıt kişisel arşive eklenir ve **yönetici onayıyla** herkese açılır.
- Porsiyon ölçekleme, birim dönüştürme (orijinal / metrik / gram), besin değerleri, kişisel fiyatlarla maliyet.
- Arama, kategori filtresi, "elimdeki malzemelerle ne yapabilirim?" filtresi.
- Yazdırma / PDF, bağlantıyla paylaşım, galeriye tarif önerme, JSON yedekleme.

## Mimari

| Katman | Nerede |
|---|---|
| Uygulama | React + TypeScript + Vite + Tailwind, **GitHub Pages** (Actions ile yayın) |
| Genel veri (arşiv + galeri) | Bu depoda `public/data/*.json` |
| Kişisel veri | Kullanıcının GitHub hesabında **gizli Gist** (`profile.json`, `recipe-*.json`); token yoksa tarayıcıda |
| Öneri/onay | GitHub Issue → yönetici `onaylandı` etiketi ekler → Action doğrular, commit'ler, siteyi yayınlar |

Tarif bir **ağaç** olarak saklanır (yapraklar = malzeme satırları, düğümler = adımlar). Tablo bu ağaçtan
çizilir (`src/lib/tree.ts`). Böylece Faz 2'de klasik liste, akış şeması vb. görünümler aynı veriden üretilebilir.

```
shared/            Uygulama ve Action'ların ortak kullandığı şema/doğrulama ve öneri biçimi (saf JS)
src/lib/           Ağaç & yerleşim, birimler, hesaplamalar, GitHub/Gist istemcisi, store
src/components/    Tablo görünümü, seçiciler, formlar
src/pages/         Galeri, tarif, editör, arşiv, ayarlar, yönetim
scripts/           validate-data.mjs (CI), apply-suggestion.mjs (onay Action'ı)
public/data/       ingredients.json, techniques.json, recipes.json
.github/workflows/ ci.yml, deploy.yml, approve-suggestion.yml
```

## Geliştirme

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # birim testleri
npm run validate-data
npm run build
```

## Kurulum (bir kez)

1. Bu dalı `main`'e birleştir (Pages ve onay iş akışları `main` üzerinden çalışır).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions** seç.
3. **Settings → Actions → General → Workflow permissions: Read and write** seç (onay Action'ı commit atar).
4. Yayın adresi: `https://<kullanıcı>.github.io/<depo-adı>/`

### Kullanıcılar için GitHub bağlantısı

Ayarlar sayfasında bir *fine-grained personal access token* girilir:
- **Account permissions → Gists: Read and write** (herkes)
- Yöneticiler ek olarak bu depo için **Issues: Read and write** (uygulamadaki Yönetim sayfasından onay/ret için)

Token sadece tarayıcıda saklanır ve yalnızca `api.github.com`'a gönderilir.

### Onay akışı

1. Kullanıcı arşivde olmayan bir malzeme/teknik ekler → kişisel arşivinde "onay bekliyor" olarak hemen kullanılabilir.
2. "Onaya gönder" → önceden doldurulmuş bir GitHub Issue açılır, kullanıcı gönderir.
3. Yönetici uygulamadaki **Yönetim** sayfasından (veya GitHub'da) `onaylandı` etiketini ekler.
4. `approve-suggestion.yml` öneriyi şemaya göre doğrular, `public/data`'ya işler, issue'ya sonucu yazar ve kapatır;
   ardından `deploy.yml` siteyi yeniden yayınlar.

Galeriye tarif önerisi de aynı yoldan geçer: Action tarifi öneren kişinin Gist'inden okur, öneriden sonra
değiştirilmediğini ve Gist sahibinin öneren kişi olduğunu doğrular; tarifte kullanılan onaysız kayıtları da birlikte ekler.

## Notlar

- Besin değerleri yaklaşık değerlerdir (100 g başına); kızartma yağı gibi tamamı tüketilmeyen malzemeler de hesaba katılır.
- Gizli Gist'ler arama motorlarında listelenmez ama bağlantıya sahip herkes görebilir.

## Besin değerleri

- Kaynak: [USDA FoodData Central](https://fdc.nal.usda.gov/) (kamu malı, CC0). Her malzemede `nutritionSource` alanı
  hangi USDA kaydının kullanıldığını ya da değerin tahmini/kullanıcı girdisi olduğunu gösterir.
- `scripts/nutrition/usda-map.json`: arşiv malzemesi → USDA kaydı eşleştirmesi (birebir olmayanlar notlu).
- `scripts/nutrition/extract.py` + `apply-usda.mjs`: USDA toplu indirme dosyalarından değerleri çıkarıp arşive işler.
- `scripts/nutrition/build-search-index.py` → `public/data/usda-index.json`: Yönetim'deki "USDA'da ara ve doldur" için arama dosyası.
- TÜRKOMP verileri izinsiz kopyalanamadığı ve dağıtılamadığı için depoya konmaz; yönetici değerleri TÜRKOMP sitesinde
  kontrol edip elle girebilir.
- Yeni malzeme, temel besin değerleri (enerji, protein, karbonhidrat, yağ) ve gerekiyorsa yoğunluk / adet ağırlığı
  girilmeden onaylanamaz (uygulama ve onay Action'ı aynı kuralı uygular).
