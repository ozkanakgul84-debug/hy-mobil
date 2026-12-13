import {
  bagOutline, barChartOutline, briefcaseOutline, calculatorOutline, callOutline, cashOutline, constructOutline,
  cubeOutline, documentTextOutline, idCardOutline, listOutline, locationOutline, megaphoneOutline, peopleOutline,
  receiptOutline, scaleOutline, colorPaletteOutline, brushOutline, imagesOutline, sparklesOutline, layersOutline, albumsOutline,
  trendingUpOutline, imageOutline, moonOutline, chatbubblesOutline, createOutline, calendarOutline, bulbOutline, cogOutline, folderOpenOutline, logoWhatsapp, mailOutline, headsetOutline, cardOutline, desktopOutline,
} from 'ionicons/icons';
import { istek } from './client';
import type { Oturum } from './types';

/** Sunucunun modül özet servisi (hy-erp/v1/modul-ozet/{mod}); web panelindeki modül ana sayfalarıyla aynı veri. */
export type Satir = { b: string; a?: string; s?: string; r?: string; git?: { kart?: number } | null };
export type Panel =
  | { tip: 'liste'; satir?: Satir[]; bos?: string }
  | { tip: 'dagilim'; dilim?: [string, number, string?][]; adet?: boolean; bos?: string }
  | { tip: 'uyari'; uyari?: [string, string, string?][] }
  | { tip: 'kutu'; kutu?: [string, string, { dugme?: string }, boolean?][] }
  | { tip: 'hub' };
export interface ModulOzet {
  modul: string;
  duzen: { ozet: boolean; kpi: string[]; panel: string[] };
  katalog: { ad: string; ikon?: string; git: string; yakinda?: boolean; kpi: Record<string, [string, string, string]>; panel: Record<string, string> };
  veri: { kpi?: Record<string, [string | number, string]>; panel?: Record<string, Panel>; ozet?: string; yetkisiz?: boolean; yok?: string };
  yonetici?: boolean;
}
export interface AnaOzet {
  kartlar?: { acik: number; haftaYeni: number };
  termin?: { gecen: { id: number; musteri: string; gun?: number }[]; gecenSayi: number; yaklasan: number };
  teklif?: { sayi: number; toplam: number };
  okunmamis?: { wa: number; ep: number };
  mesajlar?: { kid: number; metin: string; tip: string; zaman: string; kanal: 'wa' | 'ep'; musteri: string }[];
  bekleyen?: { id: number; musteri: string; sutun: string; gun: number }[];
  dagilim?: { id: string; ad: string; sayi: number }[];
  fiyatGorebilir?: boolean;
  mesajGorebilir?: boolean;
  crm?: boolean;
}

export const modulOzet = (mod: string) => istek<ModulOzet>(`hy-erp/v1/modul-ozet/${mod}`);
export const anaOzet = () => istek<AnaOzet>('hy-erp/v1/anasayfa/ozet');
export const ozetAyar = () => istek<{ ozet: Record<string, boolean>; yonetici?: boolean }>('hy-erp/v1/modul-ozet-ayar');

/** Web panelindeki bir yeri açmak için tıklanacak öğeler (sırayla). '#btnx' gibi CSS seçicileri. */
export type PanelHedef = string[];

export interface AltBolum { ad: string; acik: string; ikon: string; hedef?: PanelHedef; yol?: string; yakinda?: boolean; lisans?: string[] }
export interface ModulTanim {
  id: string;            // modul-ozet anahtarı (crm için özel)
  ad: string;
  acik: string;
  ikon: string;
  yol?: string;          // uygulamada yerel ekranı varsa
  hedef: PanelHedef;     // panelde açılacak yer
  lisans?: string[];     // aktifModuller anahtarlarından biri gerekir
  alt?: AltBolum[];
  gizli?: boolean;       // menüde ayrı satırı yok (başka modülün altında)
}

const hub = (mod: string, i: number): PanelHedef => [`#btn${mod}`, `#p-${mod} .hm-kutu[data-i="${i}"]`];

/** Sol menüyle aynı sıra (web 28.11 hy-modul-menu MOD_SIRA): Fiyat Hesaplama, CRM, Tasarım, Üretim, Saha, Muhasebe ve Stok,
 *  İK, Dijital Pazarlama, Çağrı Merkezi. Pazarlama artık CRM altında, Depolama Muhasebe ve Stok altında, Listeler yönetimde:
 *  bunlar "gizli" (menüde ayrı satır değil) ama /modul/<id> özet sayfaları açılmaya devam eder. */
