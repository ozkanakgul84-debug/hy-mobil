import { Capacitor, registerPlugin } from '@capacitor/core';

/** Android tarafı (SantralPlugin.java): kilit ekranında çalma, arka planda bağlı kalma, hoparlör. */
interface SantralYerel {
  izinIste(): Promise<{ mikrofon: boolean; bildirim: boolean; tamEkran: boolean; pil: boolean }>;
  izinDurumu(): Promise<{ mikrofon: boolean; bildirim: boolean; tamEkran: boolean; pil: boolean }>;
  ayarAc(o: { hangi: 'tamEkran' | 'pil' | 'uygulama' }): Promise<void>;
  bekle(o: { metin: string }): Promise<void>;
  birak(): Promise<void>;
  gelenArama(o: { ad: string; numara: string }): Promise<void>;
  aramaBitti(o: { gorusme: boolean }): Promise<void>;
  hoparlor(o: { acik: boolean }): Promise<void>;
  addListener(olay: 'eylem', fn: (e: { eylem: 'ac' | 'reddet' }) => void): Promise<unknown>;
}

export const yerelMi = Capacitor.isNativePlatform();
export const Yerel = registerPlugin<SantralYerel>('Santral');
/** Tarayıcıda denerken yerel çağrılar sessizce atlanır. */
export const yerel = (fn: (y: SantralYerel) => Promise<unknown>) => (yerelMi ? fn(Yerel).catch((e) => console.warn(e)) : Promise.resolve());
