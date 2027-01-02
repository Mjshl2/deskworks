# Deskworks for Android

Swell's scenes, water, weather, toys and icon effects as an Android home screen and live wallpaper.
For Android 10 and newer. The phone needs an up-to-date Android System WebView (any since 2023).

## Build

Open this folder in Android Studio, or run `./gradlew assembleDebug`. The app ends up in `app/build/outputs/apk/debug/`.

## How it fits together

- The pages come out of the newest Swell update in `../updates` while building (`app/ui.gradle`). A new Swell release
  reaches Android with the next build. If Swell changes one of the few lines that are adapted for Android, the build stops and says which.
- `app/src/main/assets-src` is what Android adds: `bridge.js` answers the page in place of the Windows program,
  `phone-settings.js` sets what differs on a phone, `phone.js` handles fingers, and `wall.*` is the live wallpaper.
- `app/src/main/java` is the app itself: apps and icons, weather, settings, the home screen and the wallpaper.

Everything here falls under the [Deskworks license](../LICENSE.txt).
