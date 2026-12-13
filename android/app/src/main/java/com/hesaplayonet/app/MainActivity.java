package com.hesaplayonet.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HyDosyaPlugin.class); // dosya paylaş/kaydet (kurulum paketleri, PDF)
        super.onCreate(savedInstanceState);
    }
}
