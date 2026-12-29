import './stil.css';
import { aktifOturum, girisYap, oturumDusunce, oturumKaydet, oturumYukle, santral, sunucu, VARSAYILAN_SUNUCU } from './api';
import { Telefon } from './telefon';
import { masaustu, Yerel, yerel, yerelMi } from './yerel';
import { zilCal, zilSus } from './zil';

const kok = document.getElementById('kok')!;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const S = {
  sekme: 'tus' as 'tus' | 'aramalar' | 'ayar',
  ben: null as any,
  no: '',
  filtre: 'acik',
  cagrilar: null as any[] | null,
  ekip: [] as any[],
  kart: null as any,
  panel: '' as '' | 'tus' | 'aktar',
  not: '',
  bilgi: '',
  kodGerekli: '',
  giris: { kadi: '', sifre: '', adres: '' },
  izin: null as any,
};

const tel = new Telefon((olay) => {
  if (olay === 'gelen') {
    S.kart = null; S.panel = ''; S.not = ''; S.bilgi = '';
    yerel((y) => y.gelenArama({ ad: tel.ad, numara: tel.numara }));
    if (!yerelMi) { zilCal(); masaustu?.gelenArama(tel.ad || tel.numara); }
    kartGetir();
    // Bildirimde Aç / Reddet'e basıldıysa arama şimdi geldi.
    if (bekleyen && Date.now() - bekleyen.zaman < 30000) setTimeout(yerelEylem, 0, bekleyen.eylem);
    bekleyen = null;
  }
  if (tel.faz !== 'caliyor') zilSus();
  if (olay === 'bitti') {
    masaustu?.aramaBitti();
    yerel((y) => y.aramaBitti({ gorusme: true }));
    S.bilgi = tel.hata; S.kart = null; S.panel = '';
    yerel((y) => y.hoparlor({ acik: false })); hoparlorAcik = false;
    setTimeout(cagrilariGetir, 1500);
  }
  ciz();
}, document.getElementById('ses') as HTMLAudioElement);
let hoparlorAcik = false;

/* ───────── veri ───────── */
async function baglan() {
  try {
    const b = await santral('/ben');
    S.ben = b;
    // Telefon kendi cep dahilisini (telefon_cep) kullanır; Windows uygulaması bilgisayar dahilisinde kalır,
    // yoksa aynı kişinin telefonu ile bilgisayarı aynı hesaba bağlanıp birbirini düşürür.
    const sip = masaustu ? b.telefon : b.telefon_cep || b.telefon;
    if (!b.acik) S.bilgi = 'Santral bu kullanıcıya henüz açık değil.';
    else if (!sip) S.bilgi = b.dahili ? 'Santral bağlantı bilgisi henüz hazır değil.' : 'Size dahili tanımlanmamış.';
    else {
      tel.baslat(sip);
      yerel((y) => y.bekle({ metin: `Dahili ${b.dahili} · gelen aramalar bekleniyor` }));
      if (b.telefon_cep) cihazKaydet();
    }
  } catch (e: any) { S.bilgi = e.message; setTimeout(() => { if (aktifOturum() && !S.ben) baglan(); }, 15000); }
  ciz();
}

/** Uygulama kapalıyken çalması için bildirim anahtarını santrale yazar (her açılışta). */
let bildirimAnahtari = '';
let sonKayit = 0;
async function cihazKaydet() {
  if (!yerelMi) return;
  sonKayit = Date.now();
  try {
    bildirimAnahtari = (await Yerel.bildirimAnahtari()).anahtar;
    await santral('/cihaz', { anahtar: bildirimAnahtari, platform: 'android' });
  } catch (e) { console.warn(e); }
}

async function yokla() {
  if (!aktifOturum() || !S.ben?.acik) return;
  // Günlerce açık kalan telefon santralin listesinden düşmesin (anahtar değiştiyse de yazılır).
  if (S.ben.telefon_cep && Date.now() - sonKayit > 6 * 3600_000) cihazKaydet();
  try {
    const r = await santral('/ekran', { ...(masaustu ? {} : { cihaz: 'cep' }), bagli: tel.durum === 'bagli' ? 1 : 0, mesgul: tel.faz === 'gorusme' || tel.faz === 'araniyor' ? 1 : 0 });
    S.ekip = r.ekip || [];
  } catch { /* sonraki turda */ }
}

