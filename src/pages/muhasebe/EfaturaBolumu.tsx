import { useEffect, useState } from 'react';
import { IonButton, IonModal, IonHeader, IonToolbar, IonTitle, IonButtons, IonContent, IonSpinner, useIonAlert, useIonToast } from '@ionic/react';
import { belgeEfaturaGonder, belgeQnb, belgeQnbPdf, belgeUbl, muEklentiler, para, type Belge, type QnbKayit, type UblOzet } from '../../api/muhasebe';
import PdfGoster from '../PdfGoster';

const DURUM: Record<string, [string, string]> = { alindi: ['İşleniyor', 'sari'], islendi: ['İşlendi', 'yesil'], hata: ['İşleme hatası', 'kirmizi'] };

/** Fatura detayında e-Fatura / e-Arşiv: gönder (GİB, geri alınamaz), QNB durumu (yenile, PDF), UBL dosya kontrolü. Ayarlar web'de kalır. */
export default function EfaturaBolumu({ b, onDegisti }: { b: Belge; onDegisti: () => void }) {
  const satis = b.tip === 'satis' || b.tip === 'satis_iade';
  const [ek, setEk] = useState<Record<string, boolean>>({});
  const [qnb, setQnb] = useState<{ kayit?: QnbKayit | null; hata?: string } | null>(null);
  const [yenileniyor, setYenileniyor] = useState(false);
  const [ubl, setUbl] = useState<UblOzet | 'yukleniyor' | null>(null);
  const [pdf, setPdf] = useState<{ veri: string; dosya: string; tur?: string } | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const hataGoster = (e: any) => toast({ message: e.message, duration: 3500, color: 'danger' });

  useEffect(() => { muEklentiler().then(setEk); }, []);
  useEffect(() => {
    setQnb(null);
    if (!satis || b.durum !== 'kesildi') return;
    belgeQnb(b.id, b.efatura_durum === 'gonderildi').then(setQnb).catch(() => setQnb(null));
  }, [b.id, b.durum, b.efatura_durum]); // eslint-disable-line
  if (!satis || b.durum === 'iptal') return null;

  const gonderilebilir = b.durum === 'kesildi' && ek.eFatura && !['gonderildi', 'onaylandi'].includes(b.efatura_durum || '');
  const gonder = () => alert({
    header: 'e-Fatura / e-Arşiv gönderilsin mi?',
    message: `${b.belge_no || 'Fatura'} · ${b.cari_unvan} · ${para(b.genel_toplam, b.doviz)}. Fatura GİB'e iletilir; bu işlem geri alınamaz, yalnız GİB üzerinden iptal edilebilir.`,
    buttons: [{ text: 'Vazgeç', role: 'cancel' }, { text: 'Gönder', handler: () => {
      setGonderiliyor(true);
      belgeEfaturaGonder(b.id).then(() => { toast({ message: 'e-Fatura gönderildi.', duration: 2000, color: 'success' }); onDegisti(); }).catch(hataGoster).finally(() => setGonderiliyor(false));
    } }],
  });
  const k = qnb?.kayit;
  let d: [string, string] | null = null;
  if (k) {
    d = DURUM[k.durum || ''] || [k.durum || 'Gönderilmedi', 'gri'];
    if (k.durum === 'islendi' && k.yanit === 1) d = ['Alıcı reddetti', 'kirmizi'];
    if (!k.durum && k.son_hata) d = ['Gönderilemedi', 'kirmizi'];
  }
  const yenile = () => { setYenileniyor(true); belgeQnb(b.id, true).then(setQnb).catch(hataGoster).finally(() => setYenileniyor(false)); };
  const pdfAc = () => belgeQnbPdf(b.id).then(setPdf).catch(hataGoster);
  const ublAc = () => { setUbl('yukleniyor'); belgeUbl(b.id).then(setUbl).catch((e) => { setUbl(null); hataGoster(e); }); };

  return (
    <>
      <div className="hy-bolum">e-Fatura / e-Arşiv</div>
      <div className="hy-kutu hy-ef">
        {b.efatura_durum && <div><span className="hy-ef-rozet yesil">e-Fatura: {b.efatura_durum}</span>{b.efatura_ettn && <small className="hy-soluk"> ETTN {b.efatura_ettn}</small>}</div>}
        {k && d && (
          <div>
            <span className={'hy-ef-rozet ' + d[1]}>QNB {k.tur === 'efatura' ? 'e-Fatura' : 'e-Arşiv'}: {d[0]}</span>
            {k.no && <b> {k.no}</b>}
            <div className="hy-soluk" style={{ fontSize: 12 }}>{k.durum ? k.aciklama : k.son_hata}</div>
            {qnb?.hata && <div style={{ color: 'var(--ion-color-danger)', fontSize: 12 }}>{qnb.hata}</div>}
          </div>
        )}
        {!b.efatura_durum && !k && b.durum === 'kesildi' && <div className="hy-soluk" style={{ fontSize: 13 }}>Henüz gönderilmedi.</div>}
        {b.durum === 'taslak' && <div className="hy-soluk" style={{ fontSize: 13 }}>Fatura kesilince gönderilebilir.</div>}
        <div className="hy-ef-dug">
          {gonderilebilir && <IonButton size="small" onClick={gonder} disabled={gonderiliyor}>{gonderiliyor ? 'Gönderiliyor…' : '📤 e-Fatura / e-Arşiv gönder'}</IonButton>}
          {k && k.tur === 'efatura' && k.durum && k.durum !== 'hata' && <IonButton size="small" fill="outline" onClick={yenile} disabled={yenileniyor}>{yenileniyor ? 'Sorgulanıyor…' : '↻ Durumu yenile'}</IonButton>}
          {k?.durum === 'islendi' && <IonButton size="small" fill="outline" onClick={pdfAc}>📄 PDF</IonButton>}
          <IonButton size="small" fill="clear" onClick={ublAc}>🧾 e-Fatura dosyası</IonButton>
        </div>
        {b.durum === 'kesildi' && !ek.eFatura && <div className="hy-soluk" style={{ fontSize: 12 }}>e-Fatura / e-Arşiv gönderimi ayrı bir eklentidir; lisansta açık değil.</div>}
      </div>

      <IonModal isOpen={!!ubl} onDidDismiss={() => setUbl(null)} initialBreakpoint={0.75} breakpoints={[0, 0.75, 1]}>
        <IonHeader><IonToolbar><IonTitle>e-Fatura / e-Arşiv dosyası</IonTitle><IonButtons slot="end"><IonButton onClick={() => setUbl(null)}>Kapat</IonButton></IonButtons></IonToolbar></IonHeader>
        <IonContent className="ion-padding">
          {ubl === 'yukleniyor' && <div className="hy-bos"><IonSpinner /></div>}
          {ubl && ubl !== 'yukleniyor' && (
            <div className="hy-ef-ubl">
              <span className={'hy-ef-rozet ' + (ubl.hazir ? 'yesil' : 'kirmizi')}>{ubl.hazir ? '✓ Gönderime hazır' : '✕ ' + ubl.hatalar.length + ' eksik'}</span>
              <p><b>{ubl.no}</b> · {ubl.tur === 'efatura' ? 'e-Fatura' : 'e-Arşiv'} · {ubl.profil} · {ubl.tip === 'IADE' ? 'İade' : 'Satış'}</p>
              <p>Matrah {para(ubl.toplam.matrah, ubl.toplam.doviz === 'TRY' ? 'TL' : ubl.toplam.doviz)} · KDV {para(ubl.toplam.kdv, ubl.toplam.doviz === 'TRY' ? 'TL' : ubl.toplam.doviz)} · <b>Toplam {para(ubl.toplam.genel, ubl.toplam.doviz === 'TRY' ? 'TL' : ubl.toplam.doviz)}</b></p>
              <p className="hy-soluk" style={{ fontSize: 12 }}>ETTN {ubl.ettn}</p>
              {!!ubl.hatalar.length && <div className="hy-ef-liste kirmizi"><b>Göndermeden önce düzeltilmeli</b><ul>{ubl.hatalar.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
              {!!ubl.uyarilar.length && <div className="hy-ef-liste sari"><b>Bilgi</b><ul>{ubl.uyarilar.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
              <p className="hy-soluk" style={{ fontSize: 12 }}>Dosya GİB UBL-TR 1.2 biçimindedir. "e-Fatura / e-Arşiv gönder" bu dosyayı entegratöre imzalatıp GİB'e iletir.</p>
            </div>
          )}
        </IonContent>
      </IonModal>
      <PdfGoster pdf={pdf} onKapat={() => setPdf(null)} />
    </>
  );
}
