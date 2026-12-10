import { SUNUCU } from './client';
import type { KartDosya } from './kart';

/** Web arsiv.js ile aynı: dosya kutucuğunda ekleme tarihi "gg.aa.yyyy ss:dd". */
export function tarihYaz(t?: string) {
  const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  return m ? `${m[3]}.${m[2]}.${m[1]}${m[4] ? ' ' + m[4] + ':' + m[5] : ''}` : '';
}
export const uzanti = (ad: string) => (/\.([a-z0-9]{1,5})$/i.exec(ad || '')?.[1] || 'DOSYA').toUpperCase();
export const pdfKucukMu = (d: KartDosya) => ['PDF', 'AI'].includes(uzanti(d.ad)) || d.mime === 'application/pdf';

/* PDF/AI ilk sayfa küçük önizlemesi: web ile aynı pdf.js (sitedeki kopya), en çok 2 iş aynı anda, sonuç bellekte. */
const PDFJS = SUNUCU + '/wp-content/mu-plugins/hy-cnc-kesim/app/lib/';
const PDF_MAKS = 25 * 1048576;
const KUCUK = new Map<string, Promise<string>>();
let pdfjsSoz: Promise<any> | null = null;
let calisan = 0;
const sira: (() => void)[] = [];

export function pdfjsYukle(): Promise<any> {
  const w = window as any;
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  if (pdfjsSoz) return pdfjsSoz;
  pdfjsSoz = new Promise((ok, red) => {
    const sc = document.createElement('script');
    sc.src = PDFJS + 'pdf.min.js';
    sc.onload = () => { if (!w.pdfjsLib) return red(new Error('pdf.js yok')); w.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(w.pdfjsLib); };
    sc.onerror = () => red(new Error('pdf.js yüklenemedi'));
    setTimeout(() => { if (!w.pdfjsLib) red(new Error('pdf.js zaman aşımı')); }, 20000);
    document.head.appendChild(sc);
  });
  pdfjsSoz.catch(() => { pdfjsSoz = null; });
  return pdfjsSoz;
}
async function yap(url: string): Promise<string> {
  const lib = await pdfjsYukle();
  const y = await fetch(url);
  if (!y.ok) throw new Error(String(y.status));
  const b = await y.arrayBuffer();
  if (String.fromCharCode.apply(null, Array.from(new Uint8Array(b.slice(0, 1024)))).indexOf('%PDF-') < 0) throw new Error('pdf değil');
  const doc = await lib.getDocument({ data: b }).promise;
  try {
    const s = await doc.getPage(1);
    const v1 = s.getViewport({ scale: 1 });
    const v = s.getViewport({ scale: Math.min(320 / v1.width, 240 / v1.height) * 1.5 });
    const c = document.createElement('canvas');
    c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await s.render({ canvasContext: x, viewport: v }).promise;
    return c.toDataURL('image/jpeg', 0.8);
  } finally { try { doc.destroy(); } catch { /* */ } }
}
function surdur() {
  while (calisan < 2 && sira.length) { calisan++; sira.shift()!(); }
}
/** Sunucudaki PDF/AI için küçük resim (data URL). Ofisteki (uzak) ya da çok büyük dosyada denemez. */
export function pdfKucuk(d: KartDosya): Promise<string> | null {
  if (!pdfKucukMu(d) || d.uzak || !d.url || (d.boyut && d.boyut > PDF_MAKS)) return null;
  const k = `${d.id}|${d.boyut}|${d.tarih}`;
  let p = KUCUK.get(k);
  if (!p) {
    p = new Promise<string>((ok, red) => { sira.push(() => { yap(d.url!).then(ok, red).finally(() => { calisan--; surdur(); }); }); surdur(); });
    p.catch(() => {});
    KUCUK.set(k, p);
  }
  return p;
}
