package io.github.mjshl2.deskworks;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.SearchManager;
import android.app.WallpaperManager;
import android.app.role.RoleManager;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The home screen: Swell's Start menu, filling the phone. */
public final class MainActivity extends Activity implements Page.Host {
    private static final int PICK = 1, IMPORT = 2, EXPORT = 3, ROLE = 4;

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private Page page;
    private boolean ready, front;
    private int top, bottom;
    private int asked; // which request of the page a picker is answering
    private String exporting;
    private boolean returning; // from a picker, not from another app

    private final BroadcastReceiver packages = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            main.removeCallbacks(tellApps);
            main.postDelayed(tellApps, 600); // updates come in threes: removed, added, replaced
        }
    };
    private final Runnable tellApps = () -> new Thread(() -> {
        JSONArray a = Apps.list(this);
        main.post(() -> { if (page != null && ready) page.send("apps", a); });
    }).start();
    private final Runnable weather = new Runnable() {
        @Override public void run() {
            fetchWeather(false);
            main.postDelayed(this, 15 * 60_000L);
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        root = new FrameLayout(this);
        root.setOnApplyWindowInsetsListener((v, w) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets s = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = w.getInsets(WindowInsets.Type.ime());
                top = s.top;
                bottom = Math.max(s.bottom, k.bottom);
            } else {
                top = w.getSystemWindowInsetTop();
                bottom = w.getSystemWindowInsetBottom();
            }
            tellInsets();
            return w;
        });
        setContentView(root);
        addPage();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        IntentFilter f = new IntentFilter(Intent.ACTION_PACKAGE_ADDED);
        f.addAction(Intent.ACTION_PACKAGE_REMOVED);
        f.addAction(Intent.ACTION_PACKAGE_CHANGED);
        f.addDataScheme("package");
        registerReceiver(packages, f);
        if (b == null) firstStart();
    }

    private void addPage() {
        ready = false;
        page = new Page(this, "index.html", this);
        root.addView(page, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    @Override public void gone() {
        if (isDestroyed()) return;
        ready = false;
        root.removeView(page);
        page.destroy();
        main.postDelayed(() -> { if (!isDestroyed()) addPage(); }, Page.patience());
    }

    @Override protected void onDestroy() {
        unregisterReceiver(packages);
        main.removeCallbacksAndMessages(null);
        SceneWallpaper.covered(false);
        root.removeView(page);
        page.destroy();
        super.onDestroy();
    }

    @Override protected void onResume() {
        super.onResume();
        front = true;
        page.onResume();
        cover();
        if (ready) open();
        main.removeCallbacks(weather);
        main.post(weather);
    }

    @Override protected void onPause() {
        front = false;
        main.removeCallbacks(weather);
        page.send("close", null);
        cover();
        super.onPause();
    }

    @Override protected void onStop() {
        page.onPause();
        super.onStop();
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        tellInsets();
    }

    /** Home was pressed while this already is the home screen. */
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (ready && Intent.ACTION_MAIN.equals(i.getAction())) page.send("home", null);
    }

    // a home screen has nowhere to go back to
    private void back() {
        if (ready) page.send("back", null);
    }

    // only Android 12 and older come here; newer ones use the callback from onCreate
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() {
        back();
    }

    private void tellInsets() {
        if (page == null) return;
        float d = getResources().getDisplayMetrics().density;
        try {
            page.send("insets", new JSONObject().put("t", Math.round(top / d)).put("b", Math.round(bottom / d)));
        } catch (JSONException ignored) {
            // whole numbers always fit
        }
    }

    private void open() {
        tellInsets();
        boolean kept = returning;
        returning = false;
        new Thread(() -> {
            JSONObject s = Store.read(this, "settings.json");
            JSONObject m = new JSONObject();
            try {
                m.put("edge", "bottom").put("center", true).put("hz", 60).put("keep", kept).put("view", s != null && s.optBoolean("seen") ? JSONObject.NULL : "settings");
            } catch (JSONException ignored) {
                return;
            }
            main.post(() -> { if (front && page != null) page.send("open", m); });
        }).start();
    }

    /** While a scene of ours fills the screen the wallpaper behind it need not be drawn. */
    private void cover() {
        new Thread(() -> {
            String scene = Store.settings(this).optString("scene", "none");
            main.post(() -> SceneWallpaper.covered(front && !scene.equals("none")));
        }).start();
    }

    private void fetchWeather(boolean force) {
        new Thread(() -> {
            try {
                JSONObject m = Weather.update(this, force);
                if (m == null) return;
                main.post(() -> {
                    if (page != null && ready) page.send("weather", m);
                    SceneWallpaper.changed();
                });
            } catch (JSONException ignored) {
                // nothing new to show
            }
        }).start();
    }

    // ---------- what the page asks for ----------
    private String zip;

    @Override public Object answer(int id, String what, JSONArray a) throws JSONException {
        switch (what) {
            case "init": {
                JSONObject s = Store.read(this, "settings.json"), w = Store.read(this, "weather.json");
                zip = Store.settings(this).optString("zip");
                return new JSONObject().put("state", s == null ? JSONObject.NULL : s).put("wx", w == null ? JSONObject.NULL : w).put("apps", Apps.list(this)).put("user", "").put("startup", false);
            }
            case "ready":
                main.post(() -> {
                    ready = true;
                    tellInsets();
                    if (front) open();
                });
                return null;
            case "save": {
                JSONObject s = a.getJSONObject(0);
                Store.write(this, "settings.json", s.toString());
                JSONObject own = s.optJSONObject("S");
                String z = own == null ? "" : own.optString("zip");
                if (!z.equals(zip)) {
                    zip = z;
                    fetchWeather(true);
                }
                main.post(SceneWallpaper::changed);
                cover();
                return null;
            }
            case "edges":
                return Apps.edges(this, a.getJSONArray(0));
            case "launch": {
                ComponentName n = Apps.name(a.getJSONObject(0).getString("id"));
                if (n != null) go(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(n).addFlags(Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED), a.getJSONObject(0).optString("name"));
                return null;
            }
            case "info":
                go(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg(a)), "App info");
                return null;
            case "uninstall":
                go(new Intent(Intent.ACTION_DELETE, pkg(a)), "Uninstall");
                return null;
            case "search":
                search(a.getString(0), a.getString(1));
                return null;
            case "place":
                place(a.getString(0));
                return null;
            case "home":
                main.post(this::askHome);
                return null;
            case "wallpaper":
                main.post(() -> askWallpaper(this));
                return null;
            case "wallpapers":
                go(Intent.createChooser(new Intent(Intent.ACTION_SET_WALLPAPER), null), "Wallpapers");
                return null;
            case "keyboard":
                main.post(() -> {
                    page.requestFocus();
                    getSystemService(InputMethodManager.class).showSoftInput(page, 0);
                });
                return null;
            case "buzz": {
                Vibrator v = getSystemService(Vibrator.class);
                if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK));
                return null;
            }
            case "pick":
                if (!"image".equals(a.optString(0))) return null;
                go(id, PICK, new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"));
                return Page.LATER;
            case "import":
                go(id, IMPORT, new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"));
                return Page.LATER;
            case "export":
                exporting = a.getString(0);
                go(id, EXPORT, new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "My look.json"));
                return Page.LATER;
            case "lost":
                main.post(() -> page.reload());
                return null;
            default:
                return null; // the rest is about the Windows taskbar and Start menu
        }
    }

    private static Uri pkg(JSONArray a) throws JSONException {
        String id = a.getString(0);
        return Uri.fromParts("package", id.substring(0, Math.max(0, id.indexOf('/'))), null);
    }

    private void go(Intent i, String name) {
        main.post(() -> {
            try {
                startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (ActivityNotFoundException | SecurityException e) {
                Toast.makeText(this, name + " didn't open.", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void go(int id, int code, Intent i) {
        main.post(() -> {
            asked = id;
            try {
                startActivityForResult(i, code);
            } catch (ActivityNotFoundException e) {
                Toast.makeText(this, "This phone has no file picker.", Toast.LENGTH_SHORT).show();
                page.reply(id, null);
            }
        });
    }

    private void search(String where, String words) {
        String q = Uri.encode(words);
        String u = "bing".equals(where) ? "https://www.bing.com/search?q=" : "ddg".equals(where) ? "https://duckduckgo.com/?q=" : "https://www.google.com/search?q=";
        go(new Intent(Intent.ACTION_VIEW, Uri.parse(u + q)), "Your browser");
    }

    private void place(String n) {
        switch (n) {
            case "phone": go(new Intent(Intent.ACTION_DIAL), "Phone"); break;
            case "messages": go(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MESSAGING), "Messages"); break;
            case "camera": go(new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA), "Camera"); break;
            default: go(new Intent(Settings.ACTION_SETTINGS), "Settings");
        }
    }

    private boolean setup; // the questions of the first start are being asked

    /** Android lets nobody become the home screen or the wallpaper unasked. So the first start asks for both, once; after that they stay, also over a restart. */
    private void firstStart() {
        SharedPreferences p = getSharedPreferences("app", MODE_PRIVATE);
        if (p.getBoolean("asked", false)) return;
        p.edit().putBoolean("asked", true).apply();
        RoleManager r = getSystemService(RoleManager.class);
        if (r != null && r.isRoleAvailable(RoleManager.ROLE_HOME) && !r.isRoleHeld(RoleManager.ROLE_HOME)) {
            setup = true;
            go(0, ROLE, r.createRequestRoleIntent(RoleManager.ROLE_HOME));
        } else {
            askWallpaper(this);
        }
    }

    /** Android's own preview of the wallpaper, with its button to set it. */
    static void askWallpaper(Activity a) {
        ComponentName us = new ComponentName(a, SceneWallpaper.class);
        try {
            a.startActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, us));
        } catch (ActivityNotFoundException | SecurityException e) {
            try {
                a.startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
            } catch (ActivityNotFoundException | SecurityException none) {
                Toast.makeText(a, "This phone doesn't offer live wallpapers.", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void askHome() {
        RoleManager r = getSystemService(RoleManager.class);
        if (r != null && r.isRoleAvailable(RoleManager.ROLE_HOME) && !r.isRoleHeld(RoleManager.ROLE_HOME)) go(0, ROLE, r.createRequestRoleIntent(RoleManager.ROLE_HOME));
        else go(new Intent(Settings.ACTION_HOME_SETTINGS), "Home settings");
    }

    @Override protected void onActivityResult(int code, int result, Intent i) {
        super.onActivityResult(code, result, i);
        returning = true;
        Uri u = result == RESULT_OK && i != null ? i.getData() : null;
        int id = asked;
        if (code == ROLE) {
            if (setup) askWallpaper(this);
            setup = false;
            return;
        }
        new Thread(() -> {
            Object out = null;
            try {
                if (u != null && code == PICK) out = keep(u);
                if (u != null && code == IMPORT) out = look(u);
                if (u != null && code == EXPORT && exporting != null) {
                    try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                        if (o != null) o.write(exporting.getBytes(StandardCharsets.UTF_8));
                    }
                }
            } catch (IOException | RuntimeException e) {
                main.post(() -> Toast.makeText(this, "That file couldn't be used.", Toast.LENGTH_SHORT).show());
            }
            page.reply(id, out);
        }).start();
    }

    /** A copy of the picture, so it stays when the original is moved or deleted. */
    private String keep(Uri u) throws IOException {
        File d = new File(getFilesDir(), "pic");
        Files.createDirectories(d.toPath());
        File f = new File(d, System.currentTimeMillis() + "");
        try (InputStream in = getContentResolver().openInputStream(u)) {
            if (in == null) return null;
            Files.copy(in, f.toPath());
        }
        return "/pic/" + f.getName();
    }

    private JSONObject look(Uri u) throws IOException {
        try (InputStream in = getContentResolver().openInputStream(u)) {
            if (in == null) return null;
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0 && o.size() < 1_000_000; ) o.write(b, 0, n);
            JSONObject bad = new JSONObject();
            try {
                JSONObject j = new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8));
                if (j.optJSONObject("look") != null) return j;
                return bad.put("bad", true);
            } catch (JSONException e) {
                return bad; // without a look in it the page says what is wrong
            }
        }
    }
}
