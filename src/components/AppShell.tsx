import { useMsal } from '@azure/msal-react';
import type { AgentConfig } from '../config/agentConfig';
import { ChatSurface } from '../chat/ChatSurface';
import type { AuthConfig } from '../config/agentConfig';

interface AppShellProps {
  agent: AgentConfig;
  auth: AuthConfig;
}

export function AppShell({ agent, auth }: AppShellProps) {
  const { instance, accounts } = useMsal();
  const account = instance.getActiveAccount() ?? accounts[0];

  const onSignOut = () => {
    if (!account) return;
    void instance.logoutRedirect({ account, postLogoutRedirectUri: auth.redirectUri });
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: 'auto 1fr',
        height: '100dvh',
        background: '#fff'
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 16px',
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)',
          borderBottom: '1px solid #e5e5e5',
          background: agent.theme.primary,
          color: '#fff'
        }}
      >
        <img src={agent.theme.logoUrl} alt="" width={32} height={32} style={{ borderRadius: 6 }} />
        <div style={{ flex: 1, fontWeight: 600 }}>{agent.displayName}</div>
        <button
          onClick={onSignOut}
          style={{
            border: '1px solid rgba(255,255,255,0.6)',
            background: 'transparent',
            color: '#fff',
            padding: '4px 10px',
            borderRadius: 4,
            fontSize: 12,
            cursor: 'pointer'
          }}
          aria-label="Sign out"
        >
          Sign out
        </button>
      </header>
      <main style={{ position: 'relative', overflow: 'hidden' }}>
        <ChatSurface agent={agent} auth={auth} />
      </main>
    </div>
  );
}
