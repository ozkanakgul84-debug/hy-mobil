package com.hesaplayonet.santral;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.WindowManager;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

@CapacitorPlugin(name = "Santral", permissions = {
        @Permission(alias = "mikrofon", strings = {Manifest.permission.RECORD_AUDIO}),
        @Permission(alias = "bildirim", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class SantralPlugin extends Plugin {
    private boolean aramaVar;

    /** Uygulama anlık bildirimden soğuk açıldıysa eylem ilk intent'te gelir. */
    @Override
    public void load() {
        eylemIsle(getActivity().getIntent());
    }

    @PluginMethod
    public void bildirimAnahtari(PluginCall call) {
        if (FirebaseApp.getApps(getContext()).isEmpty()) {
            call.reject("Bildirim kurulu değil");
            return;
        }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener((is) -> {
            if (!is.isSuccessful()) {
                call.reject("Bildirim anahtarı alınamadı");
                return;
            }
            JSObject r = new JSObject();
            r.put("anahtar", is.getResult());
            call.resolve(r);
        });
    }

    @PluginMethod
    public void izinIste(PluginCall call) {
        String[] adlar = Build.VERSION.SDK_INT >= 33 ? new String[]{"mikrofon", "bildirim"} : new String[]{"mikrofon"};
        requestPermissionForAliases(adlar, call, "izinSonucu");
    }

    @PermissionCallback
    private void izinSonucu(PluginCall call) {
        izinDurumu(call);
    }

    @PluginMethod
    public void izinDurumu(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("mikrofon", getPermissionState("mikrofon") == PermissionState.GRANTED);
        r.put("bildirim", NotificationManagerCompat.from(c).areNotificationsEnabled());
        r.put("tamEkran", Build.VERSION.SDK_INT < 34 || c.getSystemService(NotificationManager.class).canUseFullScreenIntent());
        r.put("pil", ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(c.getPackageName()));
        call.resolve(r);
    }

    @PluginMethod
    public void ayarAc(PluginCall call) {
        String hangi = call.getString("hangi", "uygulama");
        Uri paket = Uri.parse("package:" + getContext().getPackageName());
        Intent i;
        if ("tamEkran".equals(hangi) && Build.VERSION.SDK_INT >= 34) i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, paket);
        else if ("pil".equals(hangi)) i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, paket);
        else i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket);
        getActivity().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void bekle(PluginCall call) {
        try {
            BaglantiServisi.baslat(getContext(), call.getString("metin"));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void birak(PluginCall call) {
        Bildirimler.kapat(getContext());
        BaglantiServisi.durdur(getContext());
        call.resolve();
    }

    @PluginMethod
    public void gelenArama(PluginCall call) {
        aramaVar = true;
        kilitUstunde(true);
        Bildirimler.gelen(getContext(), call.getString("ad"), call.getString("numara"));
        call.resolve();
    }

    /** gorusme=true: arama tamamen bitti. false: yalnız zil sussun (açıldı). */
    @PluginMethod
    public void aramaBitti(PluginCall call) {
        Bildirimler.kapat(getContext());
        if (Boolean.TRUE.equals(call.getBoolean("gorusme", false))) {
            aramaVar = false;
            kilitUstunde(false);
        }
        call.resolve();
    }

    private void kilitUstunde(boolean acik) {
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 27) {
                getActivity().setShowWhenLocked(acik);
                getActivity().setTurnScreenOn(acik);
            } else {
                int bayrak = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON;
                if (acik) getActivity().getWindow().addFlags(bayrak);
                else getActivity().getWindow().clearFlags(bayrak);
            }
        });
    }

    @PluginMethod
    public void hoparlor(PluginCall call) {
        boolean acik = Boolean.TRUE.equals(call.getBoolean("acik", false));
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= 31) {
            if (acik) {
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                    if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) am.setCommunicationDevice(d);
            } else am.clearCommunicationDevice();
        } else am.setSpeakerphoneOn(acik);
        call.resolve();
    }

    /** Bildirimdeki Aç / Reddet düğmeleri. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        eylemIsle(intent);
    }

    private void eylemIsle(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String eylem = intent.getStringExtra("eylem");
        if (eylem == null) return;
        intent.removeExtra("eylem");
        if (intent.getBooleanExtra("itme", false)) {
            kilitUstunde(true);
            // Arama hiç gelmezse (arayan vazgeçtiyse) uygulama kilit ekranının üstünde kalmasın.
            new Handler(Looper.getMainLooper()).postDelayed(() -> { if (!aramaVar) kilitUstunde(false); }, 40000);
        }
        if (!"goster".equals(eylem)) Bildirimler.kapat(getContext());
        JSObject r = new JSObject();
        r.put("eylem", eylem);
        notifyListeners("eylem", r, true);
    }
}
