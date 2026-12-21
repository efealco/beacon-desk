import { useNavigate } from '@tanstack/react-router'
import { useCurrentUser, useSignOut } from '../features/auth/session'
import { apiMode, resetDemoData } from '../runtime/backend'
import { themeMenuItems, useTheme } from '../shared/theme'
import { Avatar, DropdownMenu, type MenuEntry } from '../shared/ui'
import { ChevronDownIcon, LogOutIcon, RefreshIcon } from '../shared/ui/icons'

/** The signed-in user's menu: theme, demo reset (browser mode only) and sign out. */
export function UserMenu({
  side = 'bottom',
  variant = 'compact',
}: {
  side?: 'top' | 'bottom'
  variant?: 'compact' | 'row'
}) {
  const me = useCurrentUser()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const theme = useTheme()

  const name = me.data?.user.name ?? 'Account'
  const items: MenuEntry[] = [
    ...themeMenuItems(theme.preference, theme.setPreference),
    'separator',
    ...(apiMode === 'browser'
      ? [
          {
            label: 'Reset demo data',
            icon: <RefreshIcon className="size-4" />,
            onSelect: () => void resetDemoData(),
          },
        ]
      : []),
    {
      label: 'Sign out',
      icon: <LogOutIcon className="size-4" />,
      danger: true,
      onSelect: () =>
        signOut.mutate(undefined, { onSettled: () => void navigate({ to: '/sign-in' }) }),
    },
  ]

  const trigger =
    variant === 'row' ? (
      <span className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-surface-hover">
        <Avatar name={name} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block truncate text-xs text-fg-muted">{me.data?.user.email ?? ''}</span>
        </span>
        <ChevronDownIcon className="size-4 text-fg-subtle" />
      </span>
    ) : (
      <>
        <span className="sr-only">Account menu for {name}</span>
        <Avatar name={name} size="md" />
      </>
    )

  return (
    <DropdownMenu
      align={variant === 'row' ? 'start' : 'end'}
      side={side}
      trigger={trigger}
      items={items}
      className={variant === 'row' ? 'w-full' : undefined}
      triggerClassName={variant === 'row' ? 'w-full rounded-lg' : undefined}
    />
  )
}
