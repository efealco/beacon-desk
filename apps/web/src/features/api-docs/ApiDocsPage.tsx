import { useMemo } from 'react'
import { Card, EmptyState, PageHeader, Skeleton } from '../../shared/ui'
import { useOpenApiDocument } from './api'
import { OperationCard } from './OperationCard'
import { groupOperations } from './openapi'

const OPENAPI_PATH = '/api/openapi.json'

/**
 * Public API reference, built from the live OpenAPI document. A small self-made view instead
 * of a full reference widget: it stays a few kilobytes and makes no third-party requests.
 */
export function ApiDocsPage() {
  const query = useOpenApiDocument()
  const groups = useMemo(() => (query.data ? groupOperations(query.data) : []), [query.data])

  return (
    <div className="space-y-6">
      <PageHeader
        title="API reference"
        description={
          query.data
            ? `${query.data.info.title} · version ${query.data.info.version}. Generated from ${OPENAPI_PATH} on this deployment.`
            : 'The live OpenAPI document served by this deployment.'
        }
      />
      {query.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading the API reference">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : null}
      {query.isError ? (
        <p role="alert" className="text-sm text-danger">
          The API reference could not be loaded: {query.error.message}
        </p>
      ) : null}
      {query.data && groups.length === 0 ? (
        <EmptyState title="No endpoints documented" description="The document has no paths." />
      ) : null}
      {groups.map((group) => (
        <section key={group.tag} aria-labelledby={`tag-${slug(group.tag)}`} className="space-y-3">
          <h2 id={`tag-${slug(group.tag)}`} className="text-lg font-semibold tracking-tight">
            {group.tag}
          </h2>
          <Card className="overflow-hidden p-0">
            {group.operations.map((operation) => (
              <OperationCard key={`${operation.method} ${operation.path}`} operation={operation} />
            ))}
          </Card>
        </section>
      ))}
    </div>
  )
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}
