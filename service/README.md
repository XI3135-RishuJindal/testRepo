# Identity Service — S-IDENTITY

**Service ID:** `S-IDENTITY`  
**Service Name:** `Identity Service`  
**Org ID:** `95bd4e80-e002-4fe5-ab71-fa85aad9fec8`  
**Project ID:** `9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa`

A production-quality Identity Service providing authentication, authorization, user management, token issuance, RBAC, TOTP-based MFA, password reset, and OIDC-compatible discovery.

---

## Stack

| Layer        | Technology                              |
|--------------|-----------------------------------------|
| Runtime      | Node.js 20 + TypeScript 5               |
| Framework    | Express 4                               |
| Database     | PostgreSQL 16 (via `pg`)                |
| Cache/Store  | Redis 7 (via `ioredis`)                 |
| Auth         | JWT (RS256 / HS256) via `jsonwebtoken`  |
| MFA          | TOTP via `otpauth` + QR via `qrcode`    |
| Passwords    | bcrypt via `bcryptjs`                   |
| Validation   | Zod                                     |
| Email        | Nodemailer (SMTP)                       |
| Logging      | Winston                                 |

---

## Quick Start

### 1. Prerequisites

- Node.js 20+
- Docker + Docker Compose

### 2. Clone & install

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env — at minimum set JWT keys and SMTP settings
```

#### Generating RS256 keys

```bash
# Private key
openssl genrsa 2048 | base64 -w0
# → paste into JWT_PRIVATE_KEY_BASE64

# Public key (from private)
openssl rsa -pubout -in <(base64 -d <<< "$PRIVATE_KEY_B64") | base64 -w0
# → paste into JWT_PUBLIC_KEY_BASE64
```

### 4. Start dependencies

```bash
docker-compose up -d postgres redis
```

### 5. Run migrations

```bash
npm run migrate
```

### 6. Start the service

```bash
# Development (hot reload)
npm run dev

# Production
npm run build && npm start
```

### 7. Docker (full stack)

```bash
docker-compose up --build
```

---

## API Reference

Base URL: `http://localhost:3000`

### Health

| Method | Path      | Auth | Description       |
|--------|-----------|------|-------------------|
| GET    | `/health` | None | Health check      |
| GET    | `/`       | None | Service info      |

---

### Authentication — `/auth`

| Method | Path                            | Auth     | Description                        |
|--------|---------------------------------|----------|------------------------------------|
| POST   | `/auth/register`                | None     | Register a new user                |
| POST   | `/auth/login`                   | None     | Login (returns token pair)         |
| POST   | `/auth/refresh`                 | None     | Refresh access token               |
| POST   | `/auth/logout`                  | Bearer   | Logout (revoke refresh token)      |
| POST   | `/auth/logout/all`              | Bearer   | Logout all sessions                |
| POST   | `/auth/password-reset/request`  | None     | Request password reset email       |
| POST   | `/auth/password-reset/confirm`  | None     | Confirm password reset with token  |
| POST   | `/auth/password/change`         | Bearer   | Change password (authenticated)    |
| POST   | `/auth/email/verify`            | None     | Verify email with token            |
| GET    | `/auth/email/verify?token=...`  | None     | Verify email via link click        |

#### POST /auth/register
```json
{
  "email": "user@example.com",
  "password": "SecurePass1!",
  "firstName": "Jane",
  "lastName": "Doe"
}
```

#### POST /auth/login
```json
{
  "email": "user@example.com",
  "password": "SecurePass1!",
  "mfaCode": "123456"   // optional, required if MFA enabled
}
```
Response:
```json
{
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "abc123...",
    "tokenType": "Bearer",
    "expiresIn": 900
  }
}
```

---

### Users — `/users`

| Method | Path                          | Auth          | Description                    |
|--------|-------------------------------|---------------|--------------------------------|
| GET    | `/users/me`                   | Bearer        | Get current user profile       |
| PATCH  | `/users/me`                   | Bearer        | Update current user profile    |
| GET    | `/users`                      | Bearer+Admin  | List all users (paginated)     |
| GET    | `/users/:userId`              | Bearer+Self   | Get user by ID                 |
| PATCH  | `/users/:userId`              | Bearer+Self   | Update user by ID              |
| DELETE | `/users/:userId`              | Bearer+Admin  | Delete user                    |
| POST   | `/users/:userId/roles`        | Bearer+Admin  | Assign role to user            |
| DELETE | `/users/:userId/roles/:roleId`| Bearer+Admin  | Revoke role from user          |
| GET    | `/users/:userId/audit-logs`   | Bearer+Self   | Get user audit logs            |

#### Pagination query params
```
?page=1&limit=20&sortBy=created_at&sortOrder=desc&search=jane&status=active
```

---

### Roles — `/roles`

All role endpoints require `admin` role.

| Method | Path            | Description        |
|--------|-----------------|--------------------|
| GET    | `/roles`        | List roles         |
| POST   | `/roles`        | Create role        |
| GET    | `/roles/:roleId`| Get role by ID     |
| PATCH  | `/roles/:roleId`| Update role        |
| DELETE | `/roles/:roleId`| Delete role        |

#### POST /roles
```json
{
  "name": "editor",
  "description": "Can edit content",
  "permissions": ["content:read", "content:write"]
}
```

---

### MFA — `/mfa`

| Method | Path               | Auth   | Description                      |
|--------|--------------------|--------|----------------------------------|
| POST   | `/mfa/setup`       | Bearer | Initiate TOTP setup (get QR code)|
| POST   | `/mfa/setup/confirm`| Bearer| Confirm TOTP setup with code     |
| DELETE | `/mfa`             | Bearer | Disable MFA (requires TOTP code) |

#### POST /mfa/setup/confirm
```json
{ "code": "123456" }
```

---

### OIDC Discovery

| Method | Path                                   | Description                    |
|--------|----------------------------------------|--------------------------------|
| GET    | `/.well-known/openid-configuration`   | OIDC discovery document        |
| GET    | `/.well-known/jwks.json`              | JSON Web Key Set (public keys) |

---

## Password Policy

- Minimum 8 characters, maximum 128
- Must contain: uppercase, lowercase, digit, special character

## Account Lock Policy

- 5 failed login attempts → account locked for 30 minutes
- Lock is automatically lifted after the duration

## Token Lifetimes

| Token         | Default TTL    |
|---------------|----------------|
| Access token  | 15 minutes     |
| Refresh token | 30 days        |
| Password reset| 1 hour         |
| Email verify  | 24 hours       |

---

## Project Structure

```
src/
├── config/         # Environment configuration
├── db/
│   ├── client.ts   # PostgreSQL pool
│   ├── migrate.ts  # Migration runner
│   └── migrations/ # SQL migration files
├── middleware/     # Express middleware
├── repositories/   # Database access layer
├── routes/         # Express route handlers
├── schemas/        # Zod validation schemas
├── services/       # Business logic
├── types/          # TypeScript domain types
├── utils/          # JWT, password, TOTP, email, Redis, logger
├── app.ts          # Express app factory
└── index.ts        # Entry point + graceful shutdown
```

---

## Default Roles (seeded)

| Role   | Permissions                         |
|--------|-------------------------------------|
| admin  | `*` (full access)                   |
| member | `profile:read`, `profile:write`     |
| viewer | `profile:read`                      |
