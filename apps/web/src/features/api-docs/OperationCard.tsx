import { Badge, cn } from '../../shared/ui'
import type { OpenApiOperation } from './openapi'

const METHOD_TONE: Record<string, string> = {
  GET: 'bg-info/10 text-info',
  POST: 'bg-success/10 text-success',
  PATCH: 'bg-warning/10 text-warning',
  PUT: 'bg-warning/10 text-warning',
  DELETE: 'bg-danger/10 text-danger',
}

/** One endpoint. A native details element: keyboard and screen reader support come for free. */
export function OperationCard({ operation }: { readonly operation: OpenApiOperation }) {
  return (
    <details className="group border-b border-border last:border-b-0">
      <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 text-sm hover:bg-surface-hover">
        <span
          className={cn(
            'w-16 shrink-0 rounded-md py-0.5 text-center font-mono text-xs font-semibold',
            METHOD_TONE[operation.method] ?? 'bg-surface-hover text-fg-muted',
          )}
        >
          {operation.method}
        </span>
        <code className="font-mono text-xs break-all">{operation.path}</code>
        <span className="min-w-0 text-fg-muted">{operation.summary}</span>
        {operation.secured ? <Badge className="ml-auto normal-case">Bearer</Badge> : null}
      </summary>
      <div className="space-y-4 px-4 pt-1 pb-5 text-sm">
        {operation.description ? (
          <p className="text-fg-muted whitespace-pre-line">{operation.description}</p>
        ) : null}
        {operation.parameters.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">
              Parameters
            </h3>
            <ul className="space-y-1">
              {operation.parameters.map((param) => (
                <li key={`${param.in}:${param.name}`} className="text-fg-muted">
                  <code className="font-mono text-xs text-fg">{param.name}</code> in {param.in}
                  {param.required ? ' (required)' : ''}
                  {param.description ? ` · ${param.description}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {operation.requestBodyTypes.length > 0 ? (
          <p className="text-fg-muted">
            Request body:{' '}
            <code className="font-mono text-xs text-fg">
              {operation.requestBodyTypes.join(', ')}
            </code>
          </p>
        ) : null}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">
            Responses
          </h3>
          <ul className="space-y-1">
            {operation.responses.map((response) => (
              <li key={response.status} className="flex gap-3 text-fg-muted">
                <code className="font-mono text-xs text-fg">{response.status}</code>
                <span>{response.description}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  )
}
