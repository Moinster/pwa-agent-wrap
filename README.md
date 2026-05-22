<p align="center">
  <img src="./Designer.png" alt="Wrap it. Ship it. PWA it!" width="480" />
</p>

# PWA Agent Wrap

A config-driven Progressive Web App template that turns a **Microsoft Copilot Studio agent** into a standalone, brandable app — installable on iOS, Android, Windows, and macOS — with seamless **Entra ID SSO** (workforce, External ID, or federated Google/Okta).

> **Agent = App.** Clone this repo, set a handful of env vars, deploy — you have a published agent app, ready to push to managed devices via Intune or wrap with Capacitor for App Store / Managed Google Play.

---

## What you get

- **React + Vite + TypeScript** SPA, installable as a PWA (vite-plugin-pwa).
- **`botframework-webchat`** chat surface (loaded from Microsoft's CDN — full markdown, adaptive cards, file upload, inline image rendering) with theming.
- **MSAL.js** authentication (redirect flow — required for iOS standalone PWAs).
- **Direct Line token broker** on Azure Static Web Apps Functions — the bot secret never ships to clients.
- **SSO middleware** that intercepts the agent's OAuth handshake so users never see a second sign-in prompt.
- **`staticwebapp.config.json`** with CSP locked down to only the hosts the chat needs.
- **GitHub Actions** CI/CD pipeline.
- Per-agent customization driven by **env vars + runtime `/config.json`** — one repo, many agents.

## Repo layout

```
.
├── public/
│   ├── config.json            # runtime-overridable agent identity & theme
│   └── favicon.svg
├── scripts/
│   └── generate-icons.mjs     # PWA icons from the favicon SVG
├── src/
│   ├── auth/                  # MSAL setup & redirect-flow shell
│   ├── chat/                  # WebChat surface + token hook + SSO middleware
│   ├── components/AppShell.tsx
│   ├── config/agentConfig.ts  # env + runtime config loader
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── api/                       # Azure Static Web Apps managed Functions
│   └── src/
│       ├── directline-token.ts
│       ├── refresh-token.ts
│       └── shared/auth.ts     # SWA principal + Bearer JWT validation
├── staticwebapp.config.json   # routes, auth, CSP, security headers
├── .github/workflows/azure-static-web-apps.yml
└── docs/
    ├── SETUP.md
    ├── AGENT-CHECKLIST.md
    ├── DISTRIBUTE-INTUNE.md
    ├── CAPACITOR.md
    └── LIMITATIONS.md
```

## Quick start

1. **Install prerequisites:** Node ≥ 20, Azure Functions Core Tools v4, SWA CLI (`npm i -g @azure/static-web-apps-cli`).
2. **Install dependencies:**
   ```bash
   npm install
   npm install --prefix api
   ```
3. **Configure:** copy `.env.example` → `.env.local` and `api/local.settings.json.example` → `api/local.settings.json`. Fill in your Entra tenant/client IDs and the Copilot Studio Direct Line secret.
4. **Generate PWA icons:** `npm run icons:generate`.
5. **Run locally with SWA emulator (handles auth proxy + Functions):**
   ```bash
   npm run build --prefix api    # one-time, then `npm run watch --prefix api` in another shell
   npm run swa:start
   ```
   Open <http://localhost:4280>.
6. **Sign in** → confirm the agent connects and greets you.

See **[docs/SETUP.md](docs/SETUP.md)** for full provisioning steps (Entra app registrations, Copilot Studio configuration, SWA secrets).

## Deploying a new agent (repeatable workflow)

Per agent you want to ship:

1. Fork or branch this repo.
2. Edit `.env.local` (build-time identity + auth) and `public/config.json` (runtime branding).
3. Drop a 64×64+ logo SVG over `public/favicon.svg`; run `npm run icons:generate`.
4. Set GitHub Actions secrets (`AZURE_STATIC_WEB_APPS_API_TOKEN`) and variables (the `VITE_*` set).
5. Provision the Azure Static Web App resource (Azure Portal → Static Web Apps → create → connect to your fork) — the workflow will deploy on push.
6. Configure SWA Application Settings: `DIRECT_LINE_SECRET`, `ENTRA_TENANT_ID`, `ENTRA_API_CLIENT_ID`, `ALLOWED_ORIGINS`.
7. Follow **[docs/AGENT-CHECKLIST.md](docs/AGENT-CHECKLIST.md)** to wire Copilot Studio.

## Distribution

| Target | Effort | Guide |
| --- | --- | --- |
| Public URL + "Add to Home Screen" | None — ships by default | — |
| Intune Web Clip (iOS) / web shortcut (Android) | Low | [docs/DISTRIBUTE-INTUNE.md](docs/DISTRIBUTE-INTUNE.md) |
| App Store / Managed Google Play via Capacitor | Medium | [docs/CAPACITOR.md](docs/CAPACITOR.md) |

## Known limitations

See **[docs/LIMITATIONS.md](docs/LIMITATIONS.md)** — covers iOS PWA storage, push notifications, file-upload size caps, and streaming behavior.

## License

[MIT](LICENSE) — use it, fork it, ship it, sell it. No warranty.
