package io.github.mjshl2.deskworks;

import android.content.Context;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONException;
import org.json.JSONObject;

/** The settings and the last weather, each in a small file. The home screen writes them and the wallpaper reads them. */
final class Store {
    private Store() {}

    static synchronized JSONObject read(Context c, String name) {
        File f = new File(c.getFilesDir(), name);
        if (!f.exists()) return null;
        try {
            return new JSONObject(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    /** Written beside the old file and then swapped, so losing power half way never costs the settings. */
    static synchronized void write(Context c, String name, String json) {
        File f = new File(c.getFilesDir(), name), t = new File(c.getFilesDir(), name + ".new");
        try (FileOutputStream o = new FileOutputStream(t)) {
            o.write(json.getBytes(StandardCharsets.UTF_8));
            o.getFD().sync();
        } catch (IOException e) {
            return;
        }
        if (!t.renameTo(f)) t.delete();
    }

    static JSONObject settings(Context c) {
        JSONObject s = read(c, "settings.json");
        JSONObject own = s == null ? null : s.optJSONObject("S");
        return own == null ? new JSONObject() : own;
    }
}
