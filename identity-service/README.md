# Identity Service (`S-IDENTITY`)

> **Service ID:** `S-IDENTITY`  
> **Service Name:** Identity Service  
> **Org ID:** `95bd4e80-e002-4fe5-ab71-fa85aad9fec8`  
> **Project ID:** `9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa`

A production-ready Identity & Access Management (IAM) service providing:

- **Authentication** — JWT-based login, token refresh, logout, session revocation
- **Multi-Factor Authentication (MFA)** — TOTP via Google Authenticator / Authy
- **User Management** — CRUD, status management, email verification
- **Role-Based Access Control (RBAC)** — Roles, permissions, user-role assignments
- **OAuth2 / OIDC** — Discovery document, JWKS, UserInfo endpoint
- **Password flows** — Forgot password, reset password with email delivery
- **Audit Logging** — Every auth and admin action logged to PostgreSQL

---

## Tech Stack

| Layer          | Technology                              |
|----------------|-----------------------------------------|
| Runtime        | Node.js 20 + TypeScript 5               |
| Framework      | Express 4                               |
| Auth           | JWT (jsonwebtoken), TOTP (otplib)       |
| Database       | PostgreSQL 16 (pg)                      |
| Cache / Store  | Redis 7 (ioredis)                       |
| Email          | Nodemailer                              |
| Validation     | Zod                                     |
| Logging        | Pino + pino-http                        |
| Containerised  | Docker + Docker Compose                 |

---

## Quick Start

### 1. Clone & configure

```bash
cp .env.example .env
# Edit .env with your secrets
```

### 2. Start with Docker Compose (dev)

```bash
docker compose --profile dev up -d
```

This starts:
- **identity-service** on `http://localhost:3000`
- **PostgreSQL** on `localhost:5432`
- **Redis** on `localhost:6379`
- **MailHog** SMTP on `localhost:1025` / Web UI on `http://localhost:8025`

### 3. Run migrations

```bash
npm run migrate:dev
```

### 4. Local development (without Docker)

```bash
npm install
npm run dev
```

---

## API Reference

### Health

| Method | Path      | Auth | Description         |
|--------|-----------|------|---------------------|
| GET    | `/health` | —    | Service health check|

### Auth (`/api/v1/auth`)

| Method | Path                  | Auth     | Description                        |
|--------|-----------------------|----------|------------------------------------|
| POST   | `/register`           | —        | Register new user                  |
| POST   | `/login`              | —        | Login (returns tokens or MFA session) |
| POST   | `/mfa/verify`         | —        | Complete MFA login                 |
| POST   | `/refresh`            | —        | Rotate refresh token               |
| POST   | `/logout`             | Bearer   | Revoke current session             |
| POST   | `/logout-all`         | Bearer   | Revoke all sessions                |
| GET    | `/me`                 | Bearer   | Get current user profile           |
| POST   | `/verify-email`       | —        | Verify email with token            |
| POST   | `/forgot-password`    | —        | Request password reset email       |
| POST   | `/reset-password`     | —        | Reset password with token          |
| POST   | `/mfa/setup`          | Bearer   | Generate MFA secret + QR code      |
| POST   | `/mfa/enable`         | Bearer   | Confirm and enable MFA             |
| POST   | `/mfa/disable`        | Bearer   | Disable MFA                        |

### Users (`/api/v1/users`) — requires `users:*` permissions

| Method | Path                        | Permission     | Description             |
|--------|-----------------------------|----------------|-------------------------|
| GET    | `/`                         | `users:read`   | List users (paginated)  |
| GET    | `/:id`                      | `users:read`   | Get user by ID          |
| PATCH  | `/:id`                      | `users:write`  | Update user             |
| DELETE | `/:id`                      | `users:delete` | Delete user             |
| GET    | `/:id/roles`                | `users:read`   | Get user's roles        |
| POST   | `/:id/roles/:roleId`        | `users:write`  | Assign role to user     |
| DELETE | `/:id/roles/:roleId`        | `users:write`  | Remove role from user   |

