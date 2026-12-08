# S-TAXI Kovilpatti — Google Play Store Launch Guide

This repository already contains:
- `backend/` — FastAPI + Supabase + Firebase Auth + Credential Auth + Payments/Ratings/Driver APIs
- `web/` — React + Vite PWA website (ready to test & customize UI/UX right now)
- `app/` — Flutter Android app foundation (`lib/`, `assets/`, `pubspec.yaml`, `firebase.json`)

There are **two ways** to publish S-TAXI on the Google Play Store:
- **Path A (Recommended for production):** Build the **Flutter Android App (`app/`)** as a signed `.aab` (App Bundle).
- **Path B (Fastest launch from Website):** Wrap the deployed **`web/` HTTPS URL** into an Android App Bundle using **PWABuilder / Google Bubblewrap (TWA)** once the website UI/UX is finalized.

---

## Path A: Native Flutter Android App (`app/`) → Google Play Store

### 1. Generate the Android native project & change Package ID
Currently `app/android/` is not generated in the repo (`app/pubspec.yaml` notes that `com.example.s_taxi` is a placeholder). Play Store **rejects** `com.example.*` package names.

Run on your machine inside `s-taxi-main/app`:
```bash
flutter create --org com.staxi.kovilpatti --project-name s_taxi .
flutter pub get
dart run flutter_launcher_icons
dart run flutter_native_splash:create
```
Verify `android/app/build.gradle` (or `build.gradle.kts`) has:
- `applicationId = "com.staxi.kovilpatti.s_taxi"` (or `"com.staxi.kovilpatti"`)
- `minSdk = 23` (required by recent Firebase Auth)
- `targetSdk = 35` (Play Store requires targeting API 34/35)

### 2. Deploy Backend & Configure Production API URL
Play Store apps cannot connect to `127.0.0.1` or `10.0.2.2`.
1. Deploy `backend/` to a cloud host with HTTPS (Render, Railway, Cloud Run, or VPS with Nginx + SSL).
2. Run `backend/supabase_schema.sql` (or `supabase_migration_003.sql` + `supabase_migration_004.sql`) in Supabase SQL Editor.
3. Set all environment variables from `backend/.env.example` (plus `AUTH_TOKEN_SECRET` & `BUSINESS_UPI_VPA`).
4. Replace OSM demo tiles/Nominatim/OSRM (`maps_service.py`, `geocode_service.py`, `map_fare_screen.dart`) with a commercial tile/routing provider (Mapbox, Geoapify, or Google Maps) before high traffic.

### 3. Re-register Android Package in Firebase
Because the package name changed from `com.example.s_taxi` to `com.staxi.kovilpatti`:
1. Open Firebase Console (`fir-taxi-b64b0`) → Add Android app with your new `applicationId`.
2. Add both your **debug SHA-1** and **release keystore SHA-1 / SHA-256** (`keytool -list -v -keystore upload-keystore.jks`).
3. Download the new `google-services.json` into `app/android/app/google-services.json`.

### 4. Create Release Upload Keystore (Keep Safe!)
```bash
keytool -genkey -v -keystore s-taxi-upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias staxi
```
Configure `android/key.properties` and `android/app/build.gradle` `signingConfigs.release`. **Never commit `.jks` or `key.properties` to Git.**

### 5. Build Signed Android App Bundle (`.aab`)
```bash
flutter build appbundle --release --dart-define=API_BASE_URL=https://api.yourdomain.com
```
Output file: `build/app/outputs/bundle/release/app-release.aab`.

---

## Path B: Fast Launch via Website (TWA / Bubblewrap)
Once you finish customizing `web/` and deploy it to an HTTPS domain (Vercel, Netlify, or Cloudflare Pages):
1. Verify `web/public/manifest.json` and `logo_square.png` load cleanly over HTTPS.
2. Run Bubblewrap (`npm i -g @bubblewrap/cli`):
   ```bash
   bubblewrap init --manifest https://yourdomain.com/manifest.json
   bubblewrap build
   ```
3. Upload the generated `.aab` and add `.well-known/assetlinks.json` to `web/public/.well-known/assetlinks.json` so the address bar is hidden in full-screen app mode.

---

## Google Play Console Checklist (Mandatory for Approval)
1. **Google Play Developer Account** ($25 one-time registration + ID verification).
2. **Store Listing Assets**:
   - App icon: 512×512 PNG (`logo_square.png`)
   - Feature graphic: 1024×500 PNG
   - At least 2–4 phone screenshots (Customer booking, OTP screen, Driver Console, UPI Checkout)
3. **Privacy Policy URL** (required since app collects Name, Phone, Location, and Payment info — host a `/privacy` page on your website).
4. **Data Safety Form**: Declare Location (coarse/precise for pickup/drop), Personal Info (Name, Phone, Email/User ID), and App Activity/Payments.
5. **Account Deletion Requirement**: Play Store requires an in-app and web link to request account deletion.
6. **12 Testers for 14 Days Rule** (for new personal Play Console accounts created after Nov 2023): Run a **Closed Testing** track with at least 12 opted-in testers continuously for 14 days before applying for Production access.
