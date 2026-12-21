import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useCurrentUser } from '../auth/session'
import {
  Badge,
  BookOpenIcon,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PlusIcon,
  Skeleton,
  TextField,
} from '../../shared/ui'
import { useArticle, useArticles, type ArticleHitDto } from './api'
import { SnippetText } from './SnippetText'
import { ArticleFormDialog } from './ArticleForm'

const SEARCH_DEBOUNCE_MS = 300
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

/** Staff see the knowledge base; requesters see the help center (the API returns published only). */
export function KnowledgeListPage() {
  const me = useCurrentUser()
  const isRequester = me.data?.role === 'requester'
  const canManage = me.data?.role === 'owner' || me.data?.role === 'admin'
  const { q } = useSearch({ from: '/app/authenticated/knowledge' })
  const navigate = useNavigate({ from: '/knowledge' })
  const [query, setQuery] = useState(q ?? '')
  const [creating, setCreating] = useState(false)

  // Debounced search: `q` in the URL is the source of truth.
  useEffect(() => {
    const trimmed = query.trim()
    if ((q ?? '') === trimmed) return
    const timer = window.setTimeout(
      () => void navigate({ search: trimmed ? { q: trimmed } : {}, replace: true }),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const articles = useArticles(q)

  return (
    <div className="space-y-6">
      <PageHeader
        title={isRequester ? 'Help center' : 'Knowledge base'}
        description={
          isRequester
            ? 'Answers to common questions. Search before you open a request.'
            : 'Articles that agents and requesters rely on. Drafts are visible to staff only.'
        }
        actions={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon className="size-4" />
              New article
            </Button>
          ) : null
        }
      />

      <TextField
        type="search"
        label="Search articles"
        placeholder="Try “refund” or “password”"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {canManage ? <ArticleFormDialog open={creating} onClose={() => setCreating(false)} /> : null}

      {articles.isPending ? (
        <Card role="status" aria-label="Loading articles" className="space-y-3 p-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </Card>
      ) : null}
      {articles.error ? (
        <p role="alert" className="text-sm text-danger">
          {articles.error.message}
        </p>
      ) : null}
      {articles.data ? (
        articles.data.items.length === 0 ? (
          <Card>
            <EmptyState
              icon={<BookOpenIcon className="size-5" />}
              title={q ? 'No articles match your search' : 'No articles yet'}
              description={
                q
                  ? 'Try a shorter or different word.'
                  : 'Articles will appear here once they are published.'
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul aria-label="Articles" className="divide-y divide-border">
              {articles.data.items.map((article) => (
                <ArticleRow key={article.id} article={article} showStatus={canManage} />
              ))}
            </ul>
          </Card>
        )
      ) : null}
    </div>
  )
}

function ArticleRow({ article, showStatus }: { article: ArticleHitDto; showStatus: boolean }) {
  return (
    <li className="space-y-1 px-5 py-4">
      <div className="flex items-center gap-2">
        <Link
          to="/knowledge/$articleId"
          params={{ articleId: article.id }}
          className="rounded text-sm font-medium hover:underline"
        >
          {article.title}
        </Link>
        {showStatus && article.status === 'draft' ? <Badge tone="warning">draft</Badge> : null}
      </div>
      {article.snippet ? (
        <p className="text-sm text-fg-muted">
          <SnippetText snippet={article.snippet} />
        </p>
      ) : null}
      {article.tags.length > 0 ? (
        <p className="text-xs text-fg-subtle">{article.tags.join(' · ')}</p>
      ) : null}
    </li>
  )
}

export function ArticlePage() {
  const { articleId } = useParams({ from: '/app/authenticated/knowledge/$articleId' })
  const article = useArticle(articleId)
  const me = useCurrentUser()
  const canManage = me.data?.role === 'owner' || me.data?.role === 'admin'
  const [editing, setEditing] = useState(false)

  if (article.error) {
    return (
      <Card className="p-5">
        <p role="alert" className="text-sm text-danger">
          {article.error.message}
        </p>
      </Card>
    )
  }
  if (!article.data) {
    return (
      <div role="status" aria-label="Loading article" className="space-y-4">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {article.data.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
            {canManage ? (
              <Badge tone={article.data.status === 'published' ? 'success' : 'warning'}>
                {article.data.status}
              </Badge>
            ) : null}
            {article.data.publishedAt ? (
              <time dateTime={article.data.publishedAt}>
                Published {dateFormat.format(new Date(article.data.publishedAt))}
              </time>
            ) : null}
          </div>
        </div>
        {canManage ? (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : null}
      </header>

      {/* Plain text with line breaks: no markup is interpreted, so the body cannot inject HTML. */}
      <div className="max-w-prose text-sm leading-relaxed whitespace-pre-wrap">
        {article.data.body}
      </div>

      {canManage ? (
        <ArticleFormDialog
          open={editing}
          article={article.data}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </article>
  )
}
