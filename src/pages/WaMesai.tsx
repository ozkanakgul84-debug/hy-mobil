import { useEffect, useState } from 'react';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonPage, IonSpinner, IonTextarea,
  IonTitle, IonToggle, IonToolbar, useIonToast,
} from '@ionic/react';
import { mesaiGetir, mesaiKaydet, type Mesai, type MesaiAyar } from '../api/hy';

/** WhatsApp mesai dışı otomatik yanıt ayarı (web 02.12 hy-wa-mesai). Yanıtı sunucu gönderir; burada yalnız ayar.
 *  Metinlerde {saatler} çalışma saatleriyle, {asistan} dijital asistan metniyle (asistan açıksa) ya da kapalı metniyle değişir. */
const GUN = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

export default function WaMesai() {
  const [m, setM] = useState<Mesai | null>(null);
  const [a, setA] = useState<MesaiAyar | null>(null);
  const [hata, setHata] = useState('');
  const [yeniTatil, setYeniTatil] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [toast] = useIonToast();

  useEffect(() => { mesaiGetir().then((x) => { setM(x); setA(JSON.parse(JSON.stringify(x.ayar))); }).catch((e) => setHata(e.message)); }, []);
  const d = !!m?.duzenleyebilir;
  const gun = (i: number, alan: 'acik' | 'bas' | 'bit', v: any) => setA((x) => x && { ...x, gunler: { ...x.gunler, [i]: { ...x.gunler[i], [alan]: v } } });

  const kaydet = async () => {
    if (!a) return;
    setMesgul(true);
    try { const y = await mesaiKaydet(a); setM(y); setA(JSON.parse(JSON.stringify(y.ayar))); toast({ message: 'Mesai dışı yanıt ayarı kaydedildi', duration: 2000, color: 'success' }); }
    catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
    finally { setMesgul(false); }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonBackButton defaultHref="/kartlar" text="" /></IonButtons>
          <IonTitle>🌙 Mesai dışı yanıt</IonTitle>
          {d && <IonButtons slot="end"><IonButton strong disabled={mesgul || !a} onClick={kaydet}>Kaydet</IonButton></IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {!a && !hata && <div className="hy-bos"><IonSpinner /></div>}
        {hata && <div className="hy-bos">{hata}</div>}
        {a && m && (
          <IonList>
            <IonItem lines="none"><IonNote>{m.mesaide ? '🟢 Şu an mesai içinde' : '🌙 Şu an mesai dışı'}{m.simdi ? ' · ' + m.simdi : ''}. Yanıtı sunucu gönderir; gönderen "Otomatik (mesai dışı)" görünür.{!d ? ' Ayarı yalnız yönetici değiştirebilir.' : ''}</IonNote></IonItem>
            <IonItem><IonToggle checked={a.acik} disabled={!d} onIonChange={(e) => setA({ ...a, acik: e.detail.checked })}>Mesai dışı otomatik yanıt</IonToggle></IonItem>
            <IonListHeader><IonLabel>Çalışma saatleri</IonLabel></IonListHeader>
            {[1, 2, 3, 4, 5, 6, 7].map((i) => {
              const g = a.gunler[i] || { acik: false, bas: '09:00', bit: '18:00' };
              return (
                <IonItem key={i}>
                  <IonToggle slot="start" checked={g.acik} disabled={!d} onIonChange={(e) => gun(i, 'acik', e.detail.checked)} aria-label={GUN[i]} />
                  <IonLabel>{GUN[i]}</IonLabel>
                  {g.acik ? (
                    <span className="hy-satir" style={{ gap: 4 }}>
                      <input type="time" className="hy-saat" value={g.bas} disabled={!d} onChange={(e) => gun(i, 'bas', e.target.value)} />–
                      <input type="time" className="hy-saat" value={g.bit} disabled={!d} onChange={(e) => gun(i, 'bit', e.target.value)} />
                    </span>
                  ) : <IonNote slot="end">Kapalı</IonNote>}
                </IonItem>
              );
            })}
            <IonItem><IonToggle checked={!!a.resmi_tatil} disabled={!d} onIonChange={(e) => setA({ ...a, resmi_tatil: e.detail.checked })}>Resmi tatillerde kapalı</IonToggle></IonItem>
            <IonListHeader><IonLabel>Ek tatil günleri</IonLabel></IonListHeader>
            {(a.tatiller || []).map((t, i) => (
              <IonItem key={t}><IonLabel>{t.split('-').reverse().join('.')}</IonLabel>{d && <IonButton slot="end" fill="clear" color="danger" onClick={() => setA({ ...a, tatiller: a.tatiller.filter((_, j) => j !== i) })}>Sil</IonButton>}</IonItem>
            ))}
            {d && (
              <IonItem>
                <input type="date" className="hy-saat" value={yeniTatil} onChange={(e) => setYeniTatil(e.target.value)} />
                <IonButton slot="end" fill="outline" disabled={!yeniTatil} onClick={() => { if (!a.tatiller.includes(yeniTatil)) setA({ ...a, tatiller: [...a.tatiller, yeniTatil].sort() }); setYeniTatil(''); }}>Ekle</IonButton>
              </IonItem>
            )}
            <IonListHeader><IonLabel>Metinler</IonLabel></IonListHeader>
            <IonItem><IonTextarea label="Yanıt metni ({saatler}, {asistan})" labelPlacement="stacked" autoGrow rows={3} disabled={!d} value={a.metin} onIonInput={(e) => setA({ ...a, metin: String(e.detail.value || '') })} /></IonItem>
            <IonItem><IonTextarea label="Dijital asistan açıkken" labelPlacement="stacked" autoGrow rows={2} disabled={!d} value={a.asistan_metni || ''} onIonInput={(e) => setA({ ...a, asistan_metni: String(e.detail.value || '') })} /></IonItem>
            <IonItem><IonTextarea label="Asistan kapalıyken" labelPlacement="stacked" autoGrow rows={2} disabled={!d} value={a.kapali_metni || ''} onIonInput={(e) => setA({ ...a, kapali_metni: String(e.detail.value || '') })} /></IonItem>
            <IonItem><IonToggle checked={!!a.etiket_acik} disabled={!d} onIonChange={(e) => setA({ ...a, etiket_acik: e.detail.checked })}>Asistan mesajlarına ibare ekle</IonToggle></IonItem>
            {a.etiket_acik && <IonItem><IonInput label="İbare" labelPlacement="stacked" disabled={!d} value={a.etiket || ''} onIonInput={(e) => setA({ ...a, etiket: String(e.detail.value || '') })} /></IonItem>}
            {m.saatler && <IonItem lines="none"><IonNote>Kayıtlı saatler: {m.saatler}</IonNote></IonItem>}
          </IonList>
        )}
        <div style={{ height: 40 }} />
      </IonContent>
    </IonPage>
  );
}
