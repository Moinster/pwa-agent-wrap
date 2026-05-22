/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_AGENT_NAME: string;
  readonly VITE_AGENT_DISPLAY_NAME: string;
  readonly VITE_AGENT_GREETING?: string;
  readonly VITE_THEME_PRIMARY?: string;
  readonly VITE_THEME_ACCENT?: string;
  readonly VITE_LOGO_URL?: string;

  readonly VITE_ENTRA_CLIENT_ID: string;
  readonly VITE_ENTRA_AUTHORITY: string;
  readonly VITE_ENTRA_REDIRECT_URI?: string;
  readonly VITE_API_SCOPE: string;

  readonly VITE_TOKEN_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
