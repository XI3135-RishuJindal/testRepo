# Identity Service — Working Constitution

Note: Architecture MCP returned no data for the provided org_id/project_id/service_id. This constitution establishes guardrails and quality principles for the Identity Service. Replace all TODOs with authoritative values from HLD/LLD once available.

Principles
- Security first
  - Enforce least privilege, defense in depth, and secure-by-default configs.
  - Encrypt in transit (TLS 1.2+) and at rest (KMS-managed keys). TODO: Confirm cipher suites and KMS policy.
  - Follow OWASP ASVS/MASVS controls relevant to auth flows. 
  - All secrets from a secure vault. TODO: Vault platform.
- Privacy & compliance
  - Process only necessary personal data; minimize retention.
  - Provide auditability for access and admin actions.
  - TODO: Applicable regimes (GDPR/CCPA/ISO27001/SOC2) and data residency.
- Reliability & availability
  - Target SLOs: Availability ≥ TODO%, p95 auth latency ≤ TODO ms, token issuance p95 ≤ TODO ms.
  - Graceful degradation and circuit breakers for external dependencies.
- Observability
  - Structured logs with correlation IDs; do not log secrets/PII.
  - Metrics: auth_success, auth_fail, token_issue, token_refresh, mfa_enroll/verify, rate_limit_hits.
  - Traces span incoming request → identity store → token signing.
- Performance
  - Hot paths (login/refresh/introspection) optimized to O(1) identity reads and constant-time crypto.
  - Leverage caching where safe (e.g., JWKS, policy decisions) with strict TTLs.
- API ergonomics
  - Consistent error model; stable versioning; idempotency on safe endpoints.
  - Backward compatibility for one prior minor version. TODO: Versioning scheme.
- Change management
  - Breaking changes via RFC with deprecation windows. 
  - Security-sensitive changes require dual review and threat model update.
- Data governance
  - Clear ownership of identity data schemas, migrations, and PII tagging.
  - Rotation policies: signing keys, encryption keys, passwords, API keys. TODO: Rotation intervals.
- Access control
  - Default deny; explicit grants via policies/roles.
  - Admin APIs segregated and additionally protected (e.g., IP allowlist + MFA).
- Rate limiting & abuse prevention
  - Per-IP and per-identity limits; exponential backoff on sensitive flows.
  - Bot/credential-stuffing detection hooks. TODO: Provider/integration.

Technical guardrails
- Runtime + language: TODO: Select runtime/framework (e.g., Java/Spring, Node/Express, Go/Fiber).
- Protocols/standards: TODO: Confirm needed (OIDC, OAuth2, JWT, SAML, SCIM).
- Token format: TODO: JWT vs opaque tokens; signing alg (e.g., RS256/ES256); lifetimes; refresh strategy.
- Identity store: TODO: Primary DB (e.g., Postgres/MySQL/Directory); schema ownership; migration tooling.
- Caching: TODO: Redis/Memory; keys/TTLs for sessions/jwks/policies.
- External IdPs: TODO: Okta/Google/Azure AD/SAML; discovery and trust config.
- Eventing: TODO: Audit/identity events to message bus (e.g., Kafka/SNS).
- Infrastructure: TODO: K8s/Nomad/VM; autoscaling; HPA targets; region/zone strategy.
- Cryptography: FIPS 140-2 validated libs where required; side-channel safe comparisons.
- Secrets: TODO: Secrets Manager/HashiCorp Vault policies and access patterns.

Governance artifacts
- Threat model: STRIDE-based, updated per release. TODO: Link.
- Security test plan: SAST/DAST/IAST/dep scan; pre-prod pen test gates. TODO: Tools.
- Runbooks: Incident/compromise, key rotation, data subject request. TODO: Links.