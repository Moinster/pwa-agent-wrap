import { useEffect, useState } from 'react';
import { loadAgentConfig, loadAuthConfig, type AgentConfig, type AuthConfig } from './config/agentConfig';
import { AuthShell } from './auth/AuthShell';
import { AppShell } from './components/AppShell';

export function App() {
  const [agent, setAgent] = useState<AgentConfig | null>(null);
  const [auth, setAuth] = useState<AuthConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([loadAgentConfig(), Promise.resolve().then(loadAuthConfig)])
      .then(([a, b]) => {
        setAgent(a);
        setAuth(b);
        document.title = a.displayName;
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', a.theme.primary);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) {
    return (
      <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif', color: '#a00' }}>
        <h2>Configuration error</h2>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{error}</pre>
        <p>Copy <code>.env.example</code> to <code>.env.local</code> and fill in the Entra values.</p>
      </div>
    );
  }

  if (!agent || !auth) {
    return <div style={{ padding: 24, fontFamily: 'system-ui' }}>Loading…</div>;
  }

  return (
    <AuthShell
      auth={auth}
      brand={{ displayName: agent.displayName, logoUrl: agent.theme.logoUrl, primary: agent.theme.primary }}
    >
      <AppShell agent={agent} auth={auth} />
    </AuthShell>
  );
}
