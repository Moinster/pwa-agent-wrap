# Known Limitations

Be upfront with users about what a PWA-wrapped Copilot Studio agent can and cannot do compared to the native Copilot UI in M365.

## iOS PWA (and Web Clip) constraints

- **Storage:** WebKit caps PWA storage at roughly 1 GB per origin (was 50 MB historically; raised in iOS 17). Chat history beyond that gets evicted.
- **Push notifications:** Supported iOS 16.4+ only, only when the user adds to Home Screen (or installs the Web Clip), only after explicit grant inside the running app. They do not survive uninstall.
- **Background sync / periodic tasks:** Not supported on iOS. The PWA cannot poll for new messages in the background.
- **Web Clip vs user-installed PWA:** Intune Web Clips use a **separate storage partition** from Safari. Users sign in once per Web Clip and the session is independent.
- **Camera/microphone:** Work with permission, but speech recognition is sometimes flaky inside standalone PWAs on iOS. Use Capacitor if voice is required.

## Android PWA constraints

- More permissive than iOS overall. Push notifications, background sync, and large storage all work via Chrome/WebView.
- Managed Google Play "web apps" install as a Trusted Web Activity — fully standalone, but URL changes outside your declared origin will be opened in a browser, not the TWA.

## Copilot Studio / Direct Line constraints

- **File upload size:** Direct Line accepts attachments up to ~25 MB per file in practice. Your agent must have a topic that consumes `Activity.Attachments`; not all default topics do.
- **File types:** Copilot Studio restricts allowed file types per agent — configure in the agent's settings.
- **Streaming:** Whether tokens stream depends on the agent's generative orchestration setting. Without streaming, the full reply appears at once.
- **Adaptive Card actions:** `Action.OpenUrl`, `Action.Submit`, `Action.ShowCard`, and `Action.Execute` all work. Teams-specific `messageBack` invokes do **not** — they're a Teams-only contract.
- **Voice:** This template does not wire Direct Line Speech. The agent's voice replies are text only inside the PWA.
- **Web Chat bundle delivery:** The Web Chat React component is loaded from Microsoft's CDN (`https://cdn.botframework.com/botframework-webchat/4.18.0/webchat.js`) rather than bundled. This keeps the SPA bundle small and avoids RxJS 5 CommonJS interop issues with Vite, but means the first cold load over the network depends on the CDN being reachable. The PWA service worker caches the bundle on first load, so subsequent launches are offline-resilient.

## Authentication constraints

- **External ID limits:** Federation to arbitrary OIDC/SAML providers requires the External ID tenant to be on a paid plan. Free tier supports Microsoft + Google + Facebook only.
- **MSAL redirect on iOS standalone:** Works correctly with the redirect flow we use. Popup flow is **not** supported on iOS standalone PWAs and was deliberately avoided.
- **Capacitor + Authenticator broker SSO:** Requires native MSAL SDKs (see [CAPACITOR.md](CAPACITOR.md) §3). Pure JS MSAL works but won't reuse Authenticator state.
- **Conditional Access:** Honored for Web Clip and Capacitor flows. Pure browser flows on unmanaged devices won't satisfy "compliant device" requirements.

## Operational considerations

- **Single tenant only by default:** The token broker validates issuer against one tenant. To support guest users from other tenants, change `ENTRA_TENANT_ID` to `common` or `organizations` and audit the `audience` check in `api/src/shared/auth.ts`.
- **Per-agent secret rotation:** Direct Line secrets don't rotate automatically. Schedule a quarterly rotation: regenerate in Copilot Studio → update `DIRECT_LINE_SECRET` in SWA → no client redeploy needed.
- **Observability:** No telemetry is wired by default. Add Application Insights via the SWA "Application Insights" toggle and `applicationinsights` SDK in the Functions if you need traces.
