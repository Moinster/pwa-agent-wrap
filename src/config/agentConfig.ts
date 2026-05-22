/**
 * Per-agent configuration. Loaded at runtime from `/config.json` so the same
 * build can be redeployed for multiple agents without rebuilding. Falls back
 * to Vite build-time env vars (VITE_*) when keys are missing.
 *
 * Auth/Entra values are *only* read from env vars — they must be baked into
 * the build because MSAL initialization happens before the runtime fetch.
 */
export interface AgentTheme {
  primary: string;
  accent: string;
  logoUrl: string;
}

export interface AgentConfig {
  agentName: string;
  displayName: string;
  greeting: string;
  theme: AgentTheme;
  tokenEndpoint: string;
}

export interface AuthConfig {
  clientId: string;
  authority: string;
  redirectUri: string;
  apiScope: string;
}

const DEFAULT_THEME: AgentTheme = {
  primary: '#0078D4',
  accent: '#005A9E',
  logoUrl: '/icons/icon-512.png'
};

export async function loadAgentConfig(): Promise<AgentConfig> {
  let runtime: Partial<AgentConfig> = {};
  try {
    const res = await fetch('/config.json', { cache: 'no-store' });
    if (res.ok) runtime = (await res.json()) as Partial<AgentConfig>;
  } catch {
    // ignore — fall through to env defaults
  }

  const env = import.meta.env;
  const theme: AgentTheme = {
    primary: runtime.theme?.primary ?? env.VITE_THEME_PRIMARY ?? DEFAULT_THEME.primary,
    accent: runtime.theme?.accent ?? env.VITE_THEME_ACCENT ?? DEFAULT_THEME.accent,
    logoUrl: runtime.theme?.logoUrl ?? env.VITE_LOGO_URL ?? DEFAULT_THEME.logoUrl
  };

  return {
    agentName: runtime.agentName ?? env.VITE_AGENT_NAME ?? 'agent',
    displayName: runtime.displayName ?? env.VITE_AGENT_DISPLAY_NAME ?? 'Copilot Agent',
    greeting: runtime.greeting ?? env.VITE_AGENT_GREETING ?? 'How can I help?',
    theme,
    tokenEndpoint: runtime.tokenEndpoint ?? env.VITE_TOKEN_ENDPOINT ?? '/api/directline-token'
  };
}

export function loadAuthConfig(): AuthConfig {
  const env = import.meta.env;
  if (!env.VITE_ENTRA_CLIENT_ID || !env.VITE_ENTRA_AUTHORITY || !env.VITE_API_SCOPE) {
    throw new Error(
      'Missing required Entra env vars: VITE_ENTRA_CLIENT_ID, VITE_ENTRA_AUTHORITY, VITE_API_SCOPE. Copy .env.example to .env.local.'
    );
  }
  return {
    clientId: env.VITE_ENTRA_CLIENT_ID,
    authority: env.VITE_ENTRA_AUTHORITY,
    redirectUri: env.VITE_ENTRA_REDIRECT_URI || window.location.origin,
    apiScope: env.VITE_API_SCOPE
  };
}
