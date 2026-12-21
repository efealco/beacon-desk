/**
 * Sends the visitor's Anthropic key to the service worker, which keeps it in memory only.
 * Nothing here writes the key to storage, and nothing logs it.
 */
export type AiKeyMessage =
  | { readonly type: 'set-anthropic-key'; readonly key: string }
  | { readonly type: 'clear-anthropic-key' }

/** Returns false when no worker controls this page (the server runtime, or first visit). */
export function postToBackend(message: AiKeyMessage): boolean {
  const worker = navigator.serviceWorker?.controller
  if (!worker) return false
  worker.postMessage(message)
  return true
}