async function cagrilariGetir() {
  if (!aktifOturum() || !S.ben?.acik) return;
  try { S.cagrilar = (await santral(`/cagrilar?filtre=${S.filtre}`)).cagrilar; }
  catch (e: any) { S.bilgi = e.message; S.cagrilar = []; }
  if (S.sekme === 'aramalar' && tel.faz === 'bos') ciz();
}

async function kartGetir() {
  const n = tel.numara;
  if (n.replace(/\D/g, '').length < 7) return;
  try { const r = await santral(`/arayan?tel=${encodeURIComponent(n)}`); if (tel.numara === n) { S.kart = r.kart; ciz(); } } catch { /* kartsız */ }
}

const kartBaglantisi = (id: number) => `${sunucu()}/erp-paneli/?modul=crm&kart=${id}`;
const telYazi = () => ({ kapali: 'Santrale bağlı değil', baglaniyor: 'Bağlanıyor…', bagli: `Santrale bağlı, dahili ${S.ben?.dahili}`, koptu: 'Bağlantı koptu, yeniden deneniyor' }[tel.durum]);
const sure = () => { const s = Math.floor((Date.now() - tel.basladi) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

/* ───────── çizim ───────── */
const tuslar = (eylem: string) => `<div class="tuslar">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((t) => `<button type="button" data-y="${eylem}" data-v="${t}">${t}</button>`).join('')}</div>`;

function girisEkrani() {
  return `<form class="giris" id="giris"><h1>HY Santral</h1><p>Hesapla Yönet kullanıcınızla giriş yapın.</p>
    <label for="kadi">Kullanıcı adı</label><input id="kadi" autocomplete="username" autocapitalize="characters" required value="${esc(S.giris.kadi)}">
    <label for="sifre">Şifre</label><input id="sifre" type="password" autocomplete="current-password" required value="${esc(S.giris.sifre)}">
    ${S.kodGerekli ? `<p>${esc(S.kodGerekli)}</p><label for="kod">Doğrulama kodu</label><input id="kod" inputmode="numeric" autocomplete="one-time-code">` : ''}
    <details${S.giris.adres ? ' open' : ''}><summary>Sunucu adresi</summary><input id="adres" type="url" aria-label="Sunucu adresi" autocapitalize="none" placeholder="${VARSAYILAN_SUNUCU}" value="${esc(S.giris.adres)}"></details>
    <p class="hata" role="alert">${esc(S.bilgi)}</p><button class="ana">Giriş yap</button></form>`;
}

function aramaEkrani() {
  const baslik = tel.faz === 'caliyor' ? 'HY Santral, gelen arama' : tel.faz === 'araniyor' ? 'Aranıyor…' : tel.faz === 'aciliyor' ? 'Bağlanıyor…' : `Görüşme sürüyor · <span id="sure">${sure()}</span>`;
  const k = S.kart;
  const bas = `<div class="ust">${baslik}</div><h1>${esc(k?.musteri || tel.ad || tel.numara || 'Gizli numara')}</h1><div class="no">${esc(tel.numara)}</div>
    ${k || tel.konu ? `<div class="kart">${tel.konu ? `<div><span>Konu</span><b>${esc(tel.konu)}</b></div>` : ''}${k ? `<div><span>Kart</span><b>#${k.id} ${esc(k.asama)}</b></div>${k.is ? `<div><span>İş</span><b>${esc(k.is)}</b></div>` : ''}${k.son_gorusme ? `<div><span>Son görüşme</span><b>${esc(k.son_kim)} · ${esc(String(k.son_gorusme).slice(0, 16))}</b></div>` : ''}` : ''}</div>` : ''}`;
  if (tel.faz === 'caliyor') return `<section class="arama">${bas}<div class="bos"></div><div class="iki"><button type="button" class="kirmizi" data-y="bitir">Reddet</button><button type="button" class="yesil" data-y="ac">Aç</button></div></section>`;
  const ek = S.panel === 'tus' ? tuslar('dtmf') : S.panel === 'aktar'
    ? `<div class="ekip">${S.ekip.filter((e) => !e.ben).map((e) => `<button type="button" data-y="aktar" data-v="${esc(e.dahili)}">${esc(e.dahili)} · ${esc(e.ad)} <small>${esc(e.durum_adi)}</small></button>`).join('') || '<p>Aktarılacak başka dahili yok.</p>'}</div>` : '';
  const kartIsi = k
    ? `<div class="notsatir"><input id="not" aria-label="Görüşme notu" placeholder="Karta eklenecek not" value="${esc(S.not)}"><button type="button" data-y="not">Kaydet</button></div><a class="dugme" href="${kartBaglantisi(k.id)}" target="_blank" rel="noopener">Kartı aç</a>`
    : tel.numara.replace(/\D/g, '').length >= 10 ? '<button type="button" data-y="yeniKart">Kart oluştur</button>' : '';
  return `<section class="arama">${bas}<p class="bilgi" role="status">${esc(S.bilgi || tel.hata)}</p>${ek}<div class="bos"></div>${kartIsi}
    <div class="izgara">
      <button type="button" data-y="sessiz" aria-pressed="${tel.sessiz}">Sesi kapat</button>
      ${yerelMi ? `<button type="button" data-y="hoparlor" aria-pressed="${hoparlorAcik}">Hoparlör</button>` : ''}
      <button type="button" data-y="beklet" aria-pressed="${tel.beklemede}">Beklet</button>
      <button type="button" data-y="panel" data-v="aktar" aria-pressed="${S.panel === 'aktar'}">Aktar</button>
      <button type="button" data-y="panel" data-v="tus" aria-pressed="${S.panel === 'tus'}">Tuşlar</button>
    </div><button type="button" class="kirmizi" data-y="bitir">Kapat</button></section>`;
}

function liste() {
  const cips = [['acik', 'Geri dönülecekler'], ['tum', 'Tümü'], ['kacan', 'Kaçan']].map((f) => `<button type="button" data-y="filtre" data-v="${f[0]}" aria-pressed="${S.filtre === f[0]}">${f[1]}</button>`).join('');
  const satir = (c: any) => {
    const kacan = ['kacti', 'mesgul', 'mesai_disi'].includes(c.durum);
    const gizli = c.arayan === 'gizli';
    return `<li><div><b>${esc(c.musteri || c.arayan_goster)}</b><small class="${kacan && !c.geri_donuldu ? 'kacan' : ''}">${esc(c.durum_adi)} · ${esc(String(c.baslangic).slice(5, 16))}${c.sure ? ' · ' + esc(c.sure) : ''}</small>
      <span class="islem">${c.kart_id ? `<a href="${kartBaglantisi(c.kart_id)}" target="_blank" rel="noopener">Kart #${c.kart_id}</a>` : gizli ? '' : `<button type="button" data-y="cagriKart" data-v="${c.id}">Kart oluştur</button>`}
      ${kacan && !c.geri_donuldu ? `<button type="button" data-y="donuldu" data-v="${c.id}">Geri dönüldü</button>` : ''}</span></div>
      ${gizli ? '' : `<button type="button" class="ara" data-y="ara" data-v="${esc(c.arayan)}" aria-label="${esc(c.arayan_goster)} ara">Ara</button>`}</li>`;
  };
  return `<div class="cips">${cips}</div>${S.cagrilar === null ? '<p>Yükleniyor…</p>' : S.cagrilar.length ? `<ul class="liste">${S.cagrilar.map(satir).join('')}</ul>` : '<p>Kayıt yok.</p>'}<p class="not">Aradığınızda karşı taraf firmanın numarasını görür.</p>`;
}

function ayar() {
  const i = S.izin;
  const satir = (ad: string, ok: boolean, hangi: string) => `<li><div><b>${ad}</b><small class="${ok ? '' : 'kacan'}">${ok ? 'Açık' : 'Kapalı'}</small></div>${ok ? '' : `<button type="button" data-y="ayarAc" data-v="${hangi}">Aç</button>`}</li>`;
  return `<ul class="liste">${i ? satir('Mikrofon', i.mikrofon, 'uygulama') + satir('Bildirim', i.bildirim, 'uygulama') + satir('Kilit ekranında gösterme', i.tamEkran, 'tamEkran') + satir('Pil kısıtlaması kaldırıldı', i.pil, 'pil') : ''}</ul>
    <label for="durum">Durumum</label><select id="durum">${[['musait', 'Müsait'], ['molada', 'Molada'], ['mesgul', 'Meşgul']].map((d) => `<option value="${d[0]}"${S.ben?.durum === d[0] ? ' selected' : ''}>${d[1]}</option>`).join('')}</select>
    <p class="not">${esc(aktifOturum()?.sirketAdi)} · ${esc(aktifOturum()?.kullaniciAdi)}</p><button type="button" data-y="cikis">Çıkış yap</button>`;
}

function ciz() {
  const etkin = document.activeElement as HTMLInputElement | null;
  const odak = etkin?.id;
  document.body.dataset.ekran = !aktifOturum() ? 'giris' : tel.faz !== 'bos' ? 'arama' : 'ana';
  if (!aktifOturum()) kok.innerHTML = girisEkrani();
  else if (tel.faz !== 'bos') kok.innerHTML = aramaEkrani();
  else {
    const govde = S.sekme === 'tus'
      ? `<div class="cevir"><input id="no" type="tel" aria-label="Aranacak numara" placeholder="Numara veya dahili" value="${esc(S.no)}">${tuslar('rakam')}<div class="iki"><button type="button" data-y="sil">Sil</button><button type="button" class="yesil" data-y="araNo"${tel.durum === 'bagli' ? '' : ' disabled'}>Ara</button></div></div>`
      : S.sekme === 'aramalar' ? liste() : ayar();
    kok.innerHTML = `<header><div class="durum ${tel.durum}">${esc(telYazi())}</div></header><p class="bilgi" role="status">${esc(S.bilgi)}</p><div class="govde">${govde}</div>
      <nav>${[['tus', 'Tuşlar'], ['aramalar', 'Aramalar'], ['ayar', 'Ayarlar']].map((s) => `<button type="button" data-y="sekme" data-v="${s[0]}" aria-current="${S.sekme === s[0]}">${s[1]}</button>`).join('')}</nav>`;
  }
  if (odak) document.getElementById(odak)?.focus();
}

/* ───────── olaylar ───────── */
kok.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'no') S.no = t.value;
  if (t.id === 'not') S.not = t.value;
  if (t.id === 'kadi') S.giris.kadi = t.value;
  if (t.id === 'sifre') S.giris.sifre = t.value;
  if (t.id === 'adres') S.giris.adres = t.value;
});
kok.addEventListener('change', (e) => {
  const t = e.target as HTMLSelectElement;
  if (t.id === 'durum') santral('/durum', { durum: t.value }).then(() => { S.ben.durum = t.value; }).catch((x) => { S.bilgi = x.message; ciz(); });
});
kok.addEventListener('submit', async (e) => {
  e.preventDefault();
  S.bilgi = '';
  try {
    const r = await girisYap(S.giris.kadi, S.giris.sifre, (document.getElementById('kod') as HTMLInputElement | null)?.value || '', S.giris.adres);
    if (r.kodGerekli) S.kodGerekli = r.kodGerekli;
    else { S.kodGerekli = ''; S.giris.sifre = ''; await izinler(); baglan(); }
  } catch (x: any) { S.bilgi = x.message; }
  ciz();
});

kok.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-y]');
  if (!b) return;
  const y = b.dataset.y!, v = b.dataset.v || '';
  const hata = (x: any) => { S.bilgi = x.message; ciz(); };
  S.bilgi = '';
  if (y === 'sekme') { S.sekme = v as any; if (v === 'aramalar') cagrilariGetir(); if (v === 'ayar') await izinOku(); }
  else if (y === 'rakam') S.no += v;
  else if (y === 'sil') S.no = S.no.slice(0, -1);
  else if (y === 'araNo') { tel.ara(S.no); if (tel.faz === 'araniyor') { S.kart = null; kartGetir(); } }
  else if (y === 'ara') { tel.ara(v); if (tel.faz === 'araniyor') { S.kart = null; kartGetir(); } else S.bilgi = 'Telefon bağlı değil, arama yapılamıyor.'; }
  else if (y === 'ac') { yerel((n) => n.aramaBitti({ gorusme: false })); tel.cevapla(); }
  else if (y === 'bitir') tel.bitir();
  else if (y === 'sessiz') tel.sessizDegistir();
  else if (y === 'beklet') tel.beklet();
  else if (y === 'hoparlor') { hoparlorAcik = !hoparlorAcik; yerel((n) => n.hoparlor({ acik: hoparlorAcik })); }
  else if (y === 'panel') { S.panel = S.panel === v ? '' : (v as any); if (v === 'aktar') await yokla(); }
  else if (y === 'dtmf') tel.tus(v);
  else if (y === 'aktar') { tel.aktar(v); S.bilgi = 'Aktarılıyor…'; S.panel = ''; }
  else if (y === 'not') { if (S.not.trim()) santral('/not', { kart_id: S.kart.id, metin: S.not }).then(() => { S.not = ''; S.bilgi = 'Not karta eklendi.'; ciz(); }).catch(hata); }
  else if (y === 'yeniKart') santral('/kart-ac-tel', { tel: tel.numara }).then(kartGetir).catch(hata);
  else if (y === 'filtre') { S.filtre = v; S.cagrilar = null; cagrilariGetir(); }
  else if (y === 'donuldu') santral(`/cagrilar/${v}/geri-donuldu`, {}).then(cagrilariGetir).catch(hata);
  else if (y === 'cagriKart') santral(`/cagrilar/${v}/kart-ac`, {}).then(cagrilariGetir).catch(hata);
  else if (y === 'ayarAc') await yerel((n) => n.ayarAc({ hangi: v as any }));
  else if (y === 'cikis') { if (bildirimAnahtari) await santral('/cihaz-sil', { anahtar: bildirimAnahtari }).catch(() => {}); bildirimAnahtari = ''; tel.kapat(); yerel((n) => n.birak()); S.ben = null; S.cagrilar = null; S.ekip = []; S.kart = null; S.no = ''; await oturumKaydet(null); }
  ciz();
});

async function izinOku() { if (yerelMi) S.izin = await Yerel.izinDurumu().catch(() => null); }
async function izinler() { if (yerelMi) S.izin = await Yerel.izinIste().catch(() => null); }

let bekleyen: { eylem: string; zaman: number } | null = null;
function yerelEylem(eylem: string) {
  if (eylem === 'goster') return;
  if (tel.faz === 'bos') { bekleyen = { eylem, zaman: Date.now() }; return; }
  if (eylem === 'ac') { yerel((n) => n.aramaBitti({ gorusme: false })); tel.cevapla(); }
  if (eylem === 'reddet') tel.bitir();
}

oturumDusunce(() => { tel.kapat(); yerel((n) => n.birak()); S.ben = null; S.cagrilar = null; S.ekip = []; S.kart = null; ciz(); });
setInterval(() => { const s = document.getElementById('sure'); if (s) s.textContent = sure(); }, 1000);
setInterval(yokla, 8000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !aktifOturum()) return;
  if (S.sekme === 'ayar') izinOku().then(ciz);
  if (S.sekme === 'aramalar') cagrilariGetir();
});

(async () => {
  await oturumYukle();
  if (yerelMi) Yerel.addListener('eylem', (e) => yerelEylem(e.eylem));
  ciz();
  if (aktifOturum()) { await izinler(); await baglan(); }
})();
