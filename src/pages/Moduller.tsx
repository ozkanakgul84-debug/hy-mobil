import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonPage, IonTitle, IonToolbar, useIonRouter } from '@ionic/react';
import { downloadOutline, checkmarkCircle, chevronDownOutline, extensionPuzzleOutline, lockClosedOutline, barChartOutline, layersOutline, listOutline, calendarOutline, chevronForwardOutline, gridOutline, openOutline, personCircleOutline, settingsOutline } from 'ionicons/icons';
import { aktifOturum } from '../api/client';
import { EKLENTILER, altAcik, eklentiLisansli, menuModulleri, type AltBolum } from '../api/ozet';
import { useState } from 'react';
import { usePanel } from '../panelKanca';

/** Menü: web panelinin sol menüsüyle aynı sıra. Modüle dokununca özet sayfası açılır;
 *  Muhasebe'nin alt satırları (Teklif Listesi, Perakende Satış, Günlük Harcamalar) panelde olduğu gibi altında durur. */
export default function Moduller() {
  const router = useIonRouter();
  const panel = usePanel();
  const o = aktifOturum();
  const [ekAcik, setEkAcik] = useState(false);
  const altAc = (a: AltBolum) => (a.yol ? router.push(a.yol) : a.hedef && panel.ac(a.hedef));

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Menü</IonTitle>
          <IonButtons slot="end"><IonButton onClick={() => router.push('/profil')}><IonIcon slot="icon-only" icon={personCircleOutline} /></IonButton></IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="hy-mo-panel" style={{ paddingTop: 4 }}>
          {menuModulleri(o).map((m) => (
            <div key={m.id}>
              <button className="hy-mo-modul" onClick={() => router.push(m.id === 'crm' ? '/kartlar' : `/modul/${m.id}`)}>
                <IonIcon className="ik" icon={m.ikon} />
                <span className="m"><b>{m.ad}</b><small>{m.acik}</small></span>
                <IonIcon className="ok" icon={chevronForwardOutline} />
              </button>
              {(m.id === 'muhasebe' || m.id === 'crm') && m.alt?.filter((a) => (a.hedef || (a.yol && a.yol !== m.yol)) && altAcik(a, o)).map((a) => (
                <button key={a.ad} className="hy-mo-modul alt" onClick={() => altAc(a)}>
                  <IonIcon className="ik" icon={a.ikon} />
                  <span className="m"><b>{a.ad}</b><small>{a.acik}</small></span>
                  <IonIcon className="ok" icon={a.yol ? chevronForwardOutline : openOutline} />
                </button>
              ))}
            </div>
          ))}
          {/* Eklentiler (web 28.11): hepsi görünür, lisanslı ✓, lisanssız kilitli; dokununca panelde açılır (kilitliyse tanıtım/satın al). */}
          <button className="hy-mo-modul" onClick={() => setEkAcik(!ekAcik)}>
            <IonIcon className="ik" icon={extensionPuzzleOutline} />
            <span className="m"><b>Eklentiler</b><small>{EKLENTILER.filter((e) => eklentiLisansli(e, o)).length} / {EKLENTILER.length} lisanslı</small></span>
            <IonIcon className="ok" icon={ekAcik ? chevronDownOutline : chevronForwardOutline} />
          </button>
          {ekAcik && EKLENTILER.map((e) => {
            const l = eklentiLisansli(e, o);
            return (
              <button key={e.id} className={'hy-mo-modul alt hy-eklenti' + (l ? ' lisansli' : ' kilitli')} onClick={() => (e.yol ? router.push(e.yol) : panel.ac(['#' + e.id]))}>
                <IonIcon className="ik" icon={e.ikon} />
                <span className="m"><b>{e.ad}</b><small>{l ? 'Lisanslı' : 'Lisans yok: tanıtım ve satın al'}</small></span>
                <IonIcon className="ok" icon={l ? checkmarkCircle : lockClosedOutline} />
              </button>
            );
          })}
          {/* Kurulum Paketleri (web 13.12): sol menüde ayrı başlık; telefon, bilgisayar ve NAS'a kurulan uygulamalar */}
          <button className="hy-mo-modul hy-kp-giris" onClick={() => router.push('/kurulum')}>
            <IonIcon className="ik" icon={downloadOutline} />
            <span className="m"><b>Kurulum Paketleri</b><small>Telefon, bilgisayar ve NAS'a kurulan uygulamalar</small></span>
            <IonIcon className="ok" icon={chevronForwardOutline} />
          </button>
          <button className="hy-mo-modul" onClick={() => router.push('/takvim')}>
            <IonIcon className="ik" icon={calendarOutline} />
            <span className="m"><b>Takvim</b><small>Randevu, keşif, toplantı, montaj ve terminler</small></span>
            <IonIcon className="ok" icon={chevronForwardOutline} />
          </button>
          {o?.rol === 'YONETICI' && (
            <button className="hy-mo-modul" onClick={() => router.push('/islem-kaydi')}>
              <IonIcon className="ik" icon={listOutline} />
              <span className="m"><b>İşlem Kayıtları</b><small>Kim, ne zaman, ne yaptı</small></span>
              <IonIcon className="ok" icon={chevronForwardOutline} />
            </button>
          )}
          <button className="hy-mo-modul" onClick={() => router.push('/panolar')}>
            <IonIcon className="ik" icon={layersOutline} />
            <span className="m"><b>Departman Panoları</b><small>Fiyatlandırma, tasarım, satınalma, üretim, teslim, muhasebe: iş kartları</small></span>
            <IonIcon className="ok" icon={chevronForwardOutline} />
          </button>
          {o?.rol === 'YONETICI' && <div className="hy-tm-baslik" style={{ padding: '14px 4px 4px' }}>Yönetim</div>}
          {o?.rol === 'YONETICI' && (
            <button className="hy-mo-modul" onClick={() => panel.ac(['#btnyonetici'])}>
              <IonIcon className="ik" icon={settingsOutline} />
              <span className="m"><b>Yönetici Paneli</b><small>Sitedeki yönetici ayarları (panelde açılır)</small></span>
              <IonIcon className="ok" icon={openOutline} />
            </button>
          )}
          <button className="hy-mo-modul" onClick={() => panel.ac(['#btnlisteler'])}>
            <IonIcon className="ik" icon={listOutline} />
            <span className="m"><b>Listeler</b><small>Malzeme, cari, personel (panelde açılır)</small></span>
            <IonIcon className="ok" icon={openOutline} />
          </button>
          <button className="hy-mo-modul" onClick={() => panel.ac(['cagir:HYRapor.ac'])}>
            <IonIcon className="ik" icon={barChartOutline} />
            <span className="m"><b>Raporlar</b><small>Modül raporları ve grafikler (panelde açılır)</small></span>
            <IonIcon className="ok" icon={openOutline} />
          </button>
          <button className="hy-mo-modul" onClick={() => panel.ac()} disabled={panel.aciliyor}>
            <IonIcon className="ik" icon={gridOutline} />
            <span className="m"><b>{panel.aciliyor ? 'Açılıyor…' : 'Tüm panel'}</b><small>Web panelini uygulama içinde aç</small></span>
            <IonIcon className="ok" icon={openOutline} />
          </button>
        </div>
        <p className="hy-soluk" style={{ fontSize: 13, padding: '0 16px 16px' }}>
          CRM, fiyat hesaplama, muhasebe (fatura, cari) ve saha uygulama ekranındadır. Diğer bölümler panelde, uygulamadaki girişinizle açılır; tekrar şifre sorulmaz.
        </p>
      </IonContent>
    </IonPage>
  );
}
