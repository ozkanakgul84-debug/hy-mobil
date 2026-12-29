import JsSIP from 'jssip';

export interface SipBilgi { wss: string; alan: string; kullanici: string; sifre: string }
export type Faz = 'bos' | 'caliyor' | 'araniyor' | 'aciliyor' | 'gorusme';

const coz = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Tarayıcı ekranındaki (ekran.js) JsSIP kurgusunun aynısı. */
export class Telefon {
  durum: 'kapali' | 'baglaniyor' | 'bagli' | 'koptu' = 'kapali';
  faz: Faz = 'bos';
  numara = '';
  ad = '';
  konu = ''; // karşılama menüsünde seçilen konu (X-HY-Konu)
  sessiz = false;
  beklemede = false;
  basladi = 0;
  hata = '';
  private ua: any = null;
  private oturum: any = null;
  private alan = '';

  constructor(private degisti: (olay?: 'gelen' | 'bitti') => void, private ses: HTMLAudioElement) {}

  baslat(t: SipBilgi) {
    this.kapat();
    this.alan = t.alan;
    this.durum = 'baglaniyor';
    this.ua = new JsSIP.UA({ sockets: [new JsSIP.WebSocketInterface(t.wss)], uri: `sip:${t.kullanici}@${t.alan}`, authorization_user: t.kullanici, password: t.sifre, register_expires: 300, session_timers: false, user_agent: 'HY-Santral-Cep' });
    this.ua.on('registered', () => { this.durum = 'bagli'; this.degisti(); });
    this.ua.on('unregistered', () => { this.durum = 'koptu'; this.degisti(); });
    this.ua.on('disconnected', () => { this.durum = 'koptu'; this.degisti(); });
    this.ua.on('registrationFailed', (e: any) => { this.durum = 'koptu'; this.hata = `Santrale bağlanılamadı (${e.cause}).`; this.degisti(); });
    this.ua.on('newRTCSession', (e: any) => {
      const s = e.session;
      if (e.originator !== 'remote') return;
      if (this.oturum) { s.terminate({ status_code: 486 }); return; }
      const kim = s.remote_identity;
      this.numara = kim.uri.user || '';
      this.ad = kim.display_name || '';
      this.konu = coz(e.request?.getHeader('X-HY-Konu') || '');
      this.bagla(s);
      this.faz = 'caliyor';
      this.degisti('gelen');
    });
    this.ua.start();
  }

  kapat() {
    try { this.ua?.stop(); } catch { /* zaten kapalı */ }
    this.ua = null; this.oturum = null; this.faz = 'bos'; this.durum = 'kapali';
  }

  private bagla(s: any) {
    this.oturum = s; this.sessiz = false; this.beklemede = false; this.basladi = 0; this.hata = '';
    const dinle = (pc: RTCPeerConnection) => pc.addEventListener('track', (ev) => { this.ses.srcObject = ev.streams[0] || new MediaStream([ev.track]); this.ses.play().catch(() => {}); });
    if (s.connection) dinle(s.connection); else s.on('peerconnection', (e: any) => dinle(e.peerconnection));
    const gorusme = () => { if (this.faz !== 'gorusme') { this.faz = 'gorusme'; this.basladi = Date.now(); this.degisti(); } };
    s.on('accepted', gorusme);
    s.on('confirmed', gorusme);
    const bitti = (e: any) => {
      if (this.oturum !== s) return;
      if (e?.originator !== 'local' && this.faz === 'araniyor') this.hata = 'Arama cevaplanmadı.';
      this.oturum = null; this.faz = 'bos'; this.ses.srcObject = null; this.degisti('bitti');
    };
    s.on('ended', bitti);
    s.on('failed', bitti);
    s.on('hold', (e: any) => { if (e.originator === 'local') { this.beklemede = true; this.degisti(); } });
    s.on('unhold', (e: any) => { if (e.originator === 'local') { this.beklemede = false; this.degisti(); } });
  }

  private secenek = { mediaConstraints: { audio: true, video: false }, pcConfig: { iceServers: [] as RTCIceServer[] } };

  ara(numara: string) {
    const n = numara.replace(/[^\d*#+]/g, '');
    if (!n || this.durum !== 'bagli' || this.oturum) return;
    this.numara = n; this.ad = ''; this.konu = '';
    try {
      this.bagla(this.ua.call(`sip:${n}@${this.alan}`, this.secenek));
      this.faz = 'araniyor';
    } catch { this.oturum = null; this.faz = 'bos'; this.hata = 'Arama başlatılamadı.'; }
    this.degisti();
  }

  cevapla() { if (this.oturum && this.faz === 'caliyor') { this.faz = 'aciliyor'; this.oturum.answer(this.secenek); this.degisti(); } }
  bitir() { try { this.oturum?.terminate(); } catch { /* bitti */ } }
  sessizDegistir() { if (!this.oturum) return; this.sessiz = !this.sessiz; this.sessiz ? this.oturum.mute({ audio: true }) : this.oturum.unmute({ audio: true }); this.degisti(); }
  beklet() { if (this.oturum) this.beklemede ? this.oturum.unhold() : this.oturum.hold(); }
  tus(t: string) { this.oturum?.sendDTMF(t); }
  aktar(dahili: string) { this.oturum?.refer(`sip:${dahili}@${this.alan}`, { eventHandlers: { accepted: () => this.bitir(), failed: () => { this.hata = 'Aktarılamadı.'; this.degisti(); } } }); }
}
