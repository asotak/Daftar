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

1. Work on `feature/android-capacitor`; do not commit Android changes directly to `main`.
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
- npm lockfile still needs generation and commit; dependency installation/build verification is in CI.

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

## Current status

- Branch created from `main`: `feature/android-capacitor`; draft PR #17 is open and unmerged.
- Added `scripts/build-mobile-web.js` to stage a separate `mobile/www` bundle with root app files and JS modules while removing PWA manifest/service-worker registration from the Android bundle.
- Added staging regression test and dedicated GitHub Actions workflow. Both initial staging-tests and node-tests passed. They were re-triggered after latest changes.
- Added pinned Capacitor 8.6.3 package metadata and isolated JSON Capacitor config. The first CI attempt successfully staged assets and installed npm dependencies, then exposed that TypeScript is not installed for a TS config; switched to JSON config to avoid adding that dependency. The new CI attempt is pending.
- Added Android debug-build workflow. It generates native project in the runner, builds debug APK, and uploads artifact if successful.
- No changes to `main`, no OAuth work, and no native Android project committed yet.
