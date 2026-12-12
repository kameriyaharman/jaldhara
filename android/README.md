# Jaldhara CRM — Android app

A small Android app that opens the live CRM full-screen and adds the phone features a browser tab lacks:
camera / gallery upload, GPS, real PDF save and WhatsApp share, printing, and opening WhatsApp / call / SMS links.

- CRM address: `CRM_URL` in `app/build.gradle`.
- Build: GitHub Actions (`.github/workflows/android.yml`) builds an **unsigned** APK and pushes it to the `apk-build` branch.
- Signing: done outside GitHub with the business's private key (kept with the project files, never in this repo).
  Keep that key safe: app updates must be signed with the same key or phones will refuse to install them.
- New version: bump `versionCode` / `versionName` in `app/build.gradle`.
