import { useState, type FormEvent } from 'react'
import { useCurrentUser } from '../auth/session'
import {
  Avatar,
  Button,
  CONTROL,
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  PlusIcon,
  SelectField,
  Skeleton,
  TextField,
  useToast,
} from '../../shared/ui'
import { ROLES, type Role } from '@beacon/domain'
import { ROLE_LABELS } from './labels'
import {
  useAddMember,
  useChangeMemberRole,
  useMembers,
  useRemoveMember,
  type MemberDto,
} from './api'

export function MembersPage() {
  const me = useCurrentUser()
  const members = useMembers(me.data !== undefined)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<MemberDto | null>(null)

  if (me.data && !['owner', 'admin'].includes(me.data.role)) {
    return (
      <Card>
        <EmptyState
          title="Members are managed by owners and admins"
          description="Ask an admin to change your team."
        />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Members"
        description="Everyone who can sign in to this organization."
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon className="size-4" />
            Add member
          </Button>
        }
      />

      <AddMemberDialog open={adding} onClose={() => setAdding(false)} />
      <RemoveMemberDialog member={removing} onClose={() => setRemoving(null)} />

      {members.isPending ? (
        <Card role="status" aria-label="Loading members" className="space-y-3 p-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </Card>
      ) : null}
      {members.error ? (
        <p role="alert" className="text-sm text-danger">
          {members.error.message}
        </p>
      ) : null}
      {members.data ? (
        members.data.length === 0 ? (
          <Card>
            <EmptyState title="No members yet" description="Add the first teammate." />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul aria-label="Members" className="divide-y divide-border">
              {members.data.map((member) => (
                <MemberRow
                  key={member.user.id}
                  member={member}
                  isSelf={member.user.id === me.data?.user.id}
                  onRemove={() => setRemoving(member)}
                />
              ))}
            </ul>
          </Card>
        )
      ) : null}
    </div>
  )
}

function MemberRow({
  member,
  isSelf,
  onRemove,
}: {
  member: MemberDto
  isSelf: boolean
  onRemove: () => void
}) {
  const changeRole = useChangeMemberRole()
  const toast = useToast()
  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4">
      <Avatar name={member.user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {member.user.name}
          {isSelf ? <span className="ml-2 text-xs text-fg-subtle">(you)</span> : null}
        </p>
        <p className="truncate text-xs text-fg-muted">{member.user.email}</p>
      </div>
      <div className="w-40">
        {/* Visually hidden: the row already names the person, so no repeated visible label. */}
        <label className="sr-only" htmlFor={`role-${member.user.id}`}>
          Role for {member.user.name}
        </label>
        <select
          id={`role-${member.user.id}`}
          value={member.role}
          className={CONTROL}
          onChange={(event) =>
            changeRole.mutate(
              { userId: member.user.id, role: event.target.value as Role },
              {
                onSuccess: () => toast.toast({ title: 'Role updated', tone: 'success' }),
                onError: (error) =>
                  toast.toast({
                    title: 'Role not changed',
                    description: error.message,
                    tone: 'danger',
                  }),
              },
            )
          }
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </div>
      <Button
        variant="danger"
        disabled={isSelf}
        onClick={onRemove}
        aria-label={`Remove ${member.user.name}`}
      >
        Remove
      </Button>
    </li>
  )
}

function AddMemberDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useAddMember()
  const toast = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('agent')
  const [initialPassword, setInitialPassword] = useState('')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    add.mutate(
      { name, email, role, initialPassword },
      {
        onSuccess: () => {
          setName('')
          setEmail('')
          setInitialPassword('')
          onClose()
          toast.toast({ title: 'Member added', tone: 'success' })
        },
        onError: (error) =>
          toast.toast({ title: 'Member not added', description: error.message, tone: 'danger' }),
      },
    )
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add member"
      description="They can sign in with this email and password."
    >
      <form onSubmit={onSubmit} aria-label="Add member" className="space-y-5">
        <TextField
          label="Name"
          required
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          type="email"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <SelectField
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          options={ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
        />
        <TextField
          label="Initial password"
          type="password"
          required
          maxLength={1024}
          value={initialPassword}
          onChange={(e) => setInitialPassword(e.target.value)}
          hint="Share it with them out of band. They can change it later."
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? 'Adding…' : 'Add member'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function RemoveMemberDialog({
  member,
  onClose,
}: {
  member: MemberDto | null
  onClose: () => void
}) {
  const remove = useRemoveMember()
  const toast = useToast()
  return (
    <Dialog
      open={member !== null}
      onClose={onClose}
      title={`Remove ${member?.user.name ?? 'member'}?`}
      description="They lose access right away. Their tickets stay in place."
    >
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Keep member
        </Button>
        <Button
          variant="danger"
          disabled={remove.isPending}
          onClick={() => {
            if (!member) return
            remove.mutate(member.user.id, {
              onSuccess: () => {
                onClose()
                toast.toast({ title: 'Member removed', tone: 'success' })
              },
              onError: (error) =>
                toast.toast({
                  title: 'Member not removed',
                  description: error.message,
                  tone: 'danger',
                }),
            })
          }}
        >
          Remove
        </Button>
      </div>
    </Dialog>
  )
}
