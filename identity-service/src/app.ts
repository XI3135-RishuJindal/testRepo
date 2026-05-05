import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';

import { logger } from './utils/logger';
import { apiLimiter } from './middleware/rateLimiter';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

import authRouter        from './routes/auth/auth.router';
import usersRouter       from './routes/users/users.router';
import rolesRouter       from './routes/roles/roles.router';
import permissionsRouter from './routes/permissions/permissions.router';
import oidcRouter        from './routes/oidc/oidc.router';

const app = express();

// ─── Security & Parsing ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env['CORS_ORIGIN'] ?? '*', credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Logging ──────────────────────────────────────────────────────────────────
app.use(pinoHttp({ logger }));

// ─── Rate limiting ────────────────────────────────────────────────────────────
app.use('/api/', apiLimiter);

// ─── OIDC / Well-Known (mounted at root) ──────────────────────────────────────
app.use('/', oidcRouter);

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/v1/auth',        authRouter);
app.use('/api/v1/users',       usersRouter);
app.use('/api/v1/roles',       rolesRouter);
app.use('/api/v1/permissions', permissionsRouter);

// ─── Error handling ───────────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
