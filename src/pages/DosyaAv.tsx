import { useEffect, useState } from 'react';
import { IonIcon } from '@ionic/react';
import { documentOutline, imageOutline, linkOutline } from 'ionicons/icons';
import { resimMi, type KartDosya } from '../api/kart';
import { pdfKucuk, uzanti } from '../api/dosyaKucuk';

/** Dosya kutucuğu görseli: resimse kendisi, PDF/AI ise ilk sayfa (web ile aynı), değilse uzantı rozeti. */
export function DosyaAv({ d, buyuk }: { d: KartDosya; buyuk?: boolean }) {
  const [pdf, setPdf] = useState('');
  const [bozuk, setBozuk] = useState(false);
  useEffect(() => {
    let iptal = false;
    setPdf(''); setBozuk(false);
    pdfKucuk(d)?.then((u) => { if (!iptal) setPdf(u); }).catch(() => {});
    return () => { iptal = true; };
  }, [d.id, d.url]);
  const resim = resimMi(d.ad) && d.url && !d.uzak && !bozuk ? d.url : pdf;
  const url = /\.url$/i.test(d.ad);
  const cls = 'av hy-dosya-av' + (buyuk ? ' buyuk' : '');
  if (resim) return <span className={cls + ' resim'}><img src={resim} alt="" loading="lazy" onError={() => setBozuk(true)} />{pdf && <i>{uzanti(d.ad)}</i>}</span>;
  return (
    <span className={cls} style={{ background: url ? '#0ea5e9' : resimMi(d.ad) ? '#16a34a' : '#2563eb' }}>
      <IonIcon icon={url ? linkOutline : resimMi(d.ad) ? imageOutline : documentOutline} />
      {buyuk && <i>{uzanti(d.ad)}</i>}
    </span>
  );
}
