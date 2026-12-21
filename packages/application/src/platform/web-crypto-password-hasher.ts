import type { PasswordHasher } from '../ports/crypto'
import { base64UrlToBytes, bytesToBase64Url } from './base64url'

const ALGORITHM = 'pbkdf2-sha256'
const KEY_BITS = 256

/**
 * PBKDF2-SHA256 through the Web Crypto API, so the same code runs in Node and in a
 * service worker. The iteration count is stored in the hash, which lets it rise over
 * time without breaking existing passwords. Format: `pbkdf2-sha256$<iter>$<salt>$<hash>`.
 */
export class WebCryptoPasswordHasher implements PasswordHasher {
  /** 600k follows the OWASP recommendation for PBKDF2-SHA256. Tests pass a small value. */
  constructor(private readonly iterations = 600_000) {}

  async hash(password: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const derived = await derive(password, salt, this.iterations)
    return [ALGORITHM, this.iterations, bytesToBase64Url(salt), bytesToBase64Url(derived)].join('$')
  }

  async verify(password: string, stored: string): Promise<boolean> {
    const [algorithm, iterations, salt, expected] = stored.split('$')
    if (algorithm !== ALGORITHM || !iterations || !salt || !expected) return false
    const derived = await derive(password, base64UrlToBytes(salt), Number(iterations))
    return constantTimeEqual(derived, base64UrlToBytes(expected))
  }
}

async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    KEY_BITS,
  )
  return new Uint8Array(bits)
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return diff === 0
}
