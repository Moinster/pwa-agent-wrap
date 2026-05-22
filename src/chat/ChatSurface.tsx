import { useEffect, useMemo, useRef, useState, createElement } from 'react';
import { useMsal } from '@azure/msal-react';
import type { AgentConfig, AuthConfig } from '../config/agentConfig';
import { useDirectLineToken } from './useDirectLineToken';
import { createSsoMiddleware } from './ssoMiddleware';
import { loadWebChat, type WebChatGlobal, type DirectLineLike, type WebChatStore } from './webchatGlobal';

interface ChatSurfaceProps {
  agent: AgentConfig;
  auth: AuthConfig;
}

export function ChatSurface({ agent, auth }: ChatSurfaceProps) {
  const { token, error, refresh } = useDirectLineToken(agent, auth);
  const { instance, accounts } = useMsal();
  const account = instance.getActiveAccount() ?? accounts[0];

  const [webchat, setWebchat] = useState<WebChatGlobal | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Resolve the CDN-hosted Web Chat global once. The script tag itself is
  // injected from index.html so the load can start in parallel with our app.
  useEffect(() => {
    let cancelled = false;
    loadWebChat()
      .then((wc) => {
        if (!cancelled) setWebchat(wc);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Build the Direct Line connector once per token. Re-keying the component
  // when the token changes forces WebChat to reconnect cleanly.
  const directLine = useMemo<DirectLineLike | null>(() => {
    if (!webchat || !token) return null;
    return webchat.createDirectLine({ token: token.token });
  }, [webchat, token]);

  const store = useMemo<WebChatStore | null>(() => {
    if (!webchat || !account) return null;
    return webchat.createStore(
      {},
      createSsoMiddleware({
        msal: instance,
        account,
        tokenScopes: [auth.apiScope],
        onError: (e) => console.error('SSO middleware error', e)
      })
    );
  }, [webchat, account, instance, auth.apiScope]);

  // Send a greeting event once on connect so the agent can fire a welcome topic.
  const sentGreetingRef = useRef(false);
  useEffect(() => {
    if (!store || !directLine || sentGreetingRef.current) return;
    sentGreetingRef.current = true;
    store.dispatch({
      type: 'WEB_CHAT/SEND_EVENT',
      payload: { name: 'webchat/join', value: { language: navigator.language } }
    });
  }, [store, directLine]);

  const styleOptions = useMemo(
    () => ({
      hideUploadButton: false,
      bubbleBackground: '#F3F2F1',
      bubbleFromUserBackground: agent.theme.primary,
      bubbleFromUserTextColor: '#ffffff',
      bubbleBorderRadius: 12,
      bubbleFromUserBorderRadius: 12,
      botAvatarInitials: agent.displayName.charAt(0).toUpperCase(),
      botAvatarBackgroundColor: agent.theme.accent,
      userAvatarInitials: (account?.name ?? 'U').charAt(0).toUpperCase(),
      sendBoxBackground: '#ffffff',
      rootHeight: '100%',
      rootWidth: '100%',
      backgroundColor: '#FAFAFA'
    }),
    [agent.theme, agent.displayName, account?.name]
  );

  if (loadError) {
    return (
      <ErrorPanel
        title="Couldn't load chat"
        message={loadError}
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (error) {
    return (
      <ErrorPanel
        title="Couldn't connect to the agent"
        message={error}
        onRetry={() => void refresh()}
      />
    );
  }

  if (!webchat || !directLine || !store) {
    return <CenteredMessage>Connecting…</CenteredMessage>;
  }

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {createElement(webchat.ReactWebChat, {
        key: token?.token,
        directLine,
        store,
        styleOptions,
        username: account?.name,
        userID: token?.userId,
        locale: navigator.language
      })}
    </div>
  );
}

function ErrorPanel({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <div style={panelStyle}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      <p style={{ color: '#a00', wordBreak: 'break-word' }}>{message}</p>
      <button onClick={onRetry} style={btnStyle}>
        Retry
      </button>
    </div>
  );
}

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return <div style={panelStyle}>{children}</div>;
}

const panelStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 16,
  padding: 24,
  fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif'
};

const btnStyle: React.CSSProperties = {
  padding: '8px 16px',
  borderRadius: 6,
  border: 'none',
  background: '#0078D4',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 14
};
