import { useState, type FormEvent } from 'react'
import { Button, TextAreaField, TextField } from '../../shared/ui'
import { useCreateTicket } from './api'

export function CreateTicketForm({ onCreated }: { onCreated?: () => void }) {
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
    <form onSubmit={onSubmit} aria-label="New ticket" className="space-y-4">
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
        <p role="alert" className="text-sm text-danger">
          {create.error.message}
        </p>
      ) : null}
      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create ticket'}
      </Button>
    </form>
  )
}
