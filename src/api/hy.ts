import { istek } from './client';
import type { Bildirim, Gorev, GorevDurum, Kart, LogSatiri, WaYazisma } from './types';

export async function kartlariGetir(): Promise<Kart[]> {
  const v = await istek<{ kartlar: Kart[] }>('hy-erp/v1/crm/kartlar');
  return v.kartlar || [];
}

export async function kartGetir(id: number): Promise<Kart> {
  const v = await istek<any>(`hy-erp/v1/crm/kartlar/${id}`);
  return (v.kart || v) as Kart;
}

export type KartAlanlari = Partial<Pick<Kart, 'musteri' | 'telefon' | 'email' | 'tanim' | 'durum'>>;

export async function kartGuncelle(id: number, alanlar: KartAlanlari) {
  return istek(`hy-erp/v1/crm/kartlar/${id}`, { metot: 'PATCH', govde: alanlar });
}

/** Kişi bilgileri (ad/telefon/e-posta) ayrı uçtan güncellenir; değişiklik karta log olarak düşer. */
export async function kisiGuncelle(id: number, v: { musteri: string; telefon: string; email: string }) {
  return istek(`hy-erp/v1/crm/kartlar/${id}/kisi`, { metot: 'PATCH', govde: v });
}

export async function kartAc(alanlar: { musteri: string; telefon: string; email: string; kaynak: string; tanim: string; musteri_kategori?: string }): Promise<number | undefined> {
  const r = await istek<any>('hy-erp/v1/crm/kartlar', { govde: alanlar });
  const k = r?.yeniKart || r?.kart || r;
  return Number(k?.id || k?.ID || k?.kart_id) || undefined;
}

/** Süreç adımını işaretler/kaldırır (web panelindeki kart üstü adımlar ile aynı uç). */
export async function surecIsaretle(id: number, govde: { adim: string; deger: boolean; hedefSutun: string; adimEtiketi: string; onayTarihi: string | null; teslimTarihi: string | null }) {
  return istek(`hy-erp/v1/crm/kartlar/${id}/surec`, { metot: 'PATCH', govde });
}

export async function waGetir(id: number, degisim = ''): Promise<WaYazisma> {
  return istek<WaYazisma>(`hy-erp/v1/crm/kartlar/${id}/whatsapp`, { sorgu: degisim ? { degisim } : {} });
}

export async function waGonder(id: number, mesaj: string, dosya?: { blob: Blob; ad: string }, kime = '', yanitId?: number | string) {
  const fd = new FormData();
  if (mesaj) fd.append('mesaj', mesaj);
  if (kime) fd.append('kime', kime);
  if (yanitId) fd.append('yanit_id', String(yanitId));
  if (dosya) fd.append('dosya', dosya.blob, dosya.ad);
  return istek(`hy-erp/v1/crm/kartlar/${id}/whatsapp`, { govde: fd });
}

/** Yalnız HY kaydını siler: WhatsApp API müşterinin telefonundaki mesajı silmeye izin vermiyor (web ile aynı). */
export const waSil = (id: number, ids: (number | string)[]) => istek<{ silinen?: (number | string)[] }>(`hy-erp/v1/crm/kartlar/${id}/whatsapp/sil`, { govde: { ids } });
export const WA_TEKRAR_METIN = 'Merhaba, gönderdiğiniz dosya bize ulaşmadı / açılamadı. Rica etsek tekrar gönderebilir misiniz? Mümkünse 📎 > Belge olarak gönderirseniz daha sağlıklı ulaşır.';

/** WhatsApp 📎 menüsü: firma (cari) bilgileri, banka hesapları, konum. Web paneliyle aynı uç. */
export interface WaAtacBilgi { firma: { unvan?: string; vergi_no?: string; vergi_dairesi?: string; adres?: string; telefon?: string; email?: string; web?: string; konum?: string }; hesaplar: { ad?: string; banka?: string; iban?: string; doviz?: string; sahip?: string }[] }
export const waAtacBilgi = () => istek<WaAtacBilgi>('hy-erp/v1/wa/atac-bilgi');

