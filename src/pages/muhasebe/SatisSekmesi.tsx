import { useEffect, useMemo, useState } from 'react';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonNote } from '@ionic/react';
import { closeOutline } from 'ionicons/icons';
import { cariEkstre, para, tarihTR, type Cari } from '../../api/muhasebe';
import { usePanel } from '../../panelKanca';

const BEL: Record<string, string> = { satis: 'Satış faturası', alis: 'Alış faturası', satis_iade: 'Satış iadesi', alis_iade: 'Alış iadesi' };
const TUR: Record<string, string> = { tahsilat: 'Tahsilat', odeme: 'Ödeme', gelir: 'Gelir', gider: 'Gider', perakende: 'Perakende satış' };
const bakiyeYaz = (b?: number) => (b && b > 0.004 ? para(b) + ' (A)' : b && b < -0.004 ? para(-b) + ' (B)' : '0,00 ₺');

/**
 * Muhasebe › Satış (web hy-mu-satis 09.12): kayıtlı müşteri seç / yeni cari / perakende; seçilen müşteriyle
 * satış faturası (uygulamada), proforma, teklif, tahsilat (panelde, web formlarıyla). Telefon numarası bu ekranda gösterilmez.
 */
export default function SatisSekmesi({ cariler, ara, yetki, onYeniCari, onFatura }: {
  cariler: Cari[]; ara: string; yetki: Record<string, boolean>; onYeniCari: (unvan: string) => void; onFatura: (cariId: number) => void;
}) {
  const panel = usePanel();
  const [secili, setSecili] = useState<Cari | null>(null);
  const [son, setSon] = useState<{ bakiye?: number; hareketler: any[] } | null>(null);
  const musteriler = useMemo(() => cariler.filter((c) => c.tip === 'musteri' && c.aktif !== 0 && (c.aktif as any) !== '0' && (c.aktif as any) !== false), [cariler]);
  const q = ara.toLocaleLowerCase('tr');
  const liste = useMemo(() => musteriler.filter((c) => !q || `${c.unvan} ${c.yetkili || ''} ${c.vergi_no || ''}`.toLocaleLowerCase('tr').includes(q)).slice(0, 60), [musteriler, q]);
  useEffect(() => {
    setSon(null);
    if (!secili) return;
    cariEkstre(secili.id).then((e) => setSon({ bakiye: e?.bakiye, hareketler: (e?.hareketler || []).slice(-5).reverse() })).catch(() => setSon({ hareketler: [] }));
  }, [secili?.id]); // eslint-disable-line
  const izin = (k: string) => yetki[k] !== false;
  const panelde = (fn: string, args: any[]) => panel.ac(['#btnmuhasebe', `cagir:HYMuhasebe.${fn}:${JSON.stringify({ __args: args })}`]);

  return (
    <div className="hy-satis">
      <div className="hy-satis-mod">
        <button className={!secili ? 'on' : ''} onClick={() => setSecili(null)}><b>👤 Kayıtlı müşteri</b><span>Listeden seçin</span></button>
        <button onClick={() => onYeniCari(ara)}><b>➕ Yeni cari</b><span>Müşteriyi kaydedip seçin</span></button>
        <button onClick={() => panel.ac(['#btnmuhasebe', '#btnperakende'])}><b>🧾 Perakende</b><span>Carisiz satış (panelde)</span></button>
      </div>

      {secili && (
        <div className="hy-kutu hy-satis-secili">
          <div className="hy-satir" style={{ justifyContent: 'space-between' }}>
            <div><b>Seçili: {secili.unvan}</b><div className="hy-soluk" style={{ fontSize: 12 }}>Bakiye: {bakiyeYaz(son?.bakiye ?? secili.bakiye)}</div></div>
            <IonButton fill="clear" size="small" onClick={() => setSecili(null)} aria-label="Seçimi kaldır"><IonIcon icon={closeOutline} /></IonButton>
          </div>
          <div className="hy-satis-dug">
            {izin('fatura') && <IonButton size="small" onClick={() => onFatura(secili.id)}>Satış faturası</IonButton>}
            {izin('teklif') && <IonButton size="small" fill="outline" onClick={() => panelde('formForm', [{ tip: 'proforma', cari_id: secili.id }])}>Proforma</IonButton>}
            {izin('teklif') && <IonButton size="small" fill="outline" onClick={() => panelde('formForm', [{ tip: 'teklif', cari_id: secili.id }])}>Teklif</IonButton>}
            {izin('tahsilat') && <IonButton size="small" fill="outline" onClick={() => panelde('hareketForm', ['tahsilat', { cari_id: secili.id }])}>Tahsilat al</IonButton>}
          </div>
          <div className="hy-soluk" style={{ fontSize: 12, margin: '8px 0 4px' }}>Son hareketler</div>
          {!son && <div className="hy-soluk" style={{ fontSize: 12 }}>Yükleniyor…</div>}
          {son && !son.hareketler.length && <div className="hy-soluk" style={{ fontSize: 12 }}>Bu müşteriyle henüz hareket yok.</div>}
          {son?.hareketler.map((r, i) => (
            <div key={i} className="hy-satis-har">
              <span>{tarihTR(r.tarih)}</span>
              <span className="m">{r.tur === 'fatura' ? (BEL[r.belge_tip] || 'Fatura') : (TUR[r.tur] || r.tur)}{r.aciklama || r.belge_ref ? ' · ' + (r.aciklama || r.belge_ref) : ''}</span>
              <b>{r.borc ? para(r.borc) : r.alacak ? '−' + para(r.alacak) : ''}</b>
            </div>
          ))}
        </div>
      )}

      <IonList>
        {liste.map((c) => (
          <IonItem key={c.id} button onClick={() => setSecili(c)} color={secili?.id === c.id ? 'light' : undefined}>
            <IonLabel><h3>{c.unvan}</h3><p>{[c.grup, c.vergi_no].filter(Boolean).join(' · ')}</p></IonLabel>
            <IonNote slot="end" color={c.bakiye && c.bakiye > 0.004 ? 'success' : c.bakiye && c.bakiye < -0.004 ? 'danger' : 'medium'}>{bakiyeYaz(c.bakiye)}</IonNote>
          </IonItem>
        ))}
        {!liste.length && (
          <div className="hy-bos">Müşteri bulunamadı.{ara && <><br /><IonButton size="small" onClick={() => onYeniCari(ara)}>“{ara}” yeni cari olarak ekle</IonButton></>}</div>
        )}
      </IonList>
    </div>
  );
}
