import { Capacitor, registerPlugin } from '@capacitor/core';

const HyDosya = registerPlugin<{ paylas(o: { ad: string; veri: string; mime?: string }): Promise<{ tamam: boolean }> }>('HyDosya');

/** Dosyayı telefonda paylaş menüsüyle verir (Dosyalar'a kaydet, Drive, WhatsApp…); tarayıcıda indirir. */
export async function dosyaPaylas(blob: Blob, ad: string) {
  if (Capacitor.isNativePlatform()) {
    const veri = await new Promise<string>((ok, hata) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => hata(r.error); r.readAsDataURL(blob); });
    await HyDosya.paylas({ ad, veri, mime: blob.type || 'application/octet-stream' });
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
