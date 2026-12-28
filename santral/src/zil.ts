/** Android dışında zil sesi (Android'de zili yerel kod çalar). */
let ses: AudioContext | null = null;
let zamanlayici = 0;

function cal() {
  if (!ses) return;
  for (const [bas, frekans] of [[0, 440], [0, 480], [0.6, 440], [0.6, 480]]) {
    const o = ses.createOscillator(), g = ses.createGain();
    o.frequency.value = frekans; g.gain.value = 0.12;
    o.connect(g).connect(ses.destination);
    o.start(ses.currentTime + bas); o.stop(ses.currentTime + bas + 0.4);
  }
}

export function zilCal() { zilSus(); ses = new AudioContext(); cal(); zamanlayici = window.setInterval(cal, 3000); }
export function zilSus() { clearInterval(zamanlayici); ses?.close().catch(() => {}); ses = null; }
