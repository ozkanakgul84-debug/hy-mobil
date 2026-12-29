package com.hesaplayonet.santral;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/**
 * Uygulama kapalıyken santralin gönderdiği veri bildirimi: {tip: "gelen"|"iptal", cagri_id, zaman}.
 * Bildirim çalar; kullanıcı açınca (kilit ekranında kendiliğinden) uygulama santrale bağlanır ve arama gelir.
 */
public class MesajServisi extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage mesaj) {
        String tip = mesaj.getData().get("tip");
        // Uygulama zaten bağlı ve çalıyorsa ikinci bir zil çıkarma.
        if ("gelen".equals(tip) && !Bildirimler.caliyor()) Bildirimler.itme(this);
        else if ("iptal".equals(tip)) Bildirimler.kapat(this);
    }

    @Override
    public void onNewToken(String anahtar) {
        // Uygulama her açılışta anahtarı santrale yeniden bildirir.
    }
}
