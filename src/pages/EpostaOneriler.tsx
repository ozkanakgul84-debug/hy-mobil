import { useCallback, useEffect, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonSpinner, IonTitle, IonToolbar, useIonRouter, useIonToast } from '@ionic/react';
import { closeOutline, mailOutline, refreshOutline } from 'ionicons/icons';
import { aktifOturum } from '../api/client';
import { epostaOneriKarar, epostaOnerileri, telMaske, type EpOneri } from '../api/hy';
import { EKLENTILER, eklentiLisansli } from '../api/ozet';

/** "📧 E-posta önerileri (n)" (web mu-plugins/hy-eposta-oneri): e-posta filtresinin 30–59 puan verdiği, kart açılmamış mailler.
 *  Kart aç → kart oluşur ve açılır; Yoksay → listeden düşer. Yalnız E-posta eklentisi lisanslıysa görünür. */
export default function EpostaOneriler({ onKartAcildi }: { onKartAcildi?: () => void }) {
  const o = aktifOturum();
  const lisansli = !!o && (o.demo || eklentiLisansli(EKLENTILER.find((e) => e.id === 'eklemail')!, o));
  const [liste, setListe] = useState<EpOneri[] | null>(null);
  const [acik, setAcik] = useState(false);
  const [giden, setGiden] = useState(0);
  const [toast] = useIonToast();
  const router = useIonRouter();

  const yukle = useCallback(() => { if (lisansli) epostaOnerileri().then(setListe).catch(() => {}); }, [lisansli]);
  useEffect(() => { yukle(); }, [yukle]);

  if (!lisansli || !liste?.length) return null;

  const tarihYaz = (s?: string) => { const m = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s || ''); return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : ''; };
  const karar = async (m: EpOneri, islem: 'ac' | 'yoksay') => {
    setGiden(m.id);
    try {
      const r = await epostaOneriKarar(m.id, islem);
      setListe((l) => (l || []).filter((x) => x.id !== m.id));
      if (islem === 'ac' && r?.kart_id) { setAcik(false); onKartAcildi?.(); router.push(`/kartlar/${r.kart_id}`); }
      else if (islem === 'ac') { toast({ message: 'Kart açıldı', duration: 1800, color: 'success' }); onKartAcildi?.(); }
    } catch (e: any) { toast({ message: 'İşlem yapılamadı: ' + e.message, duration: 3000, color: 'danger' }); }
    finally { setGiden(0); }
  };

  return (
    <>
      <div className="hy-eo-serit">
        <button onClick={() => setAcik(true)}><IonIcon icon={mailOutline} /> E-posta önerileri <b>{liste.length}</b><small>kart açılmamış, karar bekleyen e-postalar</small></button>
      </div>
      <IonModal isOpen={acik} onDidDismiss={() => setAcik(false)}>
        <IonHeader><IonToolbar>
          <IonButtons slot="start"><IonButton onClick={() => setAcik(false)} aria-label="Kapat"><IonIcon slot="icon-only" icon={closeOutline} /></IonButton></IonButtons>
          <IonTitle>📧 E-posta önerileri</IonTitle>
          <IonButtons slot="end"><IonButton onClick={yukle} aria-label="Yenile"><IonIcon slot="icon-only" icon={refreshOutline} /></IonButton></IonButtons>
        </IonToolbar></IonHeader>
        <IonContent>
          {!liste.length && <div className="hy-bos">Karar bekleyen e-posta önerisi yok.</div>}
          {liste.map((m) => (
            <div key={m.id} className="hy-eo-sat">
              <div className="kim">{m.kimden_ad || m.kimden}<span>{tarihYaz(m.tarih)}{m.crm_puan ? ` · puan ${m.crm_puan}` : ''}</span></div>
              <div className="konu">{telMaske(m.konu || '(Konusuz)')}</div>
              {m.ozet && <div className="oz">{telMaske(m.ozet)}</div>}
              {m.crm_not && <div className="not">{telMaske(m.crm_not)}</div>}
              <div className="act">
                {giden === m.id ? <IonSpinner name="dots" /> : <>
                  <IonButton size="small" onClick={() => karar(m, 'ac')}>Kart aç</IonButton>
                  <IonButton size="small" fill="outline" color="medium" onClick={() => karar(m, 'yoksay')}>Yoksay</IonButton>
                </>}
              </div>
            </div>
          ))}
        </IonContent>
      </IonModal>
    </>
  );
}
