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
  bildirimAnahtari(): Promise<{ anahtar: string }>;
  addListener(olay: 'eylem', fn: (e: { eylem: 'ac' | 'reddet' | 'goster' }) => void): Promise<unknown>;
}

export const yerelMi = Capacitor.getPlatform() === 'android';

/** Windows uygulaması (windows/preload.js). */
export const masaustu = (window as any).hyMasaustu as undefined | {
  istek(o: { url: string; method: string; headers: Record<string, string>; body?: string }): Promise<{ durum: number; metin: string }>;
  gelenArama(ad: string): void;
  aramaBitti(): void;
};
export const Yerel = registerPlugin<SantralYerel>('Santral');
/** Tarayıcıda denerken yerel çağrılar sessizce atlanır. */
export const yerel = (fn: (y: SantralYerel) => Promise<unknown>) => (yerelMi ? fn(Yerel).catch((e) => console.warn(e)) : Promise.resolve());
