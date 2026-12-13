import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonLabel, IonPage, IonRefresher, IonRefresherContent,
  IonSegment, IonSegmentButton, IonSpinner, IonTitle, IonToolbar, useIonRouter,
} from '@ionic/react';
import { chatbubbleEllipsesOutline, mailOutline } from 'ionicons/icons';
import { iletisimOzeti, satisOzeti, type IletisimOzet, type SatisOzet } from '../api/hy';
import { sutunlar, sutunPanosu } from '../api/sutun';
import { aktifOturum } from '../api/client';

/** CRM › Satış Özeti ve İletişim Özeti (web 28.11 hy-crm-departman, sol menü CRM altı).
 *  Satış: açık kart, bu ay açılan / onaylanan / kaybedilen, sütunlara dağılım, kaynak, takılan kartlar, satışçılar.
 *  İletişim: WhatsApp / e-posta sayaçları, yanıt bekleyen kartlar, karta bağlanmamış e-postalar. */
const sayi = (n?: number) => Number(n || 0).toLocaleString('tr-TR');
const tl = (n?: number) => Number(n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' TL';
function sure(dk = 0) {
  if (dk < 60) return dk + ' dk';
  if (dk < 1440) return Math.round(dk / 60) + ' sa';
  return Math.round(dk / 1440) + ' gün';
}
function fark(s = 0, o = 0) {
  if (!o) return '';
  const y = Math.round(((s - o) * 100) / o);
  return (y >= 0 ? '▲ %' : '▼ %') + Math.abs(y) + ' geçen aya göre';
}

function Cubuklar({ l, onAc }: { l: { ad: string; sayi: number }[]; onAc?: (ad: string) => void }) {
  const enCok = Math.max(1, ...l.map((x) => x.sayi));
  if (!l.length) return <div className="hy-mo-bos">Kayıt yok</div>;
  return (
    <div className="hy-mo-dag">
      {l.map((x) => (
        <div key={x.ad} onClick={onAc ? () => onAc(x.ad) : undefined}>
          <div className="dt"><span>{x.ad}</span><b>{sayi(x.sayi)}</b></div>
          <div className="bar"><i style={{ width: Math.max(3, Math.round((100 * x.sayi) / enCok)) + '%', background: 'var(--ion-color-primary)' }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function CrmOzet() {
  const sorgu = useLocation().search;
  const router = useIonRouter();
  const [g, setG] = useState<'satis' | 'iletisim'>(() => (new URLSearchParams(sorgu).get('g') === 'iletisim' ? 'iletisim' : 'satis'));
  const [sa, setSa] = useState<SatisOzet | null>(null);
  const [il, setIl] = useState<IletisimOzet | null>(null);
  const [hata, setHata] = useState('');
  const telGor = aktifOturum()?.kartGorusYetkileri?.iletisimGorebilir !== false;

  useEffect(() => { const q = new URLSearchParams(sorgu).get('g'); if (q) setG(q === 'iletisim' ? 'iletisim' : 'satis'); }, [sorgu]);

  async function yukle() {
    setHata('');
    try {
      if (g === 'satis') setSa(await satisOzeti(sutunlar().filter((s) => !s.arsiv && sutunPanosu(s.id) === 'satis').map((s) => s.id)));
      else setIl(await iletisimOzeti());
    } catch (e: any) { setHata(e.message || 'Özet yüklenemedi.'); }
  }
  useEffect(() => { yukle(); const t = setInterval(yukle, 60000); return () => clearInterval(t); }, [g]); // eslint-disable-line

  const kart = (id: number) => router.push(`/kartlar/${id}`);
  const ad = (m: string, id: number) => (telGor ? m : `Müşteri #${id}`);

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonBackButton defaultHref="/moduller" text="" /></IonButtons>
          <IonTitle>CRM › {g === 'satis' ? 'Satış Özeti' : 'İletişim Özeti'}</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={g} onIonChange={(e) => setG(e.detail.value as any)}>
            <IonSegmentButton value="satis"><IonLabel>Satış</IonLabel></IonSegmentButton>
            <IonSegmentButton value="iletisim"><IonLabel>İletişim</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={async (e) => { await yukle(); e.detail.complete(); }}><IonRefresherContent /></IonRefresher>
        {hata && <div className="hy-bos">{hata}</div>}

        {g === 'satis' && !hata && (!sa ? <div className="hy-bos"><IonSpinner /></div> : (
          <>
            <div className="hy-mo-kpis">
              <div className="hy-mo-kpi" style={{ borderTopColor: '#3b82f6' }}><small>Açık kart</small><b>{sayi(sa.acik)}</b><span>Satış sütunlarında</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#8b5cf6' }}><small>Bu ay açılan</small><b>{sayi(sa.ay?.acilan)}</b><span>{fark(sa.ay?.acilan, sa.gecenAy?.acilan)}</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#22c55e' }}><small>Bu ay onaylanan</small><b>{sayi(sa.ay?.onaylanan)}</b><span>{sa.ay?.acilan ? '%' + Math.round((100 * (sa.ay?.onaylanan || 0)) / sa.ay.acilan) + ' dönüşüm' : ''}</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#ef4444' }}><small>Bu ay kaybedilen</small><b>{sayi(sa.ay?.kaybedilen)}</b><span>Arşive giden</span></div>
              {sa.fiyatGorebilir && <div className="hy-mo-kpi" style={{ borderTopColor: '#f59e0b' }}><small>Bekleyen teklif</small><b>{sayi(sa.teklif?.kart)}</b><span>{tl(sa.teklif?.toplam)}</span></div>}
              <div className="hy-mo-kpi" style={{ borderTopColor: '#f97316' }}><small>Takılan kart</small><b>{sayi(sa.takilanSayi)}</b><span>Uzun süredir aynı sütunda</span></div>
            </div>
            <section className="hy-mo-panel"><h3>Sütunlara göre</h3><Cubuklar l={sa.sutunlar || []} onAc={() => router.push('/kartlar')} /></section>
            <section className="hy-mo-panel">
              <h3>Takılan kartlar <span className="say">{sayi(sa.takilanSayi)}</span></h3>
              {!(sa.takilan || []).length && <div className="hy-mo-bos">Takılan kart yok 👍</div>}
              {(sa.takilan || []).map((k) => (
                <button key={k.id} className="hy-mo-satir" onClick={() => kart(k.id)}>
                  <span className="m"><b>#{k.id} {ad(k.musteri, k.id)}</b><small>{k.sutun}</small></span>
                  <span className={'hy-etiket'} style={{ background: k.gun >= 7 ? '#fee2e2' : '#fef3c7', color: k.gun >= 7 ? '#b91c1c' : '#92400e' }}>{k.gun} gün</span>
                </button>
              ))}
            </section>
            <section className="hy-mo-panel"><h3>Kaynak (bu ay)</h3><Cubuklar l={sa.kaynak || []} /></section>
            {!!(sa.satisci || []).length && (
              <section className="hy-mo-panel">
                <h3>Satışçılar (bu ay)</h3>
                <table className="hy-tablo">
                  <thead><tr><th>Kişi</th><th>Açılan</th><th>Onaylanan</th><th>Oran</th></tr></thead>
                  <tbody>{(sa.satisci || []).map((s) => (
                    <tr key={s.ad}><td>{s.ad}</td><td>{s.acilan}</td><td>{s.onaylanan}</td><td>{s.acilan ? '%' + Math.round((100 * s.onaylanan) / s.acilan) : '-'}</td></tr>
                  ))}</tbody>
                </table>
              </section>
            )}
          </>
        ))}

        {g === 'iletisim' && !hata && (!il ? <div className="hy-bos"><IonSpinner /></div> : (
          <>
            <div className="hy-mo-kpis">
              <div className="hy-mo-kpi" style={{ borderTopColor: '#22c55e' }}><small>WhatsApp</small><b>{sayi(il.sayac?.wa.bugun)}</b><span>bugün · {sayi(il.sayac?.wa.hafta)} bu hafta</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#3b82f6' }}><small>E-posta</small><b>{sayi(il.sayac?.ep.bugun)}</b><span>bugün · {sayi(il.sayac?.ep.hafta)} bu hafta</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#f59e0b' }}><small>Okunmamış</small><b>{sayi(il.yeni)}</b><span>Yeni mesajlı kart</span></div>
              <div className="hy-mo-kpi" style={{ borderTopColor: '#ef4444' }}><small>Yanıt bekleyen</small><b>{sayi(il.bekleyen)}</b><span>{il.enUzun ? 'En uzun ' + sure(il.enUzun.dk) : ''}</span></div>
            </div>
            <section className="hy-mo-panel">
              <h3>Yanıt bekleyenler <small className="hy-soluk">en yeni üstte</small></h3>
              {!(il.kartlar || []).filter((k) => k.durum !== 'yanitlandi').length && <div className="hy-mo-bos">Yanıt bekleyen yok 👍</div>}
              {(il.kartlar || []).filter((k) => k.durum !== 'yanitlandi').slice(0, 20).map((k) => (
                <button key={k.id} className="hy-mo-satir" onClick={() => router.push(`/kartlar/${k.id}/${k.kanal === 'wa' ? 'whatsapp' : 'eposta'}`)}>
                  <span className="av" style={{ background: k.kanal === 'wa' ? '#22c55e' : '#3b82f6' }}><IonIcon icon={k.kanal === 'wa' ? chatbubbleEllipsesOutline : mailOutline} /></span>
                  <span className="m"><b>#{k.id} {ad(k.musteri, k.id)}{(k.okunmamis || []).length ? ' 🔔' : ''}</b>{il.mesajGorebilir && k.metin ? <small>{k.yon === 'giden' ? 'Siz: ' : ''}{k.metin}</small> : <small>{k.sutun}</small>}</span>
                  <small className="hy-soluk">{sure(k.dk)}</small>
                </button>
              ))}
            </section>
            {il.mesajGorebilir && il.eposta && (
              <section className="hy-mo-panel">
                <h3>Karta bağlanmamış e-postalar <span className="say">{sayi(il.kartsizSayi)}</span></h3>
                {!(il.kartsiz || []).length && <div className="hy-mo-bos">Yok</div>}
                {(il.kartsiz || []).map((m) => (
                  <div key={m.id} className="hy-mo-satir">
                    <span className="m"><b style={{ fontWeight: m.okundu ? 500 : 800 }}>{m.konu || '(konu yok)'}</b><small>{m.kimden} · {m.zaman?.slice(0, 16)}</small></span>
                  </div>
                ))}
              </section>
            )}
          </>
        ))}
        <div style={{ height: 40 }} />
      </IonContent>
    </IonPage>
  );
}
