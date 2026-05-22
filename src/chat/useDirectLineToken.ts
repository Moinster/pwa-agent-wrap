import { useEffect, useState, useCallback } from 'react';
import { useMsal } from '@azure/msal-react';
import type { AuthConfig, AgentConfig } from '../config/agentConfig';
import { acquireApiToken } from '../auth/msalConfig';

export interface DirectLineToken {
  token: string;
  conversationId: string;
  expiresIn: number;
  userId: string;
  acquiredAt: number;
}

interface UseDirectLineTokenResult {
  token: DirectLineToken | null;
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * Fetches a per-user Direct Line token from the backend broker, refreshing
 * before expiry. The Direct Line secret never touches the client.
 */
export function useDirectLineToken(agent: AgentConfig, auth: AuthConfig): UseDirectLineTokenResult {
  const { instance } = useMsal();
  const [token, setToken] = useState<DirectLineToken | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchToken = useCallback(async () => {
    setError(null);
    try {
      const account = instance.getActiveAccount();
      if (!account) throw new Error('no_active_account');

      const apiToken = await acquireApiToken(instance, account, auth.apiScope);
      const res = await fetch(agent.tokenEndpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      });

      if (!res.ok) {
        const detail = await res.text();
        throw new Error(`token_broker_${res.status}: ${detail.slice(0, 200)}`);
      }
      const payload = (await res.json()) as Omit<DirectLineToken, 'acquiredAt'>;
      setToken({ ...payload, acquiredAt: Date.now() });
    } catch (err) {
      console.error('Direct Line token fetch failed', err);
      setError(err instanceof Error ? err.message : 'unknown_error');
    }
  }, [agent.tokenEndpoint, auth.apiScope, instance]);

  useEffect(() => {
    void fetchToken();
  }, [fetchToken]);

  // Schedule a refresh ~5 minutes before expiry.
  useEffect(() => {
    if (!token) return;
    const refreshInMs = Math.max(60_000, token.expiresIn * 1000 - 5 * 60_000);
    const t = window.setTimeout(() => void fetchToken(), refreshInMs);
    return () => window.clearTimeout(t);
  }, [token, fetchToken]);

  return { token, error, refresh: fetchToken };
}
