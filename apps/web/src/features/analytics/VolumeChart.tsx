import { formatCount } from './format'
import { niceCeiling } from './chart-scale'

export interface VolumePoint {
  readonly day: string
  readonly created: number
}

const WIDTH = 640
const HEIGHT = 220
const LEFT = 40
const RIGHT = 8
const TOP = 12
const BOTTOM = 26

/** Tickets created per day as an inline SVG column chart, with a visually hidden data table. */
export function VolumeChart({ data }: { readonly data: readonly VolumePoint[] }) {
  const max = niceCeiling(Math.max(0, ...data.map((point) => point.created)))
  const total = data.reduce((sum, point) => sum + point.created, 0)
  const busiest = data.reduce<VolumePoint | undefined>(
    (best, point) => (!best || point.created > best.created ? point : best),
    undefined,
  )
  const first = data[0]?.day ?? ''
  const last = data.at(-1)?.day ?? ''
  const summary = `${formatCount(total)} tickets created from ${first} to ${last}.${
    busiest && busiest.created > 0 ? ` Busiest day ${busiest.day} with ${busiest.created}.` : ''
  }`

  const plotWidth = WIDTH - LEFT - RIGHT
  const plotHeight = HEIGHT - TOP - BOTTOM
  const slot = data.length > 0 ? plotWidth / data.length : plotWidth
  const barWidth = Math.max(2, slot * 0.7)
  const yFor = (value: number) => TOP + plotHeight - (value / max) * plotHeight
  // Only whole-number gridlines: a half step on a scale of 5 would be labelled 2.5, so it is skipped.
  const ticks = Number.isInteger(max / 2) ? [0, max / 2, max] : [0, max]
  const labelIndexes = new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])

  return (
    <figure className="m-0">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={summary}
          className="h-auto w-full min-w-[30rem]"
          preserveAspectRatio="xMidYMid meet"
        >
          <title>Tickets created per day</title>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={LEFT}
                x2={WIDTH - RIGHT}
                y1={yFor(tick)}
                y2={yFor(tick)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={LEFT - 6}
                y={yFor(tick) + 4}
                textAnchor="end"
                className="fill-fg-subtle text-[11px]"
              >
                {formatCount(Math.round(tick))}
              </text>
            </g>
          ))}
          {data.map((point, index) =>
            point.created > 0 ? (
              <rect
                key={point.day}
                x={LEFT + index * slot + (slot - barWidth) / 2}
                y={yFor(point.created)}
                width={barWidth}
                height={yFor(0) - yFor(point.created)}
                rx={2}
                className="fill-accent"
              >
                <title>{`${point.day}: ${point.created}`}</title>
              </rect>
            ) : null,
          )}
          {data.map((point, index) =>
            labelIndexes.has(index) ? (
              <text
                key={`label-${point.day}`}
                x={LEFT + index * slot + slot / 2}
                y={HEIGHT - 6}
                textAnchor="middle"
                className="fill-fg-subtle text-[11px]"
              >
                {point.day.slice(5)}
              </text>
            ) : null,
          )}
        </svg>
      </div>
      <table className="sr-only">
        <caption>Tickets created per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Tickets created</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.day}>
              <td>{point.day}</td>
              <td>{point.created}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
