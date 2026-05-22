# Per-Agent Copilot Studio Checklist

Do this **once per agent** you want to wrap.

## 1. Enable Direct Line

1. Open the agent in Copilot Studio.
2. **Channels → Custom website / Direct Line → Enable**.
3. Copy the **secret** (not a token) — paste into the Static Web App's `DIRECT_LINE_SECRET` application setting.

## 2. Enable user authentication (manual / Entra)

The agent needs to know who the user is so connectors (Graph, SharePoint, etc.) can act on their behalf.

1. **Settings → Security → Authentication → Authenticate manually**.
2. Add a service provider entry:
   - Token URL: `https://login.microsoftonline.com/<tenant>/oauth2/v2.0/token`
   - Client ID: the SPA app registration's client ID (see [SETUP.md](SETUP.md) §1b)
   - Client secret: leave blank for SPA / public client flow (Copilot Studio supports tokenless flows)
   - Scopes: `api://<api-client-id>/access_as_user` (plus any downstream scopes like `User.Read` if the agent calls Graph directly)
   - Refresh URL: same as Token URL
3. Set **Require users to sign in** = on.
4. Save and publish.

> The PWA's SSO middleware (`src/chat/ssoMiddleware.ts`) will intercept the OAuth card the agent sends on first authenticated turn and silently return the MSAL-acquired token, so the user never sees the sign-in card.

## 3. Enable file upload

1. **Settings → Generative AI** (or agent settings, depending on version) → enable **File upload**.
2. Allowed file types: limit to what your topics actually consume.
3. If you have topics that should react to uploads, reference `Activity.Attachments[0]` in those topics.

## 4. Confirm topics work in the test panel

1. Open **Test your agent** in Copilot Studio.
2. Sign in with the test user.
3. Trigger a topic that uses a Graph or SharePoint action → confirm it succeeds.
4. Upload a small file → confirm a topic receives it.

## 5. Publish

- **Publish** the agent so the Direct Line channel serves the latest version.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| User sees a sign-in card on every connector call | OAuth middleware not intercepting | Confirm `connectionName` in the agent's auth config matches what's sent on the OAuth card; check browser console for `SSO handshake failed` warnings. |
| `401 unauthorized` from `/api/directline-token` | API audience mismatch | `VITE_API_SCOPE` must be `api://<api-client-id>/access_as_user`; SWA setting `ENTRA_API_CLIENT_ID` must be the same GUID. |
| `502 directline_token_failed` | Wrong secret or agent not published | Re-copy the Direct Line secret; ensure the agent is published. |
| File upload silently ignored | Topic doesn't consume `Attachments` | Add a topic that triggers on `Activity.Attachments != null`. |
| Token refresh loop | Clock skew on Functions host | Rare on SWA; check `expiresIn` returned vs. server time. |
