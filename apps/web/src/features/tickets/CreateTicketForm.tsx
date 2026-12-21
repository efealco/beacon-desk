import { useState, type FormEvent } from 'react'
import { Button, TextAreaField, TextField } from '../../shared/ui'
import { useCreateTicket } from './api'

export function CreateTicketForm({
  onCreated,
  onCancel,
}: {
  onCreated?: () => void
  onCancel?: () => void
}) {
  const create = useCreateTicket()
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      { subject, description },
      {
        onSuccess: () => {
          setSubject('')
          setDescription('')
          onCreated?.()
        },
      },
    )
  }

  return (
    <form onSubmit={onSubmit} aria-label="New ticket" className="space-y-5">
      <TextField
        label="Subject"
        required
        minLength={3}
        maxLength={200}
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      />
      <TextAreaField
        label="Description"
        required
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      {create.error ? (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {create.error.message}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create ticket'}
        </Button>
      </div>
    </form>
  )
}
