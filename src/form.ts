import { ilBul, ilceBul, ilceler, iller, mahalleBul, mahalleler, type Mahalle } from './index.ts';

export interface AdresDegeri {
  il: string;
  plaka: number | undefined;
  ilce: string;
  /** Mahallenin ilçe içinde tekil etiketi. */
  mahalle: string;
  postaKodu: string;
}

export interface Metinler {
  ilSec: string;
  ilceSec: string;
  mahalleSec: string;
  onceIl: string;
  onceIlce: string;
  yukleniyor: string;
  hata: string;
}

export interface AdresFormuSecenekleri {
  il: HTMLSelectElement;
  ilce: HTMLSelectElement;
  mahalle?: HTMLSelectElement;
  /** Mahalle seçilince kendiliğinden doldurulur. */
  postaKodu?: HTMLInputElement;
  /** Kayıtlı bir adresi düzenlerken ilk değerler. */
  baslangic?: { il?: string | number; ilce?: string; mahalle?: string };
  metinler?: Partial<Metinler>;
  /** Seçim değişince ve `baslangic` adresinin mahallesi yüklenince çağrılır; kurulum sırasında çağrılmaz. */
  degisince?: (deger: AdresDegeri) => void;
  /** Mahalle verisi yüklenemezse çağrılır. */
  hata?: (hata: unknown) => void;
}

export interface AdresFormu {
  deger(): AdresDegeri;
  ayarla(deger: { il?: string | number; ilce?: string; mahalle?: string }): Promise<void>;
  /** Dinleyicileri kaldırır. */
  kaldir(): void;
}

const TURKCE: Metinler = {
  ilSec: 'İl seçin',
  ilceSec: 'İlçe seçin',
  mahalleSec: 'Mahalle seçin',
  onceIl: 'Önce il seçin',
  onceIlce: 'Önce ilçe seçin',
  yukleniyor: 'Yükleniyor…',
  hata: 'Mahalleler yüklenemedi',
};

/** Sayfadaki <select> kutularını birbirine bağlar. Görünüm tamamen size aittir. */
export function adresFormu(s: AdresFormuSecenekleri): AdresFormu {
  const metin = { ...TURKCE, ...s.metinler };
  let liste: readonly Mahalle[] = [];
  let sira = 0;
  let kuruluyor = true;

  const doldur = (kutu: HTMLSelectElement, ilkSatir: string, degerler: readonly string[]) => {
    const secenek = (yazi: string, deger: string) => {
      const o = kutu.ownerDocument.createElement('option');
      o.value = deger;
      o.textContent = yazi;
      return o;
    };
    kutu.replaceChildren(secenek(ilkSatir, ''), ...degerler.map((d) => secenek(d, d)));
    kutu.disabled = degerler.length === 0;
    kutu.value = '';
  };

  const secili = () => liste.find((m) => m.etiket === s.mahalle?.value);

  const deger = (): AdresDegeri => ({
    il: s.il.value,
    plaka: s.il.value ? ilBul(s.il.value)?.plaka : undefined,
    ilce: s.ilce.value,
    mahalle: secili()?.etiket ?? '',
    postaKodu: secili()?.postaKodu ?? '',
  });

  const bildir = () => {
    if (s.postaKodu) s.postaKodu.value = secili()?.postaKodu ?? '';
    // Kurulum bitmeden çağırırsak geliştiricinin `form` değişkeni henüz tanımlı olmaz.
    if (!kuruluyor) s.degisince?.(deger());
  };

  const ayarla: AdresFormu['ayarla'] = async (yeni) => {
    // Kullanıcı ili hızlı hızlı değiştirirse geç gelen eski yanıt yenisini ezmesin.
    const benimSiram = ++sira;
    const il = yeni.il === undefined || yeni.il === '' ? undefined : ilBul(yeni.il);
    const ilce = il && yeni.ilce ? ilceBul(il.plaka, yeni.ilce) : undefined;

    s.il.value = il?.ad ?? '';
    doldur(s.ilce, il ? metin.ilceSec : metin.onceIl, il ? ilceler(il.plaka).map((i) => i.ad) : []);
    s.ilce.value = ilce?.ad ?? '';
    liste = [];
    if (s.mahalle) {
      doldur(s.mahalle, ilce ? metin.yukleniyor : metin.onceIlce, []);
      s.mahalle.removeAttribute('aria-busy');
    }
    bildir();
    if (!s.mahalle || !il || !ilce) return;

    s.mahalle.setAttribute('aria-busy', 'true');
    try {
      const gelen = await mahalleler(il.plaka, ilce.id);
      const ilk = yeni.mahalle ? await mahalleBul(il.plaka, ilce.id, yeni.mahalle) : [];
      if (benimSiram !== sira) return;
      liste = gelen;
      doldur(s.mahalle, metin.mahalleSec, gelen.map((m) => m.etiket));
      // Ad birden çok yere uyuyorsa tahmin etme, seçimi kullanıcıya bırak.
      if (ilk.length === 1) {
        s.mahalle.value = ilk[0]!.etiket;
        bildir();
      }
    } catch (hata) {
      if (benimSiram !== sira) return;
      doldur(s.mahalle, metin.hata, []);
      s.hata?.(hata);
    }
    s.mahalle.removeAttribute('aria-busy');
  };

  const ilDegisti = () => void ayarla({ il: s.il.value });
  const ilceDegisti = () => void ayarla({ il: s.il.value, ilce: s.ilce.value });

  // "reset" olayı kutular sıfırlanmadan önce gelir; tarayıcı işini bitirince başlangıca dön.
  let sifirlama: ReturnType<typeof setTimeout> | undefined;
  const sifirlandi = () => {
    sifirlama = setTimeout(() => void ayarla(s.baslangic ?? {}));
  };
  const form = s.il.form;

  doldur(s.il, metin.ilSec, iller().map((i) => i.ad));
  s.il.addEventListener('change', ilDegisti);
  s.ilce.addEventListener('change', ilceDegisti);
  s.mahalle?.addEventListener('change', bildir);
  form?.addEventListener('reset', sifirlandi);
  void ayarla(s.baslangic ?? {});
  kuruluyor = false;

  return {
    deger,
    ayarla,
    kaldir() {
      sira++;
      clearTimeout(sifirlama);
      s.mahalle?.removeAttribute('aria-busy');
      form?.removeEventListener('reset', sifirlandi);
      s.il.removeEventListener('change', ilDegisti);
      s.ilce.removeEventListener('change', ilceDegisti);
      s.mahalle?.removeEventListener('change', bildir);
    },
  };
}
