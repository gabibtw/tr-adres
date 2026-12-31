// TurkiyeAPI'nin (MIT) açık veri setini indirir, doğrular ve src/veri altına küçültülmüş olarak yazar.
// Kullanım: npm run veri   |   node scripts/veri-guncelle.mjs --yerel <klasör>
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coz } from '../src/coz.ts';

const DEPO = 'ubeydeozdmr/turkiye-api';
const HEDEF = fileURLToPath(new URL('../src/veri', import.meta.url));
const yerel = process.argv.includes('--yerel') ? process.argv[process.argv.indexOf('--yerel') + 1] : null;

const getir = async (url) => {
  const headers = { 'user-agent': 'tr-adres-veri' };
  // GitHub Actions'ta kimliksiz API istekleri ortak IP yüzünden sınıra takılabiliyor.
  if (process.env.GH_TOKEN && url.startsWith('https://api.github.com/')) headers.authorization = `Bearer ${process.env.GH_TOKEN}`;
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(90_000) });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r;
};
const commit = yerel
  ? readFileSync(join(yerel, 'commit.txt'), 'utf8').trim()
  : (await (await getir(`https://api.github.com/repos/${DEPO}/commits/HEAD`)).json()).sha;
const oku = async (ad) => {
  const j = yerel
    ? JSON.parse(readFileSync(join(yerel, `${ad}.json`), 'utf8'))
    : await (await getir(`https://raw.githubusercontent.com/${DEPO}/${commit}/datasets/${ad}.json`)).json();
  return Array.isArray(j) ? j : j.data;
};
const [iller, ilceler, belediyeler, mahalleler, koyler] = await Promise.all(
  ['provinces', 'districts', 'municipalities', 'neighborhoods', 'villages'].map(oku),
);

const sart = (dogru, mesaj) => { if (!dogru) throw new Error(`Veri doğrulanamadı: ${mesaj}`); };
const duzelt = (ad) => ad.normalize('NFC').replace(/\s+/g, ' ').trim();
const sirala = new Intl.Collator('tr', { numeric: true }).compare;

sart(iller.length === 81, `81 il bekleniyordu, ${iller.length} geldi`);
sart(ilceler.length >= 973, `en az 973 ilçe bekleniyordu, ${ilceler.length} geldi`);
sart(mahalleler.length + koyler.length > 49_000, 'mahalle ve köy sayısı beklenenden çok az');

const beldeler = new Map(belediyeler.filter((b) => b.type === 'town').map((b) => [b.id, duzelt(b.name)]));
const yerler = [
  ...mahalleler.map((m) => ({ ...m, koy: false, belde: beldeler.get(m.municipalityId) })),
  ...koyler.map((k) => ({ ...k, koy: true, belde: undefined })),
].map((y) => ({ ...y, name: duzelt(y.name) }));

const ilceyeGore = Map.groupBy(yerler, (y) => y.districtId);
const dosyalar = new Map();
const ilSatirlari = [];

for (const il of iller.toSorted((a, b) => sirala(a.name, b.name))) {
  const onek = String(il.id).padStart(2, '0');
  const ilinIlceleri = ilceler.filter((i) => i.provinceId === il.id).toSorted((a, b) => sirala(a.name, b.name));
  sart(ilinIlceleri.length > 0, `${il.name} ilinin ilçesi yok`);
  const govde = ilinIlceleri.map((ilce) => {
    const kayitlar = (ilceyeGore.get(ilce.id) ?? []).toSorted(
      (a, b) => sirala(a.name, b.name) || a.koy - b.koy || sirala(a.belde ?? '', b.belde ?? ''),
    );
    sart(/^\d{4}$/.test(ilce.id), `${ilce.name} ilçesinin kimliği dört haneli değil`);
    sart(kayitlar.length > 0, `${il.name}/${ilce.name} boş`);
    const satir = kayitlar.map((y) => {
      sart(y.provinceId === il.id, `${y.name} yanlış ile bağlı`);
      sart(/^\d{5}$/.test(y.postalCode) && y.postalCode.startsWith(onek), `${il.name}/${ilce.name}/${y.name} posta kodu ${y.postalCode}`);
      sart(y.name && !/[|@~*]/.test(y.name + (y.belde ?? '')), `"${y.name}" ayraç karakteri içeriyor`);
      return y.postalCode.slice(2) + (y.postalCodeStatus === 'official' ? '' : '~') + (y.koy ? '*' : '') + y.name + (y.belde ? `@${y.belde}` : '');
    }).join('|');

    // Yazdığımızı geri açıp kaynakla karşılaştır: küçültürken hiçbir şey kaybolmamalı.
    const geri = coz(satir, il.id);
    sart(geri.length === kayitlar.length, `${ilce.name} kayıt sayısı değişti`);
    geri.forEach((g, n) => {
      const y = kayitlar[n];
      sart(g.ad === y.name && g.postaKodu === y.postalCode && (g.tur === 'koy') === y.koy && g.belde === y.belde
        && g.postaKoduResmi === (y.postalCodeStatus === 'official'), `${ilce.name}/${y.name} geri açılınca değişti`);
    });
    sart(new Set(geri.map((g) => g.etiket)).size === geri.length, `${il.name}/${ilce.name} içinde tekil olmayan etiket var`);
    return `  ${ilce.id}: ${JSON.stringify(satir)},\n`;
  }).join('');
  dosyalar.set(`il/${onek}.ts`, `export default {\n${govde}} as Readonly<Record<number, string>>;\n`);
  ilSatirlari.push(`  [${il.id}, ${JSON.stringify(duzelt(il.name))}, ${JSON.stringify(ilinIlceleri.map((i) => i.id + duzelt(i.name)).join('|'))}],\n`);
}
dosyalar.set('iller.ts', `/** [plaka, ad, "4 haneli ilçe kimliği + ilçe adı|..."] */\nexport const ILLER: readonly (readonly [number, string, string])[] = [\n${ilSatirlari.join('')}];\n`);
dosyalar.set('yukleyici.ts', `type Veri = { default: Readonly<Record<number, string>> };\n/** Paketleyiciler her ili ayrı parça yapabilsin diye yollar tek tek yazılı. */\nexport const YUKLEYICI: Readonly<Record<number, () => Promise<Veri>>> = {\n${iller.map((i) => i.id).sort((a, b) => a - b).map((p) => `  ${p}: () => import('./il/${String(p).padStart(2, '0')}.ts'),\n`).join('')}};\n`);

const ozet = createHash('sha256').update([...dosyalar].sort().flat().join('\0')).digest('hex').slice(0, 16);
const surumYolu = join(HEDEF, 'surum.ts');
if (existsSync(surumYolu) && readFileSync(surumYolu, 'utf8').includes(ozet)) {
  console.log('Veri zaten güncel.');
  process.exit(0);
}
rmSync(HEDEF, { recursive: true, force: true });
mkdirSync(join(HEDEF, 'il'), { recursive: true });
const BASLIK = '// Otomatik üretildi (npm run veri). Elle değiştirmeyin.\n';
for (const [ad, icerik] of dosyalar) writeFileSync(join(HEDEF, ad), BASLIK + icerik);
writeFileSync(surumYolu, `${BASLIK}/** Verinin alındığı kaynak sürümü. */\nexport const VERI_SURUMU = {\n  kaynak: 'https://github.com/${DEPO}',\n  commit: '${commit}',\n  ozet: '${ozet}',\n} as const;\n`);
console.log(`Yazıldı: 81 il, ${ilceler.length} ilçe, ${mahalleler.length} mahalle, ${koyler.length} köy (${commit.slice(0, 7)})`);
