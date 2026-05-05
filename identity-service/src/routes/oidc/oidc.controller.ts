import type { Request, Response } from 'express';
import { config } from '../../config';
import { findUserById, toPublicUser } from '../../repositories/user.repository';
import { error } from '../../utils/response';
import type { OidcDiscoveryDocument } from '../../types';

const base = config.oidc.baseUrl;

// ─── OIDC Discovery ───────────────────────────────────────────────────────────
export function oidcDiscovery(_req: Request, res: Response): void {
  const doc: OidcDiscoveryDocument = {
    issuer:                                base,
    authorization_endpoint:               `${base}/oauth2/authorize`,
    token_endpoint:                        `${base}/oauth2/token`,
    userinfo_endpoint:                     `${base}/oauth2/userinfo`,
    jwks_uri:                              `${base}/.well-known/jwks.json`,
    response_types_supported:             ['code', 'token', 'id_token'],
    subject_types_supported:              ['public'],
    id_token_signing_alg_values_supported: ['HS256'],
    scopes_supported:                     ['openid', 'profile', 'email', 'offline_access'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
    claims_supported:                     ['sub', 'email', 'given_name', 'family_name', 'email_verified'],
  };
  res.status(200).json(doc);
}

// ─── JWKS (placeholder — swap to RS256 for production) ────────────────────────
export function jwks(_req: Request, res: Response): void {
  // TODO: Generate and expose RSA public key(s) for RS256 verification.
  // Currently using HS256 symmetric secrets; for production OIDC compliance,
  // rotate to an asymmetric key pair and expose the public JWK here.
  res.status(200).json({ keys: [] });
}

// ─── UserInfo ─────────────────────────────────────────────────────────────────
export async function userInfo(req: Request, res: Response): Promise<void> {
  const user = await findUserById(req.user!.sub);
  if (!user) { error(res, 'User not found', 404); return; }

  res.status(200).json({
    sub:            user.id,
    email:          user.email,
    email_verified: user.emailVerified,
    given_name:     user.firstName,
    family_name:    user.lastName,
    name:           `${user.firstName} ${user.lastName}`,
  });
}

// ─── Health ───────────────────────────────────────────────────────────────────
export function health(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: config.service.serviceName,
    serviceId: config.service.serviceId,
    orgId: config.service.orgId,
    projectId: config.service.projectId,
    timestamp: new Date().toISOString(),
  });
}
