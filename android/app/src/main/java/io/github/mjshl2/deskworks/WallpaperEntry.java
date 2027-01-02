package io.github.mjshl2.deskworks;

import android.app.Activity;
import android.os.Bundle;

/** Deskworks in the list of places to get a wallpaper from: goes on to Android's preview of it. */
public final class WallpaperEntry extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        MainActivity.askWallpaper(this);
        finish();
    }
}
