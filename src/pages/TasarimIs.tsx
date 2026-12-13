import { useEffect, useState } from 'react';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonModal, IonSelect, IonSelectOption, IonSpinner, IonTextarea, IonTitle, IonToolbar, useIonToast,
} from '@ionic/react';
import { akisKart, onayKart, tpIs, tpIslem, type TpIs } from '../api/pano';
import { kartDosyalari, type KartDosya } from '../api/kart';
import { ApiHatasi } from '../api/client';
import { usePanel } from '../panelKanca';

/** Tasarım İş Panosu kart penceresi (web hy-tasarim-pano 1.1-1.3): başlıkta "Tasarıma başla", gövdede iş detayı, satışın seçtiği ürünler,
 *  müşterinin gönderdiği dosyalar (Gelen), revizyonlar, not; altta Bilgi bekleniyor / Bilgi geldi ve Onaya gönder.
 *  İş sırası: sunucu sıra dışı "basla"ya 409 döner (sira alanı); burada nedeni ve "Sıradaki işi aç" gösterilir, acil iş için onay istenir. */
export default function TasarimIs({ isId, onKapat, onDegisti, onKartAc, onAyrinti }: {
  isId: number | null; onKapat: () => void; onDegisti: () => void; onKartAc: (kartId: number) => void; onAyrinti?: () => void;
}) {
  const [id, setId] = useState<number | null>(isId);
  const [r, setR] = useState<TpIs | null>(null);
  const [hata, setHata] = useState('');
  const [urunler, setUrunler] = useState<NonNullable<Awaited<ReturnType<typeof akisKart>>['urunler']>>([]);
  const [revler, setRevler] = useState<NonNullable<Awaited<ReturnType<typeof onayKart>>['onaylar']>>([]);
  const [gelen, setGelen] = useState<KartDosya[] | null>(null);
  const [not, setNot] = useState('');
  const [acilNeden, setAcilNeden] = useState('');
  const [bekForm, setBekForm] = useState(false);
  const [sebep, setSebep] = useState('musteri');
  const [bekNot, setBekNot] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [toast] = useIonToast();
  const panel = usePanel();

  useEffect(() => { setId(isId); }, [isId]);
  useEffect(() => {
    setR(null); setHata(''); setUrunler([]); setRevler([]); setGelen(null); setNot(''); setAcilNeden(''); setBekForm(false);
    if (!id) return;
    tpIs(id).then((x) => {
      setR(x);
      const kid = x.is.kart_id; if (!kid) return;
      akisKart(kid).then((a) => setUrunler(a.urunler || [])).catch(() => {});
      onayKart(kid).then((o) => setRevler(o.onaylar || [])).catch(() => {});
      kartDosyalari(kid).then((d) => setGelen((d.dosyalar || []).filter((f) => /^gelen$/i.test(f.alt_klasor || '')))).catch(() => setGelen([]));
    }).catch((e) => setHata(e.message));
  }, [id]);

  const islem = async (ad: string, govde: Record<string, any> = {}, mesaj = '') => {
    if (!id) return null;
    setMesgul(true);
    try {
      const y = await tpIslem(id, ad, govde);
      if (y?.is) setR(y);
      if (mesaj) toast({ message: mesaj, duration: 2200, color: 'success' });
      onDegisti();
      return y;
    } catch (e: any) {
      // 409: sıra dışı başlatma; yanıttaki sira nedeni ve sıradaki işi verir
      if (e instanceof ApiHatasi && e.durum === 409 && e.veri?.sira && r) setR({ ...r, sira: e.veri.sira });
      toast({ message: (e.durum === 409 ? '🔒 ' : '') + e.message, duration: 3500, color: e.durum === 409 ? 'warning' : 'danger' });
      return null;
    } finally { setMesgul(false); }
  };

  const i = r?.is; const k = r?.kart;
  const rol = i?.rol;
  const sirayaTakildi = !!r?.sira && !(r.onay?.durum === 'onaylandi' && r.onay?.isteyen === r.ben);
  const tasarimAc = () => { if (!i) return; panel.ac([`cagir:HYTasarimYap.ac:${JSON.stringify({ id: i.kart_id, musteri: k?.musteri || '' })}`]); };
  const basla = async () => {
    if (!i) return;
    if (sirayaTakildi) { toast({ message: '🔒 ' + r!.sira!.mesaj, duration: 3500, color: 'warning' }); return; }
    const y = await islem('basla', {}, rol === 'bitis' ? 'İş yeniden Çalışılıyor sütununa alındı.' : '🎨 Çalışılıyor sütununa alındı.');
    if (y && rol !== 'bitis') tasarimAc();
  };
  const anaDugme = !i?.kart_id || rol === 'onay' ? null : rol === 'calis' ? 'Tasarıma devam' : rol === 'bitis' ? 'Yeniden aç' : 'Tasarıma başla';

  return (
    <IonModal isOpen={!!isId} onDidDismiss={onKapat}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>🎨 {k?.musteri || i?.baslik || 'Tasarım talebi'}{i?.kart_id ? ' · TR-' + i.kart_id : ''}</IonTitle>
          <IonButtons slot="end"><IonButton onClick={onKapat}>Kapat</IonButton></IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding hy-tp">
        {!r && !hata && <div className="hy-bos"><IonSpinner /></div>}
        {hata && <div className="hy-bos">{hata}</div>}
        {r && i && (
          <>
            <div className="hy-cipler">
              <span className={'hy-cip rol-' + (rol || i.sutun_tur)}>{i.sutun_ad}</span>
              {i.tasarimci && <span className="hy-cip">👤 {i.tasarimci}</span>}
              {i.bekleme && <span className="hy-cip turuncu">⏳ {r.sebepler[i.bekleme.sebep] || 'Bilgi bekleniyor'}{i.bekleme.not ? ': ' + i.bekleme.not : ''}</span>}
            </div>
            {anaDugme && (rol === 'calis'
              ? <IonButton expand="block" disabled={mesgul} onClick={tasarimAc}>🎨 {anaDugme}</IonButton>
              : <IonButton expand="block" disabled={mesgul} onClick={basla}>🎨 {anaDugme}</IonButton>)}

            {r.onay?.durum === 'bekliyor' ? (
              <div className="hy-tp-sira">🔓 <b>{r.onay.isteyen}</b> sıra dışı acil tasarım için onay istedi ({r.onay.zaman}): {r.onay.neden}
                {r.yetkili ? (
                  <div className="hy-satir" style={{ gap: 6, marginTop: 6 }}>
                    <IonButton size="small" disabled={mesgul} onClick={() => islem('onay', { karar: 'evet' }, '✅ Onaylandı: isteyen tasarıma başlayabilir.')}>✅ Onayla</IonButton>
                    <IonButton size="small" fill="outline" disabled={mesgul} onClick={() => islem('onay', { karar: 'hayir' }, 'Talep reddedildi.')}>Reddet</IonButton>
                  </div>
                ) : <small><br />Yönetici ya da departman müdürünün onayı bekleniyor.</small>}
              </div>
            ) : r.sira ? (
              <div className="hy-tp-sira">🔒 {r.sira.mesaj}
                {!!r.sira.siradaki && r.sira.siradaki !== i.id && <IonButton size="small" fill="outline" onClick={() => setId(r.sira!.siradaki!)}>Sıradaki işi aç</IonButton>}
                <IonItem lines="none"><IonInput maxlength={300} placeholder="Acilse nedenini yazın (ör. müşteri bugün bekliyor)" value={acilNeden} onIonInput={(e) => setAcilNeden(String(e.detail.value || ''))} /></IonItem>
                <IonButton size="small" disabled={mesgul || !acilNeden.trim()} onClick={() => islem('onay_iste', { neden: acilNeden.trim() }, '🔓 Onay talebi yönetici / departman müdürüne gönderildi.')}>🔓 Onay iste</IonButton>
                {r.onay?.durum === 'reddedildi' && <small><br />Son talep reddedildi ({r.onay.onaylayan || ''}).</small>}
              </div>
            ) : null}

            <h4>İş detayı</h4>
            <div className="hy-tp-ozet">{k?.tanim || <span className="hy-soluk">Kartta detay yazılmamış.</span>}</div>
            {i.aciklama && <div className="hy-soluk">Not: {i.aciklama}</div>}

            {!!urunler.length && (<>
              <h4>Satışın seçtiği ürünler</h4>
              <table className="hy-tablo" style={{ width: '100%', margin: 0 }}>
                <thead><tr><th>Ürün</th><th>Ölçü</th><th>Adet</th></tr></thead>
                <tbody>{urunler.map((u, n) => <tr key={n}><td><b>{u.ad}</b>{u.not ? <small><br />{u.not}</small> : null}</td><td>{u.olcu || ''}</td><td>{u.adet || 1}</td></tr>)}</tbody>
              </table>
            </>)}

            {gelen && (<>
              <h4>Müşterinin gönderdiği dosyalar <small className="hy-soluk">(Gelen, {gelen.length})</small></h4>
              {!gelen.length && <div className="hy-soluk">Kartın Gelen klasöründe dosya yok.</div>}
              <div className="hy-tp-dosyalar">
                {gelen.slice(0, 24).map((d) => (
                  <a key={d.id} className="hy-tp-dosya" href={d.url || undefined} target="_blank" rel="noreferrer" onClick={(e) => { if (!d.url) { e.preventDefault(); toast({ message: 'Bu dosya yalnız ofisteki arşivde; müşteri kartından açın.', duration: 2500 }); } }}>
                    {(/^image\//.test(d.mime || '') || /\.(jpe?g|png|webp|gif)$/i.test(d.ad)) && d.url ? <img src={d.url} alt="" loading="lazy" /> : <span>{/\.pdf$/i.test(d.ad) ? '📄' : /\.(cdr|ai|eps|svg|dxf)$/i.test(d.ad) ? '📐' : '📎'}</span>}
                    <small>{d.ad}</small>
                  </a>
                ))}
              </div>
            </>)}

            {!!revler.length && (<>
              <h4>Revizyonlar</h4>
              {revler.map((o) => (
                <a key={o.rev} className="hy-mo-satir" href={o.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                  {o.kapak && <img src={o.kapak} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8 }} />}
                  <span className="m"><b>R{o.rev} · {o.durum_ad}</b><small>{o.cevap_tarih || o.gonderim || o.olusturma || ''}{o.cevap_not ? ' · 💬 ' + o.cevap_not : ''}</small></span>
                </a>
              ))}
            </>)}

            <h4>Not <small className="hy-soluk">(isteğe bağlı)</small></h4>
            <IonItem lines="full"><IonTextarea autoGrow rows={2} maxlength={500} placeholder="Tasarımla ilgili not" value={not} onIonInput={(e) => setNot(String(e.detail.value || ''))} /></IonItem>
            <IonButton size="small" fill="outline" disabled={mesgul || !not.trim()} onClick={async () => { if (await islem('not', { not: not.trim() }, 'Not eklendi.')) setNot(''); }}>Notu ekle</IonButton>
            {(r.notlar || []).map((n, j) => <div key={j} className="hy-tp-not"><small className="hy-soluk">{n.zaman} · {n.kim}</small> {n.not}</div>)}

            {bekForm && (
              <div className="hy-tp-sira">
                <b>Bilgi bekleniyor</b>
                <IonSelect interface="action-sheet" value={sebep} onIonChange={(e) => setSebep(String(e.detail.value))}>
                  {Object.keys(r.sebepler).map((x) => <IonSelectOption key={x} value={x}>{r.sebepler[x]}</IonSelectOption>)}
                </IonSelect>
                <IonItem lines="none"><IonInput maxlength={300} placeholder="Ne bekleniyor? Ör. logonun vektör hali" value={bekNot} onIonInput={(e) => setBekNot(String(e.detail.value || ''))} /></IonItem>
                <IonButton size="small" disabled={mesgul} onClick={async () => { if (await islem('bekliyor', { sebep, not: bekNot }, '⏳ Bilgi bekleniyor sütununa alındı; satışçıya bildirildi.')) setBekForm(false); }}>Beklemeye al</IonButton>
              </div>
            )}

            <div className="hy-tp-alt">
              {rol === 'bekle'
                ? <IonButton fill="outline" disabled={mesgul} onClick={() => islem('devam', {}, '▶ Çalışılıyor sütununa alındı.')}>▶ Bilgi geldi</IonButton>
                : rol !== 'bitis' && <IonButton fill="outline" disabled={mesgul} onClick={() => setBekForm(true)}>⏳ Bilgi bekleniyor</IonButton>}
              {!!i.kart_id && rol !== 'bitis' && <IonButton disabled={mesgul} onClick={() => panel.ac([`cagir:HYOnay.ac:${JSON.stringify({ id: i.kart_id, musteri: k?.musteri || '' })}`])}>📤 Onaya gönder</IonButton>}
            </div>
            <div className="hy-satir" style={{ gap: 6, justifyContent: 'center', marginTop: 4 }}>
              {!!i.kart_id && <IonButton size="small" fill="clear" onClick={() => onKartAc(i.kart_id)}>Müşteri kartı</IonButton>}
              {(r.yonetir || r.yonetici) && onAyrinti && <IonButton size="small" fill="clear" onClick={onAyrinti}>⋯ Ayrıntılı görünüm</IonButton>}
            </div>
          </>
        )}
      </IonContent>
    </IonModal>
  );
}
