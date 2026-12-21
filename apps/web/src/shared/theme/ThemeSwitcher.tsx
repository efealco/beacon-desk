import type { MenuItem } from '../ui/DropdownMenu'
import { MonitorIcon, MoonIcon, SunIcon } from '../ui/icons'
import { cn } from '../ui/cn'
import type { ThemePreference } from './theme'
import { useTheme } from './use-theme'

const OPTIONS: readonly { value: ThemePreference; label: string; icon: typeof SunIcon }[] = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon },
]

/** A segmented control for light, dark or system theme. Used on public pages. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme()
  return (
    <div
      role="group"
      aria-label="Theme"
      className={cn(
        'inline-flex rounded-lg border border-border bg-surface p-0.5 shadow-sm',
        className,
      )}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const selected = preference === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={() => setPreference(value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              selected ? 'bg-surface-hover text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        )
      })}
    </div>
  )
}

/** Radio menu items for the three theme choices, for use inside a DropdownMenu. */
export function themeMenuItems(
  preference: ThemePreference,
  setPreference: (next: ThemePreference) => void,
): MenuItem[] {
  return OPTIONS.map(({ value, label }) => ({
    label,
    checked: preference === value,
    onSelect: () => setPreference(value),
  }))
}
