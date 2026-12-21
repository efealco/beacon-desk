import { useState, type FormEvent } from 'react'
import { apiMode } from '../../runtime/backend'
import { Button, Dialog, TextField } from '../../shared/ui'
import { postToBackend } from './ai-key'

/**
 * Lets a visitor use their own Anthropic key in the demo. The key goes to the service
 * worker, which holds it in memory for this browser session. It is never stored here.
 */
export function AiKeyDialog({
  open,
  onClose,
  onChanged,
}: {
  open: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const [key, setKey] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const useOwnKey = (event: FormEvent) => {
    event.preventDefault()
    const sent = postToBackend({ type: 'set-anthropic-key', key: key.trim() })
    setKey('')
    setNotice(sent ? 'Claude is active until this tab reloads or the worker restarts.' : null)
    onChanged()
  }

  const useDemo = () => {
    postToBackend({ type: 'clear-anthropic-key' })
    setKey('')
    setNotice('Demo AI is active.')
    onChanged()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="AI provider"
      description="Choose how suggestions are generated."
    >
      {apiMode === 'server' ? (
        <p className="text-sm text-fg-muted">
          This server reads its key from the ANTHROPIC_API_KEY setting. Change it there.
        </p>
      ) : (
        <div className="space-y-5">
          <form onSubmit={useOwnKey} aria-label="Use my own key" className="space-y-4">
            <TextField
              label="Anthropic API key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              hint="Kept in memory by this browser's demo backend. Never saved to disk, storage or logs."
            />
            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={key.trim().length === 0}>
                Use Claude
              </Button>
            </div>
          </form>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm text-fg-muted">Or go back to the deterministic demo.</p>
            <Button variant="secondary" onClick={useDemo}>
              Use demo AI
            </Button>
          </div>
          {notice ? (
            <p role="status" className="text-sm text-fg-muted">
              {notice}
            </p>
          ) : null}
        </div>
      )}
    </Dialog>
  )
}
