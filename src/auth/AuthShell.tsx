import { useEffect, useState, useMemo, type ReactNode } from 'react';
import { MsalProvider, MsalAuthenticationTemplate, useMsal } from '@azure/msal-react';
import { InteractionType, type PublicClientApplication, EventType } from '@azure/msal-browser';
import { createMsalInstance } from './msalConfig';
import type { AuthConfig } from '../config/agentConfig';

interface AuthShellProps {
  auth: AuthConfig;
  children: ReactNode;
  brand: { displayName: string; logoUrl: string; primary: string };
}

/**
 * Top-level auth shell:
 *   - Constructs the MSAL instance once (memoized).
 *   - Handles the redirect promise on first mount.
 *   - Forces redirect interaction (popup is unreliable on iOS standalone PWAs).
 */
export function AuthShell({ auth, children, brand }: AuthShellProps) {
  const [msal, setMsal] = useState<PublicClientApplication | null>(null);

  useEffect(() => {
    const instance = createMsalInstance(auth);
    let cancelled = false;

    instance
      .initialize()
      .then(() => instance.handleRedirectPromise())
      .then((result) => {
        if (cancelled) return;
        if (result?.account) instance.setActiveAccount(result.account);
        else {
          const accounts = instance.getAllAccounts();
          if (accounts.length > 0) instance.setActiveAccount(accounts[0]);
        }
        setMsal(instance);
      })
      .catch((err) => {
        console.error('MSAL initialization failed', err);
      });

    const cbId = instance.addEventCallback((evt) => {
      if (evt.eventType === EventType.LOGIN_SUCCESS && evt.payload && 'account' in evt.payload) {
        instance.setActiveAccount((evt.payload as { account: import('@azure/msal-browser').AccountInfo }).account);
      }
    });

    return () => {
      cancelled = true;
      if (cbId) instance.removeEventCallback(cbId);
    };
  }, [auth]);

  if (!msal) {
    return <SplashScreen brand={brand} message="Loading…" />;
  }

  return (
    <MsalProvider instance={msal}>
      <MsalAuthenticationTemplate
        interactionType={InteractionType.Redirect}
        authenticationRequest={{ scopes: [auth.apiScope] }}
        loadingComponent={() => <SplashScreen brand={brand} message="Signing you in…" />}
        errorComponent={({ error }) => (
          <SplashScreen brand={brand} message={`Sign-in failed: ${error?.errorMessage ?? 'unknown error'}`} />
        )}
      >
        <SignedInGate>{children}</SignedInGate>
      </MsalAuthenticationTemplate>
    </MsalProvider>
  );
}

function SignedInGate({ children }: { children: ReactNode }) {
  const { accounts, instance } = useMsal();
  const account = useMemo(() => instance.getActiveAccount() ?? accounts[0], [instance, accounts]);
  if (!account) return null;
  return <>{children}</>;
}

function SplashScreen({
  brand,
  message
}: {
  brand: { displayName: string; logoUrl: string; primary: string };
  message: string;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        background: '#fff',
        color: brand.primary,
        fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif'
      }}
    >
      <img src={brand.logoUrl} alt="" width={96} height={96} style={{ borderRadius: 16 }} />
      <h1 style={{ margin: 0, fontSize: 24 }}>{brand.displayName}</h1>
      <p style={{ margin: 0, color: '#555' }}>{message}</p>
    </div>
  );
}
