package io.github.mjshl2.deskworks;

import android.app.Presentation;
import android.app.WallpaperColors;
import android.app.WallpaperManager;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.Window;
import android.view.WindowManager;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The scene as a live wallpaper. A wallpaper only gets a bare surface and a web page needs a window, so the
 * surface is made into a small private display, and the page is shown on that.
 */
public final class SceneWallpaper extends WallpaperService {
    private static final List<Scene> LIVE = new ArrayList<>();
    private static boolean covered;

    /** Our own home screen hides the wallpaper completely, or no longer does. Main thread only. */
    static void covered(boolean v) {
        if (covered == v) return;
        covered = v;
        for (Scene s : LIVE) s.show();
    }

    /** There are new settings or there is new weather. Main thread only. */
    static void changed() {
        for (Scene s : LIVE) s.state();
    }

    @Override public Engine onCreateEngine() {
        return new Scene();
    }

    private final class Scene extends Engine implements Page.Host {
        private final Handler main = new Handler(Looper.getMainLooper());
        private VirtualDisplay display;
        private Presentation window;
        private Page page;
        private boolean ready, visible;
        private float lastX, lastY;
        private long tapped;
        private final Runnable weather = new Runnable() {
            @Override public void run() {
                new Thread(() -> {
                    try {
                        if (Weather.update(SceneWallpaper.this, false) != null) main.post(SceneWallpaper::changed);
                    } catch (JSONException ignored) {
                        // the next round tries again
                    }
                }).start();
                main.postDelayed(this, 30 * 60_000L);
            }
        };

        @Override public void onCreate(SurfaceHolder h) {
            super.onCreate(h);
            setTouchEventsEnabled(true);
            LIVE.add(this);
        }

        @Override public void onSurfaceChanged(SurfaceHolder h, int format, int w, int hh) {
            super.onSurfaceChanged(h, format, w, hh);
            int dpi = getResources().getDisplayMetrics().densityDpi;
            if (display != null) {
                display.resize(w, hh, dpi);
                display.setSurface(h.getSurface());
                return;
            }
            display = getSystemService(DisplayManager.class).createVirtualDisplay("Deskworks wallpaper", w, hh, dpi, h.getSurface(), DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION);
            start();
        }

        private void start() {
            if (display == null) return;
            ready = false;
            window = new Presentation(SceneWallpaper.this, display.getDisplay(), android.R.style.Theme_Material_NoActionBar_Fullscreen);
            Window w = window.getWindow();
            if (w != null) {
                w.addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
                w.setBackgroundDrawable(new ColorDrawable(Color.BLACK));
            }
            page = new Page(window.getContext(), "wall.html", this);
            window.setContentView(page);
            window.show();
        }

        private void stop() {
            if (page != null) page.destroy();
            if (window != null) window.dismiss();
            page = null;
            window = null;
        }

        @Override public void gone() {
            stop();
            main.postDelayed(this::start, Page.patience());
        }

        @Override public void onSurfaceDestroyed(SurfaceHolder h) {
            if (display != null) display.setSurface(null);
            super.onSurfaceDestroyed(h);
        }

        @Override public void onDestroy() {
            LIVE.remove(this);
            main.removeCallbacksAndMessages(null);
            stop();
            if (display != null) display.release();
            display = null;
            super.onDestroy();
        }

        @Override public void onVisibilityChanged(boolean v) {
            visible = v;
            show();
            main.removeCallbacks(weather);
            if (v) main.post(weather);
        }

        void show() {
            if (page == null || !ready) return;
            boolean on = visible && (!covered || isPreview());
            if (on) page.onResume();
            page.send("show", on);
            if (!on) main.postDelayed(() -> { if (page != null && !(visible && (!covered || isPreview()))) page.onPause(); }, 300);
        }

        void state() {
            if (page == null || !ready) return;
            new Thread(() -> {
                JSONObject m = read();
                main.post(() -> { if (page != null) page.send("state", m); });
            }).start();
        }

        private JSONObject read() {
            JSONObject s = Store.read(SceneWallpaper.this, "settings.json"), w = Store.read(SceneWallpaper.this, "weather.json");
            try {
                return new JSONObject().put("state", s == null ? JSONObject.NULL : s).put("wx", w == null ? JSONObject.NULL : w);
            } catch (JSONException e) {
                return new JSONObject();
            }
        }

        @Override public Object answer(int id, String what, JSONArray a) {
            if (what.equals("init")) return read();
            if (what.equals("colors")) {
                String c = a.optString(0);
                main.removeCallbacks(tellColors);
                if (c.equals(prefs().getString("colors", ""))) return null;
                prefs().edit().putString("colors", c).apply();
                // every open app is drawn again when these change, so wait until the choosing is over
                main.postDelayed(tellColors, 1200);
            }
            if (what.equals("ready")) main.post(() -> { ready = true; show(); });
            if (what.equals("lost")) main.post(() -> { if (page != null) { ready = false; page.reload(); } });
            return null;
        }

        private final Runnable tellColors = this::notifyColorsChanged;

        private SharedPreferences prefs() {
            return getSharedPreferences("app", MODE_PRIVATE);
        }

        /** The colors of the look. From Android 12 on the phone makes its own menus, quick settings and app accents from them. */
        @Override public WallpaperColors onComputeColors() {
            String[] c = prefs().getString("colors", "#4fd0dc,#0a4f78,#8fe3f5").split(",");
            try {
                return new WallpaperColors(Color.valueOf(Color.parseColor(c[0])), Color.valueOf(Color.parseColor(c[1])), Color.valueOf(Color.parseColor(c[2])));
            } catch (IllegalArgumentException | ArrayIndexOutOfBoundsException e) {
                return null;
            }
        }

        /** what: "tap" where a finger comes down, "stir" where it goes from there. In the phone's own pixels. */
        private void touch(String what, float x, float y) {
            if (!ready || page == null) return;
            float d = getResources().getDisplayMetrics().density;
            lastX = x;
            lastY = y;
            try {
                page.send(what, new JSONArray().put(x / d).put(y / d));
            } catch (JSONException ignored) {
                // never for a finite number
            }
        }

        @Override public void onTouchEvent(MotionEvent e) {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                tapped = SystemClock.uptimeMillis();
                touch("tap", e.getX(), e.getY());
            } else if (e.getActionMasked() == MotionEvent.ACTION_MOVE && Math.hypot(e.getX() - lastX, e.getY() - lastY) > 34 * getResources().getDisplayMetrics().density) {
                touch("stir", e.getX(), e.getY());
            }
            super.onTouchEvent(e);
        }

        /** Some home screens keep the touches and only tell the wallpaper that there was a tap. */
        @Override public Bundle onCommand(String action, int x, int y, int z, Bundle extras, boolean wanted) {
            if (WallpaperManager.COMMAND_TAP.equals(action) && SystemClock.uptimeMillis() - tapped > 700) touch("tap", x, y);
            return super.onCommand(action, x, y, z, extras, wanted);
        }
    }
}
