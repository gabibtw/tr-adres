import { coz, type Mahalle } from './coz.ts';
import { ILLER } from './veri/iller.ts';
import { YUKLEYICI } from './veri/yukleyici.ts';

export type { Mahalle } from './coz.ts';
export { VERI_SURUMU } from './veri/surum.ts';

export interface Il {
  /** Plaka kodu: 34 */
  readonly plaka: number;
  readonly ad: string;
}

export interface Ilce {
  /** Kaynak veri setindeki (TÜİK) ilçe kimliği. */
  readonly id: number;
  readonly ad: string;
  /** Bağlı olduğu ilin plaka kodu. */
  readonly plaka: number;
}

/** Bir mahallenin ili ve ilçesiyle birlikte tam yeri. */
export interface Konum {
  readonly il: Il;
  readonly ilce: Ilce;
  readonly mahalle: Mahalle;
}

export interface AramaSecenekleri {
  /** En çok kaç sonuç dönsün? Varsayılan 10. */
  limit?: number;
}

const IL_LISTESI: readonly Il[] = Object.freeze(ILLER.map(([plaka, ad]) => Object.freeze({ plaka, ad })));
const ILCE_LISTESI: ReadonlyMap<number, readonly Ilce[]> = new Map(
  ILLER.map(([plaka, , ilceler]) => [
    plaka,
    Object.freeze(ilceler.split('|').map((i) => Object.freeze({ id: Number(i.slice(0, 4)), ad: i.slice(4), plaka }))),
  ]),
);

/** Resmî adın yerine sık yazılan adlar. */
const ESKI_ADLAR: Readonly<Record<string, number>> = {
  afyon: 3,
  antep: 27,
  icel: 33,
  'k maras': 46,
  maras: 46,
  urfa: 63,
};

/**
 * Yazım farklarını yok sayan karşılaştırma anahtarı üretir.
 * "İSTANBUL", "ISTANBUL", "istanbul" ve "ıstanbul" aynı sonucu verir.
 */
