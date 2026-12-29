package com.hesaplayonet.santral;

import android.content.SharedPreferences;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import org.json.JSONObject;

/**
 * Uygulama kapalıyken santralin gönderdiği veri bildirimi: {tip: "gelen"|"iptal", cagri_id, zaman}.
 * Bildirim çalar; kullanıcı açınca (kilit ekranında kendiliğinden) uygulama santrale bağlanır ve arama gelir.
 */
public class MesajServisi extends FirebaseMessagingService {
    private static final long OMUR_MS = 5 * 60000; // telefon saati ileri olabilir; bildirimin ömrü zaten 25 sn

    @Override
    public void onMessageReceived(RemoteMessage mesaj) {
        String tip = mesaj.getData().get("tip");
        String cagri = mesaj.getData().get("cagri_id");
        SharedPreferences kayit = getSharedPreferences("hy_santral_bildirim", MODE_PRIVATE);
        if ("gelen".equals(tip)) {
            // Uygulama zaten bağlı ve çalıyorsa ikinci bir zil çıkarma.
            if (eski(mesaj.getData().get("zaman")) || Bildirimler.caliyor()) return;
            kayit.edit().putString("cagri_id", cagri).apply();
            Bildirimler.itme(this);
        } else if ("iptal".equals(tip)) {
            // Yalnız bildirimle çalan aynı çağrı susar; uygulamada çalan aramayı santral bağlantısı kapatır.
            if (cagri != null && cagri.equals(kayit.getString("cagri_id", null)) && !Bildirimler.caliyor()) Bildirimler.kapat(this);
        }
    }

    /** "zaman" metin olarak gelir: saniye (veya milisaniye) cinsinden Unix zamanı ya da ISO tarih. Okunamazsa çaldır. */
    private static boolean eski(String zaman) {
        if (zaman == null) return false;
        long ms;
        try {
            long n = Long.parseLong(zaman.trim());
            ms = n > 100000000000L ? n : n * 1000;
        } catch (NumberFormatException e) {
            if (Build.VERSION.SDK_INT < 26) return false;
            try {
                ms = OffsetDateTime.parse(zaman.trim()).toInstant().toEpochMilli();
            } catch (Exception yok) {
                return false;
            }
        }
        return System.currentTimeMillis() - ms > OMUR_MS;
    }

    /** Anahtar yenilendi: uygulama kapalı olsa da santrale yeni anahtarı yaz. */
    @Override
    public void onNewToken(String anahtar) {
        // Capacitor Preferences'taki oturum (api.ts "hy_oturum").
        String ham = getSharedPreferences("CapacitorStorage", MODE_PRIVATE).getString("hy_oturum", null);
        if (ham == null) return;
        HttpURLConnection b = null;
        try {
            JSONObject oturum = new JSONObject(ham);
            String sunucu = oturum.getString("sunucu");
            if (!sunucu.startsWith("https://")) return;
            b = (HttpURLConnection) new URL(sunucu + "/wp-json/hy-santral/v1/panel/cihaz").openConnection();
            b.setConnectTimeout(8000);
            b.setReadTimeout(8000);
            b.setRequestMethod("POST");
            b.setDoOutput(true);
            b.setRequestProperty("Content-Type", "application/json");
            b.setRequestProperty("X-HY-Token", oturum.getString("token"));
            byte[] govde = new JSONObject().put("anahtar", anahtar).put("platform", "android").toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream o = b.getOutputStream()) {
                o.write(govde);
            }
            b.getResponseCode();
        } catch (Exception e) {
            // Uygulama bir sonraki açılışta yeniden kaydeder.
        } finally {
            if (b != null) b.disconnect();
        }
    }
}