export const MODULLER: ModulTanim[] = [
  {
    id: 'fiyatlama', ad: 'Fiyat Hesaplama', acik: 'İşin fiyatını çıkar', ikon: calculatorOutline, yol: '/fiyat', hedef: ['#btnfiyatlama'], lisans: ['fiyatlandirma', 'fiyatlama'],
    alt: [
      { ad: 'Fiyat hesapla', acik: 'Kabartma harf ve zemin', ikon: calculatorOutline, yol: '/fiyat' },
      { ad: 'Fiyatlandırma İş Panosu', acik: 'Fiyat bekleyen kartlar; hesaplanınca "💰 Fiyat hazır"', ikon: layersOutline, yol: '/panolar?pano=fiyat' },
      { ad: 'Panelde fiyatlandırma', acik: 'Tüm hesap modülleri', ikon: barChartOutline, hedef: ['#btnfiyatlama'] },
    ],
  },
  {
    id: 'crm', ad: 'CRM', acik: 'Müşteri kartları, Pazarlama ve Satış', ikon: peopleOutline, yol: '/kartlar', hedef: ['#btncrm'], lisans: ['crm'],
    alt: [
      { ad: 'CRM Panosu', acik: 'Pazarlama ve Satış sütunlarındaki kartlar', ikon: albumsOutline, yol: '/kartlar' },
      { ad: 'Satış Özeti', acik: 'Satış hunisi, dönüşüm, takılan kartlar, satışçılar', ikon: trendingUpOutline, yol: '/crm-ozet' },
      { ad: 'İletişim Özeti', acik: 'WhatsApp ve e-posta: yanıt bekleyenler', ikon: chatbubblesOutline, yol: '/crm-ozet?g=iletisim' },
      { ad: 'WhatsApp mesai dışı yanıt', acik: 'Çalışma saatleri, tatiller, otomatik yanıt ve dijital asistan metni', ikon: moonOutline, yol: '/wa-mesai' },
      { ad: 'Pazarlama', acik: 'Ek modül: aranacaklar, temaslar, kaynaklar', ikon: megaphoneOutline, yol: '/modul/pazarlama', lisans: ['pazarlama'] },
    ],
  },
  {
    id: 'teklifhub', ad: 'Tasarım', acik: '2D / 3D tasarım (tabela, totem, neon), vektör, fotoğraf, sunum ve teklif', ikon: colorPaletteOutline, hedef: ['#btnteklifhub'], lisans: ['teklif'],
    alt: [
      { ad: '2D Tasarım', acik: 'Reklam, matbaa, promosyon alanları; hazır şablonlar; her kayıt karta revizyon', ikon: brushOutline, hedef: hub('teklifhub', 0) },
      { ad: '3D Tasarım', acik: '3D modelleme; ＋ Ürün şablonu: tabela / kutu harf, totem, neon', ikon: cubeOutline, hedef: hub('teklifhub', 1) },
      { ad: 'Vektör Çizim', acik: 'Kalem, şekil, yazı; iki parmakla yakınlaştır', ikon: createOutline, hedef: ['cagir:HYTasarim.ac:{"mod":"vektor"}'] },
      { ad: 'Fotoğraf Düzenleyici', acik: 'Kırp, yazı ve şekil ekle, baskıya hazır PDF/TIFF', ikon: imageOutline, hedef: ['cagir:HYTasarim.ac:{"mod":"foto"}'] },
      { ad: 'Görsel Sunum Hazırla', acik: 'Hazır şablonlarla 3D görselli sunum', ikon: imagesOutline, hedef: hub('teklifhub', 2), yakinda: true },
      { ad: 'Görsel Teklif Oluştur', acik: 'Gündüz ve gece görselli teklif', ikon: sparklesOutline, hedef: hub('teklifhub', 3), yakinda: true },
    ],
  },
  {
    id: 'uretimhub', ad: 'Üretim', acik: 'Takip, reçeteler, yapılış föyü, makinalar', ikon: constructOutline, hedef: ['#btnuretimhub'], lisans: ['uretimModulu', 'uretimTakip', 'urunRecetesi'],
    alt: [
      { ad: 'Üretim Takip', acik: 'İş emirleri, istasyonlar, QR', ikon: listOutline, hedef: hub('uretimhub', 0) },
      { ad: 'Ürün Reçeteleri', acik: 'Malzeme ağacı ve maliyet', ikon: cubeOutline, hedef: hub('uretimhub', 1) },
      { ad: 'Yapılış Föyü', acik: 'Görsel şemalı üretim föyü', ikon: documentTextOutline, hedef: hub('uretimhub', 2) },
      { ad: 'Şema Düzenleyici', acik: 'Yapılış föyü şemaları', ikon: createOutline, hedef: [...hub('uretimhub', 2), '#p-uretim .ur-sekme[data-s="sema"]'] },
      { ad: 'Makinalar › CNC Kesim', acik: 'Kesim planı, bıçak, süre, makine kodu', ikon: cogOutline, hedef: ['#btnuretimhub', '#p-uretimhub .hm-cnc'] },
    ],
  },
  {
    id: 'sahahub', ad: 'Saha', acik: 'Saha ekibi ve araçlar', ikon: locationOutline, hedef: ['#btnsahahub'], lisans: ['saha', 'personelTakip'],
    alt: [
      { ad: 'Saha görevlerim', acik: 'Uygulamadaki saha ekranı', ikon: locationOutline, yol: '/saha' },
      { ad: 'Saha Personeli Takip', acik: 'Ekibin konumu ve görev durumu', ikon: peopleOutline, hedef: hub('sahahub', 0) },
      { ad: 'Taşıt Takip', acik: 'Araçların konumu ve kullanımı', ikon: briefcaseOutline, hedef: hub('sahahub', 1) },
      { ad: 'Saha Takvimi', acik: 'Montaj ve saha görevleri, harita/rota (web 09.12: Üretim’den taşındı)', ikon: calendarOutline, hedef: hub('sahahub', 2) },
    ],
  },
  {
    id: 'muhasebe', ad: 'Muhasebe ve Stok', acik: 'Fatura, cari, teklif, stok, evrak', ikon: scaleOutline, yol: '/muhasebe', hedef: ['#btnmuhasebe'], lisans: ['muhasebe', 'muhasebeStok'],
    alt: [
      { ad: 'Faturalar ve cariler', acik: 'Fatura kes, cari ekle', ikon: receiptOutline, yol: '/muhasebe' },
      { ad: 'Muhasebe İş Panosu', acik: 'Fatura kesilecekler, tahsilat, dekont', ikon: layersOutline, yol: '/panolar?pano=muhasebe' },
      { ad: 'Teklif Listesi', acik: 'Verilen teklifler, durumları ve PDF', ikon: documentTextOutline, hedef: ['#btnteklif'] },
      { ad: 'Perakende Satış', acik: 'Kasadan hızlı satış', ikon: cashOutline, hedef: ['#btnperakende'] },
      { ad: 'Günlük Harcamalar', acik: 'Nakit kasadan harcama girişi', ikon: receiptOutline, hedef: ['#btnhizliharcama'] },
      { ad: 'Depo / Stok', acik: 'Stok, hareketler, fire', ikon: bagOutline, yol: '/modul/depo' },
      { ad: 'Şirket Evrakları', acik: 'Firma ve personel evrakları, kaşe-imza, form imzalama', ikon: folderOpenOutline, hedef: ['cagir:hyEvrak.ac'] },
    ],
  },
  {
    id: 'ikhub', ad: 'İK', acik: 'Talepler, izinler, başvurular', ikon: idCardOutline, hedef: ['#btnikhub'],
    alt: ['Talepler', 'İzin Takvimi', 'Giriş/Çıkış (Perkotek)', 'İş Başvuruları', 'Sözleşmeler', 'Ayarlar'].map((ad, i) => ({ ad, acik: '', ikon: idCardOutline, hedef: hub('ikhub', i), yakinda: i === 2 })),
  },
  { id: 'dijital', ad: 'Dijital Pazarlama', acik: 'Site talepleri, paketler', ikon: barChartOutline, hedef: ['#btndijital'], lisans: ['dijitalReklam'] },
  { id: 'ipsantral', ad: 'Çağrı Merkezi', acik: 'Çağrılar (eski IP Santral)', ikon: callOutline, hedef: ['#btnipsantral'], lisans: ['ipSantral'] },
  // Menüde ayrı satırı yok (yukarıdaki açıklama); özet sayfaları için tanım duruyor.
  { id: 'pazarlama', ad: 'Pazarlama', acik: 'Aranacaklar, temaslar, kaynaklar', ikon: megaphoneOutline, hedef: ['#btnpazarlama'], lisans: ['pazarlama'], gizli: true },
  { id: 'depo', ad: 'Depolama', acik: 'Stok, hareketler, fire', ikon: bagOutline, hedef: ['#btndepo'], lisans: ['muhasebeStok', 'depo'], gizli: true },
  {
    id: 'listeler', ad: 'Listeler', acik: 'Malzeme, cari, personel', ikon: listOutline, hedef: ['#btnlisteler'], gizli: true,
    alt: [{ ad: 'Listeleri aç', acik: 'Ortak listeler', ikon: listOutline, hedef: ['#btnlisteler'] }, { ad: 'Teknik Kütüphane', acik: '', ikon: documentTextOutline, hedef: ['#ktUstDugme'] }],
  },
];

