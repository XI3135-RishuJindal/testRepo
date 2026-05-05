import { signAccessToken, verifyAccessToken, signRefreshToken, verifyRefreshToken, buildTokenPair } from '../jwt';

describe('JWT utilities', () => {
  const userId = 'test-user-id';
  const email  = 'test@example.com';
  const roles  = ['admin'];
  const perms  = ['users:read', 'users:write'];

  it('signs and verifies an access token', () => {
    const token = signAccessToken(userId, email, roles, perms);
    const payload = verifyAccessToken(token);

    expect(payload.sub).toBe(userId);
    expect(payload.email).toBe(email);
    expect(payload.roles).toEqual(roles);
    expect(payload.permissions).toEqual(perms);
  });

  it('signs and verifies a refresh token', () => {
    const { token, jti } = signRefreshToken(userId);
    const payload = verifyRefreshToken(token);

    expect(payload.sub).toBe(userId);
    expect(payload.jti).toBe(jti);
  });

  it('buildTokenPair returns access + refresh tokens', () => {
    const { pair, refreshJti } = buildTokenPair(userId, email, roles, perms);

    expect(pair.tokenType).toBe('Bearer');
    expect(pair.expiresIn).toBeGreaterThan(0);
    expect(pair.accessToken).toBeTruthy();
    expect(pair.refreshToken).toBeTruthy();
    expect(refreshJti).toBeTruthy();
  });

  it('throws on tampered access token', () => {
    const token = signAccessToken(userId, email, roles, perms);
    expect(() => verifyAccessToken(token + 'tampered')).toThrow();
  });
});
