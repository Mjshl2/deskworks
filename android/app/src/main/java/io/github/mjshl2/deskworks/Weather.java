package io.github.mjshl2.deskworks;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Open-Meteo's forecast for the place in the settings, the same way the Windows program gets it. No account needed. */
final class Weather {
    private static final long FRESH = 12 * 60_000L;

    private Weather() {}

    private static JSONObject get(String url) throws IOException, JSONException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(12_000);
        h.setReadTimeout(12_000);
        try {
            if (h.getResponseCode() != 200) throw new IOException("HTTP " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                return new JSONObject(new String(o.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            h.disconnect();
        }
    }

    private static JSONObject locate(String q) throws IOException, JSONException {
        boolean us = q.matches("\\d{5}(-\\d{4})?");
        if (us) {
            q = q.substring(0, 5);
            try {
                JSONObject p = get("https://api.zippopotam.us/us/" + q).getJSONArray("places").getJSONObject(0);
                return new JSONObject().put("name", p.getString("place name")).put("region", p.getString("state abbreviation"))
                        .put("lat", p.getDouble("latitude")).put("lon", p.getDouble("longitude"));
            } catch (IOException | JSONException ignored) {
                // the other service knows most ZIP codes too
            }
        }
        JSONArray r = get("https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name="
                + URLEncoder.encode(q, "UTF-8") + (us ? "&countryCode=US" : "")).optJSONArray("results");
        if (r == null || r.length() == 0) throw new FileNotFoundException(q);
        JSONObject p = r.getJSONObject(0);
        return new JSONObject().put("name", p.getString("name")).put("region", p.optString("admin1", p.optString("country")))
                .put("lat", p.getDouble("latitude")).put("lon", p.getDouble("longitude"));
    }

    /** What the page expects on its "weather" line, or null when what it has is still fresh. */
    static synchronized JSONObject update(Context c, boolean force) throws JSONException {
        String zip = Store.settings(c).optString("zip").trim();
        if (zip.isEmpty()) return null;
        JSONObject was = Store.read(c, "weather.json");
        boolean same = was != null && zip.equals(was.optString("zip"));
        if (same && !force && System.currentTimeMillis() - was.optLong("at") < FRESH) return null;
        try {
            JSONObject loc = same && was.has("loc") ? was.getJSONObject("loc") : locate(zip);
            JSONObject d = get("https://api.open-meteo.com/v1/forecast?latitude=" + loc.getDouble("lat") + "&longitude=" + loc.getDouble("lon")
                    + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m"
                    + "&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max"
                    + "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&timeformat=unixtime&forecast_days=6");
            JSONObject wx = new JSONObject().put("zip", zip).put("at", System.currentTimeMillis()).put("loc", loc).put("d", d);
            Store.write(c, "weather.json", wx.toString());
            return new JSONObject().put("wx", wx);
        } catch (FileNotFoundException e) {
            return new JSONObject().put("wx", JSONObject.NULL).put("error", "Couldn't find that ZIP code.");
        } catch (IOException | JSONException e) {
            return new JSONObject().put("wx", same ? was : JSONObject.NULL).put("error", "Couldn't reach the weather service. Trying again soon.");
        }
    }
}
