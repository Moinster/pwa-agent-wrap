# Wrap with Capacitor for App Store / Managed Google Play

Use this when you need:

- Distribution through the public App Store / Play Store (or private Apple Business Manager / Managed Google Play).
- Native push notifications (especially on iOS pre-16.4).
- Native file system access for large uploads.
- Broker-based SSO that shares state with the device's Microsoft Authenticator app.

> If pure-PWA + Intune Web Clip works, prefer it — fewer moving parts. Reach for Capacitor when one of the bullets above is a hard requirement.

## 1. Add Capacitor

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init "<Agent Display Name>" com.yourorg.youragent --web-dir=dist
npm run build
npx cap add ios
npx cap add android
```

## 2. Update MSAL redirect URI

Add the Capacitor scheme to your Entra SPA app registration (see [SETUP.md](SETUP.md) §1b):

- iOS: `msauth.com.yourorg.youragent://auth`
- Android: `msauth://com.yourorg.youragent/<base64-keystore-signature>`

In `.env.local` (or per-platform build env), set `VITE_ENTRA_REDIRECT_URI` to the platform's scheme. You'll typically have two builds (web + native) using different env files.

## 3. Native SSO (recommended)

Pure JavaScript MSAL works inside Capacitor's WebView, but it cannot reuse the device's Microsoft Authenticator broker state — users will sign in once per app even if they're already signed into other Microsoft apps.

For true broker SSO, add a native MSAL bridge:

- **iOS:** add `MSAL` via CocoaPods to `ios/App/Podfile`, write a small Capacitor plugin (or use a community one like `capacitor-msauth`) that calls the native `MSALPublicClientApplication`. Marshal the resulting token back to JS and feed it to the chat surface directly (bypass MSAL.js).
- **Android:** add `com.microsoft.identity.client:msal` to `android/app/build.gradle`. Use the same Capacitor plugin pattern.

The `src/auth/AuthShell.tsx` is structured so you can replace the MSAL.js path with a native bridge that resolves to an `AccountInfo`-shaped object plus a token-acquire function — everything downstream (Direct Line broker, SSO middleware) keeps working.

## 4. Native plugins worth adding

```bash
npm install @capacitor/app @capacitor/filesystem @capacitor/camera @capacitor/share @capacitor/push-notifications @capacitor/status-bar
```

- `@capacitor/filesystem` + `@capacitor/camera` → bypass PWA file-picker constraints for large file uploads (then post to Direct Line via the WebChat API).
- `@capacitor/push-notifications` → register with APNs / FCM; relay to your backend or use Notification Hubs.
- `@capacitor/status-bar` → respect the brand color on iOS notch / Android status bar.

## 5. Build & sign

```bash
npx cap sync
npx cap open ios       # opens Xcode — set bundle ID, signing team, push capability
npx cap open android   # opens Android Studio — set applicationId, signing config, FCM
```

## 6. Distribute

- **iOS public:** App Store Connect → TestFlight → App Store review.
- **iOS private:** Apple Business Manager + Custom App distribution (no App Store review for private apps).
- **Android public:** Play Console → internal testing track → production.
- **Android private:** Managed Google Play → private app published only to your organization → assigned via Intune.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| MSAL redirect lands in Safari/Chrome instead of returning to the app | Check the URL scheme matches the Entra redirect URI exactly, including case. |
| File upload picks files but they never reach the agent | WebView blob URLs can confuse Direct Line; use `@capacitor/filesystem` to read the file and pass an `ArrayBuffer` to the chat store. |
| Push token doesn't reach your backend | APNs sandbox vs prod mismatch — sandbox tokens never work in TestFlight. |
| White screen on first launch | Capacitor served `dist/` but Vite asset paths are absolute; set `base: './'` in `vite.config.ts` for native builds. |
