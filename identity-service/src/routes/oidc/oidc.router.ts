import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { oidcDiscovery, jwks, userInfo, health } from './oidc.controller';

const router = Router();

// OIDC well-known endpoints
router.get('/.well-known/openid-configuration', oidcDiscovery);
router.get('/.well-known/jwks.json',            jwks);

// UserInfo (requires valid access token)
router.get('/oauth2/userinfo', authenticate, userInfo);

// Health check
router.get('/health', health);

export default router;
