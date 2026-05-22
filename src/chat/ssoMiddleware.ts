import type { IPublicClientApplication, AccountInfo } from '@azure/msal-browser';

/**
 * Web Chat store middleware that turns the Copilot Studio "manual auth"
 * handshake into a silent SSO. Without this, the user gets prompted a second
 * time when the agent's first connector call needs an OAuth token.
 *
 * Two interception points are handled:
 *
 *   1. OAuth card (the bot sends an activity with an attachment of content
 *      type `application/vnd.microsoft.card.oauth`). We acquire the token
 *      MSAL-side for the connection's scope and post it back as a
 *      `tokens/response` event activity. WebChat's default behavior would
 *      otherwise open a popup window to the sign-in URL.
 *
 *   2. `tokens/request` event (the agent's "Authenticate manually" flow
 *      sometimes sends an event instead of a card). Same response shape.
 *
 * NOTE: Acquiring tokens for arbitrary scopes requires the SPA app registration
 * to have those API permissions granted with admin consent. The default scope
 * passed here is the SPA's API scope — Copilot Studio's manual-auth setup is
 * normally configured to expect *that same scope* so the agent can exchange
 * via OBO. If you need a different downstream scope, override via `tokenScopes`.
 */
export interface SsoMiddlewareOptions {
  msal: IPublicClientApplication;
  account: AccountInfo;
  tokenScopes: string[];
  onError?: (err: unknown) => void;
}

// Web Chat store middleware signature — we keep this loose to avoid pulling
// botframework-webchat's internal types.
type StoreApi = { dispatch: (action: AnyAction) => void };
type AnyAction = { type: string; payload?: { activity?: WebChatActivity } & Record<string, unknown> };

interface WebChatActivity {
  type: string;
  name?: string;
  from?: { id?: string; name?: string; role?: 'user' | 'bot' | 'channel' };
  attachments?: Array<{ contentType: string; content: Record<string, unknown> }>;
  value?: unknown;
  replyToId?: string;
  id?: string;
  conversation?: { id?: string };
}

export function createSsoMiddleware(opts: SsoMiddlewareOptions) {
  return ({ dispatch }: StoreApi) =>
    (next: (action: AnyAction) => unknown) =>
    (action: AnyAction) => {
      if (action.type === 'DIRECT_LINE/INCOMING_ACTIVITY') {
        const activity = action.payload?.activity;
        if (activity && activity.from?.role === 'bot') {
          void handleBotActivity(activity, dispatch, opts);
        }
      }
      return next(action);
    };
}

async function handleBotActivity(
  activity: WebChatActivity,
  dispatch: (action: AnyAction) => void,
  opts: SsoMiddlewareOptions
) {
  try {
    // Case 1: OAuth card
    const oauthAttachment = activity.attachments?.find(
      (a) => a.contentType === 'application/vnd.microsoft.card.oauth'
    );
    if (oauthAttachment) {
      const token = await opts.msal
        .acquireTokenSilent({ account: opts.account, scopes: opts.tokenScopes })
        .then((r) => r.accessToken);
      dispatch({
        type: 'WEB_CHAT/SEND_EVENT',
        payload: {
          name: 'tokens/response',
          value: {
            token,
            connectionName: (oauthAttachment.content as { connectionName?: string }).connectionName
          }
        }
      });
      return;
    }

    // Case 2: explicit tokens/request event
    if (activity.type === 'event' && activity.name === 'tokens/request') {
      const token = await opts.msal
        .acquireTokenSilent({ account: opts.account, scopes: opts.tokenScopes })
        .then((r) => r.accessToken);
      dispatch({
        type: 'WEB_CHAT/SEND_EVENT',
        payload: {
          name: 'tokens/response',
          value: { token }
        }
      });
    }
  } catch (err) {
    opts.onError?.(err);
    // Don't rethrow — failing here just falls back to WebChat's default UX
    // (the user sees the OAuth card and can click it to sign in interactively).
    console.warn('SSO handshake failed; falling back to interactive sign-in', err);
  }
}
