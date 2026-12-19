package com.pulse.player;

import android.app.UiModeManager;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean isTv() {
        UiModeManager modes = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        return (modes != null && modes.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION)
            || getPackageManager().hasSystemFeature("amazon.hardware.fire_tv")
            || getPackageManager().hasSystemFeature("android.software.leanback");
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (isTv()) {
            android.webkit.WebSettings settings = getBridge().getWebView().getSettings();
            settings.setUserAgentString(settings.getUserAgentString() + " PulseTV");
        }
    }

    @Override public void onBackPressed() {
        if (getBridge() == null) { super.onBackPressed(); return; }
        getBridge().getWebView().evaluateJavascript(
            "Boolean(window.PulseBack && window.PulseBack())", result -> {
                if (!"true".equals(result)) MainActivity.super.onBackPressed();
            });
    }
}
