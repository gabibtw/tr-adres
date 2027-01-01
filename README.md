# tr-adres

[![npm](https://img.shields.io/npm/v/tr-adres?label=npm)](https://www.npmjs.com/package/tr-adres)
[![indirme](https://img.shields.io/npm/d18m/tr-adres?label=indirme)](https://www.npmjs.com/package/tr-adres)
[![testler](https://img.shields.io/github/actions/workflow/status/gabibtw/tr-adres/test.yml?branch=main&label=testler)](https://github.com/gabibtw/tr-adres/actions/workflows/test.yml)
[![lisans](https://img.shields.io/npm/l/tr-adres?label=lisans)](LICENSE)

**Türkiye'nin bütün il, ilçe, mahalle, köy ve posta kodları. Küçük, bağımlılıksız, tarayıcıda çalışır.**

All provinces, districts, neighborhoods, villages and postal codes of Turkey, in a tiny zero-dependency package. **[Read in English](#english)**

**[Canlı demo / Live demo](https://gabibtw.github.io/tr-adres/)**

```js
import { mahalleBul } from 'tr-adres';

const [mahalle] = await mahalleBul('istanbul', 'KADIKOY', 'caferaga mah.');
mahalle.postaKodu; // "34710"
```

- **81 il, 973 ilçe, 32.279 mahalle, 18.183 köy**, her biri posta koduyla
- **Yalnızca gereken il iner:** ilk yük yaklaşık 10 KB, il başına en çok 9 KB (gzip)
- **Türkçe harf derdi yok:** `İSTANBUL`, `ISTANBUL`, `istanbul` ve `ıstanbul` aynı ildir
- **Hazır form bağlayıcı:** kendi `<select>` kutularınızı bağlar, görünüme karışmaz
- Sunucu, API anahtarı ve bağımlılık gerekmez; adres hiçbir yere gönderilmez

## Kurulum

```sh
npm install tr-adres
```

Kurulum yapmadan, doğrudan sayfada da kullanabilirsiniz:

```html
<script type="module">
  import { adresFormu } from 'https://cdn.jsdelivr.net/npm/tr-adres@0.1/dist/form.js';
</script>
```

Node 22.12 ve üstünde, güncel tarayıcılarda ve paketleyicilerle (Vite, webpack, esbuild) çalışır. TypeScript tipleri içindedir.

## Adres formu

```html
<select id="il" name="il"></select>
<select id="ilce" name="ilce"></select>
<select id="mahalle" name="mahalle"></select>
<input id="posta-kodu" name="postaKodu">
```

```js
import { adresFormu } from 'tr-adres/form';

const form = adresFormu({
  il: document.querySelector('#il'),
  ilce: document.querySelector('#ilce'),
  mahalle: document.querySelector('#mahalle'),
  postaKodu: document.querySelector('#posta-kodu'),
  baslangic: { il: 34, ilce: 'Kadıköy', mahalle: 'Caferağa' }, // isteğe bağlı: kayıtlı adres
  degisince: (deger) => console.log(deger), // seçim değişince
  hata: (hata) => console.error('Mahalleler yüklenemedi', hata),
});

form.deger();
// { il: "İstanbul", plaka: 34, ilce: "Kadıköy", mahalle: "Caferağa", postaKodu: "34710" }
```

Yazıları değiştirmek için `metinler`, sonradan değer atamak için `form.ayarla({ il, ilce, mahalle })`, dinleyicileri kaldırmak için `form.kaldir()` kullanın. Yükleme başarısız olursa `form.ayarla(form.deger())` yeniden dener. Sayfadaki form sıfırlanınca kutular da başlangıca döner.

<details>
<summary>React örneği</summary>

```jsx
import { useEffect, useState } from 'react';
import { iller, ilceler, mahalleler } from 'tr-adres';

export function AdresSecici() {
  const [il, setIl] = useState('');
  const [ilce, setIlce] = useState('');
  const [liste, setListe] = useState([]);

  useEffect(() => {
    let iptal = false;
    setListe([]);
    mahalleler(il, ilce).then((m) => { if (!iptal) setListe(m); });
    return () => { iptal = true; };
  }, [il, ilce]);

  return (
    <>
      <select aria-label="İl" value={il} onChange={(e) => { setIl(e.target.value); setIlce(''); }}>
        <option value="">İl seçin</option>
        {iller().map((i) => <option key={i.plaka}>{i.ad}</option>)}
      </select>
      <select aria-label="İlçe" value={ilce} onChange={(e) => setIlce(e.target.value)}>
        <option value="">İlçe seçin</option>
        {ilceler(il).map((i) => <option key={i.id}>{i.ad}</option>)}
      </select>
      <select aria-label="Mahalle" name="mahalle">
        <option value="">Mahalle seçin</option>
        {liste.map((m) => <option key={m.etiket}>{m.etiket}</option>)}
      </select>
    </>
  );
}
```

</details>

## İşlevler

| İşlev | Ne yapar |
|---|---|
| `iller()` | 81 il: `{ plaka, ad }` |
| `ilBul(il)` | Plakadan ya da addan il: `34`, `"06"`, `"izmir"`, `"Urfa"` |
| `ilceler(il)` | İlin ilçeleri: `{ id, ad, plaka }` |
| `ilceBul(il, ilce)` | Addan ilçe. `("Bolu", "Bolu")` → Merkez |
| `await mahalleler(il, ilce)` | İlçenin mahalle ve köyleri |
| `await mahalleBul(il, ilce, mahalle)` | Addan mahalle. `Mah.`, `Mahallesi`, `Köyü` ekleri yok sayılır |
| `await postaKodundanBul(kod)` | Kodun kapsadığı bütün yerler: `{ il, ilce, mahalle }` |
| `ara(sorgu, { limit })` | İl ve ilçelerde anında arama |
| `await mahalleAra(il, sorgu, { limit })` | Bir ilin mahallelerinde arama: `"caferaga kadikoy"` |
| `sadelestir(metin)` | Türkçe harf ve yazım farklarını yok sayan karşılaştırma anahtarı |

`await` gerektirenler, o ilin verisini ilk çağrıda yükler ve bellekte tutar. Bulunamayan yerler hata vermez; `undefined` ya da boş liste döner.

Her mahalle şöyledir:

```js
{
  ad: 'Cumhuriyet',
  etiket: 'Cumhuriyet (Suvarlı)', // ilçe içinde tekil; ekranda bunu gösterin, bunu saklayın
  tur: 'mahalle',                 // ya da 'koy'
  belde: 'Suvarlı',               // yalnızca bir beldeye bağlıysa
  postaKodu: '02330',
  postaKoduResmi: true,
}
```

## Bilmeniz gerekenler

- **Aynı ilçede aynı adlı yerler var.** Besni'de üç Cumhuriyet Mahallesi bulunur ve posta kodları farklıdır. Bu yüzden `mahalleBul` liste döner; birden çok sonuç gelirse kullanıcıya sorun.
- **Semtler yoktur.** Moda gibi resmî mahalle olmayan adlar bulunmaz; Moda, Caferağa Mahallesi'nin içindedir.
- **Sokak ve kapı numarası yoktur**; adresin gerçekten var olduğunu doğrulamaz.
- **133 yerin posta kodu PTT listesinde yok**, eski yerleşimden ya da çevreden çıkarılmıştır. Bunlarda `postaKoduResmi` değeri `false` olur.

## Veri

Veri, [TurkiyeAPI](https://github.com/ubeydeozdmr/turkiye-api) projesinin MIT lisanslı 2025 veri setinden gelir; o da TÜİK ve PTT kaynaklarını kullanır. Bu proje hiçbir resmî kurumla bağlantılı değildir. Kullanılan sürüm `VERI_SURUMU` içinde yazar.

`npm run veri` en son veriyi indirir, doğrular ve küçültür. Eksik il, hatalı posta kodu ya da tekil olmayan bir ad bulursa hiçbir şeyi değiştirmeden durur. GitHub'da aynı iş her ay çalışır ve değişiklik varsa inceleme için PR açar. PR birleşince yeni sürüm npm'de kendiliğinden yayınlanır.

Veri paketin içindedir: kütüphane çalışırken TurkiyeAPI'ye ya da başka bir sunucuya bağlanmaz.

## Geliştirme

```sh
npm install
npm test       # derler ve testleri çalıştırır
npm run demo   # http://localhost:4173/demo/
```

Yanlış ya da eksik bir mahalle görürseniz issue açın. Verinin aslı TurkiyeAPI'de olduğu için düzeltmeyi orada yapmak herkese yarar.

## Lisans

[MIT](LICENSE). Veri kaynağının lisansı: [UCUNCU-TARAF.md](UCUNCU-TARAF.md)

---

## English

**Every province, district, neighborhood, village and postal code in Turkey (Türkiye), ready for address forms.** Small, zero dependencies, runs in the browser and in Node.

```js
import { mahalleBul } from 'tr-adres';

const [neighborhood] = await mahalleBul('istanbul', 'KADIKOY', 'caferaga mah.');
neighborhood.postaKodu; // "34710"
```

- **81 provinces, 973 districts, 32,279 neighborhoods and 18,183 villages**, each with a postal code
- **Loads only the province you need:** about 10 KB up front, at most 9 KB per province (gzip)
- **Handles Turkish letters:** `İSTANBUL`, `ISTANBUL`, `istanbul` and `ıstanbul` all match
- **Ready-made form binding** for your own `<select>` elements, with no styling imposed
- No server or API key. The data ships inside the package, so addresses never leave the page

### Install

```sh
npm install tr-adres
```

Or use it straight from a CDN:

```html
<script type="module">
  import { adresFormu } from 'https://cdn.jsdelivr.net/npm/tr-adres@0.1/dist/form.js';
</script>
```

Works in Node 22.12+, current browsers and bundlers (Vite, webpack, esbuild). TypeScript types are included.

### Names used in the API

Function and field names are Turkish, matching the terms used on Turkish address forms:

| Turkish | English |
|---|---|
| `il` / `iller` | province / provinces |
| `ilce` / `ilceler` | district / districts |
| `mahalle` / `mahalleler` | neighborhood / neighborhoods |
| `koy` | village |
| `belde` | town |
| `postaKodu` | postal code |
| `plaka` | province plate code, 1 to 81 |
| `ad` | name |
| `bul` / `ara` | find / search |

### Address form

Links three `<select>` elements and fills in the postal code:

```js
import { adresFormu } from 'tr-adres/form';

const form = adresFormu({
  il: document.querySelector('#province'),
  ilce: document.querySelector('#district'),
  mahalle: document.querySelector('#neighborhood'),
  postaKodu: document.querySelector('#postal-code'),
  baslangic: { il: 34, ilce: 'Kadıköy', mahalle: 'Caferağa' }, // optional: saved address
  degisince: (value) => console.log(value), // on change
  hata: (error) => console.error('Could not load neighborhoods', error),
  metinler: {
    ilSec: 'Select province',
    ilceSec: 'Select district',
    mahalleSec: 'Select neighborhood',
    onceIl: 'Select a province first',
    onceIlce: 'Select a district first',
    yukleniyor: 'Loading…',
    hata: 'Could not load neighborhoods',
  },
});

form.deger();
// { il: "İstanbul", plaka: 34, ilce: "Kadıköy", mahalle: "Caferağa", postaKodu: "34710" }
```

`form.ayarla({ il, ilce, mahalle })` sets a value later and `form.kaldir()` removes the listeners. If loading fails, `form.ayarla(form.deger())` retries.

### Functions

| Function | What it does |
|---|---|
| `iller()` | All 81 provinces: `{ plaka, ad }` |
| `ilBul(il)` | Find a province by plate code or name: `34`, `"06"`, `"izmir"` |
| `ilceler(il)` | Districts of a province: `{ id, ad, plaka }` |
| `ilceBul(il, ilce)` | Find a district by name |
| `await mahalleler(il, ilce)` | Neighborhoods and villages of a district |
| `await mahalleBul(il, ilce, mahalle)` | Find a neighborhood by name; suffixes such as `Mah.` are ignored |
| `await postaKodundanBul(kod)` | Every place covered by a postal code: `{ il, ilce, mahalle }` |
| `ara(query, { limit })` | Instant search over provinces and districts |
| `await mahalleAra(il, query, { limit })` | Search neighborhoods within a province: `"caferaga kadikoy"` |
| `sadelestir(text)` | Comparison key that ignores Turkish letter and case differences |

Functions marked `await` load a province on first use and keep it in memory. A place that cannot be found gives `undefined` or an empty list, not an error.

Each neighborhood looks like this:

```js
{
  ad: 'Cumhuriyet',
  etiket: 'Cumhuriyet (Suvarlı)', // label, unique within the district: show and store this
  tur: 'mahalle',                 // or 'koy' (village)
  belde: 'Suvarlı',               // only if it belongs to a town
  postaKodu: '02330',
  postaKoduResmi: true,           // false if the code was inferred
}
```

### Good to know

- **Names can repeat within a district.** `mahalleBul` returns a list; if you get more than one result, ask the user.
- **Informal quarters are not included.** Moda, for example, is part of the Caferağa neighborhood.
- **Streets and door numbers are not included**, and the library does not verify that an address exists.
- **133 places have a postal code that is not in the PTT (Turkish Post) list** and was inferred. These have `postaKoduResmi: false`.

### Data and license

Data comes from the MIT-licensed 2025 dataset of [TurkiyeAPI](https://github.com/ubeydeozdmr/turkiye-api), which draws on TÜİK and PTT. It is checked for updates every month. This project is not affiliated with any official institution. Code is [MIT](LICENSE); see [UCUNCU-TARAF.md](UCUNCU-TARAF.md) for the license of the data source.
