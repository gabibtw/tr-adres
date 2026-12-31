import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Window } from 'happy-dom';
import { adresFormu } from '../dist/form.js';

let kutu, olaylar;
const sec = (el, deger) => {
  el.value = deger;
  el.dispatchEvent(new el.ownerDocument.defaultView.Event('change'));
};
const bekle = async (kosul) => {
  for (let n = 0; n < 200 && !kosul(); n++) await new Promise((r) => setTimeout(r, 5));
  assert.ok(kosul(), 'beklenen durum oluşmadı');
};
const yazilar = (el) => [...el.options].map((o) => o.textContent);

beforeEach(() => {
  const { document } = new Window();
  document.body.innerHTML = '<form><select id=il></select><select id=ilce></select><select id=mahalle></select><input id=pk></form>';
  const al = (id) => document.getElementById(id);
  kutu = { il: al('il'), ilce: al('ilce'), mahalle: al('mahalle'), postaKodu: al('pk') };
  olaylar = [];
});

test('il → ilçe → mahalle → posta kodu zinciri', async () => {
  const f = adresFormu({ ...kutu, degisince: (d) => olaylar.push(d) });
  assert.equal(kutu.il.options.length, 82);
  assert.equal(kutu.ilce.disabled, true);
  assert.deepEqual(yazilar(kutu.ilce), ['Önce il seçin']);

  sec(kutu.il, 'İstanbul');
  assert.equal(kutu.ilce.options.length, 40);
  assert.equal(kutu.ilce.disabled, false);
  assert.equal(kutu.mahalle.disabled, true);

  sec(kutu.ilce, 'Kadıköy');
  assert.equal(kutu.mahalle.getAttribute('aria-busy'), 'true');
  await bekle(() => !kutu.mahalle.disabled);
  assert.equal(kutu.mahalle.hasAttribute('aria-busy'), false);

  sec(kutu.mahalle, 'Caferağa');
  const beklenen = { il: 'İstanbul', plaka: 34, ilce: 'Kadıköy', mahalle: 'Caferağa', postaKodu: '34710' };
  assert.deepEqual(f.deger(), beklenen);
  assert.deepEqual(olaylar.at(-1), beklenen);
  assert.equal(kutu.postaKodu.value, '34710');

  sec(kutu.il, 'Ankara');
  assert.deepEqual(f.deger(), { il: 'Ankara', plaka: 6, ilce: '', mahalle: '', postaKodu: '' });
  assert.equal(kutu.postaKodu.value, '');
});

test('hızlı değişimde geç gelen eski yanıt yenisini ezmez', async () => {
  adresFormu(kutu);
  sec(kutu.il, 'İstanbul');
  sec(kutu.ilce, 'Kadıköy');
  sec(kutu.il, 'Ankara');
  sec(kutu.ilce, 'Çankaya');
  await bekle(() => !kutu.mahalle.disabled);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(yazilar(kutu.mahalle).includes('Kızılay'));
  assert.ok(!yazilar(kutu.mahalle).includes('Caferağa'));
});

test('kayıtlı adres geri yüklenir, belirsiz ad tahmin edilmez', async () => {
  const f = adresFormu({ ...kutu, baslangic: { il: 34, ilce: 'KADIKOY', mahalle: 'caferaga mah.' } });
  await bekle(() => f.deger().postaKodu === '34710');
  await f.ayarla({ il: 'Adıyaman', ilce: 'Besni', mahalle: 'Cumhuriyet' });
  assert.equal(f.deger().ilce, 'Besni');
  assert.equal(f.deger().mahalle, '');
});

test('form sıfırlanınca bağlı kutular da başa döner', async () => {
  const f = adresFormu(kutu);
  await f.ayarla({ il: 34, ilce: 'Kadıköy', mahalle: 'Caferağa' });
  assert.equal(kutu.postaKodu.value, '34710');
  kutu.il.form.reset();
  await bekle(() => kutu.ilce.disabled);
  assert.deepEqual(yazilar(kutu.ilce), ['Önce il seçin']);
  assert.deepEqual(yazilar(kutu.mahalle), ['Önce ilçe seçin']);
  assert.deepEqual(f.deger(), { il: '', plaka: undefined, ilce: '', mahalle: '', postaKodu: '' });
});

test('sıfırlama başlangıç adresine döner', async () => {
  const f = adresFormu({ ...kutu, baslangic: { il: 34, ilce: 'Kadıköy', mahalle: 'Caferağa' } });
  await bekle(() => f.deger().postaKodu === '34710');
  sec(kutu.il, 'Ankara');
  kutu.il.form.reset();
  await bekle(() => f.deger().postaKodu === '34710');
  assert.equal(kutu.il.value, 'İstanbul');
});

test('degisince içinde form kullanılabilir', async () => {
  const gelen = [];
  const f = adresFormu({ ...kutu, baslangic: { il: 34, ilce: 'Kadıköy', mahalle: 'Caferağa' }, degisince: () => gelen.push(f.deger()) });
  assert.equal(gelen.length, 0);
  await bekle(() => gelen.length === 1);
  assert.equal(gelen[0].postaKodu, '34710');
  sec(kutu.il, 'Ankara');
  assert.equal(gelen.at(-1).il, 'Ankara');
});

test('yüklenirken kaldırılırsa meşgul durumu kalmaz', async () => {
  const f = adresFormu(kutu);
  sec(kutu.il, 'Van');
  sec(kutu.ilce, 'Erciş');
  assert.equal(kutu.mahalle.getAttribute('aria-busy'), 'true');
  f.kaldir();
  assert.equal(kutu.mahalle.hasAttribute('aria-busy'), false);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(kutu.mahalle.options.length, 1);
});

test('mahalle kutusu olmadan ve kaldırıldıktan sonra', () => {
  const f = adresFormu({ il: kutu.il, ilce: kutu.ilce, metinler: { ilSec: 'Province' } });
  assert.equal(yazilar(kutu.il)[0], 'Province');
  sec(kutu.il, 'Bolu');
  assert.ok(yazilar(kutu.ilce).includes('Merkez'));
  f.kaldir();
  sec(kutu.il, 'Ankara');
  assert.ok(!yazilar(kutu.ilce).includes('Çankaya'));
});
