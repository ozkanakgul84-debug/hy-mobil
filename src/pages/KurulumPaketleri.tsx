import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonPage, IonRefresher, IonRefresherContent, IonSpinner, IonTitle, IonToolbar,
  useIonAlert, useIonToast,
} from '@ionic/react';
import { downloadOutline, linkOutline, lockClosedOutline, shareSocialOutline } from 'ionicons/icons';
import { KP_BOLUM, KP_HEDEF, kpGruplar, kpIndir, kpSirala, kurulumPaketleri, mbYaz, type KurulumPaketi } from '../api/kurulum';
import { dosyaPaylas } from '../dosyaPaylas';
import { usePanel } from '../panelKanca';

/** Eklentiler › Kurulum Paketleri (?bolum=kurulum, ?grup=) ve Corel Makrolar (?bolum=corel). Web hy-kurulum-paketleri ile aynı veri ve kurallar:
 *  telefonda telefon paketleri önde, lisanssız paketin düğmesi gizlenmez (dokununca lisans uyarısı + Tanıtımı gör). */
export default function KurulumPaketleri() {
  const q = new URLSearchParams(useLocation().search);
  const bolum = q.get('bolum') === 'corel' ? 'corel' : 'kurulum';
  const [veri, setVeri] = useState<{ yonetici?: boolean; paketler: KurulumPaketi[] } | null>(null);
  const [hata, setHata] = useState('');
  const [grup, setGrup] = useState(q.get('grup') || '');
  const [filtre, setFiltre] = useState('');
  const [adlar, setAdlar] = useState<Record<string, string>>({});
  const [inen, setInen] = useState('');
  const [uyari] = useIonAlert();
  const [toast] = useIonToast();
  const panel = usePanel();

  const yukle = () => kurulumPaketleri().then((v) => { setVeri(v); setHata(''); }).catch((e) => setHata(e.message));
  useEffect(() => { yukle(); }, []);

  const tum = (veri?.paketler || []).filter((p) => p.bolum === bolum);
  const gruplar = useMemo(() => kpGruplar(veri?.paketler || []), [veri]);
  const hedefler = useMemo(() => {
    const v = new Set<string>();
    tum.filter((p) => !grup || p.grup === grup).forEach((p) => { v.add(p.hedef); (p.hedef_ek || []).forEach((x) => v.add(x)); });
    return ['telefon', 'bilgisayar', 'nas', 'bulut'].filter((k) => v.has(k));
  }, [veri, grup, bolum]); // eslint-disable-line
  const liste = kpSirala(tum.filter((p) => (!grup || p.grup === grup) && (!filtre || p.hedef === filtre || (p.hedef_ek || []).includes(filtre))));

  function lisansUyar(p: KurulumPaketi) {
    const tur = p.lisans_tur === 'modul' ? 'modul' : 'eklenti';
    const ad = `${p.lisans_ad || ''} ${tur === 'modul' ? 'modülü' : 'eklentisi'}`.trim();
    uyari({
      header: 'Lisans gerekiyor',
      message: `Bu özelliği kullanmak için ${p.lisans_ad || 'ilgili'} lisansınız olması gerekiyor.`,
      buttons: [{ text: 'Kapat', role: 'cancel' }, {
        text: 'Tanıtımı gör',
        handler: () => { panel.ac([`cagir:hyLisansGerekli:${JSON.stringify({ tur, anahtar: (p.lisans || [])[0], ad, ozellik: p.ad })}`]); },
      }],
    });
  }

  async function indir(p: KurulumPaketi) {
    if (!p.lisansli) { lisansUyar(p); return; }
    const k = p.kaynak || { tur: '' };
    if (k.tur === 'sayfa') { // web'de bir panel sayfası açan paket (ör. Totem): panelde aç
      const m = /^([\w.]+)\('(\w+)'\)$/.exec(k.js || '');
      if (m) panel.ac([`cagir:${m[1]}:${JSON.stringify(m[2])}`]);
      return;
    }
    if (k.tur === 'url' && k.url) { // herkese açık dosya: telefonun tarayıcısı indirir (APK ise kurulumu oradan başlar)
      const a = document.createElement('a'); a.href = k.url; a.target = '_blank'; a.rel = 'noreferrer'; document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    setInen(p.id);
    try {
      const { blob, ad } = await kpIndir(p, (adlar[p.id] || '').trim());
      await dosyaPaylas(blob, ad);
      toast({ message: p.hedef === 'telefon' ? `✓ ${ad} hazır` : `✓ ${ad} hazır. Bilgisayara kurulacaksa Drive, e-posta ya da WhatsApp ile kendinize gönderin.`, duration: 3500, color: 'success' });
    } catch (e: any) { toast({ message: 'İndirilemedi: ' + e.message, duration: 3500, color: 'danger' }); }
    finally { setInen(''); }
  }

  function kart(p: KurulumPaketi) {
    const k = p.kaynak || { tur: '' };
    const lisansVar = !!(p.lisans || []).length;
    const telefonDisi = p.hedef !== 'telefon' && !(p.hedef_ek || []).includes('telefon');
    let dugme: ReactNode;
    if (k.tur === 'yok' || p.durum === 'yakinda') dugme = <IonButton size="small" disabled>Yakında</IonButton>;
    else if (k.tur === 'sayfa') dugme = <IonButton size="small" onClick={() => indir(p)}><IonIcon slot="start" icon={linkOutline} />{k.dugme || 'Aç'}</IonButton>;
    else if (!p.indirilebilir) dugme = <span className="hy-kp-not uyari">Dosya sunucuya henüz yüklenmedi.</span>;
    else if (k.yonetici && !veri?.yonetici && p.lisansli) dugme = <span className="hy-kp-not">Firma yöneticisi indirebilir.</span>;
    else dugme = (
      <IonButton size="small" className="hy-kp-indir" disabled={inen === p.id} onClick={() => indir(p)}>
        {inen === p.id ? <IonSpinner name="dots" /> : <><IonIcon slot="start" icon={!p.lisansli ? lockClosedOutline : telefonDisi && k.tur !== 'url' ? shareSocialOutline : downloadOutline} />İndir{p.boyut ? ` (${mbYaz(p.boyut)})` : ''}</>}
      </IonButton>
    );
    return (
      <section key={p.id} className={'hy-kp-kart' + (p.durum === 'yakinda' ? ' soluk' : '')}>
        <div className="hy-kp-etiketler">
          {[p.hedef, ...(p.hedef_ek || [])].map((h) => KP_HEDEF[h] && <span key={h} className={'hy-kp-hedef h-' + h} title={KP_HEDEF[h].alt}>{KP_HEDEF[h].ikon} {KP_HEDEF[h].ad}</span>)}
          {p.durum === 'deneme' && <span className="hy-kp-durum deneme">Deneme</span>}
          {p.durum === 'yakinda' && <span className="hy-kp-durum yakinda">Yakında</span>}
          {p.grup && bolum === 'kurulum' && <span className="hy-kp-grup">{p.grup}</span>}
        </div>
        <h3>{p.ad}{p.surum && <small> {p.surum}</small>}</h3>
        {p.aciklama && <div className="hy-kp-blok"><b>Ne işe yarar</b><p>{p.aciklama}</p></div>}
        {!!p.kurulum?.length && <div className="hy-kp-blok"><b>Nasıl kurulur</b><ol>{p.kurulum.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
        {k.ad_sor && p.lisansli && p.indirilebilir && k.tur !== 'yok' && p.durum !== 'yakinda' && (
          <input className="hy-kp-ad" type="text" maxLength={60} placeholder="Cihaz adı (ör. Ofis grafik PC)" aria-label="Cihaz adı" value={adlar[p.id] || ''} onChange={(e) => setAdlar({ ...adlar, [p.id]: e.target.value })} />
        )}
        <div className="hy-kp-alt">
          <span className={'hy-kp-lisans ' + (!lisansVar || p.lisansli ? 'ok' : 'yok')}>{lisansVar ? `${p.lisansli ? '✓' : '🔒'} Lisans: ${p.lisans_ad || '-'}` : 'Lisans gerekmez'}</span>
          {dugme}
        </div>
        {k.ad_sor && p.lisansli && p.indirilebilir && <p className="hy-kp-not">İnen dosya firmanıza özeldir ve kurulduğu cihazı kendiliğinden eşleştirir. Başkasıyla paylaşmayın.</p>}
        {telefonDisi && p.lisansli && p.indirilebilir && k.tur !== 'yok' && k.tur !== 'sayfa' && p.durum !== 'yakinda' && (
          <p className="hy-kp-not">Bu paket {(KP_HEDEF[p.hedef]?.ad || '').toLocaleLowerCase('tr')} için. En kolayı bilgisayardan Eklentiler › {KP_BOLUM[bolum].baslik} sayfasından indirmek; telefondan indirirseniz paylaş menüsüyle kendinize gönderebilirsiniz.</p>
        )}
      </section>
    );
  }

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonBackButton defaultHref="/moduller" text="" /></IonButtons>
          <IonTitle>{KP_BOLUM[bolum].baslik}{grup ? ` › ${grup}` : ''}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={(e) => yukle().finally(() => e.detail.complete())}><IonRefresherContent /></IonRefresher>
        <p className="hy-kp-ust">{KP_BOLUM[bolum].alt}</p>
        {bolum === 'kurulum' && veri && gruplar.length > 0 && (
          <div className="hy-kp-filtre" role="group" aria-label="Amaca göre süz">
            <button className={grup ? '' : 'on'} onClick={() => { setGrup(''); setFiltre(''); }}>Tüm paketler</button>
            {gruplar.map((g) => <button key={g} className={grup === g ? 'on' : ''} onClick={() => { setGrup(g); setFiltre(''); }}>{g}</button>)}
          </div>
        )}
        {bolum === 'kurulum' && veri && hedefler.length > 1 && (
          <div className="hy-kp-filtre" role="group" aria-label="Cihaza göre süz">
            <button className={filtre ? '' : 'on'} onClick={() => setFiltre('')}>Tüm cihazlar</button>
            {hedefler.map((h) => <button key={h} className={filtre === h ? 'on' : ''} onClick={() => setFiltre(h)}>{KP_HEDEF[h].ikon} {KP_HEDEF[h].ad}</button>)}
          </div>
        )}
        {!veri && !hata && <div className="hy-bos"><IonSpinner /></div>}
        {hata && <div className="hy-bos">Liste alınamadı ({hata}). Aşağı çekip yenileyin.</div>}
        {veri && !liste.length && <div className="hy-bos">Bu bölümde henüz paket yok.</div>}
        <div className="hy-kp-liste">{liste.map(kart)}</div>
      </IonContent>
    </IonPage>
  );
}
