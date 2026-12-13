package com.hesaplayonet.app;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/** Uygulamada üretilen/indirilen dosyayı (ör. kurulum paketi, PDF) telefonun paylaş menüsüne verir:
 *  Dosyalar'a kaydet, Drive, WhatsApp, e-posta... WebView blob indirmeyi desteklemediği için gerekli. */
@CapacitorPlugin(name = "HyDosya")
public class HyDosyaPlugin extends Plugin {
    @PluginMethod
    public void paylas(PluginCall call) {
        String ad = call.getString("ad", "dosya");
        String veri = call.getString("veri");
        String mime = call.getString("mime", "application/octet-stream");
        if (veri == null) { call.reject("veri yok"); return; }
        try {
            ad = ad.replaceAll("[\\\\/:*?\"<>|]", "_");
            File klasor = new File(getContext().getCacheDir(), "paylas");
            if (!klasor.exists()) klasor.mkdirs();
            File f = new File(klasor, ad);
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(veri, Base64.DEFAULT)); }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent gonder = new Intent(Intent.ACTION_SEND);
            gonder.setType(mime);
            gonder.putExtra(Intent.EXTRA_STREAM, uri);
            gonder.putExtra(Intent.EXTRA_TITLE, ad);
            gonder.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent secim = Intent.createChooser(gonder, ad);
            secim.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(secim);
            JSObject r = new JSObject(); r.put("tamam", true); call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
