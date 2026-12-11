import { istek, SUNUCU } from './client';
import type { KartDosya } from './kart';

/* Ofis dosyaları (web hy-ofis 1.1.0): DOCX/XLSX/PPTX önizleme (sitedeki aynı kütüphaneler) ve Google ile düzenleme. */
export type OfisTur = 'word' | 'excel' | 'sunum' | 'eski' | '';
export function ofisTur(ad: string): OfisTur {
  const u = (/\.([a-z0-9]+)$/i.exec(ad || '')?.[1] || '').toUpperCase();
  if (/^(DOCX|DOCM|DOTX|DOTM)$/.test(u)) return 'word';
  if (/^(XLSX|XLSM|XLSB|XLS|XLTX|ODS)$/.test(u)) return 'excel';
  if (/^(PPTX|PPSX|PPTM|POTX)$/.test(u)) return 'sunum';
  if (/^(DOC|PPT|PPS|ODT|ODP|RTF)$/.test(u)) return 'eski';
  return '';
}

const LIB = SUNUCU + '/wp-content/mu-plugins/hy-ofis/lib/';
const YUKLU: Record<string, Promise<void>> = {};
function betik(ad: string) {
  if (!YUKLU[ad]) {
    YUKLU[ad] = new Promise<void>((ok, hata) => {
      const s = document.createElement('script');
      s.src = LIB + ad;
      s.onload = () => ok();
      s.onerror = () => { delete YUKLU[ad]; hata(new Error('Görüntüleyici yüklenemedi (' + ad + '). İnternet bağlantısını kontrol edip tekrar deneyin.')); };
      document.head.appendChild(s);
    });
  }
  return YUKLU[ad];
}

/** Kutuya ofis dosyasını çizer. Excel için sayfa adlarını döndürür (sayfa seçimi `sayfa` ile). */
export async function ofisCiz(kutu: HTMLElement, blob: Blob, ad: string, sayfa = 0): Promise<{ bilgi: string; sayfalar?: string[] }> {
  const w = window as any;
  const t = ofisTur(ad);
  kutu.innerHTML = '';
  if (t === 'word') {
    await betik('jszip.min.js'); await betik('docx-preview.min.js');
    await w.docx.renderAsync(blob, kutu, kutu, { className: 'docx', inWrapper: true, breakPages: true, experimental: true, useBase64URL: true, renderHeaders: true, renderFooters: true, renderFootnotes: true });
    const n = kutu.querySelectorAll('section.docx').length;
    return { bilgi: n ? n + ' sayfa' : '' };
  }
  if (t === 'excel') {
    await betik('xlsx.full.min.js');
    const wb = w.XLSX.read(await blob.arrayBuffer(), { type: 'array', cellStyles: true });
    const adlar: string[] = wb.SheetNames.filter((n: string) => { const s = wb.Workbook?.Sheets?.find((x: any) => x.name === n); return !(s && s.Hidden); });
    const ws = wb.Sheets[adlar[Math.min(sayfa, adlar.length - 1)] || wb.SheetNames[0]];
    kutu.innerHTML = '<div class="hy-of-tablo">' + w.XLSX.utils.sheet_to_html(ws, { editable: false }) + '</div>';
    return { bilgi: adlar.length + ' sayfa', sayfalar: adlar };
  }
  if (t === 'sunum') {
    await betik('pptx-preview.min.js');
    const gen = Math.max(320, Math.min(kutu.clientWidth || 360, 960));
    const p = w.pptxPreview.init(kutu, { width: gen, height: Math.round(gen * 9 / 16), mode: 'list' });
    await p.preview(await blob.arrayBuffer());
    let n = 0; try { n = p.slideCount; } catch { /* */ }
    return { bilgi: n ? n + ' slayt' : '' };
  }
  throw new Error(t === 'eski' ? 'Eski biçim (.doc/.ppt) burada gösterilemiyor; indirip açın ya da Google ile düzenleyin.' : 'Ofis dosyası değil');
}

export interface OfisDurum { istemci?: boolean; bagli?: boolean; yonetici?: boolean; eposta?: string }
export const ofisDurum = () => istek<OfisDurum>('hy-erp/v1/ofis/durum');
export const ofisBaglan = () => istek<{ url: string }>('hy-erp/v1/ofis/baglan', { govde: {} });
export function ofisAc(kartId: number, d: KartDosya, blob: Blob) {
  const t = ofisTur(d.ad);
  const fd = new FormData();
  fd.append('kart_id', String(kartId)); fd.append('ad', d.ad); fd.append('tur', t === 'eski' ? (/\.(ppt|pps|odp)$/i.test(d.ad) ? 'sunum' : 'word') : t); fd.append('alt', d.alt_klasor || '');
  fd.append('dosya', blob, d.ad);
  return istek<{ gid: string; url: string }>('hy-erp/v1/ofis/ac', { govde: fd });
}
export const ofisKaydet = (gid: string, kapat: boolean) => istek<{ ad: string; id: number }>('hy-erp/v1/ofis/kaydet', { govde: { gid, kapat: kapat ? 1 : 0 } });
export const ofisKapat = (gid: string) => istek<any>('hy-erp/v1/ofis/kapat', { govde: { gid } });

/* Link İndir (web hy-link-indir 1.0): müşteri mesajlarındaki WeTransfer/Drive/Dropbox linklerini Gelen'e kayıt olarak açar. */
export const linkleriTara = (kartId: number, metin?: string) => istek<any>(`hy-erp/v1/link-indir/kart/${kartId}`, { govde: metin ? { metin } : {} });
export function linkSonucMetni(r: any): string {
  if (!r) return 'Tarandı.';
  if (typeof r.mesaj === 'string' && r.mesaj) return r.mesaj;
  const n = r.eklenen ?? r.yeni ?? r.acilan ?? (Array.isArray(r.kayitlar) ? r.kayitlar.length : undefined) ?? (Array.isArray(r.linkler) ? r.linkler.length : undefined);
  return typeof n === 'number' ? (n ? `🔗 ${n} link Gelen'e eklendi` : 'Yeni link bulunamadı') : 'Tarandı.';
}
