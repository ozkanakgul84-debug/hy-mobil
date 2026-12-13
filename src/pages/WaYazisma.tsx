import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonPage, IonSelect, IonSelectOption, IonSpinner, IonTextarea, IonTitle, IonToolbar, useIonActionSheet, useIonAlert, useIonRouter, useIonToast } from '@ionic/react';
import { linkOutline, moonOutline, attachOutline, businessOutline, cameraOutline, cardOutline, closeOutline, documentOutline, folderOpenOutline, imagesOutline, locationOutline, sendOutline, videocamOutline } from 'ionicons/icons';
import { baglantiMetni, cariMetni, ibanMetni, waBaglantilar, kartGetir, konumMetni, WA_TEKRAR_METIN, waAtacBilgi, waEkNumara, waGetir, waGonder, waSil } from '../api/hy';
import { dosyaBlob } from '../api/kart';
import { EkOnizle, KartDosyaSecici } from './DosyaOnizle';
import { aktifOturum } from '../api/client';
import type { Kart, WaMesaj } from '../api/types';
import { fotoCek } from '../foto';

function saat(t: string) {
  const d = new Date(t.replace(' ', 'T'));
  if (isNaN(d.getTime())) return t;
  const bugun = new Date().toDateString() === d.toDateString();
  return (bugun ? '' : d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

const SISTEM_AD: Record<string, string> = {
  user_changed_number: 'müşteri numarasını değiştirdi', customer_changed_number: 'müşteri numarasını değiştirdi',
  customer_identity_changed: 'müşterinin güvenlik kodu değişti (telefon/WhatsApp yeniden kuruldu)',
};
const DESTEKSIZ_AD: Record<string, string> = {
  edit: 'düzenlenmiş mesaj', poll: 'anket', event: 'etkinlik', view_once: 'tek seferlik görüntülenen medya', ephemeral: 'süreli mesaj',
  album: 'albüm', unknown: 'bilinmeyen tür', revoke: 'silinen mesaj', pin: 'sabitleme',
};
const EN_COK_EK = 5;
type Ek = { blob: Blob; ad: string; onizleme?: string };

function base64Blob(b64: string, tip: string) {
  const ikili = atob(b64);
  const dizi = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) dizi[i] = ikili.charCodeAt(i);
  return new Blob([dizi], { type: tip });
}

/** Müşteriyle WhatsApp yazışması: kartın WhatsApp geçmişi, metin/fotoğraf/dosya gönderme.
 *  Mesaj firmanın WhatsApp hattından (web paneliyle aynı) gider. */
export default function WaYazisma() {
  const { id } = useParams();
  const kartId = Number(id);
  const [kart, setKart] = useState<Kart | null>(null);
  const [mesajlar, setMesajlar] = useState<WaMesaj[] | null>(null);
  const [pencereAcik, setPencereAcik] = useState(true);
  const [sonGelen, setSonGelen] = useState<string | null>(null);
  const [metin, setMetin] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState('');
  const degisim = useRef('');
  const icerik = useRef<HTMLIonContentElement>(null);
  const dosyaGirdi = useRef<HTMLInputElement>(null);
  const videoGirdi = useRef<HTMLInputElement>(null);
  const [ekler, setEkler] = useState<{ numaralar: { telefon: string; ad?: string; pencere?: boolean }[]; ana_pencere?: boolean } | null>(null);
  const [kime, setKime] = useState('');
  const telGor = (aktifOturum()?.kartGorusYetkileri as any)?.iletisimGorebilir !== false;
  const [toast] = useIonToast();
  const [menu] = useIonActionSheet();
  const [uyari] = useIonAlert();
  const router = useIonRouter();
  const [yanit, setYanit] = useState<WaMesaj | null>(null);
  const [ekListe, setEkListe] = useState<Ek[]>([]);
  const [karttan, setKarttan] = useState(false);
  const [ekBak, setEkBak] = useState<number | null>(null);
  const [medyaHata, setMedyaHata] = useState<Record<string, number>>({}); // mesaj id → hata (0 = yeniden deneniyor)
  const galeriGirdi = useRef<HTMLInputElement>(null);
  const basili = useRef<number | null>(null);

  const yukle = useCallback(async (tam = false) => {
    try {
      const r = await waGetir(kartId, tam ? '' : degisim.current);
      degisim.current = r.degisim || degisim.current;
      setPencereAcik(r.pencere_acik !== false);
      setSonGelen(r.son_gelen || null);
      setMesajlar((eski) => {
        if (tam || r.tam || !eski) return r.mesajlar || [];
        const harita = new Map(eski.map((m) => [String(m.id), m]));
        (r.mesajlar || []).forEach((m) => harita.set(String(m.id), m));
        return [...harita.values()].sort((a, b) => a.tarih.localeCompare(b.tarih));
      });
      setHata('');
    } catch (e: any) { setHata(e.message); }
  }, [kartId]);

  useEffect(() => {
    kartGetir(kartId).then(setKart).catch(() => {});
    waEkNumara(kartId).then(setEkler).catch(() => setEkler(null));
    yukle(true);
    const t = setInterval(() => yukle(), 10000);
    return () => clearInterval(t);
  }, [kartId, yukle]);

  const sayi = mesajlar?.length || 0;
  useEffect(() => { setTimeout(() => icerik.current?.scrollToBottom(200), 50); }, [sayi]);

  /** Tek dosya hemen gider (fotoğraf çek, video); ek listesi varsa her ek ayrı mesaj olarak sırayla gider, yazı ilk ekle birlikte.
   *  Biri hata verirse gidenler listeden düşer, kalanlar durur: çift gönderim olmaz (web hy-musteri-iletisim ile aynı). */
  const gonder = async (dosya?: { blob: Blob; ad: string }) => {
    const m = metin.trim();
    const sira: Ek[] = dosya ? [dosya] : ekListe;
    if (!m && !sira.length) return;
    setGonderiliyor(true);
    try {
      if (!sira.length) await waGonder(kartId, m, undefined, kime, yanit?.id);
      for (let i = 0; i < sira.length; i++) {
        await waGonder(kartId, i === 0 ? m : '', sira[i], kime, i === 0 ? yanit?.id : undefined);
        if (i === 0) { setMetin(''); setYanit(null); }
        if (!dosya) setEkListe((l) => l.filter((x) => x !== sira[i]));
      }
      setMetin(''); setYanit(null);
      await yukle();
    } catch (e: any) {
      toast({ message: 'Gönderilemedi: ' + e.message, duration: 3500, color: 'danger' });
      yukle();
    } finally { setGonderiliyor(false); }
  };
  const ekEkle = (yeni: Ek[]) => {
    const bos = EN_COK_EK - ekListe.length;
    if (bos <= 0) { toast({ message: `En çok ${EN_COK_EK} ek eklenebilir.`, duration: 2500, color: 'warning' }); return; }
    if (yeni.length > bos) toast({ message: `En çok ${EN_COK_EK} ek: ilk ${bos} tanesi eklendi.`, duration: 2500, color: 'warning' });
    setEkListe((l) => [...l, ...yeni.slice(0, bos).map((e) => ({ ...e, onizleme: e.blob.type.startsWith('image/') ? URL.createObjectURL(e.blob) : undefined }))]);
  };
  const tekrarIste = (m: WaMesaj) => {
    setYanit(m); setMetin(WA_TEKRAR_METIN);
    if (!pencereAcik) toast({ message: '24 saat penceresi kapalı: serbest mesaj gitmez, panelden şablonla başlatın.', duration: 3500, color: 'warning' });
  };
  const sil = (m: WaMesaj) => uyari({
    header: 'Bu mesaj HY kaydından silinsin mi?',
    message: 'Müşterinin telefonundaki WhatsApp mesajı silinmez (WhatsApp buna izin vermiyor). Dosyalar kartın arşivinde kalır.',
    buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Sil', role: 'destructive', handler: () => {
      waSil(kartId, [m.id]).then((r) => { const s = (r.silinen || []).map(String); setMesajlar((l) => l && l.filter((x) => !s.includes(String(x.id)))); toast({ message: '🗑 Silindi (yalnız HY kaydı)', duration: 2000 }); })
        .catch((e) => toast({ message: 'Silinemedi: ' + e.message, duration: 3000, color: 'danger' }));
    } }],
  });
  /** Uzun bas: Cevapla, Kopyala, Tekrar göndermesini iste (gelen), Sil. */
  const mesajMenu = (m: WaMesaj) => menu({
    header: m.metin ? m.metin.slice(0, 80) : (m.medya?.ad || 'Mesaj'),
    buttons: [
      { text: '↩️ Cevapla', handler: () => { setYanit(m); } },
      ...(m.metin ? [{ text: '📋 Kopyala', handler: () => { navigator.clipboard?.writeText(m.metin).then(() => toast({ message: 'Kopyalandı', duration: 1200 })).catch(() => {}); } }] : []),
      ...(m.yon === 'gelen' ? [{ text: '📩 Tekrar göndermesini iste', handler: () => { tekrarIste(m); } }] : []),
      { text: '🗑️ Sil (yalnız HY kaydı)', role: 'destructive', handler: () => { sil(m); } },
      { text: 'Vazgeç', role: 'cancel' },
    ],
  });
  const basla = (m: WaMesaj) => { basili.current = window.setTimeout(() => { basili.current = null; mesajMenu(m); }, 550); };
  const birak = () => { if (basili.current) { clearTimeout(basili.current); basili.current = null; } };

  const TekrarIste = ({ m }: { m: WaMesaj }) => (m.yon === 'gelen' ? <button className="hy-wa-tekrar" onClick={() => tekrarIste(m)}>📩 Tekrar göndermesini iste</button> : null);
  /** Balon içeriği: web crm-wa.js icerikHtml ile aynı kurallar (sistem bildirimi dosya değildir; gelmeyen dosya için tekrar dene / iste). */
  const balonIcerik = (m: WaMesaj) => {
    const ex = m.ekstra || {}; const md = m.medya || {}; const k = String(m.id);
    const medyali = ['image', 'sticker', 'video', 'audio', 'document'].includes(m.tip);
    if (medyali && !md.url) return <div className="hy-wa-not">{ex.hata ? '⚠️ Dosya alınamadı: ' + ex.hata : 'Dosya yok'}<TekrarIste m={m} /></div>;
    if (medyali && medyaHata[k]) return (
      <div className="hy-wa-not">⚠️ Dosya açılamadı. WhatsApp 30 günden eski dosyaları siler; kartın Dosyalar › Gelen klasöründe olabilir.
        <span className="hy-wa-dugmeler">
          <button className="hy-wa-tekrar" onClick={() => setMedyaHata((x) => ({ ...x, [k]: 0 }))}>🔄 Tekrar dene</button>
          <TekrarIste m={m} />
        </span>
      </div>
    );
    const hataOldu = () => setMedyaHata((x) => ({ ...x, [k]: 1 }));
    const src = md.url ? md.url + (medyaHata[k] === 0 ? (md.url.includes('?') ? '&' : '?') + 't=' + Date.now() : '') : '';
    if (medyali && (m.tip === 'image' || m.tip === 'sticker' || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(md.ad || md.url || '')))
      return <a href={md.url} target="_blank" rel="noreferrer"><img src={src} alt="" loading="lazy" onError={hataOldu} /></a>;
    if (m.tip === 'video' && md.url) return <video className="hy-wa-video" controls preload="metadata" playsInline src={src} onError={hataOldu} />;
    if (m.tip === 'audio' && md.url) return <><audio controls preload="metadata" src={src} onError={hataOldu} style={{ width: 230, maxWidth: '100%' }} />{ex.transkript && <div className="hy-wa-not">📝 {ex.transkript}</div>}</>;
    if (medyali) return <a className="hy-wa-dosya" href={md.url} target="_blank" rel="noreferrer"><IonIcon icon={documentOutline} /> {md.ad || m.tip}</a>;
    if (m.tip === 'system') {
      const sy = ex.sistem;
      return <div className="hy-wa-not">ℹ️ WhatsApp sistem bildirimi{sy?.tur ? ': ' + (SISTEM_AD[sy.tur] || sy.tur) : ''}{sy?.yeni_numara ? ' — yeni numara ' + sy.yeni_numara : ''}{!sy ? ' (dosya ya da mesaj değil)' : ''}<TekrarIste m={m} /></div>;
    }
    if (m.tip === 'location' && ex.konum) {
      const q = ex.konum.lat + ',' + ex.konum.lng;
      return <a className="hy-wa-dosya" href={'https://www.google.com/maps?q=' + encodeURIComponent(q)} target="_blank" rel="noreferrer">📍 {ex.konum.ad || ex.konum.adres || 'Konum'} ↗</a>;
    }
    if (m.tip === 'contacts') return <div className="hy-wa-not">👤 {(ex.kisiler || []).map((c: any) => c.ad).join(', ') || 'Kişi kartı'}</div>;
    if (m.tip === 'desteksiz' || (!['text', 'button', 'interactive', 'location', 'contacts'].includes(m.tip) && !m.metin)) {
      const ds = ex.desteksiz; const ek = [ds?.tur ? 'tür: ' + (DESTEKSIZ_AD[ds.tur] || ds.tur) : '', ds?.kod ? 'kod ' + ds.kod : ''].filter(Boolean);
      return <div className="hy-wa-not">{m.tip === 'desteksiz' ? 'WhatsApp bu mesaj türünü iletmiyor' : m.tip === 'reaction' ? 'Tepki' : 'Desteklenmeyen tür: ' + m.tip}{ek.length ? ' (' + ek.join(', ') + ')' : ''} — telefondan bakın.{ds?.aciklama && <small><br />{ds.aciklama}</small>}<TekrarIste m={m} /></div>;
    }
    return null;
  };

  /* 📎 menüsü: web panelindeki hy-wa-atac ile aynı seçenekler. Cari/IBAN/konum metni kutuya yazılır, kontrol edip gönderirsiniz. */
  const metneYaz = async (tur: 'cari' | 'iban' | 'konum') => {
    try {
      const b = await waAtacBilgi();
      const t = tur === 'cari' ? cariMetni(b.firma) : tur === 'iban' ? ibanMetni(b) : konumMetni(b.firma);
      if (!t) { toast({ message: 'Firma Bilgileri’nde banka hesabı yok (panel › Modül Ayarları).', duration: 3000 }); return; }
      setMetin((x) => (x.trim() ? x.trim() + '\n\n' : '') + t);
    } catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
  };
  /** Firma yöneticisinin eklediği hazır bağlantılar (form, katalog vb.): metin kutuya yazılır, kontrol edip gönderirsiniz. */
  const baglantiSec = async () => {
    try {
      const r = await waBaglantilar();
      const l = r.baglantilar || [];
      if (!l.length) { toast({ message: 'Hazır bağlantı yok. Yönetici web panelinde WhatsApp 📎 › Hazır bağlantılar’dan ekler.', duration: 3500 }); return; }
      menu({
        header: 'Hazır bağlantılar',
        buttons: [...l.map((b) => ({ text: (b.ikon ? b.ikon + ' ' : '') + b.ad, handler: () => { setMetin((x) => (x.trim() ? x.trim() + '\n\n' : '') + baglantiMetni(b, kart?.musteri || '')); } })), { text: 'Vazgeç', role: 'cancel' }],
      });
    } catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
  };
  const ekle = () => menu({
    header: 'Gönder',
    buttons: [
      { text: 'Fotoğraf çek', icon: cameraOutline, handler: () => { fotoGonder(); } },
      { text: 'Galeriden (en çok 5)', icon: imagesOutline, handler: () => { galeriGirdi.current?.click(); } },
      { text: 'Kart klasöründen', icon: folderOpenOutline, handler: () => { setKarttan(true); } },
      { text: 'Video yolla (en çok 16 MB)', icon: videocamOutline, handler: () => { videoGirdi.current?.click(); } },
      { text: 'Dosya (çoklu seçim)', icon: documentOutline, handler: () => { dosyaGirdi.current?.click(); } },
      { text: 'Cari bilgilerimiz', icon: businessOutline, handler: () => { metneYaz('cari'); } },
      { text: 'IBAN yolla', icon: cardOutline, handler: () => { metneYaz('iban'); } },
      { text: 'Konum gönder', icon: locationOutline, handler: () => { metneYaz('konum'); } },
      { text: 'Hazır bağlantılar', icon: linkOutline, handler: () => { setTimeout(baglantiSec, 400); } }, // ilk menü kapanınca ikinci açılsın
      { text: 'Mesai dışı yanıt ayarı', icon: moonOutline, handler: () => { router.push('/wa-mesai'); } },
      { text: 'Vazgeç', role: 'cancel' },
    ],
  });

  const fotoGonder = async () => {
    try {
      const f = await fotoCek(); if (!f) return;
      await gonder({ blob: base64Blob(f.base64, 'image/' + (f.uzanti === 'jpg' ? 'jpeg' : f.uzanti)), ad: `foto-${Date.now()}.${f.uzanti}` });
    } catch (e: any) { toast({ message: e.message || 'Fotoğraf alınamadı', duration: 2500, color: 'danger' }); }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonBackButton defaultHref={`/kartlar/${kartId}`} text="" /></IonButtons>
          <IonTitle>{kart?.musteri || `#${kartId}`}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent ref={icerik} className="hy-wa">
        {!mesajlar && !hata && <div className="hy-bos"><IonSpinner /></div>}
        {hata && !mesajlar && <div className="hy-bos">{hata}</div>}
        {mesajlar && mesajlar.length === 0 && <div className="hy-bos">Bu kartta henüz WhatsApp mesajı yok.</div>}
        <div className="hy-wa-liste">
          {(mesajlar || []).map((m) => (
            <div key={m.id} className={'hy-wa-balon ' + (m.yon === 'giden' ? 'giden' : 'gelen')}
              onContextMenu={(e) => { e.preventDefault(); mesajMenu(m); }} onTouchStart={() => basla(m)} onTouchEnd={birak} onTouchMove={birak}>
              {m.yanit && <div className={'hy-wa-alinti' + (m.yanit.yon === 'giden' ? ' giden' : '')}><b>{m.yanit.yon === 'giden' ? 'Siz' : kart?.musteri || 'Müşteri'}</b>{m.yanit.ozet}</div>}
              {balonIcerik(m)}
              {m.ekstra?.tel && <div className="hy-wa-ek">📱 {[m.ekstra.tel_ad, telGor ? m.ekstra.tel : ''].filter(Boolean).join(' · ') || 'Ek numara'}</div>}
              {m.metin && <div className="hy-wa-metin">{m.metin}</div>}
              <div className="hy-wa-alt">
                {m.yon === 'giden' && m.gonderen ? (/otomatik|asistan/i.test(m.gonderen) ? '🤖 ' : '') + m.gonderen + ' · ' : ''}{saat(m.tarih)}
                {m.yon === 'giden' && m.durum === 'read' ? ' ✓✓' : m.yon === 'giden' && m.durum ? ' ✓' : ''}
              </div>
            </div>
          ))}
        </div>
      </IonContent>
      <IonFooter>
        {!!ekler?.numaralar?.length && (() => {
          const sec = kime === 'ana' ? { pencere: ekler.ana_pencere } : ekler.numaralar.find((n) => n.telefon === kime);
          return (
            <div className="hy-wa-kime">
              <IonSelect label="👤 Kime" labelPlacement="start" interface="action-sheet" value={kime} onIonChange={(e) => setKime(String(e.detail.value || ''))}>
                <IonSelectOption value="">Otomatik (son yazan numara)</IonSelectOption>
                <IonSelectOption value="ana">Ana numara{telGor && kart?.telefon ? ' · ' + kart.telefon : ''} ({ekler.ana_pencere ? '24 sa. açık' : 'yalnız şablon'})</IonSelectOption>
                {ekler.numaralar.map((n) => (
                  <IonSelectOption key={n.telefon} value={n.telefon}>{[n.ad, telGor ? n.telefon : ''].filter(Boolean).join(' · ') || 'Ek numara'} ({n.pencere ? '24 sa. açık' : 'yalnız şablon'})</IonSelectOption>
                ))}
              </IonSelect>
              {kime && sec && !sec.pencere && <div className="hy-wa-uyari">Bu numara son 24 saatte yazmadı: serbest mesaj gitmez, panelden şablonla başlatın.</div>}
            </div>
          );
        })()}
        {!pencereAcik && sonGelen && (
          <div className="hy-wa-uyari">Müşterinin son mesajından 24 saat geçti. WhatsApp serbest mesaja izin vermiyor; müşteri yazınca yeniden açılır.</div>
        )}
        {yanit && (
          <div className="hy-wa-yanit">
            <div className={'hy-wa-alinti' + (yanit.yon === 'giden' ? ' giden' : '')}><b>↩ {yanit.yon === 'giden' ? 'Siz' : kart?.musteri || 'Müşteri'}</b>{(yanit.metin || yanit.medya?.ad || yanit.tip).slice(0, 160)}</div>
            <button aria-label="Cevaplamayı bırak" onClick={() => setYanit(null)}><IonIcon icon={closeOutline} /></button>
          </div>
        )}
        {!!ekListe.length && (
          <div className="hy-wa-ekler">
            {ekListe.map((e, i) => (
              <div key={i} className="hy-wa-ekk" role="button" aria-label={'Önizle: ' + e.ad} onClick={() => setEkBak(i)}>
                {e.onizleme ? <img src={e.onizleme} alt="" /> : <span><IonIcon icon={documentOutline} />{e.ad.split('.').pop()}</span>}
                <button aria-label="Eki çıkar" onClick={(ev) => { ev.stopPropagation(); setEkListe((l) => l.filter((_, j) => j !== i)); }}><IonIcon icon={closeOutline} /></button>
              </div>
            ))}
            <small>{ekListe.length}/{EN_COK_EK} · her ek ayrı mesaj gider, yazı ilk ekle · bakmak için eke dokunun</small>
          </div>
        )}
        <IonToolbar>
          <div className="hy-satir" style={{ padding: '4px 6px', alignItems: 'flex-end' }}>
            <IonButton fill="clear" onClick={ekle} disabled={gonderiliyor} aria-label="Ek"><IonIcon icon={attachOutline} /></IonButton>
            <IonTextarea autoGrow rows={1} placeholder="Mesaj yazın" value={metin} onIonInput={(e) => setMetin(String(e.detail.value || ''))} style={{ flex: 1, maxHeight: 140 }} aria-label="Mesaj" />
            <IonButton onClick={() => gonder()} disabled={gonderiliyor || (!metin.trim() && !ekListe.length)} aria-label="Gönder">
              {gonderiliyor ? <IonSpinner name="dots" /> : <IonIcon icon={sendOutline} />}
            </IonButton>
          </div>
        </IonToolbar>
        <input ref={videoGirdi} type="file" accept="video/*" hidden onChange={(e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          if (f.size > 16 * 1024 * 1024) { toast({ message: 'Video 16 MB’tan büyük; WhatsApp kabul etmiyor.', duration: 3500, color: 'warning' }); return; }
          gonder({ blob: f, ad: f.name });
        }} />
        <input ref={dosyaGirdi} type="file" multiple hidden onChange={(e) => {
          const l = Array.from(e.target.files || []); e.target.value = '';
          if (l.length) ekEkle(l.map((f) => ({ blob: f, ad: f.name })));
        }} />
        <input ref={galeriGirdi} type="file" accept="image/*" multiple hidden onChange={(e) => {
          const l = Array.from(e.target.files || []); e.target.value = '';
          if (l.length) ekEkle(l.map((f) => ({ blob: f, ad: f.name })));
        }} />
        <EkOnizle ekler={ekListe} sira={ekBak} onKapat={() => setEkBak(null)} />
        <KartDosyaSecici acik={karttan} kartId={kartId} onKapat={() => setKarttan(false)} onSec={async (sec) => {
          setKarttan(false);
          try { const y: Ek[] = []; for (const d of sec) y.push({ blob: await dosyaBlob(d), ad: d.ad }); ekEkle(y); }
          catch (e: any) { toast({ message: 'Dosya alınamadı: ' + e.message, duration: 3000, color: 'danger' }); }
        }} />
      </IonFooter>
    </IonPage>
  );
}
