# HY Santral (Android, Windows, iPhone)

Hesapla Yönet santralinin cep telefonu uygulaması (`com.hesaplayonet.santral`). HY Mobil'den ayrıdır.

- `src/`: ekranlar ve JsSIP telefonu (WebRTC, wss). HY uçları: `hy-santral/v1/panel/*`.
- `android/.../santral/`: arka planda bağlı kalma, kilit ekranında gelen arama, hoparlör.
- Derleme: `santral-apk.yml` → `dagitim-santral` dalında imzasız APK. İmza HY Mobil anahtarıyla ayrıca atılır.

- `windows/`: Electron masaüstü uygulaması (aynı `dist`), kurulum `HY-Santral-Kurulum.exe` (imzasız).
- `ios/`: iPhone projesi. CI yalnız simülatör derlemesi yapar; telefona kurmak için Apple Developer üyeliği, CallKit ve PushKit işi gerekir.

## Çok firmalı kullanım
Koda firma bilgisi gömülmez: santral adresi ve dahili `/ben` yanıtından, firma adı girişten gelir,
HY adresi girişte değiştirilebilir. Firma verisinin ayrılması sunucu tarafındadır.

## Bilinen sınırlar
- Uygulama son uygulamalardan kaydırılıp kapatılırsa çalmaz. Bunun için FCM bildirimi ve santral tarafında destek gerekir.
- `/ben` içinde `telefon_cep` null ise (santral 1.4.0 kurulana kadar) tarayıcı dahilisi (`<no>w`) kullanılır.
