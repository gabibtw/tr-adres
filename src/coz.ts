/** Bir mahalle ya da köy. */
export interface Mahalle {
  /** Yalın ad: "Caferağa" */
  readonly ad: string;
  /** İlçe içinde tekil, ekranda gösterilecek ad: "Cumhuriyet (Suvarlı)", "Pınarbaşı Köyü" */
  readonly etiket: string;
  readonly tur: 'mahalle' | 'koy';
  /** İlçe merkezine değil bir beldeye bağlıysa beldenin adı. */
  readonly belde?: string;
  /** Beş haneli posta kodu: "34710" */
  readonly postaKodu: string;
  /** Kod PTT listesinden birebir geliyorsa true, eski yerleşimden ya da çevreden çıkarıldıysa false. */
  readonly postaKoduResmi: boolean;
}

/**
 * Sıkıştırılmış ilçe satırını açar. Kayıtlar "|" ile ayrılır; her kayıt:
 * posta kodunun son 3 hanesi, "~" (kod resmî değil), "*" (köy), ad, "@belde".
 */
export function coz(satir: string, plaka: number): readonly Mahalle[] {
  const onek = String(plaka).padStart(2, '0');
  return Object.freeze(
    satir.split('|').map((kayit): Mahalle => {
      let i = 3;
      const postaKoduResmi = kayit[i] !== '~';
      if (!postaKoduResmi) i++;
      const koy = kayit[i] === '*';
      if (koy) i++;
      const [ad = '', belde] = kayit.slice(i).split('@');
      return Object.freeze({
        ad,
        etiket: koy ? `${ad} Köyü` : belde ? `${ad} (${belde})` : ad,
        tur: koy ? 'koy' : 'mahalle',
        ...(belde ? { belde } : {}),
        postaKodu: onek + kayit.slice(0, 3),
        postaKoduResmi,
      });
    }),
  );
}
