# Askari Solar Energy — Production Deployment & Android Build Guide

This repository runs as **one unified codebase** targeting **Desktop Web**, **Mobile Web**, **Installable PWA**, **Firebase Hosting**, and **Android APK / AAB (Capacitor)** using the existing Firebase project (`august-repeater-vg33w`).

---

## 1. Prerequisites

- **Node.js** `22.x` & `npm`
- **Firebase CLI**: `npm install -g firebase-tools` (or run `npx firebase`)
- **For Android APK / AAB builds**:
  - **JDK 21** (`JAVA_HOME` configured)
  - **Android Studio** + **Android SDK** (API 36 / `ANDROID_HOME` configured)

---

## 2. Firebase Hosting + Firestore Rules Deployment (Web & PWA)

1. Sign in and confirm active project (`august-repeater-vg33w`):
   ```bash
   firebase login
   firebase use august-repeater-vg33w
   ```

2. Build production Web + PWA bundle (`dist/`):
   ```bash
   npm install
   npm run build
   ```

3. Deploy Web App + PWA to Firebase Hosting:
   ```bash
   firebase deploy --only hosting
   ```
   (If you also need to sync Firestore security rules or indexes:)
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 3. Firebase Console Setup for Android Google Sign-In

1. Open **Firebase Console → Project `august-repeater-vg33w` → Project Settings**.
2. Under **Your apps**, click **Add app → Android**:
   - **Android package name**: `com.askarisolar.energy`
   - **App nickname**: `Askari Solar Energy`
3. Add your **Debug** and **Release** SHA-1 and SHA-256 certificate fingerprints:
   ```bash
   # Debug keystore SHA-1 & SHA-256 (macOS / Linux)
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android

   # Release keystore SHA-1 & SHA-256
   keytool -list -v -keystore /path/to/askari-release.keystore -alias askari-solar
   ```
4. Download `google-services.json` from Firebase Console and place it at:
   ```text
   android/app/google-services.json
   ```
   `android/app/build.gradle` automatically detects `google-services.json` and applies `com.google.gms.google-services`.
5. Ensure **Google** sign-in provider and **Email/Password** provider remain enabled under **Firebase Console → Authentication → Sign-in method**.

---

## 4. Build Android APK & Play Store AAB Locally

1. Build the latest production web bundle and sync assets + Capacitor plugins into `/android`:
   ```bash
   npm run cap:sync
   ```

2. **Build Debug APK** (for testing directly on Android phones):
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   Output APK path:
   `android/app/build/outputs/apk/debug/app-debug.apk`

3. **Build Signed Release APK / AAB** (Play Store):
   - Open in Android Studio via `npm run cap:open`, then use **Build → Generate Signed App Bundle / APK**.
   - Or configure signing in `android/app/build.gradle` / keystore properties and run:
     ```bash
     cd android
     ./gradlew assembleRelease
     ./gradlew bundleRelease
     ```
   Output files:
   - Release APK: `android/app/build/outputs/apk/release/app-release.apk`
   - Release AAB: `android/app/build/outputs/bundle/release/app-release.aab`

---

## 5. Verification Checklist

- [ ] Desktop & Mobile browser: Home, Categories, Product Detail, Cart, Checkout (COD), Orders, Profile, and Admin panel work cleanly.
- [ ] PWA: Install prompt works on Chrome/Edge/Android (`manifest.webmanifest` + `sw.js`); Safari iOS instructions display cleanly; Admin & Firestore traffic is never cached stale.
- [ ] Android APK: App opens with Askari Solar splash/icon, Customer email/password + Google Sign-In works via `google-services.json`, hardware Back button steps through screens before exit, and Admin route remains strictly protected by `users/{uid}.role === "admin"`.