/** Menüde görünen modüller (lisansa göre), web sol menüsüyle aynı sıra. */
export const menuModulleri = (o: Oturum | null) => MODULLER.filter((m) => !m.gizli && modulAcik(m, o));
export const altAcik = (a: AltBolum, o: Oturum | null) => !a.lisans || modulAcik({ lisans: a.lisans } as ModulTanim, o);

/** Eklentiler (web 28.11): hepsi görünür; lisanslı ✓, lisanssız kilitli (dokununca panel tanıtım/satın al penceresini açar). */
export interface Eklenti { id: string; ad: string; ikon: string; anahtar: string[]; tur: 'eklenti' | 'modul'; /** uygulama içi sayfa (panel yerine) */ yol?: string }
export const EKLENTILER: Eklenti[] = [
  { id: 'eklwa', ad: 'WhatsApp', ikon: logoWhatsapp, anahtar: ['whatsAppApi'], tur: 'eklenti' },
  { id: 'eklemail', ad: 'E-posta', ikon: mailOutline, anahtar: ['ePostaKurulum'], tur: 'eklenti' },
  { id: 'eklwaai', ad: 'WhatsApp AI Robot', ikon: chatbubblesOutline, anahtar: ['whatsAppAi'], tur: 'eklenti' },
  { id: 'eklipsai', ad: 'Çağrı Merkezi AI Asistan', ikon: headsetOutline, anahtar: ['ipSantralAi'], tur: 'eklenti' },
  { id: 'eklbanka', ad: 'Banka / POS Entegrasyonu', ikon: cardOutline, anahtar: ['bankaPosEntegrasyonu'], tur: 'eklenti' },
  { id: 'btndepo', ad: 'Depo Yönetimi (WMS)', ikon: bagOutline, anahtar: ['depo'], tur: 'eklenti' },
  { id: 'ekldosya', ad: 'Dosyalama, Drive, Örnek İşler', ikon: folderOpenOutline, anahtar: ['dosyalamaEklentisi', 'driveBaglanti', 'ornekIsler'], tur: 'eklenti' },
  { id: 'eklcorel', ad: 'Corel Makrolar', ikon: brushOutline, anahtar: ['corelDraw'], tur: 'eklenti', yol: '/kurulum?bolum=corel' }, // web 13.12: CorelDRAW → Corel Makrolar
  { id: 'ekl-izleme', ad: 'Uzaktan İzleme', ikon: desktopOutline, anahtar: ['uzaktanIzleme'], tur: 'eklenti' },
];
/** Oturumdaki eklenti lisansları: giriş paketinde (web paneliyle aynı) duruyor. */
export function eklentiLisansli(e: Eklenti, o: Oturum | null) {
  let ek: Record<string, any> = {};
  try { ek = (JSON.parse(o?.paket || '{}') || {}).eklentiler || {}; } catch { /* eski oturum */ }
  return e.anahtar.some((k) => ek[k] === true || ek[k] === 'true');
}