/** Kartın ek numaraları ("Kime" seçimi). pencere: son 24 saatte yazdı mı. */
export const waEkNumara = (id: number) => istek<{ numaralar: { telefon: string; ad?: string; pencere?: boolean }[]; ana_pencere?: boolean }>(`hy-erp/v1/crm/kartlar/${id}/ek-numara`);

/** Panelin hy-wa-atac metin biçimleri. */
export function cariMetni(f: WaAtacBilgi['firma']) {
  const v = [f.vergi_dairesi, f.vergi_no].filter(Boolean).join(' / ');
  return ['*Firma bilgilerimiz*', f.unvan && 'Ünvan: ' + f.unvan, v && 'Vergi dairesi / no: ' + v, f.adres && 'Adres: ' + f.adres, f.telefon && 'Telefon: ' + f.telefon, f.email && 'E-posta: ' + f.email].filter(Boolean).join('\n');
}
export function ibanMetni(b: WaAtacBilgi) {
  const h = (b.hesaplar || []).filter((x) => x.iban);
  if (!h.length) return '';
  return '*Banka hesap bilgilerimiz*\n' + h.map((x) => [
    'Hesap adı: ' + (x.sahip || x.ad || b.firma.unvan || ''),
    'Banka: ' + (x.banka || '') + (x.doviz && x.doviz !== 'TL' ? ` (${x.doviz} hesabı)` : ''),
    'IBAN: ' + x.iban,
  ].join('\n')).join('\n\n');
}
export function konumMetni(f: WaAtacBilgi['firma']) {
  const url = f.konum || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([f.unvan, f.adres].filter(Boolean).join(' '));
  return ['📍 *Konumumuz*', f.unvan && '*' + f.unvan + '*', f.adres, url].filter(Boolean).join('\n');
}

export async function logEkle(id: number, metin: string) {
  return istek(`hy-erp/v1/crm/kartlar/${id}/log`, { govde: { yorum: metin, tip: 'yorum' } });
}

export async function gorevleriGetir(aralik: 'bugun' | 'hafta' | 'tumu'): Promise<Gorev[]> {
  const v = await istek<{ gorevler: Gorev[] }>('hy-erp/v1/saha/gorevler', { sorgu: { aralik } });
  return v.gorevler || [];
}

export async function gorevGetir(id: number): Promise<Gorev & { tanim_tam?: string }> {
  const v = await istek<any>(`hy-erp/v1/saha/gorevler/${id}`);
  return (v.gorev || v) as Gorev;
}

export async function gorevDurum(id: number, durum: GorevDurum, ek: { lat?: number; lng?: number; teslim_alan?: string } = {}) {
  return istek(`hy-erp/v1/saha/gorevler/${id}/durum`, { govde: { durum, ...ek } });
}

export async function fotoYukle(kartId: number, base64: string, uzanti: string, kategori: 'kesif' | 'teslim', not = '') {
  const istemci_id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return istek<{ url: string }>(`hy-erp/v1/saha/kartlar/${kartId}/medya`, {
    govde: { dosya: base64, uzanti, tip: 'foto', kategori, not, istemci_id },
  });
}

export async function bildirimler(): Promise<{ okunmamis: number; liste: Bildirim[] }> {
  const v = await istek<any>('hy-bildirim/v1/ozet', { sorgu: { liste: 1 } });
  return { okunmamis: v.okunmamis || 0, liste: v.liste || [] };
}

export async function bildirimOkundu(id?: number) {
  return istek('hy-bildirim/v1/okundu', { govde: id ? { id } : { tumu: 1 } });
}

/** Push cihaz kaydı. NOT: sunucudaki /cihaz şu an yalnız Web Push aboneliği kabul ediyor;
 *  FCM token'ı için hesaplayonet-bildirim'e küçük bir ek gerekecek (Firebase kurulunca). */
