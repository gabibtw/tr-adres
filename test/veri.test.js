import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ilceler, iller, mahalleler } from '../dist/index.js';

test('81 il, en az 973 ilçe ve bütün mahalleler tutarlı', async () => {
  assert.equal(iller().length, 81);
  assert.deepEqual(iller().map((i) => i.plaka).sort((a, b) => a - b), Array.from({ length: 81 }, (_, n) => n + 1));

  const hepsi = await Promise.all(
    iller().flatMap((il) => ilceler(il.plaka).map(async (ilce) => ({ il, ilce, liste: await mahalleler(il.plaka, ilce.id) }))),
  );
  assert.ok(hepsi.length >= 973, `yalnızca ${hepsi.length} ilçe var`); // yeni ilçe kurulabilir
  assert.equal(new Set(hepsi.map((h) => h.ilce.id)).size, hepsi.length);

  let toplam = 0;
  for (const { il, ilce, liste } of hepsi) {
    const yer = `${il.ad}/${ilce.ad}`;
    assert.ok(liste.length > 0, `${yer} boş`);
    assert.equal(new Set(liste.map((m) => m.etiket)).size, liste.length, `${yer} etiketleri tekil değil`);
    for (const m of liste) {
      assert.match(m.postaKodu, /^\d{5}$/);
      assert.equal(Number(m.postaKodu.slice(0, 2)), il.plaka, `${yer}/${m.ad} posta kodu başka ilin`);
      assert.doesNotMatch(m.etiket, /[|@~*]|undefined/);
    }
    toplam += liste.length;
  }
  assert.ok(toplam > 50_000, `yalnızca ${toplam} mahalle var`);
});

test('listeler Türk alfabesine göre sıralı', () => {
  const adlar = iller().map((i) => i.ad);
  assert.deepEqual(adlar, adlar.toSorted(new Intl.Collator('tr').compare));
  assert.ok(adlar.indexOf('Isparta') < adlar.indexOf('İstanbul'));
  assert.ok(adlar.indexOf('Çorum') > adlar.indexOf('Burdur'));
});
