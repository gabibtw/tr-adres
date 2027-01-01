# tr-adres

**Türkiye'nin bütün il, ilçe, mahalle, köy ve posta kodları. Küçük, bağımlılıksız, tarayıcıda çalışır.**

**[Canlı demo](https://gabibtw.github.io/tr-adres/)** · [English](README.en.md)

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
