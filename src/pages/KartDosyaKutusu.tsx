import { useEffect, useMemo, useState } from 'react';
import { IonIcon, IonSpinner } from '@ionic/react';
import { chevronDownOutline, chevronUpOutline, folderOpenOutline } from 'ionicons/icons';
import { kartDosyalari, type KartDosya } from '../api/kart';
import { formSayfa, type FormSayfaDosya } from '../api/hy';
import { tarihYaz } from '../api/dosyaKucuk';
import { DosyaAv } from './DosyaAv';
import { DosyaOnizle } from './DosyaOnizle';
import OfisDuzenle from './OfisDuzenle';

/**
 * Web 08.12: kartta Dosyalar, WhatsApp/E-posta gibi kalıcı pencere. Kart her açıldığında AÇIK gelir,
 * başlığa dokununca dar şerit olur (sonraki karta taşınmaz), ⛶ tam ekran (Dosyalar sayfası).
 */
export default function KartDosyaKutusu({ kartId, onTam }: { kartId: number; onTam: () => void }) {
  const [acik, setAcik] = useState(true);
  const [veri, setVeri] = useState<{ alt_klasorler: string[]; dosyalar: KartDosya[] } | null>(null);
  const [alt, setAlt] = useState('hepsi');
  const [sayfa, setSayfa] = useState<Record<string, FormSayfaDosya>>({});
  const [onizle, setOnizle] = useState<number | null>(null);
  const [duzenlenen, setDuzenlenen] = useState<KartDosya | null>(null);
  const yenile = () => kartDosyalari(kartId).then(setVeri).catch(() => {});
  useEffect(() => {
    setAcik(true); setAlt('hepsi'); setVeri(null);
    kartDosyalari(kartId).then(setVeri).catch(() => setVeri({ alt_klasorler: [], dosyalar: [] }));
    formSayfa(kartId).then((l) => setSayfa(Object.fromEntries(l.map((x) => [x.ad, x]))));
  }, [kartId]);
  const tum = veri?.dosyalar || [];
  const liste = useMemo(() => tum.filter((d) => alt === 'hepsi' || d.alt_klasor === alt), [tum, alt]);
  const sayi = (a: string) => tum.filter((d) => d.alt_klasor === a).length;
  const ac = (d: KartDosya) => {
    const f = sayfa[d.ad];
    if (f && (f.tip === 'link' || /\.url$/i.test(d.ad))) window.open(f.link, '_blank'); else setOnizle(liste.indexOf(d));
  };
  return (
    <div className={'hy-dk' + (acik ? '' : ' serit')}>
      <div className="hy-dk-bas" onClick={() => setAcik(!acik)}>
        <IonIcon icon={folderOpenOutline} />
        <b>Dosyalar</b>
        <span className="hy-soluk">{veri ? tum.length + ' dosya' : ''}</span>
        <span style={{ flex: 1 }} />
        <button aria-label="Tam ekran" onClick={(e) => { e.stopPropagation(); onTam(); }}>⛶</button>
        <IonIcon icon={acik ? chevronUpOutline : chevronDownOutline} />
      </div>
      {acik && (
        <div className="hy-dk-govde">
          {!veri && <div className="hy-bos" style={{ padding: 12 }}><IonSpinner /></div>}
          {veri && (
            <div className="hy-dk-alt">
              <button className={alt === 'hepsi' ? 'secili' : ''} onClick={() => setAlt('hepsi')}>Tümü ({tum.length})</button>
              {veri.alt_klasorler.map((a) => <button key={a} className={alt === a ? 'secili' : ''} onClick={() => setAlt(a)}>{a} ({sayi(a)})</button>)}
            </div>
          )}
          {veri && !liste.length && <p className="hy-soluk" style={{ margin: '8px 4px', fontSize: 13 }}>Bu klasörde dosya yok. Eklemek için ⛶</p>}
          {!!liste.length && (
            <div className="hy-dk-izgara">
              {liste.slice(0, 24).map((d) => (
                <button key={d.id} className="hy-dk-karo" onClick={() => ac(d)}>
                  <DosyaAv d={d} buyuk />
                  <b>{d.ad}</b>
                  <small>{tarihYaz(d.tarih)}</small>
                  {sayfa[d.ad] && <span className="hy-wfs-git" role="link" onClick={(e) => { e.stopPropagation(); window.open(sayfa[d.ad].link, '_blank'); }}>🔗 Sayfayı aç</span>}
                </button>
              ))}
              {liste.length > 24 && <button className="hy-dk-karo daha" onClick={onTam}>+{liste.length - 24}<small>Tümünü gör</small></button>}
            </div>
          )}
        </div>
      )}
      <DosyaOnizle liste={liste} sira={onizle} onKapat={() => setOnizle(null)} onDuzenle={(d) => { setOnizle(null); setDuzenlenen(d); }} />
      <OfisDuzenle kartId={kartId} dosya={duzenlenen} onKapat={() => setDuzenlenen(null)} onKaydedildi={() => setTimeout(yenile, 800)} />
    </div>
  );
}
