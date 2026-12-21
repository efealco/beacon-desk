import { useState, type FormEvent } from 'react'
import { useCurrentUser } from '../auth/session'
import { isApiError } from '../../shared/api/api-error'
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  TextField,
  useToast,
} from '../../shared/ui'
import { useSlaPolicies, useUpdateSlaPolicies, type SlaPolicyDto } from './api'
import { formatMinutes } from './sla-view'

const PRIORITY_LABEL: Record<SlaPolicyDto['priority'], string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
}

/** Display order: most urgent first. */
const ORDER: readonly SlaPolicyDto['priority'][] = ['urgent', 'high', 'normal', 'low']

/** Editable draft of one row. Inputs are strings until they are validated. */
interface Draft {
  readonly priority: SlaPolicyDto['priority']
  readonly firstResponseMinutes: string
  readonly resolutionMinutes: string
}

export function SlaSettingsPage() {
  const me = useCurrentUser()
  const canManage = me.data?.role === 'owner' || me.data?.role === 'admin'
  const policies = useSlaPolicies(canManage)

  if (me.isPending) return <Skeleton className="h-64 w-full" />
  if (!canManage) {
    return (
      <Card>
        <EmptyState
          title="Owners and admins only"
          description="Ask an owner or admin to change the SLA targets."
        />
      </Card>
    )
  }
  if (policies.error) {
    return (
      <Card className="p-5">
        <p role="alert" className="text-sm text-danger">
          {policies.error.message}
        </p>
      </Card>
    )
  }
  if (!policies.data) return <Skeleton className="h-64 w-full" />

  // Keyed by the saved values, so the draft starts over from the server after each save.
  const savedKey = policies.data.map((p) => `${p.priority}:${p.updatedAt}`).join('|')
  return (
    <div className="space-y-6">
      <PageHeader
        title="SLA policies"
        description="Target times per priority, in elapsed minutes around the clock. Tickets show on track, at risk, or breached against them."
      />
      <PolicyForm key={savedKey} policies={policies.data} />
    </div>
  )
}

function PolicyForm({ policies }: { readonly policies: readonly SlaPolicyDto[] }) {
  const toast = useToast()
  const save = useUpdateSlaPolicies()
  const [drafts, setDrafts] = useState<readonly Draft[]>(() => toDrafts(policies))
  const [error, setError] = useState<string | null>(null)

  const update = (
    priority: Draft['priority'],
    field: 'firstResponseMinutes' | 'resolutionMinutes',
    value: string,
  ) =>
    setDrafts((current) =>
      current.map((draft) => (draft.priority === priority ? { ...draft, [field]: value } : draft)),
    )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = parseDrafts(drafts)
    if (typeof parsed === 'string') {
      setError(parsed)
      return
    }
    setError(null)
    save.mutate(
      { policies: parsed },
      {
        onSuccess: () => toast.toast({ title: 'SLA policies saved', tone: 'success' }),
        onError: (failure) =>
          setError(isApiError(failure) ? failure.message : 'The policies could not be saved.'),
      },
    )
  }

  return (
    <form onSubmit={submit} aria-label="SLA policies" className="space-y-6">
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Card className="divide-y divide-border overflow-hidden">
        {ORDER.map((priority) => {
          const draft = drafts.find((d) => d.priority === priority)
          if (!draft) return null
          return (
            <fieldset key={priority} className="grid gap-4 p-5 sm:grid-cols-[8rem_1fr_1fr]">
              <legend className="sr-only">{PRIORITY_LABEL[priority]} priority</legend>
              <p className="self-end text-sm font-medium">{PRIORITY_LABEL[priority]}</p>
              <MinutesField
                label={`${PRIORITY_LABEL[priority]} first response (minutes)`}
                value={draft.firstResponseMinutes}
                onChange={(value) => update(priority, 'firstResponseMinutes', value)}
              />
              <MinutesField
                label={`${PRIORITY_LABEL[priority]} resolution (minutes)`}
                value={draft.resolutionMinutes}
                onChange={(value) => update(priority, 'resolutionMinutes', value)}
              />
            </fieldset>
          )
        })}
      </Card>
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save policies'}
        </Button>
      </div>
    </form>
  )
}

function MinutesField({
  label,
  value,
  onChange,
}: {
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
}) {
  const minutes = Number(value)
  const hint = Number.isInteger(minutes) && minutes > 0 ? formatMinutes(minutes) : undefined
  return (
    <TextField
      label={label}
      type="number"
      min={1}
      step={1}
      inputMode="numeric"
      value={value}
      hint={hint}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function toDrafts(policies: readonly SlaPolicyDto[]): Draft[] {
  return policies.map((policy) => ({
    priority: policy.priority,
    firstResponseMinutes: String(policy.firstResponseMinutes),
    resolutionMinutes: String(policy.resolutionMinutes),
  }))
}

/** Returns the payload, or a message naming the first problem. */
function parseDrafts(drafts: readonly Draft[]) {
  const rows: {
    priority: SlaPolicyDto['priority']
    firstResponseMinutes: number
    resolutionMinutes: number
  }[] = []
  for (const draft of drafts) {
    const firstResponseMinutes = Number(draft.firstResponseMinutes)
    const resolutionMinutes = Number(draft.resolutionMinutes)
    const label = PRIORITY_LABEL[draft.priority]
    if (!Number.isInteger(firstResponseMinutes) || firstResponseMinutes < 1) {
      return `${label}: the first response target must be a whole number of minutes.`
    }
    if (!Number.isInteger(resolutionMinutes) || resolutionMinutes < 1) {
      return `${label}: the resolution target must be a whole number of minutes.`
    }
    if (firstResponseMinutes > resolutionMinutes) {
      return `${label}: the first response cannot take longer than the resolution.`
    }
    rows.push({ priority: draft.priority, firstResponseMinutes, resolutionMinutes })
  }
  return rows
}
