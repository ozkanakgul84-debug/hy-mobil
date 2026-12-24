import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonPage, IonTitle, IonToolbar, IonSpinner, IonTextarea, IonRefresher, IonRefresherContent, useIonToast, useIonActionSheet, useIonAlert, useIonRouter } from '@ionic/react';
import { callOutline, logoWhatsapp, cameraOutline, navigateOutline, sendOutline, createOutline, chevronDownOutline, checkmarkCircle, ellipseOutline, mailOutline, chatbubblesOutline, folderOpenOutline, ellipsisVertical, openOutline, archiveOutline, flashOutline, linkOutline, locationOutline, micOutline, receiptOutline, calculatorOutline, documentTextOutline, cubeOutline, pricetagOutline, chevronForwardOutline, closeOutline, checkmarkDoneOutline, paperPlaneOutline as onayIkon, brushOutline, constructOutline, removeOutline, documentAttachOutline, trashOutline } from 'ionicons/icons';
import { asagiIndir, kucukKaldir } from '../kucukKart';
import { adresMetni, fotoYukle, kartGetir, kartGuncelle, kartSil, logCoz, logEkle, surecIsaretle, yenilikGoruldu, fiyatRozetleri, odemeOlaylari, odemeRozetMetni, type FiyatRozet, type OdemeRozet } from '../api/hy';
import { aktifOturum } from '../api/client';
import { islemAdimlari, sutun, sutunlar, surecAdimlari, type SurecAdimi } from '../api/sutun';
import { adresEkle, ARSIV_SEBEPLERI, hizliIs, kartiArsivle, neredenGetir, neredenKaydet, siparisGetir, siparisLinkGonder, type Siparis } from '../api/kart';
import { usePanel } from '../panelKanca';
import { sesleYaz } from '../sesYazi';
import { SahaBolumu, SesKaydi, TasarimBolumu, TeklifBolumu } from './KartEkler';
import KartFormu from './KartFormu';
import SiparisDetay from './SiparisDetay';
import IsEmirleri from './IsEmirleri';
import FaturaFormu, { type FaturaBaslangic } from './muhasebe/FaturaFormu';
import { crmKartCariAc, crmKartFatura } from '../api/muhasebe';
import type { Kart } from '../api/types';
import { fotoCek } from '../foto';
import { yolTarifiUrl } from '../konum';
import KartDosyaKutusu from './KartDosyaKutusu';
import { formSayfa, type FormSayfaDosya } from '../api/hy';

