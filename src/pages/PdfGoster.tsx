import { useEffect, useRef, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonSpinner, IonTitle, IonToolbar } from '@ionic/react';
import { closeOutline, shareOutline } from 'ionicons/icons';
import { pdfjsYukle } from '../api/dosyaKucuk';

/** Sunucudan base64 gelen PDF'i (ör. QNB e-Arşiv/e-Fatura PDF) uygulama içinde sayfa sayfa gösterir; Paylaş ile kaydedilir/gönderilir. */
export default function PdfGoster({ pdf, onKapat }: { pdf: { veri: string; dosya: string; tur?: string } | null; onKapat: () => void }) {
  const kap = useRef<HTMLDivElement>(null);
  const [durum, setDurum] = useState<'yukleniyor' | 'tamam' | string>('yukleniyor');
  const bayt = () => { const b = atob(pdf!.veri); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  useEffect(() => {
    if (!pdf) return;
    let iptal = false;
    setDurum('yukleniyor');
    (async () => {
      try {
        const lib = await pdfjsYukle();
        const doc = await lib.getDocument({ data: bayt() }).promise;
        const el = kap.current; if (!el || iptal) return;
        el.innerHTML = '';
        const gen = Math.min(el.clientWidth || 360, 900);
        for (let n = 1; n <= Math.min(doc.numPages, 30); n++) {
          const s = await doc.getPage(n); if (iptal) return;
          const v1 = s.getViewport({ scale: 1 });
          const v = s.getViewport({ scale: (gen / v1.width) * 2 });
          const c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
          c.style.width = '100%'; c.style.display = 'block'; c.style.marginBottom = '8px'; c.style.background = '#fff';
          await s.render({ canvasContext: c.getContext('2d')!, viewport: v }).promise;
          el.appendChild(c);
        }
        try { doc.destroy(); } catch { /* */ }
        if (!iptal) setDurum('tamam');
      } catch (e: any) { if (!iptal) setDurum('PDF gösterilemedi: ' + e.message); }
    })();
    return () => { iptal = true; };
  }, [pdf]); // eslint-disable-line
  const paylas = async () => {
    if (!pdf) return;
    const f = new File([bayt()], pdf.dosya || 'fatura.pdf', { type: pdf.tur || 'application/pdf' });
    try { if ((navigator as any).canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: pdf.dosya }); return; } } catch { return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  return (
    <IonModal isOpen={!!pdf} onDidDismiss={onKapat}>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonButton onClick={onKapat} aria-label="Kapat"><IonIcon slot="icon-only" icon={closeOutline} /></IonButton></IonButtons>
          <IonTitle style={{ fontSize: 15 }}>{pdf?.dosya}</IonTitle>
          <IonButtons slot="end"><IonButton onClick={paylas} aria-label="Paylaş / kaydet"><IonIcon slot="icon-only" icon={shareOutline} /></IonButton></IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {durum === 'yukleniyor' && <div className="hy-bos"><IonSpinner /></div>}
        {durum !== 'yukleniyor' && durum !== 'tamam' && <div className="hy-bos">{durum}</div>}
        <div ref={kap} style={{ padding: 8, background: '#e5e7eb', minHeight: '100%' }} />
      </IonContent>
    </IonModal>
  );
}
