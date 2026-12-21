import { useEffect } from 'react'
import { useToast } from '../../shared/ui'
import { registerRealtimeListener } from '../../shared/realtime/invalidation-registry'
import { SLA_BREACHED } from './live'

/**
 * Mounted once in the shell. Shows a toast when a ticket breaches an SLA target. Renders
 * nothing: it only turns realtime events into notifications.
 */
export function SlaAlerts() {
  const { toast } = useToast()
  useEffect(
    () =>
      registerRealtimeListener(SLA_BREACHED, () =>
        toast({
          title: 'SLA breached',
          description: 'A ticket missed its response or resolution target.',
          tone: 'danger',
        }),
      ),
    [toast],
  )
  return null
}
