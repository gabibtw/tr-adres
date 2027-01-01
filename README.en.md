# tr-adres

**Every province, district, neighbourhood, village and postal code in Türkiye. Small, dependency-free, runs in the browser.**

**[Live demo](https://gabibtw.github.io/tr-adres/)** · [Türkçe](README.md)

```js
import { mahalleBul } from 'tr-adres';

const [neighbourhood] = await mahalleBul('istanbul', 'KADIKOY', 'caferaga mah.');
neighbourhood.postaKodu; // "34710"
```

- 81 provinces, 973 districts, 32,279 neighbourhoods and 18,183 villages, each with a postal code
- Loads only the province you need: about 10 KB up front, at most 9 KB per province (gzip)
- Handles Turkish letters: `İSTANBUL`, `ISTANBUL`, `istanbul` and `ıstanbul` all match
- Ready-made binding for your own `<select>` elements
- No server, API key or dependencies

```sh
npm install tr-adres
```

Or use it without installing:

```html
<script type="module">
  import { adresFormu } from 'https://cdn.jsdelivr.net/npm/tr-adres@0.1/dist/form.js';
</script>
```

Function names use the Turkish terms: *il* = province, *ilçe* = district, *mahalle* = neighbourhood, *köy* = village, *posta kodu* = postal code.

| Function | What it does |
|---|---|
| `iller()` | All provinces: `{ plaka, ad }` (plate code, name) |
| `ilBul(il)` | Find a province by plate code or name |
| `ilceler(il)` | Districts of a province |
| `ilceBul(il, ilce)` | Find a district by name |
| `await mahalleler(il, ilce)` | Neighbourhoods and villages of a district |
| `await mahalleBul(il, ilce, mahalle)` | Find a neighbourhood by name; returns a list because names can repeat within a district |
| `await postaKodundanBul(kod)` | Every place covered by a postal code |
| `ara(query, { limit })` | Instant search over provinces and districts |
| `await mahalleAra(il, query, { limit })` | Search neighbourhoods within a province |
| `sadelestir(text)` | Comparison key that ignores Turkish letter and case differences |

## Address form

```js
import { adresFormu } from 'tr-adres/form';

adresFormu({
  il: document.querySelector('#province'),
  ilce: document.querySelector('#district'),
  mahalle: document.querySelector('#neighbourhood'),
  postaKodu: document.querySelector('#postal-code'),
  metinler: {
    ilSec: 'Select province',
    ilceSec: 'Select district',
    mahalleSec: 'Select neighbourhood',
    onceIl: 'Select a province first',
    onceIlce: 'Select a district first',
    yukleniyor: 'Loading…',
    hata: 'Could not load neighbourhoods',
  },
});
```

## Limits

Informal quarters (*semt*, such as Moda), streets and door numbers are not included. 133 places have a postal code that is not in the PTT list and was inferred; these have `postaKoduResmi: false`.

## Data and licence

Data comes from the MIT-licensed 2025 dataset of [TurkiyeAPI](https://github.com/ubeydeozdmr/turkiye-api), which draws on TÜİK and PTT. The data ships inside the package, so the library never contacts a server at runtime. This project is not affiliated with any official institution. Code is [MIT](LICENSE); see [UCUNCU-TARAF.md](UCUNCU-TARAF.md) for the data source's licence.
