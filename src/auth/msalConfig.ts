import {
  PublicClientApplication,
  type Configuration,
  type AccountInfo,
  type IPublicClientApplication,
  InteractionRequiredAuthError
} from '@azure/msal-browser';
import type { AuthConfig } from '../config/agentConfig';

export function createMsalInstance(cfg: AuthConfig): PublicClientApplication {
  const config: Configuration = {
    auth: {
      clientId: cfg.clientId,
      authority: cfg.authority,
      redirectUri: cfg.redirectUri,
      // Whitelist External ID / B2C / workforce authorities by domain pattern.
      knownAuthorities: deriveKnownAuthorities(cfg.authority),
      postLogoutRedirectUri: cfg.redirectUri,
      navigateToLoginRequestUrl: true
    },
    cache: {
      // sessionStorage is more reliable than localStorage on iOS standalone PWAs
      // (Safari aggressively evicts localStorage in standalone mode).
      cacheLocation: 'sessionStorage',
      storeAuthStateInCookie: false
    },
    system: {
      allowNativeBroker: false,
      loggerOptions: {
        loggerCallback: (_level, message) => {
          if (import.meta.env.DEV) console.debug('[msal]', message);
        },
        piiLoggingEnabled: false
      }
    }
  };

  return new PublicClientApplication(config);
}

function deriveKnownAuthorities(authority: string): string[] {
  try {
    const host = new URL(authority).host;
    return [host];
  } catch {
    return [];
  }
}

/**
 * Acquire an API access token (the audience for the Functions backend).
 * Silent first; falls back to redirect when interaction is required.
 */
export async function acquireApiToken(
  msal: IPublicClientApplication,
  account: AccountInfo,
  scope: string
): Promise<string> {
  try {
    const result = await msal.acquireTokenSilent({ account, scopes: [scope] });
    return result.accessToken;
  } catch (err) {
    if (err instanceof InteractionRequiredAuthError) {
      await msal.acquireTokenRedirect({ account, scopes: [scope] });
      // acquireTokenRedirect navigates away — this never returns.
      throw err;
    }
    throw err;
  }
}
