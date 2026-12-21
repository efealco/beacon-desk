# 0011: Sign-in limits are applied in the API layer, keyed by IP and email, and only on the server

**Status:** accepted

## Context

Sign-in and sign-up need brute-force protection. Three questions were open: where the
limit lives, which key it uses, and whether the browser runtime should limit at all.

## Decision

- **Port in application.** `RateLimiter` has `consume(key)` and `reset(key)`. The sliding-window
  implementation takes an injected `Clock`, so tests move time without sleeping.
- **Two limiters.** 5 attempts per 15 minutes per normalized email and client address, and 20
  per 15 minutes per client address. Both are checked before the request is handled. A denial
  answers 429 problem+json with `Retry-After`. A successful sign-in clears the email-and-address key.
- **Middleware, not the use case.** The client address comes from the connection, which is a
  transport concern, so the check runs as route middleware before validation. The use case
  stays free of IP handling.
- **Explicit composition.** `createApi` requires an `authRateLimit` option. The server passes
  real limiters. The browser runtime passes `NoOpRateLimiter`, a visitor limiting their own
  sign-ins in their own worker protects nobody. No runtime check happens inside the route.
- **Proxy headers.** `X-Forwarded-For` is trusted only when `TRUST_PROXY=true`. Otherwise a
  client could choose its own key.

## Consequences

- Limits are per process. Several server instances need a shared store behind the same
  port, which is the same scale-out step as the event bus (ADR 0001).
- A malformed body is counted against the IP only, since it has no email to key on.
- A denied attempt is not counted, so a locked-out client cannot extend its own lock.
