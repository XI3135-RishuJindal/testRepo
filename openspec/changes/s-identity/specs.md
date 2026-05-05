To generate the OpenSpec for the Identity Service, I need a few clarifications:

1) Name and purpose
- Please confirm the service name and describe its purpose in 1–2 sentences (e.g., authentication, authorization, user management, token issuance).

2) API endpoints / operations
- List the primary endpoints or operations (e.g., POST /auth/login, POST /auth/refresh, GET /users/{id}, POST /roles, POST /oauth/token, OIDC discovery, password reset, MFA setup/verify).

3) Tech stack / language
- What language/framework and protocols are used (e.g., Node/Express + JWT/OIDC, Java/Spring Security + OAuth2, Go + gRPC/REST)?
- Any standards to support (JWT, OIDC, SAML, SCIM)?

4) External dependencies / data stores
- What databases or caches (e.g., Postgres, MySQL, Redis)?
- Any external providers (e.g., email/SMS, IdPs like Okta/Google, Kafka for events, Secrets Manager)?