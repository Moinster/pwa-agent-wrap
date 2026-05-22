# Setup

End-to-end provisioning: Entra app registrations → Copilot Studio → Azure Static Web Apps → local dev.

## 1. Entra ID app registrations

You need **two** app registrations: one for the SPA (public client, PKCE) and one for the API (Functions). The SPA requests a custom scope exposed by the API; the Functions backend validates that scope's token.

> Use **Entra External ID** (CIAM) if you need to federate Google / Okta / SAML providers behind one sign-in. Use **workforce Entra** if M365 accounts are sufficient. The redirect URI patterns are identical; only the authority URL differs.

### 1a. API app registration

1. Entra admin center → **App registrations → New registration**.
   - Name: `<agent>-api`
   - Supported account types: single tenant (or multitenant if you need cross-tenant).
   - Redirect URI: leave blank.
2. Open the new app → **Expose an API → Set** the Application ID URI (accept default `api://<client-id>`).
3. **Add a scope:**
   - Name: `access_as_user`
   - Who can consent: Admins and users
   - Admin consent display name: `Access the agent API`
   - Admin consent description: `Allows the PWA to call the Direct Line token broker on behalf of the user.`
   - State: Enabled
4. Copy the API client ID — you'll need it as `ENTRA_API_CLIENT_ID` (in SWA settings) and as the audience portion of `VITE_API_SCOPE`.

### 1b. SPA app registration

1. **App registrations → New registration.**
   - Name: `<agent>-spa`
   - Account types: same as the API.
   - Redirect URI: **Single-page application**, value = `https://<your-swa-url>` (add `http://localhost:4280` later for dev).
2. **Authentication → Single-page application**: add additional URIs:
   - `http://localhost:4280` (SWA emulator)
   - `http://localhost:5173` (Vite dev — optional, only if you bypass SWA emulator)
   - Capacitor scheme (e.g. `msauth.com.yourorg.youragent://auth`) — only if shipping Capacitor builds.
3. **API permissions → Add a permission → My APIs → `<agent>-api` → `access_as_user`** → Add → Grant admin consent.
4. (Optional) **API permissions → Microsoft Graph → User.Read** — useful for displaying the user's photo/name.

Copy the SPA client ID → `VITE_ENTRA_CLIENT_ID`.

## 2. Copilot Studio configuration

See **[AGENT-CHECKLIST.md](AGENT-CHECKLIST.md)** for the per-agent steps. Summary:

- Set the agent's **Security → Authentication** to **Authenticate manually**.
- Configure the manual auth provider with the SPA app's client ID and the `access_as_user` scope.
- Enable the **Direct Line** channel; copy the secret.
- Enable **File upload** under agent capabilities.

## 3. Azure Static Web Apps resource

1. Portal → **Create a resource → Static Web App**.
2. Plan: Standard (Free won't let you set custom Application Settings beyond a small set, and you'll need them).
3. Deployment source: GitHub → pick your fork/branch.
4. Build preset: **Custom**; values:
   - App location: `/`
   - Api location: `api`
   - Output location: `dist`
5. After creation, **Configuration → Application Settings**, add:
   - `DIRECT_LINE_SECRET` = (from Copilot Studio Channels → Direct Line)
   - `ENTRA_TENANT_ID` = your tenant ID
   - `ENTRA_API_CLIENT_ID` = API app client ID from step 1a
   - `ENTRA_AUTHORITY_HOST` = `login.microsoftonline.com` (or `<tenant>.ciamlogin.com` for External ID)
   - `ALLOWED_ORIGINS` = your SWA hostname, e.g. `https://nice-grass-0123.azurestaticapps.net`
6. **Configuration → Identity** → enable system-assigned managed identity (optional, for Key Vault references).
7. In GitHub: **Settings → Secrets and variables → Actions**:
   - Secret: `AZURE_STATIC_WEB_APPS_API_TOKEN` (auto-created by the SWA resource).
   - Variables: the `VITE_*` set from `.env.example`.

## 4. Update `staticwebapp.config.json`

Replace `<TENANT_ID>` in the `azureActiveDirectory.registration.openIdIssuer` field with your tenant ID. If you don't need SWA's built-in Easy Auth (because you're handling auth with MSAL only), you can delete the entire `auth` block — the Functions still validate the bearer token via `api/src/shared/auth.ts`.

## 5. Local development

```bash
# one-time
npm install
npm install --prefix api
cp .env.example .env.local             # edit values
cp api/local.settings.json.example api/local.settings.json   # edit values
npm run icons:generate

# every session
npm run watch --prefix api     # terminal 1
npm run swa:start              # terminal 2 — http://localhost:4280
```

## 6. Verify

1. Visit <http://localhost:4280> → redirected to sign in.
2. Sign in with a test user.
3. Chat surface loads, agent greeting appears.
4. Type a message → response received.
5. (If the agent uses a connector) trigger a topic that calls Graph → succeeds without a second prompt.
6. Drag a file into the chat → agent receives it (verify via a topic that echoes `Activity.Attachments[0].Name`).
