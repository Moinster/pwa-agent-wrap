# Distribute via Intune

Two paths, depending on platform — both result in a tile on the user's home screen / app drawer that opens the PWA in standalone (no browser chrome).

## iOS — Web Clip via Intune

1. Intune admin center → **Apps → iOS/iPadOS → Add → iOS web link**.
2. Configure:
   - **Name:** `<Agent Display Name>`
   - **App URL:** `https://<your-swa-hostname>/`
   - **Show as a full-screen web app:** Yes (this forces standalone, no Safari chrome).
   - **Require Safari to open URL on a managed device:** Yes.
   - **Pre-installed app:** No.
   - **Icon:** upload the 512×512 PNG from `public/icons/icon-512.png`.
3. **Assignments:** add the AAD group of pilot users.
4. (Optional) **App configuration policies → iOS** if you ever need to pass managed app config — not used by this template today.

> On supervised iOS devices, the Web Clip is "removable: false" by default and shows the icon you uploaded. On unsupervised devices the user can long-press to remove.

### Known iOS quirks

- The Web Clip uses a **separate storage partition** from Safari, so the user signs in once per Web Clip install.
- Push notifications work only on iOS 16.4+ AND only when the user explicitly grants permission inside the running PWA. They do **not** survive Web Clip reinstall.
- "Sign in with Microsoft" through Safari View Controller redirects back correctly because we use the redirect flow (not popup).

## Android — Web shortcut via Managed Google Play

1. Managed Google Play console → **Web apps** (in the gear menu) → **Create web app**.
2. Configure:
   - **Title:** `<Agent Display Name>`
   - **URL:** `https://<your-swa-hostname>/`
   - **Display:** Standalone
   - **Icon:** 512×512 PNG
3. Publish; wait ~10 minutes for indexing.
4. Intune admin center → **Apps → Android → Add → Managed Google Play app**, search for your web app, sync.
5. Assign to the same AAD group as iOS.

> Managed Play web apps install as a Trusted Web Activity wrapper, so the Android user gets a real app icon, standalone window, and the URL bar hidden. Auth uses Chrome Custom Tabs, which share the device's signed-in account state.

### Conditional Access compatibility

- For iOS Web Clips: Conditional Access can require **Intune compliant device** — the Web Clip respects this because Safari with corporate sign-in honors the device compliance signal.
- For Android Managed Play web apps: the device must be enrolled in Android Enterprise. Conditional Access works as for any other browser flow.

## Optional: app configuration

If you want to push environment-specific values (e.g., a different agent for dev vs prod) without rebuilding, host the PWA at distinct URLs (one SWA per environment) and create one Web Clip per environment. The runtime `/config.json` is the same — your build pipeline writes per-environment values.
