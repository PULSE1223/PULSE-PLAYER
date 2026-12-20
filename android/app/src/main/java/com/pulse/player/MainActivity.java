package com.pulse.player;

import android.app.UiModeManager;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean isTv() {
        UiModeManager modes = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        return (modes != null && modes.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION)
            || getPackageManager().hasSystemFeature("amazon.hardware.fire_tv")
            || getPackageManager().hasSystemFeature("android.software.leanback");
    }

    @Override public void onCreate(Bundle state) {
        registerPlugin(FirePlaybackPlugin.class);
        super.onCreate(state);
        if (isTv()) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            fullscreen();
            android.webkit.WebSettings settings = getBridge().getWebView().getSettings();
            settings.setUserAgentString(settings.getUserAgentString() + " PulseTV");
        }
    }

    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && isTv()) fullscreen();
    }

    @Override public void onBackPressed() {
        if (getBridge() == null) { super.onBackPressed(); return; }
        getBridge().getWebView().evaluateJavascript(
            "Boolean(window.PulseBack && window.PulseBack())", result -> {
                if (!"true".equals(result)) MainActivity.super.onBackPressed();
            });
    }
}
