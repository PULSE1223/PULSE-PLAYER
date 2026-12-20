package com.pulse.player;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FirePlayback")
public class FirePlaybackPlugin extends Plugin {
    @PluginMethod
    public void play(PluginCall call) {
        String url = call.getString("url", "");
        String format = call.getString("format", "hls");
        Uri uri = Uri.parse(url);
        if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                || uri.getHost() == null || !("hls".equals(format) || "ts".equals(format) || "progressive".equals(format))) {
            call.reject("Invalid stream address or format.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(getActivity(), LivePlayerActivity.class);
                intent.putExtra("url", url);
                intent.putExtra("format", format);
                intent.putExtra("title", call.getString("title", ""));
                getActivity().startActivity(intent);
                call.resolve(new JSObject());
            } catch (RuntimeException e) {
                call.reject("Could not open the player.");
            }
        });
    }
}
