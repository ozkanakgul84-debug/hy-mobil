import { useState } from 'react';
import { IonButton, useIonRouter, useIonToast } from '@ionic/react';
import { odemeIslem, type OdemeOlay } from '../api/hy';

/** Bana düşen ödeme uyarıları (web hy-odeme-akis, sol alt): Tamam · Teslim tarihi · Geri al · Kartı aç. Onay gerekmez, Geri al geri döndürür. */
export default function OdemeUyarilari({ liste, onDegisti }: { liste: OdemeOlay[]; onDegisti: () => void }) {
  const [kapali, setKapali] = useState<Record<number, 1>>({});
  const [mesgul, setMesgul] = useState(0);
  const [toast] = useIonToast();
  const router = useIonRouter();
  const l = liste.filter((o) => !kapali[o.id]);
  if (!l.length) return null;

  const yap = async (o: OdemeOlay, is: 'tamam' | 'geri' | 'teslim', govde: Record<string, any> = {}, mesaj = '') => {
    setMesgul(o.id);
    try { await odemeIslem(o.id, is, govde); setKapali((x) => ({ ...x, [o.id]: 1 })); if (mesaj) toast({ message: mesaj, duration: 2000, color: 'success' }); if (is !== 'tamam') onDegisti(); }
    catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
    finally { setMesgul(0); }
  };
  const zaman = (z?: string) => { const m = /(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(z || ''); return m ? `${m[3]}.${m[2]} ${m[4]}:${m[5]}` : ''; };

  return (
    <div className="hy-odeme-liste">
      {l.map((o) => (
        <div key={o.id} className={'hy-odeme-u ' + o.tur}>
          <div className="bas">
            <b>{o.tur === 'on' ? '💰 Ön ödeme geldi' : o.tur === 'kalan' ? '💰 Kalan ödeme geldi' : '🧾 Dekont onay bekliyor'}</b>
            <span>#{o.kart_id} {o.musteri || ''}</span>
          </div>
          <div className="govde">
            {o.tur === 'on' ? (o.tasindi ? `Kart «${o.yeni}» sütununa taşındı.` : 'Ödeme cariye işlendi.')
              : o.tur === 'kalan' ? `Cariye işlendi · ${o.bakiye_var ? 'kalan bakiye var' : 'kalan bakiye yok'}.` : 'Muhasebe › Banka / Dekont kutusunda onay bekliyor.'}
            <small> {o.kaynak || ''} · {zaman(o.zaman)}</small>
          </div>
          <div className="dug">
            <IonButton size="small" disabled={mesgul === o.id} onClick={() => yap(o, 'tamam')}>Tamam</IonButton>
            {o.tur === 'on' && (
              <label className="hy-odeme-tarih">🚚 Teslim
                <input type="date" className="hy-saat" disabled={mesgul === o.id} onChange={(e) => { const p = e.target.value.split('-'); if (p.length === 3) yap(o, 'teslim', { tarih: `${p[2]}.${p[1]}.${p[0]}` }, 'Teslim tarihi kaydedildi.'); }} />
              </label>
            )}
            {o.tur === 'on' && o.tasindi && <IonButton size="small" fill="outline" disabled={mesgul === o.id} onClick={() => yap(o, 'geri', {}, 'Kart eski sütununa döndü.')}>↩ Geri al</IonButton>}
            <IonButton size="small" fill="clear" onClick={() => router.push(`/kartlar/${o.kart_id}`)}>Kartı aç</IonButton>
          </div>
        </div>
      ))}
    </div>
  );
}
