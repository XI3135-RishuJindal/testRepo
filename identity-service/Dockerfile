# ─── Build stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

# ─── Production stage ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

LABEL org.opencontainers.image.title="Identity Service"
LABEL org.opencontainers.image.description="S-IDENTITY — authentication, authorization, token issuance, MFA, OAuth2/OIDC"
LABEL org.opencontainers.image.vendor="org:95bd4e80-e002-4fe5-ab71-fa85aad9fec8"
LABEL org.opencontainers.image.source="project:9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa"

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist

# Non-root user for security
RUN addgroup -S identity && adduser -S identity -G identity
USER identity

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "dist/index.js"]
