import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions';
import { resolvePrincipal, HttpError, corsHeaders } from './shared/auth.js';

interface DirectLineTokenResponse {
  token: string;
  conversationId: string;
  expires_in: number;
}

const DIRECT_LINE_TOKEN_URL = 'https://directline.botframework.com/v3/directline/tokens/generate';

/**
 * Exchange the server-only Direct Line secret for a short-lived per-user
 * Direct Line token, scoped to a deterministic user id so the agent sees the
 * same user across reconnects.
 */
app.http('directline-token', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'directline-token',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    const cors = corsHeaders(req);
    if (req.method === 'OPTIONS') return { status: 204, headers: cors };

    try {
      const principal = await resolvePrincipal(req, ctx);
      const secret = required('DIRECT_LINE_SECRET');

      const userId = `dl_${principal.oid}`.slice(0, 64); // Direct Line user id limit
      const body = {
        user: {
          id: userId,
          name: principal.name
        }
      };

      const res = await fetch(DIRECT_LINE_TOKEN_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const text = await res.text();
        ctx.error('Direct Line token generation failed', res.status, text);
        return {
          status: 502,
          headers: cors,
          jsonBody: { error: 'directline_token_failed', detail: text.slice(0, 500) }
        };
      }

      const payload = (await res.json()) as DirectLineTokenResponse;
      return {
        status: 200,
        headers: { ...cors, 'cache-control': 'no-store' },
        jsonBody: {
          token: payload.token,
          conversationId: payload.conversationId,
          expiresIn: payload.expires_in,
          userId
        }
      };
    } catch (err) {
      if (err instanceof HttpError) {
        return { status: err.status, headers: cors, jsonBody: { error: err.message } };
      }
      ctx.error('directline-token failed', err);
      return { status: 500, headers: cors, jsonBody: { error: 'internal_error' } };
    }
  }
});

function required(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing required env var: ${key}`);
  return v;
}