export function modulBul(id: string) { return MODULLER.find((m) => m.id === id); }

/** Lisans: yönetici veya modül listesi yoksa hepsi görünür; aksi halde ilgili anahtar gerekir. */
export function modulAcik(m: ModulTanim, o: Oturum | null) {
  const am = o?.aktifModuller || [];
  if (!m.lisans || !am.length) return true;
  return m.lisans.some((l) => am.includes(l));
}

/** "Bugün <b>3 iş</b> var" → parçalar (kalın kısımlar işaretli). HTML olarak basmayız. */
export function kalinParcala(metin = ''): { t: string; k: boolean }[] {
  return metin.replace(/<br\s*\/?>/gi, ' ').split(/(<b>.*?<\/b>)/i).filter(Boolean).map((p) => {
    const k = /^<b>/i.test(p);
    return { t: p.replace(/<[^>]+>/g, ''), k };
  });
}

export function once(z?: string) {
  if (!z || !/^\d{4}-\d\d-\d\d/.test(z)) return z || '';
  const t = new Date(z.replace(' ', 'T'));
  if (isNaN(+t)) return z;
  const dk = Math.round((Date.now() - +t) / 60000);
  if (dk < 0) return t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  if (dk < 1) return 'şimdi';
  if (dk < 60) return dk + ' dk';
  if (dk < 1440) return Math.round(dk / 60) + ' sa';
  if (dk < 60 * 24 * 60) return Math.round(dk / 1440) + ' gün';
  return t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
}
