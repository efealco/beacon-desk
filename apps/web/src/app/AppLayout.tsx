import { useSessionToken } from '../features/auth/session'
import { AppShell } from './AppShell'
import { PublicLayout } from './PublicLayout'

/** Picks the frame for the current session state; child routes render through its outlet. */
export function AppLayout() {
  const token = useSessionToken()
  return token ? <AppShell /> : <PublicLayout />
}
