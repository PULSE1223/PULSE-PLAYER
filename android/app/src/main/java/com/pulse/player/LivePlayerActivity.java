package com.pulse.player;

import android.app.Activity;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.hls.HlsMediaSource;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;
import androidx.media3.ui.PlayerView;

@OptIn(markerClass = UnstableApi.class)
public class LivePlayerActivity extends Activity {
    private ExoPlayer player;
    private PlayerView playerView;
    private LinearLayout errorPanel;
    private Button retryButton;
    private LinearLayout controls;
    private TextView title;
    private Button playPause;
    private final Runnable hideControls = () -> {
        if (controls != null) controls.setVisibility(View.GONE);
    };

    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        fullscreen();
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff000000);
        playerView = new PlayerView(this);
        playerView.setUseController(false);
        playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);
        root.addView(playerView, new FrameLayout.LayoutParams(-1, -1));

        controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.VERTICAL);
        controls.setGravity(Gravity.CENTER);
        controls.setBackgroundColor(0xaa0a0a0a);
        controls.setPadding(24, 16, 24, 16);
        title = new TextView(this);
        title.setText(getIntent().getStringExtra("title"));
        title.setTextColor(0xffffffff);
        title.setTextSize(22);
        controls.addView(title);
        playPause = new Button(this);
        playPause.setText("Pause");
        playPause.setOnClickListener(v -> togglePlayback());
        controls.addView(playPause);
        Button close = new Button(this);
        close.setText("Back to Pulse");
        close.setOnClickListener(v -> finish());
        controls.addView(close);
        FrameLayout.LayoutParams controlParams = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        root.addView(controls, controlParams);
        root.setFocusableInTouchMode(true);
        root.setOnClickListener(v -> showControls());
        playerView.setOnClickListener(v -> showControls());

        errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setBackgroundColor(0xdd0a0a0a);
        TextView message = new TextView(this);
        message.setText("This stream could not be played.");
        message.setTextColor(0xffffffff);
        message.setTextSize(22);
        errorPanel.addView(message);
        retryButton = new Button(this);
        retryButton.setText("Retry");
        retryButton.setOnClickListener(v -> {
            errorPanel.setVisibility(View.GONE);
            prepareStream();
        });
        errorPanel.addView(retryButton);
        Button back = new Button(this);
        back.setText("Back");
        back.setOnClickListener(v -> finish());
        errorPanel.addView(back);
        errorPanel.setVisibility(View.GONE);
        root.addView(errorPanel, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
    }

    private void showControls() {
        controls.setVisibility(View.VISIBLE);
        playPause.requestFocus();
        controls.removeCallbacks(hideControls);
        controls.postDelayed(hideControls, 5000);
    }

    private void togglePlayback() {
        if (player == null) return;
        if (player.getPlayWhenReady()) player.pause(); else player.play();
        showControls();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int key = event.getKeyCode();
        if (event.getAction() == KeyEvent.ACTION_DOWN &&
            (key == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || key == KeyEvent.KEYCODE_MEDIA_PLAY || key == KeyEvent.KEYCODE_MEDIA_PAUSE)) {
            if (player != null) {
                if (key == KeyEvent.KEYCODE_MEDIA_PLAY) player.play();
                else if (key == KeyEvent.KEYCODE_MEDIA_PAUSE) player.pause();
                else togglePlayback();
                showControls();
            }
            return true;
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN && controls != null && errorPanel.getVisibility() != View.VISIBLE && controls.getVisibility() != View.VISIBLE &&
            (key == KeyEvent.KEYCODE_DPAD_CENTER || key == KeyEvent.KEYCODE_ENTER ||
             key == KeyEvent.KEYCODE_DPAD_UP || key == KeyEvent.KEYCODE_DPAD_DOWN ||
             key == KeyEvent.KEYCODE_DPAD_LEFT || key == KeyEvent.KEYCODE_DPAD_RIGHT)) {
            showControls();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullscreen();
    }

    @Override protected void onStart() {
        super.onStart();
        DefaultLoadControl loadControl = new DefaultLoadControl.Builder()
            .setBufferDurationsMs(20000, 60000, 2000, 5000).build();
        player = new ExoPlayer.Builder(this).setLoadControl(loadControl).build();
        player.setAudioAttributes(new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true);
        player.setHandleAudioBecomingNoisy(true);
        player.addListener(new Player.Listener() {
            @Override public void onIsPlayingChanged(boolean playing) {
                playPause.setText(player != null && player.getPlayWhenReady() ? "Pause" : "Play");
            }
            @Override public void onPlayerError(PlaybackException error) {
                controls.setVisibility(View.GONE);
                errorPanel.setVisibility(View.VISIBLE);
                retryButton.requestFocus();
            }
        });
        playerView.setPlayer(player);
        prepareStream();
        showControls();
    }

    private void prepareStream() {
        if (player == null) return;
        String url = getIntent().getStringExtra("url");
        String format = getIntent().getStringExtra("format");
        if (url == null) { finish(); return; }
        DefaultHttpDataSource.Factory dataSource = new DefaultHttpDataSource.Factory()
            .setUserAgent("Pulse Player").setConnectTimeoutMs(30000).setReadTimeoutMs(60000)
            .setAllowCrossProtocolRedirects(true);
        MediaItem item = new MediaItem.Builder().setUri(url)
            .setLiveConfiguration(new MediaItem.LiveConfiguration.Builder()
                .setMinPlaybackSpeed(1f).setMaxPlaybackSpeed(1f).build()).build();
        MediaSource source = "hls".equals(format)
            ? new HlsMediaSource.Factory(dataSource).createMediaSource(item)
            : new ProgressiveMediaSource.Factory(dataSource).createMediaSource(item);
        player.setMediaSource(source);
        player.prepare();
        player.play();
    }

    @Override protected void onStop() {
        controls.removeCallbacks(hideControls);
        playerView.setPlayer(null);
        if (player != null) { player.release(); player = null; }
        super.onStop();
    }
}
