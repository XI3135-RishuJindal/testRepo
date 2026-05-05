import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import type { AccessTokenPayload, RefreshTokenPayload, TokenPair } from '../types';

function parseExpiresIn(str: string): number {
  const unit = str.slice(-1);
  const val = parseInt(str.slice(0, -1), 10);
  switch (unit) {
    case 's': return val;
    case 'm': return val * 60;
    case 'h': return val * 3600;
    case 'd': return val * 86400;
    default:  return parseInt(str, 10);
  }
}

export function signAccessToken(
  userId: string,
  email: string,
  roles: string[],
  permissions: string[],
): string {
  const payload: Omit<AccessTokenPayload, 'iat' | 'exp'> = {
    sub: userId,
    email,
    roles,
    permissions,
    iss: config.jwt.issuer,
    aud: config.jwt.audience,
    jti: uuidv4(),
  };

  return jwt.sign(payload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(userId: string): { token: string; jti: string } {
  const jti = uuidv4();
  const payload: Omit<RefreshTokenPayload, 'iat' | 'exp'> = {
    sub: userId,
    jti,
    iss: config.jwt.issuer,
  };

  const token = jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn as jwt.SignOptions['expiresIn'],
  });

  return { token, jti };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.jwt.accessSecret, {
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  }) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, config.jwt.refreshSecret, {
    issuer: config.jwt.issuer,
  }) as RefreshTokenPayload;
}

export function buildTokenPair(
  userId: string,
  email: string,
  roles: string[],
  permissions: string[],
): { pair: TokenPair; refreshJti: string } {
  const accessToken = signAccessToken(userId, email, roles, permissions);
  const { token: refreshToken, jti: refreshJti } = signRefreshToken(userId);

  return {
    pair: {
      accessToken,
      refreshToken,
      expiresIn: parseExpiresIn(config.jwt.accessExpiresIn),
      tokenType: 'Bearer',
    },
    refreshJti,
  };
}

/** Returns remaining TTL in seconds for a JWT (from exp claim) */
export function getRemainingTtl(token: string): number {
  const decoded = jwt.decode(token) as { exp?: number } | null;
  if (!decoded?.exp) return 0;
  return Math.max(0, decoded.exp - Math.floor(Date.now() / 1000));
}
