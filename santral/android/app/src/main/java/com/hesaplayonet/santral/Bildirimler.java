package com.hesaplayonet.santral;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;

/** Gelen arama: tam ekran bildirim, zil sesi ve titreşim. */
final class Bildirimler {
    static final String BAGLANTI = "baglanti";
    static final String ARAMA = "arama";
    static final String ITME = "arama_bildirim";
    static final int GELEN = 2;
    private static Ringtone zil;

    static void kanallar(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(BAGLANTI, "Santral bağlantısı", NotificationManager.IMPORTANCE_LOW));
        NotificationChannel a = new NotificationChannel(ARAMA, "Gelen arama", NotificationManager.IMPORTANCE_HIGH);
        a.setSound(null, null); // zili kendimiz döngüde çalıyoruz
        a.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(a);
        // Uygulama kapalıyken süreç donabilir: zili ve titreşimi sistem çalsın.
        NotificationChannel i = new NotificationChannel(ITME, "Gelen arama (uygulama kapalıyken)", NotificationManager.IMPORTANCE_HIGH);
        i.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
        i.enableVibration(true);
        i.setVibrationPattern(new long[]{0, 800, 1200, 800});
        i.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(i);
    }

    private static PendingIntent eylem(Context c, String ad, int kod) {
        Intent i = new Intent(c, MainActivity.class).putExtra("eylem", ad)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, kod, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static boolean caliyor() {
        return zil != null;
    }

    private static PendingIntent itmeEylemi(Context c, String ad, int kod) {
        Intent i = new Intent(c, MainActivity.class).putExtra("eylem", ad).putExtra("itme", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, kod, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Anlık bildirimle gelen arama: arayan henüz bilinmiyor. */
    static void itme(Context c) {
        kanallar(c);
        Notification n = new NotificationCompat.Builder(c, ITME)
                .setSmallIcon(android.R.drawable.stat_sys_phone_call)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setTimeoutAfter(30000)
                .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
                .setVibrate(new long[]{0, 800, 1200, 800})
                .setContentIntent(itmeEylemi(c, "goster", 20))
                .setFullScreenIntent(itmeEylemi(c, "goster", 21), true)
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(
                        new Person.Builder().setName("Santral araması").setImportant(true).build(),
                        itmeEylemi(c, "reddet", 22), itmeEylemi(c, "ac", 23)))
                .build();
        n.flags |= Notification.FLAG_INSISTENT;
        try {
            c.getSystemService(NotificationManager.class).notify(GELEN, n);
        } catch (Exception ignored) {
            // bildirim izni yok
        }
    }

    static void gelen(Context c, String ad, String numara) {
        kanallar(c);
        String kim = ad != null && !ad.isEmpty() ? ad : (numara != null && !numara.isEmpty() ? numara : "Gizli numara");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, ARAMA)
                .setSmallIcon(android.R.drawable.stat_sys_phone_call)
                .setContentText(numara)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(eylem(c, "goster", 10))
                .setFullScreenIntent(eylem(c, "goster", 11), true)
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(
                        new Person.Builder().setName(kim).setImportant(true).build(),
                        eylem(c, "reddet", 12), eylem(c, "ac", 13)));
        try {
            c.getSystemService(NotificationManager.class).cancel(GELEN); // anlık bildirimin zili sussun
            c.getSystemService(NotificationManager.class).notify(GELEN, b.build());
        } catch (Exception ignored) {
            // bildirim izni yoksa en azından zil çalsın
        }
        sustur(c);
        zil = RingtoneManager.getRingtone(c, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
        if (zil != null) {
            zil.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
            if (Build.VERSION.SDK_INT >= 28) zil.setLooping(true);
            zil.play();
        }
        android.media.AudioManager am = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null && am.getRingerMode() != android.media.AudioManager.RINGER_MODE_SILENT) {
            long[] desen = {0, 800, 1200};
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(desen, 0));
            else v.vibrate(desen, 0);
        }
    }

    private static void sustur(Context c) {
        if (zil != null) zil.stop();
        zil = null;
        Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null) v.cancel();
    }

    static void kapat(Context c) {
        sustur(c);
        c.getSystemService(NotificationManager.class).cancel(GELEN);
    }
}
