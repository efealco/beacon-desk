# 0003: Opaque bearer-token sessions instead of cookies

**Status:** accepted

## Context

HttpOnly cookies are the usual choice for browser sessions. However, a Service Worker cannot read
the `Cookie` header of intercepted requests, so the browser runtime could not authenticate them.
JWTs would avoid a lookup but cannot be revoked without extra machinery.

## Decision

- **Token.** Sign-in returns an opaque 256-bit random token. The database stores only its SHA-256 (`sessions.token_hash`).
- **Transport.** Clients send `Authorization: Bearer <token>`. Every request resolves the token to a session and re-reads the membership, so removed members lose access immediately.
- **Expiry.** Sessions expire after 7 days, and sign-out deletes the row.
- **Client storage.** The web client keeps the token in `sessionStorage` (per tab, cleared when the tab closes).

## Consequences

- Identical authentication in both runtimes. Revocation is instant.
- A token in `sessionStorage` is readable by injected script, so XSS defenses matter:
  - React escaping.
  - No `dangerouslySetInnerHTML` with user content.
  - `secure-headers` on the server.
- A production deployment that only needs the server runtime could switch the transport to an HttpOnly cookie in `apps/server` without touching use cases.
