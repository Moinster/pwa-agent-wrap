import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { HttpRequest, InvocationContext } from '@azure/functions';

/**
 * Identity resolution strategy:
 *   1. If SWA injected `x-ms-client-principal`, trust it (the platform already
 *      validated the user via Easy Auth).
 *   2. Otherwise, validate the bearer JWT against the configured Entra tenant.
 *
 * This lets the same Function run locally (bearer) and behind SWA (header).
 */

export interface ResolvedPrincipal {
  oid: string;
  name: string;
  preferred_username?: string;
  tid: string;
}

interface SwaClientPrincipal {
  identityProvider: string;
  userId: string;
  userDetails: string;
  userRoles: string[];
  claims?: Array<{ typ: string; val: string }>;
}

const tenantId = () => required('ENTRA_TENANT_ID');
const apiClientId = () => required('ENTRA_API_CLIENT_ID');
const authorityHost = () => process.env.ENTRA_AUTHORITY_HOST || 'login.microsoftonline.com';

function required(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing required env var: ${key}`);
  return v;
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function getJwks(tenant: string) {
  const key = `${authorityHost()}/${tenant}`;
  let jwks = jwksCache.get(key);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${authorityHost()}/${tenant}/discovery/v2.0/keys`));
    jwksCache.set(key, jwks);
  }
  return jwks;
}

export async function resolvePrincipal(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<ResolvedPrincipal> {
  const swaHeader = req.headers.get('x-ms-client-principal');
  if (swaHeader) {
    const decoded = Buffer.from(swaHeader, 'base64').toString('utf8');
    const principal = JSON.parse(decoded) as SwaClientPrincipal;
    const claims = Object.fromEntries((principal.claims ?? []).map((c) => [c.typ, c.val]));
    return {
      oid:
        claims['http://schemas.microsoft.com/identity/claims/objectidentifier'] ||
        claims['oid'] ||
        principal.userId,
      name:
        claims['name'] ||
        claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] ||
        principal.userDetails,
      preferred_username:
        claims['preferred_username'] || claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'],
      tid:
        claims['http://schemas.microsoft.com/identity/claims/tenantid'] ||
        claims['tid'] ||
        tenantId()
    };
  }

  const auth = req.headers.get('authorization') || req.headers.get('Authorization');
  if (!auth?.toLowerCase().startsWith('bearer ')) {
    throw new HttpError(401, 'Missing bearer token');
  }
  const token = auth.slice('bearer '.length).trim();

  const tenant = tenantId();
  const expectedAudience = [`api://${apiClientId()}`, apiClientId()];
  const issuers = [
    `https://${authorityHost()}/${tenant}/v2.0`,
    `https://sts.windows.net/${tenant}/`
  ];

  try {
    const { payload } = await jwtVerify(token, getJwks(tenant), {
      audience: expectedAudience
    });
    if (!issuers.includes(String(payload.iss))) {
      throw new HttpError(401, `Unexpected issuer: ${payload.iss}`);
    }
    return {
      oid: stringClaim(payload, 'oid') || stringClaim(payload, 'sub'),
      name: stringClaim(payload, 'name') || stringClaim(payload, 'preferred_username') || 'user',
      preferred_username: stringClaim(payload, 'preferred_username'),
      tid: stringClaim(payload, 'tid') || tenant
    };
  } catch (err) {
    ctx.warn('JWT validation failed', err);
    throw new HttpError(401, 'Invalid token');
  }
}

function stringClaim(payload: JWTPayload, key: string): string {
  const v = payload[key];
  return typeof v === 'string' ? v : '';
}

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function corsHeaders(req: HttpRequest): Record<string, string> {
  const allow = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') || '';
  const isAllowed = allow.length === 0 || allow.includes(origin) || allow.includes('*');
  return {
    'Access-Control-Allow-Origin': isAllowed ? origin || '*' : '',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Vary': 'Origin'
  };
}
