package com.hesaplayonet.santral;

import android.Manifest;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Uygulama arka plandayken / ekran kilitliyken santral bağlantısını ayakta tutar.
 * Uygulama son uygulamalardan kaydırılıp kapatılırsa bağlantı kopar; o durumda arama anlık bildirimle gelir (MesajServisi).
 */
public class BaglantiServisi extends Service {
    static final int BILDIRIM = 1;
    private PowerManager.WakeLock kilit;

    static void baslat(Context c, String metin) {
        ContextCompat.startForegroundService(c, new Intent(c, BaglantiServisi.class).putExtra("metin", metin));
    }

    static void durdur(Context c) {
        c.stopService(new Intent(c, BaglantiServisi.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Bildirimler.kanallar(this);
        String metin = intent != null ? intent.getStringExtra("metin") : null;
        PendingIntent ac = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, Bildirimler.BAGLANTI)
                .setSmallIcon(android.R.drawable.stat_sys_phone_call)
                .setContentTitle("HY Santral")
                .setContentText(metin == null ? "Santrale bağlı" : metin)
                .setContentIntent(ac)
                .setOngoing(true)
                .build();
        int tur = 0;
        if (Build.VERSION.SDK_INT >= 29) tur = ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL;
        if (Build.VERSION.SDK_INT >= 30 && ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
            tur |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        try {
            ServiceCompat.startForeground(this, BILDIRIM, n, tur);
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (kilit == null) {
            kilit = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hysantral:baglanti");
            kilit.acquire();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (kilit != null && kilit.isHeld()) kilit.release();
        kilit = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
