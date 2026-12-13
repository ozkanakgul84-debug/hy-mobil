import { useEffect, useRef, useState } from 'react';
import { IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonList, IonListHeader, IonModal, IonSelect, IonSelectOption, IonTextarea, IonTitle, IonToolbar, useIonToast } from '@ionic/react';
import { CARI_TIPLERI, cariKaydet, tcOk, vknOk, vknSorgula, type Cari, type VknSonuc } from '../../api/muhasebe';
import { cariKategoriKaydet, MUSTERI_KATEGORILERI, tiptenKategori, type MusteriKategori } from '../../api/hy';

const KAT_TIP: Record<MusteriKategori, string> = { fason: 'fason', ajans: 'ajans', mimar: 'mimar', son: 'kapi' };

const BOS: Partial<Cari> = { tip: 'musteri', unvan: '', musteri_tipi: '', efatura_tipi: '', yetkili: '', telefon: '', whatsapp: '', email: '', vergi_no: '', vergi_dairesi: '', il: '', ilce: '', adres: '', iban: '', notlar: '' };

/** Cari ekleme / düzenleme. Fatura için vergi no, adres, il/ilçe gerekir. */
export default function CariFormu({ acik, cari, varsayilanTip = 'musteri', varsayilanUnvan = '', onKapat, onKaydedildi }: {
  acik: boolean; cari?: Cari | null; varsayilanTip?: string; varsayilanUnvan?: string; onKapat: () => void; onKaydedildi: (c: Cari) => void;
}) {
  const [v, setV] = useState<Partial<Cari>>(BOS);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [toast] = useIonToast();
  const d = (k: keyof Cari) => (e: any) => setV((o) => ({ ...o, [k]: e.detail.value ?? '' }));

  /* Vergi no: anlık doğrulama, "Getir" (GİB/entegratör), aynı vergi no uyarısı (web hy-mu-vkn) */
  const ilkVn = useRef('');
  const sonVn = useRef('');
  const [vkn, setVkn] = useState<{ durum: 'bos' | 'kisa' | 'hata' | 'yukleniyor' | 'tamam' | 'sunucuHata'; mesaj?: string; sonuc?: VknSonuc; oneri?: [keyof Cari, string][] }>({ durum: 'bos' });
  const vnTemiz = String(v.vergi_no || '').replace(/\D/g, '');
  const yerelDurum = (x: string) => !x ? 'bos' : x.length < 10 ? 'kisa' : (x.length === 10 ? vknOk(x) : tcOk(x)) ? 'ok' : 'hata';
  async function vknGetir(elle: boolean) {
    const x = vnTemiz;
    const y = yerelDurum(x);
    if (y !== 'ok') return;
    if (!elle && x === sonVn.current) return;
    sonVn.current = x;
    setVkn({ durum: 'yukleniyor' });
    try {
      const r = await vknSorgula(x);
      if (!r.gecerli) { setVkn({ durum: 'hata', mesaj: r.mesaj || 'Numara geçersiz.' }); return; }
      const oneri: [keyof Cari, string][] = [];
      if (r.bilgi) {
        const b = r.bilgi;
        setV((o) => {
          const n: any = { ...o };
          (['unvan', 'vergi_dairesi', 'adres', 'il', 'ilce'] as (keyof Cari)[]).forEach((k) => {
            const deger = (b as any)[k]; if (!deger) return;
            const mevcut = String(o[k] ?? '').trim();
            if (!mevcut) n[k] = deger;
            else if (mevcut.toLocaleUpperCase('tr') !== String(deger).trim().toLocaleUpperCase('tr')) oneri.push([k, deger]);
          });
          if (typeof b.efatura === 'boolean') n.efatura_tipi = b.efatura ? 'efatura' : 'earsiv';
          return n;
        });
      }
      setVkn({ durum: 'tamam', sonuc: r, oneri });
    } catch (e: any) { setVkn({ durum: 'sunucuHata', mesaj: e.message }); }
  }
  useEffect(() => {
    const y = yerelDurum(vnTemiz);
    if (y !== 'ok') { setVkn({ durum: y === 'hata' ? 'hata' : y === 'kisa' ? 'kisa' : 'bos', mesaj: y === 'hata' ? (vnTemiz.length === 10 ? 'Vergi numarası geçersiz, rakamları kontrol edin.' : 'TC kimlik numarası geçersiz.') : undefined }); return; }
    if (vnTemiz === ilkVn.current) { setVkn({ durum: 'bos' }); return; }
    const t = setTimeout(() => vknGetir(false), 500);
    return () => clearTimeout(t);
  }, [vnTemiz]);
  const ALAN_AD: Record<string, string> = { unvan: 'Ünvan', vergi_dairesi: 'Vergi dairesi', adres: 'Adres', il: 'İl', ilce: 'İlçe' };

  const kaydet = async () => {
    if (!String(v.unvan || '').trim()) { toast({ message: 'Ünvan / ad soyad gerekli.', duration: 2200, color: 'warning' }); return; }
    const vn = String(v.vergi_no || '').replace(/\D/g, '');
    if (vn && vn.length !== 10 && vn.length !== 11) { toast({ message: 'Vergi no 10, TC kimlik no 11 hane olmalı.', duration: 2500, color: 'warning' }); return; }
    setKaydediliyor(true);
    try {
      const govde: any = { ...v, vergi_no: vn };
      if (cari?.id) govde.id = cari.id;
      if (cari?.crm_kart_id) govde.crm_kart_id = cari.crm_kart_id;
      const yeniKat = tiptenKategori(v.musteri_tipi);
      const eskiKat = tiptenKategori(cari?.musteri_tipi);
      if (cari?.id) govde.musteri_tipi = cari.musteri_tipi || ''; // mevcut caride kategori ayrı uçtan değişir (web ile aynı)
      const r = await cariKaydet(govde);
      const id = (r as any)?.id || cari?.id;
      if (cari?.id && yeniKat && yeniKat !== eskiKat) { await cariKategoriKaydet(cari.id, yeniKat); govde.musteri_tipi = v.musteri_tipi; }
      if (!cari?.id && id && yeniKat) { try { await cariKategoriKaydet(id, yeniKat); } catch { /* musteri_tipi zaten gönderildi */ } }
      toast({ message: 'Cari kaydedildi', duration: 1600, color: 'success' });
      onKaydedildi({ ...(govde as Cari), id: (r as any)?.id || cari?.id });
    } catch (e: any) { toast({ message: e.message, duration: 3000, color: 'danger' }); }
    finally { setKaydediliyor(false); }
  };

  const alan = (k: keyof Cari, etiket: string, ek: Record<string, any> = {}) => (
    <IonItem><IonInput label={etiket} labelPlacement="stacked" value={String(v[k] ?? '')} onIonInput={d(k)} {...ek} /></IonItem>
  );

  return (
    <IonModal isOpen={acik} onWillPresent={() => { const ilk = cari ? { ...BOS, ...cari } : { ...BOS, tip: varsayilanTip, unvan: varsayilanUnvan }; ilkVn.current = String(ilk.vergi_no || '').replace(/\D/g, ''); sonVn.current = ''; setV(ilk); }} onDidDismiss={onKapat}>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonButton onClick={onKapat}>Vazgeç</IonButton></IonButtons>
          <IonTitle>{cari ? 'Cari düzenle' : 'Yeni cari'}</IonTitle>
          <IonButtons slot="end"><IonButton strong onClick={kaydet} disabled={kaydediliyor}>Kaydet</IonButton></IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList inset>
          {alan('unvan', 'Ünvan / ad soyad *', { autocapitalize: 'words' })}
          <IonItem>
            <IonSelect label="Tür" labelPlacement="stacked" value={v.tip} onIonChange={d('tip')} interface="action-sheet">
              {Object.entries(CARI_TIPLERI).map(([k, ad]) => <IonSelectOption key={k} value={k}>{ad}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          {v.tip === 'musteri' && (
            <>
              <IonItem>
                <IonSelect label="Müşteri kategorisi" labelPlacement="stacked" value={tiptenKategori(v.musteri_tipi)} onIonChange={(e) => setV((x: any) => ({ ...x, musteri_tipi: e.detail.value ? KAT_TIP[e.detail.value as MusteriKategori] : '' }))} interface="action-sheet">
                  <IonSelectOption value="">—</IonSelectOption>
                  {MUSTERI_KATEGORILERI.map(([k, ad]) => <IonSelectOption key={k} value={k}>{ad}</IonSelectOption>)}
                </IonSelect>
              </IonItem>
              <IonItem>
                <IonSelect label="Fatura türü" labelPlacement="stacked" value={v.efatura_tipi || ''} onIonChange={d('efatura_tipi')} interface="action-sheet">
                  <IonSelectOption value="">Bilinmiyor</IonSelectOption>
                  <IonSelectOption value="earsiv">e-Arşiv (çoğu müşteri)</IonSelectOption>
                  <IonSelectOption value="efatura">e-Fatura mükellefi</IonSelectOption>
                </IonSelect>
              </IonItem>
            </>
          )}
        </IonList>
        <IonList inset>
          <IonListHeader>İletişim</IonListHeader>
          {alan('yetkili', 'Yetkili kişi')}
          {alan('telefon', 'Telefon', { type: 'tel', inputmode: 'tel' })}
          {alan('whatsapp', 'WhatsApp', { type: 'tel', inputmode: 'tel' })}
          {alan('email', 'E-posta', { type: 'email', inputmode: 'email' })}
        </IonList>
        <IonList inset>
          <IonListHeader>Fatura bilgileri</IonListHeader>
          <IonItem>
            <IonInput label="Vergi / TC kimlik no" labelPlacement="stacked" value={String(v.vergi_no ?? '')} onIonInput={d('vergi_no')} inputmode="numeric" maxlength={11}
              className={vkn.durum === 'hata' ? 'hvk-hata' : yerelDurum(vnTemiz) === 'ok' ? 'hvk-tamam' : ''} />
            <IonButton slot="end" size="small" fill="outline" disabled={yerelDurum(vnTemiz) !== 'ok' || vkn.durum === 'yukleniyor'} onClick={() => vknGetir(true)}>🔎 Getir</IonButton>
          </IonItem>
          {vkn.durum !== 'bos' && (
            <div className="hvk-dur">
              {vkn.durum === 'kisa' && <span className="soluk">Vergi no 10, TC kimlik no 11 hane.</span>}
              {(vkn.durum === 'hata' || vkn.durum === 'sunucuHata') && <span className="kirmizi">✕ {vkn.mesaj}</span>}
              {vkn.durum === 'yukleniyor' && <span className="soluk">Sorgulanıyor…</span>}
              {vkn.durum === 'tamam' && vkn.sonuc && (() => {
                const r = vkn.sonuc; const kayit = vnTemiz !== ilkVn.current ? (r.kayitli || []).filter((k) => k.id !== cari?.id) : [];
                return (
                  <>
                    {kayit.length > 0 && <span className="uyari">⚠ Bu numarayla kayıtlı cari var: {kayit.map((k) => k.unvan + (String(k.aktif) === '1' ? '' : ' (pasif)')).join(', ')}. Aynı firmayı ikinci kez eklemeyin.</span>}
                    {r.bilgi ? (
                      <span className="yesil">✓ {r.kaynak === 'gib' ? 'GİB kaydından' : 'Entegratörden'} getirildi: {r.bilgi.unvan}{r.bilgi.vergi_dairesi ? ' · ' + r.bilgi.vergi_dairesi + ' V.D.' : ''}{typeof r.bilgi.efatura === 'boolean' ? ' · ' + (r.bilgi.efatura ? 'e-Fatura mükellefi' : 'e-Arşiv') : ''}</span>
                    ) : <span className="yesil">✓ Numara geçerli ({r.tur === 'vkn' ? 'vergi no' : 'TC kimlik no'}).{r.mesaj ? ' ' + r.mesaj : ''}</span>}
                    {(vkn.oneri || []).map(([k, deger]) => (
                      <button key={k} className="oneri" onClick={() => { setV((o) => ({ ...o, [k]: deger })); setVkn((x) => ({ ...x, oneri: (x.oneri || []).filter((o) => o[0] !== k) })); }}>{ALAN_AD[k] || k} kayıtta farklı: <b>{deger}</b> — kullan</button>
                    ))}
                    {r.adres_yok && !String(v.adres || '').trim() && <span className="soluk">Adres GİB'den gelmez. Bilmiyorsanız kaydettikten sonra müşteriden isteyin.</span>}
                  </>
                );
              })()}
            </div>
          )}
          {alan('vergi_dairesi', 'Vergi dairesi')}
          {alan('il', 'İl')}
          {alan('ilce', 'İlçe')}
          <IonItem><IonTextarea label="Adres" labelPlacement="stacked" autoGrow rows={2} value={String(v.adres ?? '')} onIonInput={d('adres')} /></IonItem>
          {alan('iban', 'IBAN')}
          <IonItem><IonTextarea label="Notlar" labelPlacement="stacked" autoGrow rows={2} value={String(v.notlar ?? '')} onIonInput={d('notlar')} /></IonItem>
        </IonList>
        <div style={{ height: 24 }} />
      </IonContent>
    </IonModal>
  );
}
