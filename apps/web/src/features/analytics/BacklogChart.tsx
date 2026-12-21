import { STATUS_LABELS } from '../tickets/labels'
import { formatCount } from './format'
import { niceCeiling } from './chart-scale'

export interface BacklogPoint {
  readonly status: keyof typeof STATUS_LABELS
  readonly count: number
}

const WIDTH = 640
const ROW = 34
const LABEL_WIDTH = 96
const VALUE_WIDTH = 48

/** Current tickets per status as horizontal inline SVG bars, with a visually hidden table. */
export function BacklogChart({ data }: { readonly data: readonly BacklogPoint[] }) {
  const max = niceCeiling(Math.max(0, ...data.map((point) => point.count)))
  const total = data.reduce((sum, point) => sum + point.count, 0)
  const summary = data
    .map((point) => `${STATUS_LABELS[point.status]} ${formatCount(point.count)}`)
    .join(', ')
  const height = data.length * ROW + 4
  const barArea = WIDTH - LABEL_WIDTH - VALUE_WIDTH

  return (
    <figure className="m-0">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${height}`}
          role="img"
          aria-label={`Backlog by status, ${formatCount(total)} tickets in total: ${summary}.`}
          className="h-auto w-full min-w-[30rem]"
        >
          <title>Backlog by status</title>
          {data.map((point, index) => {
            const y = index * ROW + 4
            const width = (point.count / max) * barArea
            return (
              <g key={point.status}>
                <text x={0} y={y + ROW / 2 + 4} className="fill-fg-muted text-[13px] font-medium">
                  {STATUS_LABELS[point.status]}
                </text>
                <rect
                  x={LABEL_WIDTH}
                  y={y + 6}
                  width={barArea}
                  height={ROW - 12}
                  rx={4}
                  className="fill-surface-hover"
                />
                {point.count > 0 ? (
                  <rect
                    x={LABEL_WIDTH}
                    y={y + 6}
                    width={Math.max(width, 3)}
                    height={ROW - 12}
                    rx={4}
                    className="fill-accent"
                  />
                ) : null}
                <text
                  x={WIDTH}
                  y={y + ROW / 2 + 4}
                  textAnchor="end"
                  className="fill-fg text-[13px] font-semibold tabular-nums"
                >
                  {formatCount(point.count)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <table className="sr-only">
        <caption>Backlog by status</caption>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Tickets</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.status}>
              <td>{STATUS_LABELS[point.status]}</td>
              <td>{point.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
