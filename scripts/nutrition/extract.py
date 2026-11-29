"""
USDA FoodData Central (CC0) toplu indirme dosyalarından yalnızca usda-map.json'da geçen kayıtları çıkarır.

Kullanım (dosyalar https://fdc.nal.usda.gov/download-datasets adresinden indirilir):
  python3 -I scripts/nutrition/extract.py <SR_Legacy.json> <Foundation.json> scripts/nutrition/usda-map.json scripts/nutrition/usda-extract.json
"""
import json, sys

NUTRIENTS = {1008: 'kcal', 2048: 'kcal_atw', 1003: 'protein', 1005: 'carb', 1004: 'fat', 1079: 'fiber',
             2000: 'sugar', 1063: 'sugar_alt', 1258: 'satFat', 1093: 'sodium', 1253: 'cholesterol'}

sr_path, f_path, map_path, out_path = sys.argv[1:5]
wanted = {v['fdcId'] for k, v in json.load(open(map_path)).items() if not k.startswith('_') and v}
out = {}
for path, key, kind in [(sr_path, 'SRLegacyFoods', 'SR Legacy'), (f_path, 'FoundationFoods', 'Foundation')]:
    for f in json.load(open(path))[key]:
        if f['fdcId'] not in wanted:
            continue
        n = {}
        for x in f.get('foodNutrients', []):
            name = NUTRIENTS.get((x.get('nutrient') or {}).get('id'))
            if name and x.get('amount') is not None:
                n.setdefault(name, x['amount'])
        portions = []
        for p in f.get('foodPortions', []):
            unit = (p.get('measureUnit') or {}).get('name')
            label = ' '.join(str(s) for s in [p.get('amount') or '', unit if unit not in (None, 'undetermined') else '', p.get('modifier') or '', p.get('portionDescription') or ''] if s).strip()
            if p.get('gramWeight'):
                portions.append([label, p['gramWeight']])
        out[f['fdcId']] = {'description': f['description'], 'dataType': kind, 'nutrients': n, 'portions': portions}
json.dump(out, open(out_path, 'w'), ensure_ascii=False, indent=1, sort_keys=True)
print(len(out), '/', len(wanted), 'kayıt çıkarıldı')