export async function cihazKaydet(token: string, platform: string) {
  return istek('hy-bildirim/v1/cihaz-fcm', { govde: { token, platform } });
}

/** Kartın log metnini satırlara böler: "[tarih] metin [FOTO:url]" */
export function logCoz(metin: string): LogSatiri[] {
  return (metin || '').split('\n').filter(Boolean).map((s) => {
    // Biçim: "💬 [08.11.2026 14:05:12] @kisi: metin [FOTO:url]"
    const m = s.match(/\[([0-9]{2}\.[0-9]{2}\.[0-9]{4}[^\]]*)\]\s*(.*)$/);
    const foto = s.match(/\[FOTO:([^\]|]+)/)?.[1];
    const zaman = m ? m[1].trim() : '';
    const govde = (m ? m[2] : s).replace(/\[(FOTO|VIDEO|SES):[^\]]*\]/g, '').replace(/\{[a-z0-9_-]+\}/gi, '').replace(/^:\s*/, '').trim();
    return { zaman, metin: govde, foto };
  }).reverse();
}

export function adresMetni(p: Kart['adres_panosu'] | Gorev['adres_panosu']): { metin: string; lat?: number; lng?: number } {
  let o: any = p;
  if (typeof p === 'string') { try { o = JSON.parse(p); } catch { o = {}; } }
  if (!o) return { metin: '' };
  const ilk = Array.isArray(o.adresler) ? o.adresler[0] : o;
  const metin = [ilk?.adres, ilk?.mahalle, ilk?.ilce, ilk?.il].filter(Boolean).join(', ') || ilk?.metin || '';
  const lat = Number(ilk?.lat || ilk?.enlem) || undefined;
  const lng = Number(ilk?.lng || ilk?.boylam) || undefined;
  return { metin, lat, lng };
}

/* ── Müşteri kategorisi (web 23.11, hy-musteri-kategori) ── */
export type MusteriKategori = 'fason' | 'ajans' | 'mimar' | 'son';
export const MUSTERI_KATEGORILERI: [MusteriKategori, string][] = [['fason', 'Fason'], ['ajans', 'Ajans'], ['mimar', 'Mimar'], ['son', 'Son kullanıcı']];
/** Cari musteri_tipi değerinden kategori. */
export const tiptenKategori = (t?: string): MusteriKategori | '' =>
  t === 'tabelaci' || t === 'fason' ? 'fason' : t === 'ajans' ? 'ajans' : t === 'mimar' ? 'mimar' : t === 'kapi' || t === 'kurumsal' || t === 'son' ? 'son' : '';
export const kartKategorisi = (kartId: number) => istek<{ kart_id: number; cari?: boolean; kategori: MusteriKategori | ''; ad?: string; fiyat_tipi?: string }>(`hy-erp/v1/musteri-kategori/kart/${kartId}`);
export const cariKategoriKaydet = (cariId: number, kategori: MusteriKategori) => istek<any>(`hy-erp/v1/musteri-kategori/cari/${cariId}`, { govde: { kategori } });

/* ── Yeni mesaj uyarıları ve Kart Ara (web 26.11, hy-yeni-mesaj) ── */
/** kart_id → ['wa','ep','log']: okunmamış WhatsApp / e-posta / log. */
export const yenilikler = () => istek<{ yenilik: Record<string, string[]> }>('hy-erp/v1/crm/yenilikler').then((r) => r.yenilik || {});
export const yenilikGoruldu = (kartId: number) => istek<any>(`hy-erp/v1/crm/yenilikler/${kartId}/goruldu`, { govde: {} });
export interface KartAraSonuc { id: number; musteri: string; telefon?: string; durum: string; tanim?: string; alan?: string; parca?: string }
/** Sunucuda arar: kart no, müşteri, telefon, e-posta, iş detayı ve log; arşiv dahil. Yetki ve iletişim gizleme sunucuda. */
export const crmKartAra = (q: string) => istek<{ sonuclar: KartAraSonuc[]; iletisim?: boolean }>('hy-erp/v1/crm/kart-ara', { sorgu: { q } });

