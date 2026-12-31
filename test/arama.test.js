import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ara, ilBul, ilceBul, ilceler, mahalleAra, mahalleBul, mahalleler, postaKodundanBul, sadelestir } from '../dist/index.js';

test('i/ı/İ/I ve şapkalı harfler aynı sayılır', () => {
  for (const yazim of ['İstanbul', 'ISTANBUL', 'istanbul', 'ıstanbul', 'İSTANBUL', 'I\u0307stanbul', '  İstanbul ']) {
    assert.equal(sadelestir(yazim), 'istanbul', yazim);
    assert.equal(ilBul(yazim)?.plaka, 34, yazim);
  }
  assert.equal(ilBul('HAKKARI')?.plaka, 30);
  assert.equal(ilBul('ISPARTA')?.plaka, 32);
  assert.equal(ilBul('IGDIR')?.plaka, 76);
  assert.equal(ilBul('ŞANLIURFA'), ilBul('sanliurfa'));
});

test('il plakadan ve eski adından bulunur', () => {
  assert.equal(ilBul(6)?.ad, 'Ankara');
  assert.equal(ilBul('06')?.ad, 'Ankara');
  assert.equal(ilBul('6')?.ad, 'Ankara');
  assert.equal(ilBul('İçel')?.ad, 'Mersin');
  assert.equal(ilBul('K.Maraş')?.ad, 'Kahramanmaraş');
  assert.equal(ilBul('urfa')?.ad, 'Şanlıurfa');
  for (const yok of ['', ' ', 0, 82, '99', 'Atlantis', '34710']) assert.equal(ilBul(yok), undefined, String(yok));
});

test('ilçe bulunur; il merkezi "Merkez" sayılır', () => {
  assert.ok(ilceler('istanbul').length >= 39);
  assert.equal(ilceBul(34, 'KADIKOY')?.ad, 'Kadıköy');
  assert.equal(ilceBul('Bolu', 'bolu')?.ad, 'Merkez');
  assert.equal(ilceBul('İstanbul', 'İstanbul'), undefined);
  assert.equal(ilceBul('İstanbul', ''), undefined);
  assert.equal(ilceBul('Ankara', 'Kadıköy'), undefined);
  assert.deepEqual(ilceler('yok'), []);
});

test('mahalle ekleriyle ya da eksiz bulunur', async () => {
  for (const yazim of ['Caferağa', 'CAFERAGA MAH.', 'caferağa mahallesi', 'Caferaga mh']) {
    const [m, ...fazla] = await mahalleBul('İstanbul', 'Kadıköy', yazim);
    assert.equal(m?.postaKodu, '34710', yazim);
    assert.equal(fazla.length, 0);
  }
  assert.deepEqual(await mahalleBul('İstanbul', 'Kadıköy', 'yok'), []);
  assert.deepEqual(await mahalleBul('İstanbul', 'Kadıköy', ''), []);
  assert.deepEqual(await mahalleler('İstanbul', 'yok'), []);
});

test('aynı adlı yerler gizlenmez, etiketle ayrılır', async () => {
  const hepsi = await mahalleBul('Adıyaman', 'Besni', 'Cumhuriyet');
  assert.equal(hepsi.length, 3);
  assert.equal(new Set(hepsi.map((m) => m.postaKodu)).size, 3);
  for (const m of hepsi.filter((x) => x.belde)) assert.deepEqual(await mahalleBul('Adıyaman', 'Besni', m.etiket), [m]);

  const pinarbasi = await mahalleBul('Adıyaman', 'Besni', 'Pınarbaşı');
  assert.deepEqual(pinarbasi.map((m) => m.tur).sort(), ['koy', 'mahalle']);
  assert.deepEqual((await mahalleBul('Adıyaman', 'Besni', 'Pınarbaşı Köyü')).map((m) => m.tur), ['koy']);
});

test('posta kodundan geriye arama', async () => {
  const yerler = await postaKodundanBul('34710');
  assert.ok(yerler.some((y) => y.mahalle.ad === 'Caferağa' && y.ilce.ad === 'Kadıköy' && y.il.ad === 'İstanbul'));
  assert.ok(yerler.every((y) => y.mahalle.postaKodu === '34710'));
  // Excel ve veritabanlarında baştaki sıfırı düşmüş kod
  assert.deepEqual(await postaKodundanBul(1722), await postaKodundanBul('01722'));
  assert.ok((await postaKodundanBul(1722)).length > 0);
  for (const yok of ['', '99999', 'abcde', '347100', '34']) assert.deepEqual(await postaKodundanBul(yok), [], yok);
});

test('arama en iyi eşleşmeyi başa koyar', async () => {
  assert.equal(ara('kadikoy')[0]?.ilce?.ad, 'Kadıköy');
  assert.equal(ara('istanbul')[0]?.ilce, undefined);
  assert.equal(ara('istanbul')[0]?.il.ad, 'İstanbul');
  assert.equal(ara('merkez bolu')[0]?.il.ad, 'Bolu');
  assert.equal(ara('a', { limit: 3 }).length, 3);
  assert.deepEqual(ara('  '), []);
  const [ilk] = await mahalleAra('istanbul', 'caferaga kadikoy');
  assert.equal(ilk?.mahalle.ad, 'Caferağa');
  assert.deepEqual(await mahalleAra('yok', 'x'), []);
});

test('dönen veri dışarıdan bozulamaz', async () => {
  const liste = await mahalleler(34, 'Kadıköy');
  assert.throws(() => { liste[0].ad = 'x'; }, TypeError);
  assert.throws(() => { liste.push({}); }, TypeError);
});