### Roles (`/api/v1/roles`) — requires `roles:*` permissions

| Method | Path   | Permission     | Description  |
|--------|--------|----------------|--------------|
| GET    | `/`    | `roles:read`   | List roles   |
| GET    | `/:id` | `roles:read`   | Get role     |
| POST   | `/`    | `roles:write`  | Create role  |
| PATCH  | `/:id` | `roles:write`  | Update role  |
| DELETE | `/:id` | `roles:delete` | Delete role  |

### Permissions (`/api/v1/permissions`) — requires `permissions:*` permissions

| Method | Path   | Permission          | Description        |
|--------|--------|---------------------|--------------------|
| GET    | `/`    | `permissions:read`  | List permissions   |
| GET    | `/:id` | `permissions:read`  | Get permission     |
| POST   | `/`    | `permissions:write` | Create permission  |
| DELETE | `/:id` | `permissions:write` | Delete permission  |

### OIDC

| Method | Path                                  | Auth   | Description              |
|--------|---------------------------------------|--------|--------------------------|
| GET    | `/.well-known/openid-configuration`   | —      | OIDC discovery document  |
| GET    | `/.well-known/jwks.json`              | —      | JSON Web Key Set         |
| GET    | `/oauth2/userinfo`                    | Bearer | OIDC UserInfo endpoint   |

---

## Authentication Flow

```
POST /api/v1/auth/login
  → 200 { accessToken, refreshToken, expiresIn, tokenType }   (no MFA)
  → 200 { mfaRequired: true, sessionId }                       (MFA enabled)

POST /api/v1/auth/mfa/verify  { sessionId, code }
  → 200 { accessToken, refreshToken, expiresIn, tokenType }

GET  /api/v1/users/             Authorization: Bearer <accessToken>
```

---

## Environment Variables

See [`.env.example`](.env.example) for full documentation of all variables.

---

## Project Structure

```
src/
├── config/           # Centralised configuration
├── db/
│   ├── pool.ts       # PostgreSQL connection pool
│   ├── redis.ts      # Redis helpers
│   ├── migrate.ts    # Migration runner
│   └── migrations/   # SQL migration files
├── middleware/
│   ├── authenticate.ts   # JWT auth guard + permission/role guards
│   ├── validate.ts       # Zod request validation
│   ├── rateLimiter.ts    # express-rate-limit
│   └── errorHandler.ts   # Global error handler
├── repositories/
│   ├── user.repository.ts
│   ├── role.repository.ts
│   └── audit.repository.ts
├── routes/
│   ├── auth/         # Login, register, MFA, password reset
│   ├── users/        # User CRUD + role assignment
│   ├── roles/        # Role CRUD
│   ├── permissions/  # Permission CRUD
│   └── oidc/         # OIDC discovery, JWKS, UserInfo
├── types/            # Shared TypeScript types
├── utils/
│   ├── jwt.ts        # Token signing/verification
│   ├── password.ts   # bcrypt helpers
│   ├── email.ts      # Nodemailer helpers
│   ├── logger.ts     # Pino logger
│   └── response.ts   # Typed HTTP response helpers
├── app.ts            # Express application factory
└── index.ts          # Entry point + graceful shutdown
```

---

## Security Notes

- Access tokens expire in **15 minutes** (configurable)
- Refresh tokens are **rotated on every use** (stored in Redis)
- Logout **blacklists** the access token's JTI in Redis until expiry
- All auth endpoints are **rate-limited** (10 req / 15 min by default)
- Passwords are hashed with **bcrypt** (12 rounds by default)
- `helmet` sets security headers on every response
- Email enumeration is **prevented** on `/forgot-password`

> **TODO:** Rotate to **RS256** asymmetric keys for production OIDC compliance. Update `src/utils/jwt.ts` and expose the public JWK in `src/routes/oidc/oidc.controller.ts`.
