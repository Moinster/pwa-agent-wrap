import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions';
import { corsHeaders } from './shared/auth.js';

const REFRESH_URL = 'https://directline.botframework.com/v3/directline/tokens/refresh';

/**
 * Refresh a Direct Line token before it expires (default lifetime ~1h).
 * Accepts the *current* Direct Line token as a bearer and returns a new one.
 * No Entra check needed here — Direct Line authenticates via the token itself.
 */
app.http('refresh-token', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'refresh-token',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    const cors = corsHeaders(req);
    if (req.method === 'OPTIONS') return { status: 204, headers: cors };

    const auth = req.headers.get('authorization') || req.headers.get('Authorization');
    if (!auth?.toLowerCase().startsWith('bearer ')) {
      return { status: 401, headers: cors, jsonBody: { error: 'missing_token' } };
    }

    const res = await fetch(REFRESH_URL, {
      method: 'POST',
      headers: { Authorization: auth }
    });

    if (!res.ok) {
      const text = await res.text();
      ctx.error('Direct Line refresh failed', res.status, text);
      return { status: 502, headers: cors, jsonBody: { error: 'refresh_failed' } };
    }

    const payload = (await res.json()) as { token: string; conversationId: string; expires_in: number };
    return {
      status: 200,
      headers: { ...cors, 'cache-control': 'no-store' },
      jsonBody: {
        token: payload.token,
        conversationId: payload.conversationId,
        expiresIn: payload.expires_in
      }
    };
  }
});
