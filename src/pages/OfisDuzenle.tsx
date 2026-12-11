import { useEffect, useRef, useState } from 'react';
import { IonButton, IonContent, IonHeader, IonModal, IonSpinner, IonTitle, IonToolbar, useIonToast } from '@ionic/react';
import { dosyaBlob, type KartDosya } from '../api/kart';
import { ofisAc, ofisBaglan, ofisDurum, ofisKapat, ofisKaydet, type OfisDurum } from '../api/ofis';

/**
 * "✏️ Düzenle (Google)" (web hy-ofis 1.1.0): dosya firmanın Google Drive'ına kopyalanır, Google düzenleyici tarayıcıda açılır
 * (telefonda Google oturumu orada açık). Bitince "Karta kaydet" → karta "<ad> Rev.N" olarak yeni dosya eklenir.
 */
export default function OfisDuzenle({ kartId, dosya, onKapat, onKaydedildi }: { kartId: number; dosya: KartDosya | null; onKapat: () => void; onKaydedildi: () => void }) {
  const [durum, setDurum] = useState<OfisDurum | null>(null);
  const [asama, setAsama] = useState<'kontrol' | 'bagla' | 'yetkisiz' | 'istemci' | 'aciliyor' | 'acik' | 'hata' | 'bitti'>('kontrol');
  const [mesaj, setMesaj] = useState('');
  const [mesgul, setMesgul] = useState('');
  const oturum = useRef<{ gid: string; url: string } | null>(null);
  const [toast] = useIonToast();

  async function basla() {
    if (!dosya) return;
    setAsama('kontrol'); setMesaj('');
    try {
      const st = await ofisDurum(); setDurum(st);
      if (!st.istemci) { setAsama('istemci'); return; }
      if (!st.bagli) { setAsama(st.yonetici ? 'bagla' : 'yetkisiz'); return; }
      setAsama('aciliyor');
      const r = await ofisAc(kartId, dosya, await dosyaBlob(dosya));
      oturum.current = r; setAsama('acik');
      window.open(r.url, '_blank');
    } catch (e: any) { setMesaj(e.message || 'Düzenleyici açılamadı'); setAsama('hata'); }
  }
  useEffect(() => { oturum.current = null; if (dosya) basla(); }, [dosya?.id]); // eslint-disable-line

  const bagla = async () => {
    try { const r = await ofisBaglan(); window.open(r.url, '_blank'); setMesaj('Google izin sayfası açıldı. İzni verdikten sonra "Bağladım, devam et"e dokunun.'); }
    catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
  };
  const kaydet = async (kapat: boolean) => {
    if (!oturum.current) return;
    setMesgul(kapat ? 'kapat' : 'kaydet');
    await new Promise((c) => setTimeout(c, 2500)); // Google son yazılanı birkaç saniyede kaydeder (web ile aynı bekleme)
    try {
      const r = await ofisKaydet(oturum.current.gid, kapat);
      toast({ message: '✅ Karta eklendi: ' + r.ad, duration: 2200, color: 'success' });
      onKaydedildi();
      if (kapat) { oturum.current = null; setMesaj(r.ad); setAsama('bitti'); }
    } catch (e: any) { toast({ message: '❌ ' + e.message, duration: 3500, color: 'danger' }); }
    finally { setMesgul(''); }
  };
  const vazgec = () => { const g = oturum.current?.gid; oturum.current = null; if (g) ofisKapat(g).catch(() => {}); onKapat(); };

  return (
    <IonModal isOpen={!!dosya} onDidDismiss={vazgec} initialBreakpoint={0.6} breakpoints={[0, 0.6, 1]} backdropDismiss={asama !== 'acik'}>
      <IonHeader><IonToolbar><IonTitle style={{ fontSize: 15 }}>✏️ Düzenle (Google)</IonTitle></IonToolbar></IonHeader>
      <IonContent className="ion-padding">
        <p style={{ marginTop: 0 }}><b>{dosya?.ad}</b></p>
        {(asama === 'kontrol' || asama === 'aciliyor') && <div className="hy-satir"><IonSpinner name="dots" /><span>{asama === 'aciliyor' ? "Google'da açılıyor…" : 'Kontrol ediliyor…'}</span></div>}
        {asama === 'istemci' && <p>Google bağlantısı bu firmada ayarlanmamış. Web panelinde Dosyalar › Düzenle (Google) ile kurulur.</p>}
        {asama === 'yetkisiz' && <p>Google ile düzenleme için firma yöneticisinin Google hesabını bir kez bağlaması gerekiyor.</p>}
        {asama === 'bagla' && (
          <div className="hy-of-duz">
            <p>Dosyalar firmanın Google Drive'ında düzenlenir. İlk kullanımda Google hesabınızı bağlayın{durum?.eposta ? '' : ''}.</p>
            <IonButton expand="block" onClick={bagla}>Google hesabını bağla</IonButton>
            <IonButton expand="block" fill="outline" onClick={basla}>Bağladım, devam et</IonButton>
            {mesaj && <p className="hy-soluk" style={{ fontSize: 13 }}>{mesaj}</p>}
          </div>
        )}
        {asama === 'acik' && (
          <div className="hy-of-duz">
            <p className="hy-soluk" style={{ fontSize: 13, margin: 0 }}>Google düzenleyici tarayıcıda açıldı; değişiklikler orada otomatik kaydedilir. Bitince buraya dönüp karta kaydedin.</p>
            <IonButton expand="block" onClick={() => kaydet(false)} disabled={!!mesgul}>{mesgul === 'kaydet' ? '⏳ Kaydediliyor…' : '💾 Karta kaydet'}</IonButton>
            <IonButton expand="block" onClick={() => kaydet(true)} disabled={!!mesgul}>{mesgul === 'kapat' ? '⏳ Kaydediliyor…' : '💾 Kaydet ve kapat'}</IonButton>
            <IonButton expand="block" fill="outline" onClick={() => oturum.current && window.open(oturum.current.url, '_blank')}>↗ Düzenleyiciyi tekrar aç</IonButton>
            <IonButton expand="block" fill="clear" color="medium" onClick={vazgec} disabled={!!mesgul}>✕ Kaydetmeden kapat</IonButton>
          </div>
        )}
        {asama === 'bitti' && <><p>✅ <b>{mesaj}</b> karta eklendi.</p><IonButton expand="block" onClick={onKapat}>Tamam</IonButton></>}
        {asama === 'hata' && <><p style={{ color: 'var(--ion-color-danger)' }}>❌ {mesaj}</p><IonButton expand="block" fill="outline" onClick={basla}>Tekrar dene</IonButton></>}
      </IonContent>
    </IonModal>
  );
}