/** Sipariş detayındaki http(s) adresleri (web hy-wf-sayfa: metnin altında tıklanabilir bağlantı). */
function adresler(metin: string) {
  const o: string[] = [];
  (String(metin || '').match(/https?:\/\/[^\s<>"'`]+/gi) || []).forEach((u) => { u = u.replace(/[.,;:!?)\]}»"']+$/, ''); if (!o.includes(u)) o.push(u); });
  return o;
}
function kisaAdres(u: string) { try { const x = new URL(u); const y = x.hostname.replace(/^www\./, '') + decodeURI(x.pathname).replace(/\/$/, ''); return y.length > 60 ? y.slice(0, 57) + '…' : y; } catch { return u; } }

export function waNumara(tel: string) {
  const d = (tel || '').replace(/\D/g, '');
  return d.startsWith('0') ? '9' + d : d.startsWith('90') ? d : '90' + d;
}

export default function KartDetay() {
  const { id } = useParams();
  const [kart, setKart] = useState<Kart | null>(null);
  const [hata, setHata] = useState('');
  const [yorum, setYorum] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [toast] = useIonToast();
  const [menu] = useIonActionSheet();
  const [alert] = useIonAlert();
  const router = useIonRouter();
  const [duzenle, setDuzenle] = useState(false);
  const [fatura, setFatura] = useState<FaturaBaslangic | null>(null);
  const oturum = aktifOturum();
  const modulVar = (m: string) => oturum?.rol === 'YONETICI' || !(oturum?.aktifModuller || []).length || (oturum?.aktifModuller || []).includes(m);
  const y = aktifOturum()?.kartGorusYetkileri || {};
  const panel = usePanel();
  const [siparis, setSiparis] = useState<Siparis | null>(null);
  const [nereden, setNereden] = useState<{ nereden: string; secenekler: string[] } | null>(null);
  const [ses, setSes] = useState(false);
  const [pencere, setPencere] = useState<'' | 'surec' | 'islem'>('');
  const [sekme, setSekme] = useState<'' | 'siparis' | 'log'>('');
  const [sdAcik, setSdAcik] = useState(false);
  const [fiyatHazir, setFiyatHazir] = useState<FiyatRozet | null>(null);
  const [odemeRozet, setOdemeRozet] = useState<OdemeRozet | null>(null);
  const [formSayfasi, setFormSayfasi] = useState<FormSayfaDosya | null>(null);
  useEffect(() => { setFormSayfasi(null); formSayfa(Number(id)).then((l) => setFormSayfasi(l.find((x) => x.tip === 'link') || l[0] || null)); }, [id]); // web hy-wf-sayfa

  const yukle = useCallback(async () => {
    try { setKart(await kartGetir(Number(id))); } catch (e: any) { setHata(e.message); }
  }, [id]);
  useEffect(() => { odemeOlaylari().then((d) => setOdemeRozet((d.rozet || {})[String(id)] || null)).catch(() => {}); }, [id]); // web hy-odeme-akis rozeti
  useEffect(() => { fiyatRozetleri().then((m) => setFiyatHazir(m[Number(id)] || null)).catch(() => {}); }, [id]); // web hy-fiyat-pano: kart başlığında "💰 Fiyat hazır"
  useEffect(() => { kucukKaldir(Number(id)); yenilikGoruldu(Number(id)).catch(() => {}); }, [id]); // açılan kart alt şeritten çıkar; yeni mesaj uyarısı düşer (web ile aynı)
  useEffect(() => {
    yukle();
    siparisGetir(Number(id)).then(setSiparis).catch(() => setSiparis(null));
    neredenGetir(Number(id)).then(setNereden).catch(() => setNereden(null));
  }, [yukle]);

  /** 🎤 Sesle yaz: konuşma yorum kutusuna eklenir. */
  const sesle = async () => {
    try { const m = await sesleYaz(); if (m) setYorum((y) => (y ? y + ' ' : '') + m); }
    catch (e: any) { toast({ message: e.message || 'Ses anlaşılamadı', duration: 2500, color: 'danger' }); }
  };
  const panelde = (...adim: string[]) => panel.ac([`kart:${id}`, ...adim]);

  /* ── Sipariş no / müşteriye takip linki / hızlı iş ── */
  const siparisMenu = () => {
    const sp = siparis?.siparis; if (!sp) return;
    menu({
      header: 'Sipariş ' + sp.no,
      subHeader: sp.son_gonderim ? `Son gönderim: ${sp.son_gonderim} · WhatsApp: ${sp.wa || '-'} · E-posta: ${sp.eposta || '-'}` : 'Takip linki müşteriye henüz gönderilmedi.',
      buttons: [
        { text: '📨 Müşteriye takip linki gönder', handler: () => { linkGonder(); } },
        ...(sp.link ? [{ text: '🔗 Takip sayfasını aç', handler: () => { window.open(sp.link, '_blank'); } }] : []),
        { text: 'Vazgeç', role: 'cancel' },
      ],
    });
  };
  const linkGonder = () => alert({
    header: 'Takip linki gönderilsin mi?', message: 'Sipariş takip linki müşteriye WhatsApp ve e-posta ile gönderilir.',
    buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Gönder', handler: async () => {
      try { const r = await siparisLinkGonder(Number(id)); setSiparis((x) => x && { ...x, siparis: r.siparis }); toast({ message: `WhatsApp: ${r.sonuc.wa || '-'} · E-posta: ${r.sonuc.eposta || '-'}`, duration: 3000 }); yukle(); }
      catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
    } }],
  });
  const hizliDegistir = async () => {
    const sp = siparis?.siparis; if (!sp) return;
    try { const r = await hizliIs(Number(id), !sp.hizli); setSiparis(r); toast({ message: r.siparis?.hizli ? 'Hızlı iş: link gönderilmeyecek' : 'Hızlı iş kaldırıldı', duration: 1800 }); }
    catch (e: any) { toast({ message: e.message, duration: 2500, color: 'danger' }); }
  };

  /* ── Nereden geldi ── */
  const neredenSec = () => {
    if (!nereden) return;
    menu({
      header: 'Müşteri nereden geldi?',
      buttons: [...nereden.secenekler.map((x) => ({ text: (x === nereden.nereden ? '● ' : '') + x, handler: () => {
        neredenKaydet(Number(id), x).then(() => { setNereden({ ...nereden, nereden: x }); toast({ message: 'Kaydedildi', duration: 1200 }); }).catch((e) => toast({ message: e.message, duration: 2500, color: 'danger' }));
      } })), { text: 'Vazgeç', role: 'cancel' }],
    });
  };

  /* ── Arşivle (sebep sorulur; web paneliyle aynı sebepler) ── */
  const arsivle = () => {
    if (!kart) return;
    menu({
      header: 'Kart neden arşivleniyor?',
      subHeader: '#' + kart.id + ' ' + kart.musteri,
      buttons: [
        ...ARSIV_SEBEPLERI.map(([kod, ad]) => ({ text: ad, handler: () => {
          if (kod === 'diger') {
            alert({ header: 'Arşivleme sebebi', inputs: [{ name: 'a', type: 'textarea', placeholder: 'Açıklama' }], buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Arşivle', handler: (v) => { arsivleGonder(kod, String(v?.a || '').trim()); } }] });
          } else arsivleGonder(kod, '');
        } })),
        { text: 'Vazgeç', role: 'cancel' },
      ],
    });
  };
  /* ── Sil (web mu-plugins/hy-kart-sil, 23.12): yalnız yönetici; kart kalıcı silinir, klasörü 30 gün _Çöp'te bekler. ── */
  const sil = () => {
    if (!kart) return;
    alert({
      header: '⚠️ Kartı sil',
      message: `#${kart.id} ${kart.musteri || ''} — bu kart KALICI olarak silinecek, geri alınamaz. Kartın arşiv klasörü de silinir (30 gün _Çöp klasöründe bekler). Silmek yerine arşivlemek daha güvenlidir.`,
      buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Sil', role: 'destructive', handler: () => {
        kartSil(Number(id)).then(() => { toast({ message: 'Kart silindi', duration: 1800 }); router.goBack(); })
          .catch((e) => toast({ message: 'Silme hatası: ' + e.message, duration: 3000, color: 'danger' }));
      } }],
    });
  };
  const arsivleGonder = async (kod: string, aciklama: string) => {
    try { await kartiArsivle(Number(id), { arsivSebep: kod, arsivAciklama: aciklama }); toast({ message: 'Kart arşivlendi', duration: 1800, color: 'success' }); router.goBack(); }
    catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
  };

  /* ── Adres ── */
  const adresMenu = () => {
    const a = kart ? adresMetni(kart.adres_panosu) : { metin: '' };
    menu({
      header: 'Adres', subHeader: a.metin || 'Kartta adres yok.',
      buttons: [
        ...(a.metin ? [{ text: '🧭 Yol tarifi', handler: () => { window.open(yolTarifiUrl(a.metin, a.lat, a.lng), '_blank'); } }] : []),
        { text: '➕ Adres / konum ekle', handler: () => { adresSor(); } },
        { text: 'Vazgeç', role: 'cancel' },
      ],
    });
  };
  const adresSor = () => alert({
    header: 'Adres ekle', message: 'Açık adres, Google Haritalar linki ya da koordinat yazabilirsiniz.',
    inputs: [{ name: 'd', type: 'textarea', placeholder: 'Adres veya konum linki' }],
    buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Ekle', handler: async (v) => {
      const d = String(v?.d || '').trim(); if (!d) return;
      try { await adresEkle(Number(id), d); toast({ message: 'Adres eklendi', duration: 1500, color: 'success' }); yukle(); }
      catch (e: any) { toast({ message: e.message, duration: 2500, color: 'danger' }); }
    } }],
  });

  /* ── Alt satır işlem düğmeleri (iş akışından) ── */
  const islemCalistir = async (a: SurecAdimi) => {
    if (!kart) return;
    if (a.hedefSutun && a.hedefSutun !== kart.durum && a.aksiyon !== 'teklifHazirla') {
      try { await kartGuncelle(kart.id, { durum: a.hedefSutun }); setKart({ ...kart, durum: a.hedefSutun }); } catch { /* panel de sessiz geçiyor */ }
    }
    switch (a.aksiyon) {
      case 'faturaKes': faturaKes(); break;
      case 'adreseGit': adresMenu(); break;
      case 'kameraAc': foto(); break;
      case 'sesliNot': setSes(true); break;
      case 'klasorAc': router.push(`/kartlar/${kart.id}/dosyalar`); break;
      case 'fiyatHesapla': router.push(`/fiyat?kart=${kart.id}`); break;
      case 'teklifHazirla': panelde('metin:Teklif Hazırla'); break;
      case 'tasarimYap': panelde('cagir:HYTasarimYap.ac'); break; // web: Tasarım Yap penceresi (3D / 2D / Vektör / Fotoğraf / Corel seçimi)
      default: panelde('metin:' + a.etiket);
    }
  };
  const ISLEM_IKON: Record<string, string> = { faturaKes: receiptOutline, adreseGit: locationOutline, kameraAc: cameraOutline, sesliNot: micOutline, klasorAc: folderOpenOutline, fiyatHesapla: calculatorOutline, teklifHazirla: documentTextOutline, onayaGonder: onayIkon, tasarimYap: brushOutline };

  const digerMenu = () => menu({
    header: '#' + id,
    buttons: [
      { text: '🖥️ Kartı web panelinde aç (tüm butonlar)', handler: () => { panelde(); } },
      { text: '📦 Teslim ekranı', handler: () => { panelde('metin:Teslim ekranı'); } },
      { text: '🏷️ Etiket bas', handler: () => { panelde('metin:Etiket bas'); } },
      { text: '🗃️ Arşivle', role: 'destructive', handler: () => { arsivle(); } },
      ...(aktifOturum()?.rol === 'YONETICI' ? [{ text: '🗑️ Sil (Çöp Kutusu)', role: 'destructive' as const, handler: () => { sil(); } }] : []),
      { text: 'Vazgeç', role: 'cancel' },
    ],
  });

  const yorumGonder = async () => {
    if (!yorum.trim()) return;
    setGonderiliyor(true);
    try { await logEkle(Number(id), yorum.trim()); setYorum(''); await yukle(); }
    catch (e: any) { toast({ message: e.message, duration: 2500, color: 'danger' }); }
    finally { setGonderiliyor(false); }
  };

  const foto = () => menu({
    header: 'Fotoğraf türü',
    buttons: [
      { text: '📐 Keşif / Ölçü', handler: () => { fotoAl('kesif'); } },
      { text: '✅ Teslim', handler: () => { fotoAl('teslim'); } },
      { text: 'Vazgeç', role: 'cancel' },
    ],
  });

  const fotoAl = async (kategori: 'kesif' | 'teslim') => {
    try {
      const f = await fotoCek(); if (!f) return;
      toast({ message: 'Fotoğraf yükleniyor…', duration: 1200 });
      await fotoYukle(Number(id), f.base64, f.uzanti, kategori);
      toast({ message: 'Fotoğraf karta eklendi', duration: 1800, color: 'success' });
      yukle();
    } catch (e: any) { toast({ message: e.message || 'Fotoğraf yüklenemedi', duration: 2500, color: 'danger' }); }
  };

  const asamaSec = () => {
    if (!kart) return;
    menu({
      header: 'Kartı taşı',
      buttons: [
        ...sutunlar().map((x) => ({ text: (x.id === kart.durum ? '● ' : '') + x.ad, handler: () => { asamaTasi(x.id); } })),
        { text: 'Vazgeç', role: 'cancel' },
      ],
    });
  };

  const asamaTasi = async (hedef: string) => {
    if (!kart || hedef === kart.durum) return;
    const eski = kart.durum;
    setKart({ ...kart, durum: hedef });
    try { await kartGuncelle(kart.id, { durum: hedef }); toast({ message: 'Taşındı: ' + sutun(hedef).ad, duration: 1500 }); yukle(); }
    catch (e: any) { setKart((k) => k && { ...k, durum: eski }); toast({ message: e.message, duration: 2500, color: 'danger' }); }
  };

  const tarihSor = (baslik: string) => new Promise<string | null>((coz) => {
    alert({
      header: baslik,
      inputs: [{ name: 't', type: 'date' }],
      buttons: [{ text: 'Atla', role: 'cancel', handler: () => coz(null) }, { text: 'Tamam', handler: (v) => coz(v?.t ? String(v.t).split('-').reverse().join('.') : null) }],
      onDidDismiss: () => coz(null),
    });
  });

  const surecTikla = async (a: SurecAdimi) => {
    if (!kart) return;
    const deger = !(kart.surecler || {})[a.key];
    const bugun = new Date().toLocaleDateString('tr-TR');
    let onayTarihi: string | null = null, teslimTarihi: string | null = null;
    if (deger && a.aksiyon === 'pesinatAlindi') { onayTarihi = bugun; teslimTarihi = await tarihSor('Teslim tarihi'); }
    if (deger && a.aksiyon === 'teslimEdildi') teslimTarihi = bugun;
    const hedefSutun = deger && a.hedefSutun ? a.hedefSutun : '';
    const onceki = kart;
    setKart({ ...kart, surecler: { ...(kart.surecler || {}), [a.key]: deger }, durum: hedefSutun || kart.durum });
    try {
      await surecIsaretle(kart.id, { adim: a.key, deger, hedefSutun, adimEtiketi: a.etiket, onayTarihi, teslimTarihi });
      yukle();
    } catch (e: any) { setKart(onceki); toast({ message: e.message, duration: 2500, color: 'danger' }); }
  };

  /** CRM kartından fatura: carisi yoksa oluşturulur, fiyatlandırma dosyasındaki kalemler gelir. */
  const faturaKes = async () => {
    if (!kart) return;
    try {
      const d = await crmKartFatura(kart.id);
      let cariId = d.cari_id;
      if (!cariId) {
        const evet = await new Promise<boolean>((coz) => alert({
          header: 'Cari oluşturulsun mu?', message: 'Bu müşterinin muhasebede carisi yok. Kart bilgileriyle oluşturulacak.',
          buttons: [{ text: 'Vazgeç', role: 'cancel', handler: () => coz(false) }, { text: 'Oluştur', handler: () => coz(true) }], onDidDismiss: () => coz(false),
        }));
        if (!evet) return;
        cariId = (await crmKartCariAc(kart.id)).id;
      }
      const p = (d.projeler || []).find((x: any) => x.id === d.kart?.proje_id);
      setFatura({ tip: 'satis', cari_id: cariId, kart_id: kart.id, kart_no: d.kart?.kart_no, kalemler: d.kalemler, aciklama: p?.proje_adi || '' });
    } catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
  };

  const s = kart ? sutun(kart.durum) : null;
  const adimlar = surecAdimlari();
  const bitenler = kart ? adimlar.filter((a) => (kart.surecler || {})[a.key]) : [];
  const bitenSayi = bitenler.length;
  const sonAdim = bitenler[bitenler.length - 1];
  const klasorYetki = aktifOturum()?.crmIslemYetkileri?.klasorAcabilir !== false;
  // Web 08.12: "klasörler" (klasorAc) düğmesi kartta çizilmiyor; Dosyalar kalıcı pencere oldu.
  const islemListesi: SurecAdimi[] = [
    ...(islemAdimlari().length ? islemAdimlari().filter((x) => x.aksiyon !== 'klasorAc') : [
      { key: 'f', etiket: 'Fatura kes', aksiyon: 'faturaKes' }, { key: 'a', etiket: 'Adres', aksiyon: 'adreseGit' },
      { key: 'k', etiket: 'Kamera', aksiyon: 'kameraAc' }, { key: 's', etiket: 'Ses kaydet', aksiyon: 'sesliNot' },
      { key: 'h', etiket: 'Fiyat hesapla', aksiyon: 'fiyatHesapla' },
    ] as SurecAdimi[]),
    ...(modulVar('teklif') && !islemAdimlari().some((x) => x.aksiyon === 'teklifHazirla') ? [{ key: 'tk', etiket: 'Teklif Hazırla', aksiyon: 'teklifHazirla' } as SurecAdimi] : []),
  ];
  const adr = kart ? adresMetni(kart.adres_panosu) : { metin: '' };
  const aktifSekme = sekme || (/whatsapp|wa|e-?posta|mail/i.test(kart?.kaynak || '') ? 'log' : 'siparis');
  const logBolumu = kart && (
            <>
                        <div className="hy-kutu">
              <div className="hy-satir" style={{ alignItems: 'flex-end', marginBottom: 10 }}>
                <IonTextarea autoGrow rows={1} placeholder="Not ekle…" value={yorum} onIonInput={(e) => setYorum(String(e.detail.value || ''))} style={{ flex: 1 }} aria-label="Not" />
                <IonButton fill="clear" onClick={sesle} aria-label="Sesle yaz"><IonIcon icon={micOutline} /></IonButton>
                <IonButton onClick={yorumGonder} disabled={gonderiliyor || !yorum.trim()} aria-label="Gönder"><IonIcon icon={sendOutline} /></IonButton>
              </div>
              <div className="hy-log">
                {logCoz(kart.log_metni).map((l, i) => (
                  <div className="s" key={i}>
                    {l.zaman && <div className="hy-soluk">{l.zaman}</div>}
                    <div>{l.metin}</div>
                    {l.foto && <img src={l.foto} alt="" loading="lazy" />}
                  </div>
                ))}
              </div>
            </div>
            </>
  );

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonBackButton defaultHref="/kartlar" text="Kartlar" /></IonButtons>
          <IonTitle>#{id}</IonTitle>
          {kart && <IonButtons slot="end">
            <IonButton onClick={() => { asagiIndir(kart.id, kart.musteri); router.canGoBack() ? router.goBack() : router.push('/kartlar', 'root'); }} aria-label="Aşağı indir"><IonIcon icon={removeOutline} /></IonButton>
            <IonButton onClick={() => setDuzenle(true)} aria-label="Düzenle"><IonIcon icon={createOutline} /></IonButton>
            <IonButton onClick={digerMenu} aria-label="Diğer"><IonIcon icon={ellipsisVertical} /></IonButton>
          </IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={async (e) => { await yukle(); e.detail.complete(); }}><IonRefresherContent /></IonRefresher>
        {!kart && !hata && <div className="hy-bos"><IonSpinner /></div>}
        {hata && <div className="hy-bos">{hata}</div>}
        {kart && s && (
          <>
            <div style={{ padding: '16px 16px 8px' }}>
              <button className="hy-etiket hy-asama" onClick={asamaSec} style={{ background: s.renk + '22', color: s.renk, border: 0 }}>{s.ad} <IonIcon icon={chevronDownOutline} /></button>
              <h1 style={{ margin: '6px 0 2px', fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>{kart.musteri} <small className="hy-soluk" style={{ fontSize: 12, fontWeight: 500 }}>{kart.kaynak} · @{kart.karti_acan}</small></h1>
              <div className="hy-cipler">
                {siparis?.siparis && <button className="hy-cip turuncu" onClick={siparisMenu}><IonIcon icon={linkOutline} />{siparis.siparis.no}</button>}
                {siparis?.siparis && <button className={'hy-cip' + (siparis.siparis.hizli ? ' secili' : '')} onClick={hizliDegistir}><IonIcon icon={flashOutline} />Hızlı iş{siparis.siparis.hizli ? ' ✓' : ''}</button>}
                {formSayfasi && <button className="hy-cip" title={formSayfasi.link} onClick={() => window.open(formSayfasi.link, '_blank')}>🌐 Form sayfası{formSayfasi.urun_kodu ? ' · ' + formSayfasi.urun_kodu : formSayfasi.baslik ? ' · ' + formSayfasi.baslik : ''}</button>}
                {odemeRozet && <span className={'hy-cip hy-odeme-rozet ' + odemeRozet.tur}>{odemeRozetMetni(odemeRozet)}</span>}
                {fiyatHazir && <span className="hy-cip hy-fiyat-hazir" title="Fiyatlandırma tamamlandı, teklif hazırlanabilir">💰 Fiyat hazır{fiyatHazir.kim ? ' · ' + fiyatHazir.kim : ''}</span>}
                {nereden && oturum?.rol === 'YONETICI' && <button className="hy-cip" onClick={neredenSec}><IonIcon icon={pricetagOutline} />{nereden.nereden ? 'Nereden: ' + nereden.nereden : 'Nereden geldi? ✎'}</button>}
              </div>
            </div>

            <div className="hy-eylemler">
              {y.iletisimGorebilir !== false && kart.telefon && (
                <IonButton fill="solid" color="secondary" href={`tel:${kart.telefon}`}><IonIcon icon={callOutline} slot="start" />Ara</IonButton>
              )}
              {y.iletisimGorebilir !== false && kart.telefon && (
                <IonButton fill="solid" color="success" onClick={() => y.waMailKullanabilir === false ? window.open(`https://wa.me/${waNumara(kart.telefon)}`, '_blank') : router.push(`/kartlar/${kart.id}/whatsapp`)}><IonIcon icon={logoWhatsapp} slot="start" />WhatsApp</IonButton>
              )}
              {y.kameraKullanabilir !== false && (
                <IonButton fill="solid" onClick={foto}><IonIcon icon={cameraOutline} slot="start" />Fotoğraf</IonButton>
              )}
            </div>
            <div className="hy-sekmeler">
              <button onClick={() => router.push(`/kartlar/${kart.id}/eposta`)}><IonIcon icon={mailOutline} />E-posta</button>
              <button onClick={() => router.push(`/kartlar/${kart.id}/yazisma`)}><IonIcon icon={chatbubblesOutline} />Yazışma</button>
              {klasorYetki && <button onClick={() => router.push(`/kartlar/${kart.id}/dosyalar`)}><IonIcon icon={folderOpenOutline} />Dosyalar</button>}
              <button onClick={() => panelde()}><IonIcon icon={openOutline} />Panelde</button>
            </div>

            <div className="hy-bolum">İşlem</div>
            <div className="hy-islem-menu">
              {adimlar.length > 0 && (
                <button onClick={() => setPencere('surec')}>
                  <span className="ik yesil"><IonIcon icon={checkmarkDoneOutline} /></span>
                  <span className="m"><b>Süreç adımları</b><small>{sonAdim ? 'Son adım: ' + sonAdim.etiket : 'Henüz işaretlenmedi'} · {bitenSayi}/{adimlar.length}</small></span>
                  <IonIcon className="ok" icon={chevronForwardOutline} />
                </button>
              )}
              <button onClick={() => setPencere('islem')}>
                <span className="ik"><IonIcon icon={constructOutline} /></span>
                <span className="m"><b>İşlem butonları</b><small>{islemListesi.slice(0, 4).map((x) => x.etiket).join(', ')}{islemListesi.length > 4 ? ' +' + (islemListesi.length - 4) : ''}</small></span>
                <IonIcon className="ok" icon={chevronForwardOutline} />
              </button>
            </div>

            {/* Süreç adımları: alttan açılan pencere; işaretlenen görülsün diye açık kalır */}
            <IonModal className="hy-alt-pencere" isOpen={pencere === 'surec'} onDidDismiss={() => setPencere('')} initialBreakpoint={1} breakpoints={[0, 1]}>
              <div className="hy-alt-bas"><b>✅ Süreç adımları</b><button aria-label="Kapat" onClick={() => setPencere('')}><IonIcon icon={closeOutline} /></button></div>
              <div className="hy-alt-govde">
                {adimlar.map((a) => {
                  const ok = !!(kart.surecler || {})[a.key];
                  return (
                    <button key={a.key} className={'hy-surec-satir' + (ok ? ' ok' : '')} onClick={() => surecTikla(a)}>
                      <IonIcon icon={ok ? checkmarkCircle : ellipseOutline} /><span>{a.etiket}</span>
                    </button>
                  );
                })}
              </div>
            </IonModal>

            {/* İşlem butonları: basınca pencere kapanır, iş açılır */}
            <IonModal className="hy-alt-pencere" isOpen={pencere === 'islem'} onDidDismiss={() => setPencere('')} initialBreakpoint={1} breakpoints={[0, 1]}>
              <div className="hy-alt-bas"><b>🧰 İşlem butonları</b><button aria-label="Kapat" onClick={() => setPencere('')}><IonIcon icon={closeOutline} /></button></div>
              <div className="hy-alt-govde">
                <div className="hy-islemler iki">
                  {islemListesi.map((a) => (
                    <button key={a.key} onClick={() => { setPencere(''); islemCalistir(a); }}><IonIcon icon={ISLEM_IKON[a.aksiyon || ''] || cubeOutline} />{a.etiket}</button>
                  ))}
                  <button onClick={() => { setPencere(''); panelde('metin:Teslim ekranı'); }}><IonIcon icon={cubeOutline} />Teslim ekranı</button>
                  <button onClick={() => { setPencere(''); panelde('metin:Etiket bas'); }}><IonIcon icon={pricetagOutline} />Etiket bas</button>
                  {modulVar('teklif') && <button onClick={() => { setPencere(''); panel.ac([`cagir:HYTasarim.ac:${JSON.stringify({ mod: 'vektor', kart: kart.id })}`]); }}><IonIcon icon={createOutline} />Vektör çiz</button>}
                  <button onClick={() => { setPencere(''); panelde('cagir:hyEvrak.ac'); }}><IonIcon icon={documentAttachOutline} />Şirket evrakları</button>
                </div>
                <div className="hy-satir" style={{ gap: 8 }}>
                  {aktifOturum()?.rol === 'YONETICI' && <button className="hy-alt-genis sakin hy-kart-sil" onClick={() => { setPencere(''); sil(); }}><IonIcon icon={trashOutline} />Sil</button>}
                  <button className="hy-alt-genis sakin" style={{ flex: 1 }} onClick={() => { setPencere(''); arsivle(); }}><IonIcon icon={archiveOutline} />Arşivle</button>
                </div>
              </div>
            </IonModal>

            {/* Web 08.12: Dosyalar kalıcı pencere, kart açılınca açık */}
            {klasorYetki && <KartDosyaKutusu kartId={kart.id} onTam={() => router.push(`/kartlar/${kart.id}/dosyalar`)} />}

            {/* Web paneldeki gibi iki ayrı sekme: Sipariş Detayı · Log & Yorumlar. WhatsApp/e-posta kaynaklı kart Log’da açılır. */}
            <div className="hy-ikili-sekme">
              <button className={aktifSekme === 'siparis' ? 'secili' : ''} onClick={() => setSekme('siparis')}>📋 Sipariş Detayı</button>
              <button className={aktifSekme === 'log' ? 'secili' : ''} onClick={() => setSekme('log')}>📝 Log & Yorumlar</button>
            </div>
            {aktifSekme === 'siparis' ? (
              <div className="hy-kutu hy-sd-kutu" onClick={() => setSdAcik(true)}>
                <div className="hy-sd-ust"><span className="hy-soluk">Dokunun, tam ekran düzenleyin</span><span>⛶</span></div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{kart.tanim || 'Sipariş detayı yok. Yazmak için dokunun.'}</div>
                {adresler(kart.tanim || '').length > 0 && (
                  <div className="hy-sd-linkler">{adresler(kart.tanim || '').map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>🔗 {kisaAdres(u)}</a>)}</div>
                )}
              </div>
            ) : logBolumu}

            {adr.metin && (
              <>
                <div className="hy-bolum">Adres</div>
                <div className="hy-kutu hy-satir" style={{ justifyContent: 'space-between' }}>
                  <span>{adr.metin}</span>
                  <IonButton size="small" href={yolTarifiUrl(adr.metin, adr.lat, adr.lng)} target="_blank"><IonIcon icon={navigateOutline} slot="start" />Yol tarifi</IonButton>
                </div>
              </>
            )}

            {(kart.onay_tarihi || kart.teslim_tarihi) && (
              <>
                <div className="hy-bolum">Tarihler</div>
                <div className="hy-kutu">
                  {kart.onay_tarihi && <div>Onay: {kart.onay_tarihi.slice(0, 10).split('-').reverse().join('.')}</div>}
                  {kart.teslim_tarihi && <div>Teslim: {kart.teslim_tarihi.slice(0, 10).split('-').reverse().join('.')}</div>}
                </div>
              </>
            )}

            {modulVar('teklif') && <TasarimBolumu kartId={kart.id} />}
            {modulVar('teklif') && <TeklifBolumu kartId={kart.id} />}
            <IsEmirleri kartId={kart.id} />
            <SahaBolumu kartId={kart.id} />

            <div style={{ height: 24 }} />
          </>
        )}
        <FaturaFormu acik={!!fatura} baslangic={fatura} onKapat={() => setFatura(null)} onKaydedildi={(fid) => { setFatura(null); router.push(`/muhasebe/fatura/${fid}`); }} />
        <SesKaydi acik={ses} kartId={Number(id)} onKapat={() => setSes(false)} onYuklendi={() => { setSes(false); yukle(); }} />
        {kart && <SiparisDetay acik={sdAcik} kartId={kart.id} deger={kart.tanim || ''} onKapat={() => setSdAcik(false)} onDegisti={(t) => setKart((k) => k && { ...k, tanim: t })} />}
        <KartFormu acik={duzenle} kart={kart} onKapat={() => setDuzenle(false)} onKaydedildi={() => { setDuzenle(false); yukle(); }} />
      </IonContent>
    </IonPage>
  );
}