export function sadelestir(metin: string): string {
  return metin
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** 81 il, ada göre sıralı. */
export function iller(): readonly Il[] {
  return IL_LISTESI;
}

/** İli plaka kodundan (34, "34", "06") ya da adından bulur. */
export function ilBul(il: string | number): Il | undefined {
  const anahtar = sadelestir(String(il));
  const plaka = /^\d{1,2}$/.test(anahtar) ? Number(anahtar) : ESKI_ADLAR[anahtar];
  return IL_LISTESI.find((i) => (plaka === undefined ? sadelestir(i.ad) === anahtar : i.plaka === plaka));
}

/** Bir ilin ilçeleri, ada göre sıralı. İl bulunamazsa boş liste döner. */
export function ilceler(il: string | number): readonly Ilce[] {
  const bulunan = ilBul(il);
  return (bulunan && ILCE_LISTESI.get(bulunan.plaka)) ?? [];
}

/**
 * İlçeyi adından ya da kimliğinden bulur.
 * Büyükşehir olmayan illerde il adı "Merkez" ilçesi sayılır: ("Bolu", "Bolu") -> Merkez.
 */
export function ilceBul(il: string | number, ilce: string | number): Ilce | undefined {
  const liste = ilceler(il);
  if (typeof ilce === 'number') return liste.find((i) => i.id === ilce);
  const anahtar = sadelestir(ilce);
  return (
    liste.find((i) => sadelestir(i.ad) === anahtar) ??
    (anahtar && ilBul(ilce) === ilBul(il) ? liste.find((i) => i.ad === 'Merkez') : undefined)
  );
}

const onbellek = new Map<number, Promise<ReadonlyMap<number, readonly Mahalle[]>>>();

/** İlin verisini ilk istendiğinde indirir, sonra bellekten verir. */
function ilVerisi(plaka: number): Promise<ReadonlyMap<number, readonly Mahalle[]>> {
  let veri = onbellek.get(plaka);
  if (!veri) {
    veri = YUKLEYICI[plaka]!().then(
      (m) => new Map(Object.entries(m.default).map(([id, satir]) => [Number(id), coz(satir, plaka)])),
    );
    onbellek.set(plaka, veri);
    // Ağ hatası kalıcı olmasın: sonraki çağrı yeniden denesin.
    veri.catch(() => onbellek.delete(plaka));
  }
  return veri;
}

/** Bir ilçenin mahalle ve köyleri, ada göre sıralı. İl ya da ilçe bulunamazsa boş liste döner. */
export async function mahalleler(il: string | number, ilce: string | number): Promise<readonly Mahalle[]> {
  const bulunan = ilceBul(il, ilce);
  return (bulunan && (await ilVerisi(bulunan.plaka)).get(bulunan.id)) ?? [];
}

/**
 * Mahalleyi adından bulur; "Mah.", "Mahallesi", "Köyü" ekleri yok sayılır.
 * Aynı ilçede aynı adlı birden çok yer olabildiği için liste döner.
 */
export async function mahalleBul(
  il: string | number,
  ilce: string | number,
  mahalle: string,
): Promise<readonly Mahalle[]> {
  const liste = await mahalleler(il, ilce);
  const anahtar = sadelestir(mahalle);
  const eksiz = anahtar.replace(/ (mahallesi|mahalle|mah|mh|koyu|koy)$/, '');
  for (const uyar of [
    (m: Mahalle) => sadelestir(m.ad) === anahtar,
    (m: Mahalle) => sadelestir(m.etiket) === anahtar,
    (m: Mahalle) => sadelestir(m.ad) === eksiz,
  ]) {
    const bulunan = liste.filter(uyar);
    if (bulunan.length) return bulunan;
  }
  return [];
}

/** Posta kodunun kapsadığı bütün mahalle ve köyler. */
export async function postaKodundanBul(kod: string | number): Promise<readonly Konum[]> {
  // Sayı olarak saklanan kodlarda baştaki sıfır kaybolur: 1720 -> "01720"
  const metin = String(kod).trim().padStart(5, '0');
  const il = /^\d{5}$/.test(metin) ? ilBul(metin.slice(0, 2)) : undefined;
  if (!il) return [];
  const veri = await ilVerisi(il.plaka);
  return ilceler(il.plaka).flatMap((ilce) =>
    (veri.get(ilce.id) ?? []).filter((m) => m.postaKodu === metin).map((mahalle) => ({ il, ilce, mahalle })),
  );
}

/** Sorgunun her kelimesi, metindeki bir kelimenin başıyla eşleşmeli. Küçük puan daha iyi. */
function puanla(kelimeler: readonly string[], ad: string, baglam: string): number | undefined {
  const adAnahtari = sadelestir(ad);
  const hedef = `${adAnahtari} ${sadelestir(baglam)}`.split(' ');
  if (!kelimeler.every((k) => hedef.some((h) => h.startsWith(k)))) return undefined;
  const sorgu = kelimeler.join(' ');
  return adAnahtari === sorgu ? 0 : adAnahtari.startsWith(sorgu) ? 1 : adAnahtari.startsWith(kelimeler[0]!) ? 2 : 3;
}

function siralaVeKes<T>(adaylar: { puan: number | undefined; deger: T }[], limit: number): T[] {
  return adaylar
    .filter((a): a is { puan: number; deger: T } => a.puan !== undefined)
    .sort((a, b) => a.puan - b.puan)
    .slice(0, limit)
    .map((a) => a.deger);
}

/** İl ve ilçelerde anında arama: ara("kadikoy"), ara("merkez bolu"). Veri indirmez. */
export function ara(
  sorgu: string,
  { limit = 10 }: AramaSecenekleri = {},
): readonly { readonly il: Il; readonly ilce?: Ilce }[] {
  const kelimeler = sadelestir(sorgu).split(' ').filter(Boolean);
  if (!kelimeler.length) return [];
  return siralaVeKes(
    IL_LISTESI.flatMap((il): { puan: number | undefined; deger: { il: Il; ilce?: Ilce } }[] => [
      { puan: puanla(kelimeler, il.ad, ''), deger: { il } },
      ...ilceler(il.plaka).map((ilce) => ({ puan: puanla(kelimeler, ilce.ad, il.ad), deger: { il, ilce } })),
    ]),
    limit,
  );
}

/** Bir ilin mahalle ve köylerinde arama: mahalleAra("İstanbul", "caferaga kadikoy"). */
export async function mahalleAra(
  il: string | number,
  sorgu: string,
  { limit = 10 }: AramaSecenekleri = {},
): Promise<readonly Konum[]> {
  const bulunan = ilBul(il);
  const kelimeler = sadelestir(sorgu).split(' ').filter(Boolean);
  if (!bulunan || !kelimeler.length) return [];
  const veri = await ilVerisi(bulunan.plaka);
  return siralaVeKes(
    ilceler(bulunan.plaka).flatMap((ilce) =>
      (veri.get(ilce.id) ?? []).map((mahalle) => ({
        puan: puanla(kelimeler, mahalle.ad, `${mahalle.belde ?? ''} ${ilce.ad}`),
        deger: { il: bulunan, ilce, mahalle },
      })),
    ),
    limit,
  );
}
