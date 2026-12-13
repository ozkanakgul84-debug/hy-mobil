import { SUNUCU, aktifOturum, istek } from './client';

/* Eklentiler › Kurulum Paketleri ve Corel Makrolar (web hy-kurulum-paketleri, 13.12). Liste sunucudaki paketler.json'dan gelir;
 * yeni paket ya da grup eklenince uygulamada değişiklik gerekmez. */
export type KpHedef = 'telefon' | 'bilgisayar' | 'nas' | 'bulut' | 'corel' | string;
export interface KpKaynak { tur: 'url' | 'uc' | 'dosya' | 'sayfa' | 'yok' | string; url?: string; uc?: string; dosya_adi?: string; yonetici?: boolean; ad_sor?: boolean; js?: string; dugme?: string }
export interface KurulumPaketi {
  id: string; bolum: 'kurulum' | 'corel' | string; grup?: string; ad: string; surum?: string; hedef: KpHedef; hedef_ek?: KpHedef[];
  durum?: 'canli' | 'deneme' | 'yakinda' | string; aciklama?: string; kurulum?: string[]; lisans?: string[]; lisans_ad?: string; lisans_tur?: string;
  lisansli?: boolean; kaynak?: KpKaynak; indirilebilir?: boolean; boyut?: number;
}
export const kurulumPaketleri = () => istek<{ yonetici?: boolean; paketler: KurulumPaketi[] }>('hy-erp/v1/kurulum-paketleri');

export const KP_HEDEF: Record<string, { ad: string; alt: string; ikon: string }> = {
  telefon: { ad: 'TELEFON', alt: 'Android', ikon: '📱' }, bilgisayar: { ad: 'BİLGİSAYAR', alt: 'Windows', ikon: '🖥️' },
  nas: { ad: 'NAS', alt: 'Asustor', ikon: '🗄️' }, bulut: { ad: 'BULUT', alt: 'Kurulum yok', ikon: '☁️' }, corel: { ad: 'COREL', alt: 'Windows + CorelDRAW', ikon: '✒️' },
};
export const KP_BOLUM: Record<string, { baslik: string; alt: string }> = {
  kurulum: { baslik: 'Kurulum Paketleri', alt: 'Telefon, bilgisayar ve NAS\'a kurulan uygulamalar. Her paketin ne işe yaradığı ve nasıl kurulduğu kartında yazar.' },
  corel: { baslik: 'Corel Makrolar', alt: 'CorelDRAW\'a eklenen Hesapla Yönet makroları. Yeni makrolar çıktıkça bu listeye eklenir.' },
};

/** Telefonda telefon paketleri önde, sonra canlı → deneme → yakında; aynı sırada sunucu sırası (web liste()). */
export function kpSirala(l: KurulumPaketi[]) {
  const hs: Record<string, number> = { telefon: 0, bilgisayar: 1, nas: 2, bulut: 3, corel: 4 };
  const ds: Record<string, number> = { canli: 0, deneme: 1, yakinda: 2 };
  return l.map((p, i) => [p, i] as const).sort((a, b) => ((hs[a[0].hedef] ?? 5) - (hs[b[0].hedef] ?? 5)) || ((ds[a[0].durum || ''] ?? 0) - (ds[b[0].durum || ''] ?? 0)) || a[1] - b[1]).map((x) => x[0]);
}
export function kpGruplar(l: KurulumPaketi[]) {
  const g: string[] = [];
  l.forEach((p) => { if (p.bolum === 'kurulum' && p.grup && !g.includes(p.grup)) g.push(p.grup); });
  return g;
}
export const mbYaz = (b?: number) => (!b ? '' : b / 1048576 < 0.1 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB');

/** Firmaya özel (uc) ya da sunucudaki (dosya) paketi token ile indirir. url türü doğrudan açılır (çağıran yapar). */
export async function kpIndir(p: KurulumPaketi, cihazAdi = ''): Promise<{ blob: Blob; ad: string }> {
  const k = p.kaynak || { tur: '' };
  let yol = '';
  if (k.tur === 'uc' && k.uc) yol = k.uc + (k.uc.includes('?') ? '&' : '?') + 'ad=' + encodeURIComponent(cihazAdi);
  else if (k.tur === 'dosya') yol = 'kurulum-paketleri/indir/' + encodeURIComponent(p.id);
  else throw new Error('Bu paket buradan indirilemiyor.');
  const r = await fetch(SUNUCU + '/wp-json/hy-erp/v1/' + yol, { headers: { 'X-HY-Token': aktifOturum()?.token || '' } });
  if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch { /* */ } throw new Error(m || 'Hata ' + r.status); }
  const blob = await r.blob();
  const cd = r.headers.get('content-disposition') || '';
  const ad = k.dosya_adi || decodeURIComponent((/filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(cd) || [])[1] || '') || p.id;
  return { blob, ad };
}
