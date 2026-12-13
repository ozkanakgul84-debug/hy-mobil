import { istek } from './client';

/* Departman Panoları (hy-erp/v1/pano, web 26.11 hy-panolar). Web panelindeki panolar.js ile aynı uçlar ve alanlar. */
export interface PanoSutun { id: string; ad: string; tur?: 'giris' | 'ara' | 'disarida' | 'bitis' | string }
export interface PanoBolum { id: string; ad: string; disAdimlar?: string[]; sutunlar: PanoSutun[]; gorenler?: string[]; yonetenler?: string[] }
export interface Pano { id: string; ad: string; ikon?: string; tur: 'crm' | 'is'; gonderen?: string; bitinceGonder?: string; bolumler?: PanoBolum[] }
export interface PanoYapi { panolar: Pano[]; disPano?: string; sablon?: string }
export interface PanoBen { kullanici: string; yonetici?: boolean; gorur: string[]; yonetir: string[]; tedarikGorur?: boolean }
export interface DisAdim { id: number | string; adim: string; durum: 'planli' | 'istendi' | 'onaylandi' | 'gonderildi' | 'geldi' | string; not?: string; tedarikci?: string; donus?: string }
export interface IsKarti { id: number; kod?: string; pano: string; bolum: string; sutun: string; baslik: string; aciklama?: string; kart_id: number; musteri?: string; kart_tanim?: string; dis?: DisAdim[]; log?: string; meta?: any }

export const panoYapi = () => istek<{ yapi: PanoYapi; ben: PanoBen; personel?: any[] }>('hy-erp/v1/pano/yapi');
export const panoIsler = () => istek<{ isler: IsKarti[]; bekleyen?: IsKarti[] }>('hy-erp/v1/pano/isler');
export const kartIsleri = (kartId: number) => istek<{ isler: IsKarti[]; gonderebilir?: string[] }>(`hy-erp/v1/pano/kart/${kartId}`);
export const isEmriVer = (kartId: number, kalemler: { pano: string; bolum: string; baslik: string; aciklama: string; dis: string[] }[]) =>
  istek<any>('hy-erp/v1/pano/is', { govde: { kart_id: kartId, kalemler } });
export const isIslem = (id: number, govde: Record<string, any>) => istek<any>(`hy-erp/v1/pano/is/${id}`, { govde });
export const disIslem = (id: number, govde: Record<string, any>) => istek<any>(`hy-erp/v1/pano/is/${id}/dis`, { govde });

export const DIS_DURUM: Record<string, string> = { planli: 'Planlı', istendi: 'Onay bekliyor', onaylandi: 'Onaylandı, satınalmada', gonderildi: 'Dışarıda', geldi: 'Geldi' };
export const panoBul = (y: PanoYapi | null, id: string) => y?.panolar.find((p) => p.id === id);
export const bolumBul = (p: Pano | undefined, id: string) => p?.bolumler?.find((b) => b.id === id) || p?.bolumler?.[0];
export const gorur = (ben: PanoBen | null, p: Pano, b?: PanoBolum) => !!ben && (ben.yonetici || (b ? ben.gorur.includes(`${p.id}/${b.id}`) : ben.gorur.some((g) => g.startsWith(p.id + '/'))));
export const yonetir = (ben: PanoBen | null, p: Pano, b?: PanoBolum) => !!ben && (ben.yonetici || (b ? ben.yonetir.includes(`${p.id}/${b.id}`) : ben.yonetir.some((g) => g.startsWith(p.id + '/'))));

/* ── Tasarım İş Panosu (web 29.11 hy-tasarim-pano 1.3): sade kart penceresi, iş sırası, acil onay ── */
export interface TpSira { mesaj: string; siradaki?: number }
export interface TpOnay { durum: 'bekliyor' | 'onaylandi' | 'reddedildi' | string; isteyen?: string; neden?: string; zaman?: string; onaylayan?: string }
export interface TpIs {
  is: { id: number; kart_id: number; kod?: string; sutun: string; sutun_ad: string; sutun_tur?: string; rol?: 'calis' | 'onay' | 'bitis' | 'bekle' | string; baslik: string; aciklama?: string;
    bekleme?: { sebep: string; not?: string; kim?: string; zaman?: string } | null; tasarimci?: string; satisci?: string };
  notlar?: { zaman: string; kim: string; not: string }[];
  kart?: { id: number; musteri?: string; tanim?: string; karti_acan?: string };
  sebepler: Record<string, string>;
  yonetir?: boolean; yonetici?: boolean; ben?: string; yetkili?: boolean; sira?: TpSira | null; onay?: TpOnay | null;
}
export const tpIs = (id: number) => istek<TpIs>(`hy-erp/v1/tasarim-pano/is/${id}`);
export const tpIslem = (id: number, islem: string, govde: Record<string, any> = {}) => istek<TpIs>(`hy-erp/v1/tasarim-pano/is/${id}`, { govde: { ...govde, islem } });
export const akisKart = (kartId: number) => istek<{ urunler?: { ad: string; kod?: string; olcu?: string; adet?: number; not?: string }[] }>(`hy-erp/v1/akis/kart/${kartId}`);
export const onayKart = (kartId: number) => istek<{ onaylar?: { rev: number; durum: string; durum_ad: string; link: string; kapak?: string; cevap_not?: string; cevap_tarih?: string; gonderim?: string; olusturma?: string }[] }>(`hy-onay/v1/kart/${kartId}`);
export const TP_SEBEP_KISA: Record<string, string> = { musteri: 'Müşteriden bilgi', logo: 'Logo / vektör', olcu: 'Ölçü / keşif', satis: 'Satıştan bilgi', diger: 'Bilgi' };
