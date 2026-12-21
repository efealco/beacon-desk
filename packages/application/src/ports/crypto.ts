export interface PasswordHasher {
  hash(password: string): Promise<string>
  verify(password: string, hash: string): Promise<boolean>
}

export interface SessionTokens {
  /** A new random, URL-safe bearer token. Shown to the client once, never stored. */
  generate(): string
  /** Deterministic hash used to look the session up. */
  hash(token: string): Promise<string>
}
