package io.github.mjshl2.deskworks;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.MutableContextWrapper;
import android.graphics.Color;
import android.net.Uri;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** A view showing one of the app's own pages. It can reach nothing but the app's own files. */
@SuppressLint("ViewConstructor")
final class Page extends WebView {
    /** Android keeps this address free for pages that come out of an app. */
    private static final String HOST = "appassets.androidplatform.net";

    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css",
            "webp", "image/webp", "jpg", "image/jpeg", "png", "image/png", "ogg", "audio/ogg", "woff2", "font/woff2");
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    interface Host {
        /** Answers a request of the page, off the main thread. LATER means reply(id, ...) follows, once somebody has chosen something. */
        Object answer(int id, String what, JSONArray args) throws JSONException;

        /** The page's process was stopped by Android, so this view is dead and a new one is needed. */
        void gone();
    }

    static final Object LATER = new Object();

    private static int falls;
    private static long fellAt;

    /** How long to wait before trying again after gone(): longer each time, so a page that can't run doesn't wear the phone out. */
    static long patience() {
        long now = android.os.SystemClock.elapsedRealtime();
        falls = now - fellAt < 120_000 ? Math.min(falls + 1, 6) : 0;
        fellAt = now;
        return 500L << falls;
    }

    private volatile Host host;
    private boolean dead;
    boolean ready; // the page has started and listens

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    Page(Context c, String page, Host host) {
        super(new MutableContextWrapper(c));
        this.host = host;
        setBackgroundColor(Color.TRANSPARENT);
        setOverScrollMode(OVER_SCROLL_NEVER);
        setVerticalScrollBarEnabled(false);
        setHorizontalScrollBarEnabled(false);
        WebSettings s = getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        addJavascriptInterface(new Line(), "Native");
        setWebViewClient(new Client());
        setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO, "Deskworks", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        loadUrl("https://" + HOST + "/ui/" + page);
    }

    /** Android starts every app's screens afresh when the phone's colors change. The page moves over to the new one instead of loading again. */
    void move(Context c, Host h) {
        ((MutableContextWrapper) getContext()).setBaseContext(c);
        host = h;
    }

    void send(String what, Object value) {
        run("send(" + JSONObject.quote(what) + "," + text(value) + ")");
    }

    void reply(int id, Object value) {
        run("reply(" + id + "," + text(value) + ")");
    }

    private static String text(Object v) {
        return v == null ? "null" : v instanceof String ? JSONObject.quote((String) v) : v.toString();
    }

    private void run(String js) {
        post(() -> {
            if (!dead) evaluateJavascript("window.fromApp&&fromApp." + js, null);
        });
    }

    @Override public void destroy() {
        dead = true;
        super.destroy();
    }

    private final class Line {
        @JavascriptInterface public void call(int id, String what, String args) {
            WORK.execute(() -> {
                Object out = null;
                try {
                    out = host.answer(id, what, new JSONArray(args));
                } catch (JSONException | RuntimeException e) {
                    Log.w("Deskworks", what, e);
                }
                if (out != LATER) reply(id, out);
            });
        }
    }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return true; // the page stays where it is
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost()) && u.getPath() != null) {
                try {
                    String p = u.getPath();
                    if (p.startsWith("/icon/")) {
                        byte[] b = Apps.icon(getContext(), p.substring(6));
                        if (b != null) return ok("image/png", new ByteArrayInputStream(b), "max-age=31536000");
                    } else if (p.startsWith("/pic/")) {
                        File f = new File(new File(getContext().getFilesDir(), "pic"), new File(p).getName());
                        return ok("image/*", new FileInputStream(f), "max-age=31536000");
                    } else if (p.startsWith("/ui/") && !p.contains("..")) {
                        String type = TYPES.get(p.substring(p.lastIndexOf('.') + 1));
                        InputStream in = getContext().getAssets().open(p.substring(1));
                        return ok(type == null ? "application/octet-stream" : type, in, "no-cache");
                    }
                } catch (IOException e) {
                    // answered below: there is no such file
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        private WebResourceResponse ok(String type, InputStream in, String keep) {
            boolean words = List.of("text/html", "text/javascript", "text/css").contains(type);
            return new WebResourceResponse(type, words ? "utf-8" : null, 200, "OK", Map.of("Cache-Control", keep), in);
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            dead = true;
            host.gone();
            return true;
        }
    }
}