/* ── CRM departman özetleri (web 28.11 hy-crm-departman; yetkiye göre süzülür, telefon numarası dönmez) ── */
export interface SatisOzet {
  yonetici?: boolean; fiyatGorebilir?: boolean;
  sutunlar?: { id: string; ad: string; sayi: number }[]; acik?: number;
  ay?: { acilan: number; onaylanan: number; kaybedilen: number }; gecenAy?: { acilan: number; onaylanan: number; kaybedilen: number };
  kaynak?: { ad: string; sayi: number }[]; satisci?: { ad: string; acilan: number; onaylanan: number }[];
  teklif?: { kart: number; toplam: number }; takilan?: { id: number; musteri: string; sutun: string; gun: number }[]; takilanSayi?: number;
}
export interface IletisimOzet {
  mesajGorebilir?: boolean; eposta?: boolean;
  sayac?: { wa: { bugun: number; hafta: number }; ep: { bugun: number; hafta: number } };
  yeni?: number; bekleyen?: number; enUzun?: { id: number; musteri: string; dk: number } | null;
  kartlar?: { id: number; musteri: string; sutun: string; kanal: 'wa' | 'ep'; yon: 'gelen' | 'giden'; zaman: string; dk: number; durum: string; okunmamis?: string[]; metin?: string }[];
  kartsiz?: { id: number; kimden: string; konu: string; zaman: string; okundu?: boolean }[]; kartsizSayi?: number;
}
export const satisOzeti = (sutunIdleri: string[]) => istek<SatisOzet>('hy-erp/v1/crm-dep/satis-ozet', { sorgu: { sutunlar: sutunIdleri.join(',') } });
export const iletisimOzeti = () => istek<IletisimOzet>('hy-erp/v1/crm-dep/iletisim');

/* ── Fiyatlandırma İş Panosu (web 29.11 hy-fiyat-pano): fiyatı hesaplanan kartlarda "💰 Fiyat hazır" ── */
export interface FiyatRozet { kart_id: number; zaman?: string; kim?: string }
export const fiyatRozetleri = () => istek<{ rozetler?: FiyatRozet[] }>('hy-erp/v1/fiyat-pano/rozetler')
  .then((r) => { const m: Record<number, FiyatRozet> = {}; (r.rozetler || []).forEach((x) => { m[+x.kart_id] = x; }); return m; });

/* ── WhatsApp hazır bağlantılar (web 02.12 hy-wa-atac 1.3) ve mesai dışı otomatik yanıt (hy-wa-mesai) ── */
export interface WaBaglanti { id: string; ad: string; ikon?: string; aciklama?: string; url: string; mesaj?: string }
export const waBaglantilar = () => istek<{ baglantilar?: WaBaglanti[]; duzenleyebilir?: boolean }>('hy-erp/v1/wa/baglantilar');
export const baglantiMetni = (b: WaBaglanti, musteri = '') =>
  (b.mesaj || '{link}').replace(/\{musteri\}/g, musteri.replace(/\s*\((WA|E-?posta)\)\s*$/i, '').trim() || 'Değerli müşterimiz').replace(/\{link\}/g, b.url) + (b.mesaj && !b.mesaj.includes('{link}') ? '\n' + b.url : '');
export interface MesaiGun { acik: boolean; bas: string; bit: string }
export interface MesaiAyar { acik: boolean; gunler: Record<string, MesaiGun>; resmi_tatil?: boolean; tatiller: string[]; metin: string; asistan_metni?: string; kapali_metni?: string; etiket_acik?: boolean; etiket?: string }
export interface Mesai { ayar: MesaiAyar; duzenleyebilir?: boolean; saatler?: string; simdi?: string; mesaide?: boolean; asistan_acik?: boolean }
export const mesaiGetir = () => istek<Mesai>('hy-erp/v1/wa/mesai');
export const mesaiKaydet = (ayar: MesaiAyar) => istek<Mesai>('hy-erp/v1/wa/mesai', { govde: { ayar } });

