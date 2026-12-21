import type { SessionTokens } from '../ports/crypto'
import { bytesToBase64Url } from './base64url'

/** 256-bit random tokens; the database stores only their SHA-256. */
export const webCryptoSessionTokens: SessionTokens = {
  generate: () => bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32))),
  async hash(token) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    return bytesToBase64Url(new Uint8Array(digest))
  },
}
