import { Preferences } from '@capacitor/preferences';
import { masaustu } from './yerel';

async function getir(url: string, o: { method: string; headers: Record<string, string>; body?: string }) {
  if (!masaustu) return fetch(url, o);
  const r = await masaustu.istek({ url, ...o });
  return new Response([204, 304].includes(r.durum) ? null : r.metin, { status: r.durum });
}

// Uygulama birçok firmaya satılacak: koda firma bilgisi gömülmez. Santral adresi ve dahili /ben'den,
// firma adı girişten gelir. HY adresi varsayılandır, girişte değiştirilebilir.
export const VARSAYILAN_SUNUCU = 'https://hesaplayonet.com';
export interface Oturum { sunucu: string; token: string; kullaniciAdi: string; sirketKodu: string; sirketAdi?: string }

let oturum: Oturum | null = null;
let dusunce: () => void = () => {};

export class ApiHatasi extends Error {
  constructor(mesaj: string, public durum = 0) { super(mesaj); }
}

export const aktifOturum = () => oturum;
export const sunucu = () => oturum?.sunucu || adres;
let adres = VARSAYILAN_SUNUCU;
export const oturumDusunce = (fn: () => void) => { dusunce = fn; };

export async function oturumYukle() {
  const { value } = await Preferences.get({ key: 'hy_oturum' });
  oturum = value ? (JSON.parse(value) as Oturum) : null;
  return oturum;
}

export async function oturumKaydet(o: Oturum | null) {
  oturum = o;
  if (o) await Preferences.set({ key: 'hy_oturum', value: JSON.stringify(o) });
  else await Preferences.remove({ key: 'hy_oturum' });
}

/** CapacitorHttp açık: fetch yerel HTTP'den geçer, CORS gerekmez. */
export async function istek<T = any>(yol: string, govde?: unknown, tekrar = 0): Promise<T> {
  const basliklar: Record<string, string> = { Accept: 'application/json' };
  if (govde !== undefined) basliklar['Content-Type'] = 'application/json';
  if (oturum) basliklar['X-HY-Token'] = oturum.token;
  let yanit: Response;
  try {
    yanit = await getir(`${sunucu()}/wp-json/${yol}`, { method: govde === undefined ? 'GET' : 'POST', headers: basliklar, body: govde === undefined ? undefined : JSON.stringify(govde) });
  } catch {
    throw new ApiHatasi('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.');
  }
  let veri: any = null;
  try { veri = await yanit.json(); } catch { /* boş gövde */ }
  // Sunucunun bot filtresi ara sıra GET'e HTML döndürüyor: yeniden dene.
  if ((veri === null || typeof veri !== 'object') && govde === undefined && tekrar < 2) {
    await new Promise((r) => setTimeout(r, 1200));
    return istek<T>(yol, govde, tekrar + 1);
  }
  if (yanit.status === 401 && oturum) {
    await oturumKaydet(null);
    dusunce();
    throw new ApiHatasi('Oturum süreniz doldu, yeniden giriş yapın.', 401);
  }
  if (!yanit.ok || veri === null || veri.durum === 'hata') throw new ApiHatasi(veri?.message || veri?.mesaj || `Hata (${yanit.status})`, yanit.status);
  return veri as T;
}

/** "firma.com" → "https://firma.com". Parola düz bağlantıyla gitmesin diye yalnız https. */
function adresDuzelt(a: string) {
  const s = a.trim().replace(/\/+$/, '');
  if (!s) return VARSAYILAN_SUNUCU;
  if (/^http:\/\//i.test(s)) throw new ApiHatasi('Sunucu adresi https olmalı.');
  return /^https:\/\//i.test(s) ? s : `https://${s}`;
}

export const santral = <T = any>(yol: string, govde?: unknown) => istek<T>(`hy-santral/v1/panel${yol}`, govde);

/** HY girişi. Yeni cihazda e-postaya kod gider ("kod_gerekli"). */
export async function girisYap(kadi: string, sifre: string, kod: string, hyAdresi: string): Promise<{ kodGerekli?: string }> {
  adres = adresDuzelt(hyAdresi);
  const cihazAdi = `hy_cihaz:${adres}`;
  const cihaz = (await Preferences.get({ key: cihazAdi })).value || '';
  oturum = null;
  const v = await istek<any>('erp/v1/giris', { kadi: kadi.trim(), sifre, kod: kod.replace(/\D/g, ''), cihaz });
  if (v?.durum === 'kod_gerekli') return { kodGerekli: v.mesaj || 'E-postanıza gelen 6 haneli kodu girin.' };
  if (!v?.token) throw new ApiHatasi(v?.mesaj || 'Giriş başarısız.');
  if (v.cihaz) await Preferences.set({ key: cihazAdi, value: String(v.cihaz) });
  await oturumKaydet({ sunucu: adres, token: v.token, kullaniciAdi: v.kullaniciAdi, sirketKodu: v.sirketKodu, sirketAdi: v.sirketAdi });
  return {};
}
