# Android / Capacitor preparation roadmap

## Repository baseline (checked on 2026-12-01)

- The app is a static, single-page HTML application; the main entry point is `index.html`.
- Initially there was no `package.json`, npm build step, or compiled web output directory.
- App modules and tests are plain JavaScript under `js/` and `tests/`.
- The PWA uses `manifest.webmanifest` and `sw.js`; the service worker cache is versioned (`v63` at baseline).
- The HTML loads Google Identity Services from `https://accounts.google.com/gsi/client`, so Drive sign-in needs special investigation in a native Android wrapper.
- Existing web deployment is GitHub Pages; keep the root static web/PWA deployment unchanged during Android work.
- Existing local data storage: legacy case data in localStorage and attachments in IndexedDB. Android WebView persistence must be tested before any data migration or real client use.

## Safety / working rules

1. Work on an isolated Android integration branch based on the latest `main`; do not commit Android-only changes directly to `main`.
2. Preserve the current web/PWA entry point, data key, backup format, and attachment storage.
3. No real client records for Android testing. Use synthetic cases and sample files.
4. Any proposed migration or storage change requires backup, test coverage, and explicit review.
5. Keep Google Drive OAuth credentials out of repository commits and investigate Android OAuth configuration separately.

## Planned stages

### A. Android scaffolding
- Capacitor version pinned to 8.6.3 in package metadata.
- Added `package.json` scripts for staging/testing and Capacitor sync.
- Added `capacitor.config.json` with `webDir: mobile/www`; the Android app staging target is isolated from root web files.
- Added CI workflow to install pinned dependencies, stage app assets, generate a temporary Android project, sync, build debug APK, and upload APK artifact (7-day retention). This is a build probe; native generated project isn't yet checked into source.
- `package-lock.json` is committed; CI uses `npm ci` to enforce the pinned dependency graph.

### B. WebView compatibility
- Verify safe-area layout, status/navigation bars, Android back navigation, file picker behavior, downloads, document viewing, and keyboard interactions.
- Confirm IndexedDB/localStorage persistence and offline behavior in WebView.
- Ensure native app does not register or depend on the PWA service worker unnecessarily; validate separation.

### C. Google Drive OAuth
- Test the existing GIS flow in Android WebView; do not assume it works.
- If unsupported, use system-browser OAuth with Android app identity/deep links and a suitable native/plugin approach.
- Verify backup and restore, encrypted backup password handling, and attachment payloads.

### D. Automated build and device validation
- Verify CI staging tests and debug Android build.
- Produce a test APK artifact for user installation if CI succeeds.
- Test backup/restore, offline operation, attachment open/download, app restart, and failure cases with synthetic data.

### E. Release
- Prepare signed release APK/AAB only after device tests.
- Protect and back up signing key material; never commit secrets.
- Document install/update and recovery steps.

## Current status (2026-12-04)

- The earlier draft PR #17 / branch `feature/android-capacitor` is stale and diverged from current web `main`; it is not the integration base.
- A clean working branch, `android/rebase-current-web-2026-12-04`, was created from current `main`. All work remains isolated there pending review; no merge or deployment is authorized.
- The Android bundle stages the current root `index.html` and all current `js/` modules into `mobile/www`, while removing only the PWA manifest and service-worker registration from the staged copy.
- The native Google sign-in bridge is loaded only when Capacitor reports a native platform. The web/PWA continues to use its existing Google Identity Services flow. Android OAuth still requires device-level verification with the configured Google project.
- Staging tests assert that the current legal calculation modules are copied byte-for-byte from the web source, and that the staged app retains the current SAMISA identity and Android-only bridge.
- The debug workflow builds a test-only APK, uses version name `42613-1.0.29`, and assigns a separate increasing Android `versionCode` from the workflow run number. This is not a signed release build.
- The generated native Android project remains temporary in CI; no Android Studio project is committed.
- Not yet validated on a physical Android device: localStorage / IndexedDB persistence across restart, file picker and downloads, document viewing, keyboard / back navigation, offline behavior, and Google Drive sign-in / encrypted backup restore.
- Do not use real client records for device testing. Use synthetic cases and sample attachments. No storage migration or backup-format change is part of this work.
