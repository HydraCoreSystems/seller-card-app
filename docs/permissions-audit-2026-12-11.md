# Android permissions audit, December 11, 2026

Audited finished manifest: Skrybix build 13, package `com.gatheringmoss.sellercard`, versionCode 13, version 1.1.0, minSdkVersion 24, targetSdkVersion 36, read from the December 11, 2026 audit manifest. This note records where each entry came from as far as the source tree and `node_modules` prove it, and what was done about it in `app.json`.

No bundle was built in this pass. The finished manifest of the next build must be read again and saved with that build report before anyone says these dispositions landed. `blockedPermissions` in Expo config writes `tools:node="remove"` into the final AndroidManifest.xml, and `android.allowBackup` sets `android:allowBackup`, per the installed `@expo/config-types` and `@expo/config-plugins` code.

## Uses permission entries in build 13

| Entry | Source as proven locally | Disposition |
| --- | --- | --- |
| `android.permission.CAMERA` | `app.json`, and the `expo-image-picker` Android manifest | Keep. Sellers take item photos. |
| `android.permission.INTERNET` | Expo base manifest in `@expo/config-plugins` `withAndroidBaseMods.js`, and `expo-file-system` | Keep. Store billing, the checkout form page read, and links need it. |
| `android.permission.READ_EXTERNAL_STORAGE`, maxSdkVersion 32 | Expo base manifest, plus `expo-media-library`, `expo-image-picker` and `expo-file-system` manifests and plugins | Keep, capped at SDK 32. See legacy storage below. |
| `android.permission.READ_MEDIA_VISUAL_USER_SELECTED` | `expo-media-library` manifest and config plugin | Keep. The media library and image picker read partial photo access state on newer Android. The app does not ask for broad photo access, and `READ_MEDIA_IMAGES` stays blocked. |
| `android.permission.VIBRATE` | Expo base manifest optional permissions in `withAndroidBaseMods.js`. No app haptics or vibration call exists. | Blocked in `app.json`. |
| `android.permission.WRITE_EXTERNAL_STORAGE`, maxSdkVersion 32 | Expo base manifest, plus `expo-media-library`, `expo-image-picker` and `expo-file-system` | Keep, capped at SDK 32. See legacy storage below. |
| `com.android.vending.BILLING` | `expo-iap` Android manifest | Keep. Google Play subscriptions. |
| `android.permission.USE_BIOMETRIC` | `androidx.biometric:biometric:1.1.0`, an `expo-secure-store` Android dependency. The secure store library own manifest is empty, and app code uses secure store plainly with no biometric call and no `requireAuthentication`. | Blocked in `app.json`. |
| `android.permission.USE_FINGERPRINT` | Same `androidx.biometric` dependency through `expo-secure-store` | Blocked in `app.json`. |
| `com.gatheringmoss.sellercard.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | AndroidX core surface. `expo-modules-core` depends on `androidx.core:core-ktx:1.17.0`, and the finished application names `androidx.core.app.CoreComponentFactory`. | Keep. A signature level guard for dynamic receivers, not a data permission. |
| `android.permission.ACCESS_NETWORK_STATE` | Not in any app, Expo plugin or library manifest in the JavaScript tree. It arrives with the Google native library surface in the finished bundle, beside ML Kit, data transport and Play components. The exact AAR is not in this tree. | Keep for now and name the exact AAR from the next build manifest merge report. It reads network state only. |
| `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE` | Google Play native library surface in the finished bundle, beside Play billing and Play core. The exact AAR is not in this tree. | Keep for now and name the exact AAR from the next build manifest merge report. No app code reads an install referrer. |

`DUMP` and `BIND_JOB_SERVICE` in build 13 are component permission attributes on AndroidX profile installer and Google data transport components, not uses permission entries.

Already blocked before this pass and still blocked: `READ_MEDIA_IMAGES`, `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW`.

## Legacy storage

`android:requestLegacyExternalStorage="true"` in build 13 is forced by the `expo-media-library` config plugin, whose own comment says the flag is there so the media library keeps working across the scoped storage change. There is no `app.json` knob for it.

The write permission is load bearing on older Android in the installed library code. The app saves stamped photos through `MediaLibrary.requestPermissionsAsync(true)` and `saveToLibraryAsync`, and `expo-media-library` refuses that save below SDK 33 when `WRITE_EXTERNAL_STORAGE` is not granted. `expo-image-picker` also requires it for the camera below Android 10. The app supports SDK 24 and up, so blocking write storage would break stamped photo saving on older phones.

Read storage is declared, capped at SDK 32, by the image picker, media library and file system libraries for their older Android photo paths. App code launches the system picker and saves stamped copies write only, so read may be removable, but no SDK 24 to 32 phone was available in this pass to prove picking, screenshot reading and file restore still work without it. It stays capped at SDK 32 rather than risking the photo paths on older phones. Removing it needs that older Android phone proof first.

## Android backup

Build 13 had `android:allowBackup="true"`. That is the Expo config plugin default when `android.allowBackup` is unset, not a choice written in this app.

`app.json` now sets `allowBackup` to false. Skrybix records hold buyer names, notes and checkout addresses, and secure store is in the app, so the phone system backup should not copy app data on its own. The cost is plain: Android will not restore Skrybix data by itself onto a new phone. The seller routes that exist are the data export file in Settings, and Google Drive backup on iPhone and iPad. The repository privacy policy says the same.

## Still owed at build time

1. Read the finished manifest of the next bundle and save it with the build report.
2. Confirm biometric, fingerprint and vibrate are gone and `allowBackup` is false in the finished bundle, not only in config.
3. Save the manifest merge report so the exact AAR behind network state and install referrer is named.
4. On a real Android phone, take a photo, pick a photo, read a screenshot, save a stamped photo and restore a data file. An SDK 24 to 32 phone is the proof that would let read storage come out.

## Merge report result, bundle 16

Read from the build's manifest merge report (docs/verification/android-bundle-16.merge-report.txt):

1. `android.permission.ACCESS_NETWORK_STATE` comes from `com.google.android.datatransport:transport-backend-cct:3.1.8` and `transport-runtime:3.1.8` (Google Data Transport, which ML Kit and Play components use). It reads network state only. Kept, not blocked, because blocking a library permission without a phone run could break that library. Review again when a phone run exists.
2. `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE` comes from `com.android.installreferrer:installreferrer:2.2`. No app code reads an install referrer. Kept for now for the same reason; it is a candidate to block after phone proof of purchase and restore.
