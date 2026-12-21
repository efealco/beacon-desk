# 0002: Hexagonal architecture enforced by workspace packages

**Status:** accepted

## Context

Several contributors, including coding agents, work in parallel. Folder conventions alone erode
quickly: one convenient import from a repository into a React component, and the layering is gone.

## Decision

- **One package per layer.** Each layer is an npm workspace package: `domain`, `application`, `contracts`, `db`, `ai`, `api`, `runtime-browser`. The apps are `server` and `web`.
- **Ports.** The application layer declares ports (interfaces). Adapters implement them.
- **Composition roots.** Only the composition roots instantiate adapters.
- **Enforcement.** `scripts/check-boundaries.mjs` fails CI on a forbidden cross-package import. ESLint forbids I/O, clocks and randomness in the domain.
- **Source packages.** Packages are consumed as TypeScript source, so there is no internal build step.

## Consequences

- Business rules are testable without a database or HTTP. Use case tests run in milliseconds with in-memory adapters that still roll back on failure.
- Work packages map to modules across layers, and ownership is explicit in `docs/ROADMAP.md`.
- More files than a "controller + ORM" layout. The recipes in `docs/CONVENTIONS.md` keep that cost low.
