# Android / Capacitor preparation roadmap

## Repository baseline (checked on 2026-12-01)

- The app is a static, single-page HTML application; the main entry point is `index.html`.
- There is currently no `package.json`, npm build step, or compiled web output directory.
- App modules and tests are plain JavaScript under `js/` and `tests/`.
- The PWA uses `manifest.webmanifest` and `sw.js`; the service worker cache is versioned (`v63` at baseline).
- The HTML loads Google Identity Services from `https://accounts.google.com/gsi/client`, so Drive sign-in needs special investigation in a native Android wrapper.
- Existing web deployment is GitHub Pages; keep the root static web/PWA deployment unchanged during Android work.
- Existing local data storage: legacy case data in localStorage and attachments in IndexedDB. Android WebView persistence must be tested before any data migration or real client use.

## Safety / working rules

1. Work on `feature/android-capacitor`; do not commit Android changes directly to `main`.
2. Preserve the current web/PWA entry point, data key, backup format, and attachment storage.
3. No real client records for Android testing. Use synthetic cases and sample files.
4. Any proposed migration or storage change requires backup, test coverage, and explicit review.
5. Keep Google Drive OAuth credentials out of repository commits and investigate Android OAuth configuration separately.

## Planned stages

### A. Android scaffolding (next)
- Choose a supported Capacitor version and Node/JDK/Android SDK requirements based on current official docs.
- Add package metadata and dependency lockfile, reproducible scripts, and a dedicated Android web asset staging directory.
- Keep the original root files untouched for GitHub Pages.
- Add Capacitor config and Android project; determine a safe copy/build strategy for the root static app.

### B. WebView compatibility
- Verify safe-area layout, status/navigation bars, Android back navigation, file picker behavior, downloads, document viewing, and keyboard interactions.
- Confirm IndexedDB/localStorage persistence and offline behavior in WebView.
- Ensure native app does not register or depend on the PWA service worker unnecessarily; validate separation.

### C. Google Drive OAuth
- Test the existing GIS flow in Android WebView; do not assume it works.
- If unsupported, use system-browser OAuth with Android app identity/deep links and a suitable native/plugin approach.
- Verify backup and restore, encrypted backup password handling, and attachment payloads.

### D. Automated build and device validation
- Add CI checks for existing regression tests and Android build once scaffolding is ready.
- Produce a test APK artifact for user installation.
- Test backup/restore, offline operation, attachment open/download, app restart, and failure cases with synthetic data.

### E. Release
- Prepare signed release APK/AAB only after device tests.
- Protect and back up signing key material; never commit secrets.
- Document install/update and recovery steps.

## Current status

- Branch created from `main`: `feature/android-capacitor`.
- Added `scripts/build-mobile-web.js` to stage a separate `mobile/www` bundle with root app files and JS modules while removing PWA manifest/service-worker registration from the Android bundle.
- Added a staging regression test and dedicated GitHub Actions workflow.
- Staging script/test have been exercised locally with synthetic fixture files; the GitHub Actions checks are still running.
- No Android native project, Capacitor dependency, OAuth changes, or `main` branch changes have been made yet.
