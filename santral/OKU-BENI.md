# HY Santral (Android)

Hesapla Yönet santralinin cep telefonu uygulaması (`com.hesaplayonet.santral`). HY Mobil'den ayrıdır.

- `src/`: ekranlar ve JsSIP telefonu (WebRTC, wss). HY uçları: `hy-santral/v1/panel/*`.
- `android/.../santral/`: arka planda bağlı kalma, kilit ekranında gelen arama, hoparlör.
- Derleme: `santral-apk.yml` → `dagitim-santral` dalında imzasız APK. İmza HY Mobil anahtarıyla ayrıca atılır.

## Çok firmalı kullanım
Koda firma bilgisi gömülmez: santral adresi ve dahili `/ben` yanıtından, firma adı girişten gelir,
HY adresi girişte değiştirilebilir. Firma verisinin ayrılması sunucu tarafındadır.

## Bilinen sınırlar
- Uygulama son uygulamalardan kaydırılıp kapatılırsa çalmaz. Bunun için FCM bildirimi ve santral tarafında destek gerekir.
- Santral cep dahilisi açınca `/ben` içinde `telefon_cep` göndermeli; o zamana kadar tarayıcı dahilisi (`<no>w`) kullanılır.
