import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, Dialog, TextAreaField, TextField, useToast } from '../../shared/ui'
import { ARTICLE_STATUSES, type ArticleStatus } from '@beacon/domain'
import { useDeleteArticle, useSaveArticle, type ArticleDto } from './api'

/** Create or edit an article, with publish/unpublish and delete for owners and admins. */
export function ArticleFormDialog({
  open,
  article,
  onClose,
}: {
  open: boolean
  article?: ArticleDto
  onClose: () => void
}) {
  const save = useSaveArticle(article?.id)
  const remove = useDeleteArticle()
  const toast = useToast()
  const navigate = useNavigate()
  const [title, setTitle] = useState(article?.title ?? '')
  const [body, setBody] = useState(article?.body ?? '')
  const [tags, setTags] = useState(article?.tags.join(', ') ?? '')
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsedTags = [
      ...new Set(
        tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      ),
    ]
    save.mutate(
      { title, body, tags: parsedTags, status },
      {
        onSuccess: () => {
          onClose()
          toast.toast({
            title: status === 'published' ? 'Article published' : 'Draft saved',
            tone: 'success',
          })
        },
        onError: (error) =>
          toast.toast({ title: 'Article not saved', description: error.message, tone: 'danger' }),
      },
    )
  }

  const onDelete = () => {
    if (!article) return
    remove.mutate(article.id, {
      onSuccess: () => {
        onClose()
        void navigate({ to: '/knowledge', search: {} })
        toast.toast({ title: 'Article deleted', tone: 'success' })
      },
      onError: (error) =>
        toast.toast({ title: 'Article not deleted', description: error.message, tone: 'danger' }),
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={article ? 'Edit article' : 'New article'}
      description="Body is plain text. Blank lines start a new paragraph."
      className="max-w-2xl"
    >
      <form onSubmit={onSubmit} aria-label="Article" className="space-y-5">
        <TextField
          label="Title"
          required
          minLength={3}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <TextAreaField
          label="Body"
          required
          rows={10}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <TextField
          label="Tags"
          hint="Comma-separated, for example: refunds, billing"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Status</legend>
          <div className="flex gap-4">
            {ARTICLE_STATUSES.map((value) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="status"
                  value={value}
                  checked={status === value}
                  onChange={() => setStatus(value)}
                />
                {value === 'published' ? 'Published' : 'Draft'}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {article ? (
            <Button variant="danger" onClick={onDelete} disabled={remove.isPending}>
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : status === 'published' ? 'Publish' : 'Save draft'}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