/* ── Ödeme akışı (web 08.12 hy-odeme-akis): dekont cariye işlenince kart ilerler; "Ön ödeme geldi" / "Kalan ödeme geldi" ── */
export interface OdemeRozet { tur: 'on' | 'kalan' | string; zaman?: string; bakiye_var?: boolean }
export interface OdemeOlay { id: number; kart_id: number; musteri?: string; tur: 'on' | 'kalan' | 'dekont' | string; tasindi?: boolean; yeni?: string; onceki?: string; bakiye_var?: boolean; kaynak?: string; zaman?: string }
export const odemeOlaylari = () => istek<{ rozet?: Record<string, OdemeRozet>; bana?: OdemeOlay[]; yonetici?: boolean }>('hy-erp/v1/odeme-akis/olaylar');
/** islem: tamam (uyarıyı kapat), geri (kart eski sütuna, tahsilat kalır), teslim (tarih gg.aa.yyyy) */
export const odemeIslem = (id: number, islem: 'tamam' | 'geri' | 'teslim', govde: Record<string, any> = {}) => istek<any>(`hy-erp/v1/odeme-akis/olay/${id}/${islem}`, { govde });
export const odemeRozetMetni = (r: OdemeRozet) => (r.tur === 'on' ? '💰 Ön ödeme geldi' : '💰 Ödeme geldi' + (r.bakiye_var ? '' : ' · bakiye yok'));

/* Web formu sayfa görseli (mu-plugins/hy-wf-sayfa): formun gönderildiği sayfanın görseli / .url kaydı Gelen klasöründe; ad ile eşlenir. */
export interface FormSayfaDosya { ad: string; link?: string; urun_kodu?: string; baslik?: string; tip?: 'link' | 'gorsel' | string }
export const formSayfa = (kartId: number) =>
  istek<{ dosyalar?: FormSayfaDosya[] }>(`hy-erp/v1/form/sayfa/${kartId}`).then((r) => (r.dosyalar || []).filter((d) => d.link)).catch(() => [] as FormSayfaDosya[]);

/* ── CRM yenilikleri (web 23.12) ── */
/** E-posta kart önerileri (mu-plugins/hy-eposta-oneri): e-posta filtresinin 30–59 puan verdiği, kart açılmamış mailler. */
export interface EpOneri { id: number; kimden?: string; kimden_ad?: string; konu?: string; ozet?: string; tarih?: string; crm_puan?: number; crm_not?: string; crm_durum?: string; kart_id?: number; guvenlik?: string }
export const epostaOnerileri = () =>
  istek<{ mesajlar?: EpOneri[] }>('hy-eposta/v1/mesajlar', { sorgu: { hesap: 'tum', filtre: 'oneri' } })
    .then((r) => (r.mesajlar || []).filter((m) => m.crm_durum === 'oneri' && !m.kart_id && m.guvenlik !== 'kirmizi'));
/** Öneriden kart açar (dönen kart_id ile karta gidilir) ya da yok sayar. */
export const epostaOneriKarar = (id: number, islem: 'ac' | 'yoksay') => istek<{ kart_id?: number }>(`hy-eposta/v1/mesaj/${id}/kart`, { govde: { islem } });
/** Metindeki telefon numaralarını web'deki gibi maskeler (hy-eposta-oneri telGizle). */
export const telMaske = (s?: string) => String(s || '').replace(/(?:\+?90[\s.-]?)?\(?0?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g, '05•• ••• •• ••');

/** Kartı kalıcı siler (yalnız yönetici; web hy-kart-sil). Arşiv klasörü 30 gün _Çöp'te bekler. */
export const kartSil = (id: number) => istek<any>(`hy-erp/v1/crm/kartlar/${id}`, { metot: 'DELETE' });
