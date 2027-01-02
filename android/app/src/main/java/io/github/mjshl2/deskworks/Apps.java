package io.github.mjshl2.deskworks;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import java.io.ByteArrayOutputStream;
import java.text.Collator;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The installed apps, and their pictures. */
final class Apps {
    private static final int ICON = 144;

    private Apps() {}

    static JSONArray list(Context c) {
        PackageManager pm = c.getPackageManager();
        List<JSONObject> out = new ArrayList<>();
        for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
            ActivityInfo a = r.activityInfo;
            if (a.packageName.equals(c.getPackageName())) continue;
            long at = 0;
            try {
                at = pm.getPackageInfo(a.packageName, 0).lastUpdateTime;
            } catch (PackageManager.NameNotFoundException ignored) {
                continue;
            }
            try {
                out.add(new JSONObject()
                        .put("id", a.packageName + "/" + a.name)
                        .put("name", String.valueOf(r.loadLabel(pm)))
                        .put("icon", "/icon/" + at + "/" + a.packageName + "/" + a.name)
                        .put("sys", (a.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0));
            } catch (JSONException ignored) {
                // none of these can be NaN, the only thing that throws here
            }
        }
        Collator by = Collator.getInstance();
        out.sort((x, y) -> by.compare(x.optString("name"), y.optString("name")));
        return new JSONArray(out);
    }

    static ComponentName name(String id) {
        int i = id.indexOf('/');
        return i < 1 ? null : new ComponentName(id.substring(0, i), id.substring(i + 1));
    }

    /** path: when the app was last updated, its package and its activity, as list() wrote them */
    private static Bitmap draw(Context c, String path, int size) {
        String[] p = path.split("/");
        if (p.length != 3) return null;
        try {
            Drawable d = c.getPackageManager().getActivityIcon(new ComponentName(p[1], p[2]));
            Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            d.setBounds(0, 0, size, size);
            d.draw(new Canvas(b));
            return b;
        } catch (PackageManager.NameNotFoundException e) {
            return null;
        }
    }

    static byte[] icon(Context c, String path) {
        Bitmap b = draw(c, path, ICON);
        if (b == null) return null;
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, o);
        b.recycle();
        return o.toByteArray();
    }

    /** The underside of each icon in 48 steps, so slime and icicles can hang from its real outline. */
    static JSONArray edges(Context c, JSONArray icons) throws JSONException {
        final int n = 48;
        int[] px = new int[n * n];
        JSONArray all = new JSONArray();
        for (int i = 0; i < Math.min(200, icons.length()); i++) {
            String s = icons.optString(i);
            Bitmap b = s.startsWith("/icon/") ? draw(c, s.substring(6), n) : null;
            if (b == null) {
                all.put(JSONObject.NULL);
                continue;
            }
            b.getPixels(px, 0, n, 0, 0, n, n);
            b.recycle();
            JSONArray e = new JSONArray();
            for (int x = 0; x < n; x++) {
                int y = n - 1;
                while (y >= 0 && (px[y * n + x] >>> 24) <= 150) y--;
                e.put(y < 0 ? -1 : (y + 1) / (double) n);
            }
            all.put(e);
        }
        return all;
    }
}
