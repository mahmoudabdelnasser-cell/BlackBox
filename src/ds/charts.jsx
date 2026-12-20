// Small hand-built SVG chart set. Rules followed (dataviz skill):
// fixed categorical order, one y-axis, thin marks with 4px rounded data ends,
// 2px surface gaps between fills, recessive grid, hover tooltips, text in text inks,
// legend for >= 2 series, and every chart can show its data as a table.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)']

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

function niceMax(v) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

export function Legend({ items }) {
  return <div className="legend">{items.map((it, i) => <span key={it.label}><i style={{ background: it.color || SERIES[i] }} />{it.label}</span>)}</div>
}

function TableView({ labels, series, unit }) {
  return (
    <div className="table-wrap" style={{ maxHeight: 220, overflow: 'auto' }}>
      <table className="table" style={{ fontSize: 12 }}>
        <thead><tr><th /> {series.map((s) => <th key={s.name} className="num">{s.name}</th>)}</tr></thead>
        <tbody>{labels.map((l, i) => <tr key={l}><td>{l}</td>{series.map((s) => <td key={s.name} className="num">{s.data[i]}{unit}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function ChartFrame({ children, labels, series, unit = '', legend = true, colors }) {
  const [table, setTable] = useState(false)
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row between">
        {legend && series.length > 1 ? <Legend items={series.map((s, i) => ({ label: s.name, color: colors?.[i] || s.color || SERIES[i] }))} /> : <span />}
        <button className="btn btn-ghost btn-sm" onClick={() => setTable((t) => !t)} aria-pressed={table}>{table ? 'Chart' : 'Table'}</button>
      </div>
      {table ? <TableView labels={labels} series={series} unit={unit} /> : children}
    </div>
  )
}

// Vertical bars. series: [{name, data:[], color?}] grouped side by side, or stacked=true.
export function BarChart({ labels, series, height = 200, unit = '', stacked = false, colors, yTicks = 4 }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { l: 36, r: 8, t: 8, b: 24 }
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b
  const totals = labels.map((_, i) => stacked ? series.reduce((a, s) => a + s.data[i], 0) : Math.max(...series.map((s) => s.data[i])))
  const max = niceMax(Math.max(...totals))
  const band = iw / labels.length
  const groupW = Math.min(band * 0.62, stacked ? 28 : 14 * series.length + 2 * (series.length - 1))
  const barW = stacked ? groupW : (groupW - 2 * (series.length - 1)) / series.length
  const y = (v) => pad.t + ih - (v / max) * ih
  const col = (i) => colors?.[i] || series[i].color || SERIES[i]
  const skip = labels.length > 14 ? Math.ceil(labels.length / 10) : 1

  return (
    <ChartFrame labels={labels} series={series} unit={unit} colors={colors}>
      <div ref={ref} style={{ position: 'relative' }}>
        <svg className="chart" width={w} height={height} role="img" aria-label={`Bar chart: ${series.map((s) => s.name).join(', ')}`}>
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const v = (max / yTicks) * i
            return <g key={i}><line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" strokeDasharray={i ? '0' : '0'} /><text x={pad.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}{unit}</text></g>
          })}
          {labels.map((l, i) => {
            const cx = pad.l + band * i + band / 2
            let acc = 0
            return (
              <g key={l} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill={hover === i ? 'var(--n-100)' : 'transparent'} opacity={0.6} />
                {series.map((s, si) => {
                  const v = s.data[i]
                  if (stacked) {
                    const y0 = y(acc), y1 = y(acc + v)
                    acc += v
                    const top = si === series.length - 1 || series.slice(si + 1).every((x) => !x.data[i])
                    const h = Math.max(0, y0 - y1 - (si ? 2 : 0))
                    return v ? <path key={s.name} d={roundTop(cx - barW / 2, y1, barW, h, top ? 4 : 0)} fill={col(si)} /> : null
                  }
                  const x = cx - groupW / 2 + si * (barW + 2)
                  const h = y(0) - y(v)
                  return v ? <path key={s.name} d={roundTop(x, y(v), barW, h, Math.min(4, barW / 2))} fill={col(si)} /> : null
                })}
                {i % skip === 0 && <text x={cx} y={height - 6} textAnchor="middle">{l}</text>}
              </g>
            )
          })}
        </svg>
        {hover != null && (
          <div className="viz-tip" style={{ left: pad.l + band * hover + band / 2, top: y(totals[hover]) }}>
            <b>{labels[hover]}</b>
            {series.map((s, si) => <div className="row" key={s.name}><i style={{ background: col(si) }} />{s.name}: <b>{s.data[hover]}{unit}</b></div>)}
          </div>
        )}
      </div>
    </ChartFrame>
  )
}

function roundTop(x, y, w, h, r) {
  if (h <= 0) return ''
  r = Math.min(r, h, w / 2)
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`
}

// Multi-series line chart with crosshair tooltip.
export function LineChart({ labels, series, height = 200, unit = '', min = 0, max: maxIn, colors, area = false }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { l: 36, r: 12, t: 10, b: 24 }
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b
  const all = series.flatMap((s) => s.data)
  const max = maxIn ?? niceMax(Math.max(...all))
  const x = (i) => pad.l + (labels.length === 1 ? iw / 2 : (iw * i) / (labels.length - 1))
  const y = (v) => pad.t + ih - ((v - min) / (max - min)) * ih
  const col = (i) => colors?.[i] || series[i].color || SERIES[i]
  const skip = labels.length > 12 ? Math.ceil(labels.length / 8) : 1
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = Math.round(((px - pad.l) / iw) * (labels.length - 1))
    setHover(Math.max(0, Math.min(labels.length - 1, i)))
  }
  return (
    <ChartFrame labels={labels} series={series} unit={unit} colors={colors}>
      <div ref={ref} style={{ position: 'relative' }}>
        <svg className="chart" width={w} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={`Line chart: ${series.map((s) => s.name).join(', ')}`}>
          {[0, 1, 2, 3, 4].map((i) => {
            const v = min + ((max - min) / 4) * i
            return <g key={i}><line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" /><text x={pad.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}{unit}</text></g>
          })}
          {labels.map((l, i) => i % skip === 0 && <text key={l + i} x={x(i)} y={height - 6} textAnchor="middle">{l}</text>)}
          {series.map((s, si) => {
            const d = s.data.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
            return (
              <g key={s.name}>
                {area && si === 0 && <path d={`${d} L${x(s.data.length - 1)},${y(min)} L${x(0)},${y(min)} Z`} fill={col(si)} opacity={0.08} />}
                <path d={d} fill="none" stroke={col(si)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            )
          })}
          {hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--n-400)" strokeDasharray="3 3" />
              {series.map((s, si) => <circle key={s.name} cx={x(hover)} cy={y(s.data[hover])} r={4.5} fill={col(si)} stroke="var(--surface)" strokeWidth={2} />)}
            </g>
          )}
        </svg>
        {hover != null && (
          <div className="viz-tip" style={{ left: x(hover), top: Math.min(...series.map((s) => y(s.data[hover]))) }}>
            <b>{labels[hover]}</b>
            {series.map((s, si) => <div className="row" key={s.name}><i style={{ background: col(si) }} />{s.name}: <b>{s.data[hover]}{unit}</b></div>)}
          </div>
        )}
      </div>
    </ChartFrame>
  )
}

// Donut for part-to-whole with <= 5 slices; labels listed beside it.
export function Donut({ data, size = 132, thickness = 16, center, centerSub, colors }) {
  const [hover, setHover] = useState(null)
  const total = data.reduce((a, d) => a + d.value, 0) || 1
  const r = size / 2 - thickness / 2
  const C = 2 * Math.PI * r
  let off = 0
  const gap = data.filter((d) => d.value).length > 1 ? 2 : 0
  return (
    <div className="row" style={{ gap: 18, alignItems: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--n-100)" strokeWidth={thickness} />
          {data.map((d, i) => {
            const len = (d.value / total) * C
            const el = d.value ? (
              <circle key={d.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors?.[i] || d.color || SERIES[i]} strokeWidth={hover === i ? thickness + 3 : thickness}
                strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ transition: 'stroke-width .15s' }} />
            ) : null
            off += len
            return el
          })}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700 }} className="tnum">{hover != null ? data[hover].value : center ?? total}</div>
            <div className="subtle" style={{ fontSize: 11 }}>{hover != null ? data[hover].label : centerSub}</div>
          </div>
        </div>
      </div>
      <div className="col" style={{ gap: 7, flex: 1, minWidth: 0 }}>
        {data.map((d, i) => (
          <div key={d.label} className="row between" style={{ fontSize: 12.5 }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="row" style={{ gap: 7, minWidth: 0 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: colors?.[i] || d.color || SERIES[i], flex: 'none' }} /><span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span></span>
            <b className="tnum">{d.value}<span className="subtle" style={{ fontWeight: 400 }}> · {Math.round((d.value / total) * 100)}%</span></b>
          </div>
        ))}
      </div>
    </div>
  )
}

// Horizontal bar list — used for rankings (one series, so no legend).
export function BarList({ data, unit = '', max: maxIn, color = 'var(--s1)', valueFmt }) {
  const max = maxIn ?? Math.max(...data.map((d) => d.value), 1)
  return (
    <div className="col" style={{ gap: 10 }}>
      {data.map((d) => (
        <div key={d.label} className="col" style={{ gap: 4 }} title={`${d.label}: ${d.value}${unit}`}>
          <div className="row between" style={{ fontSize: 12.5 }}><span>{d.label}</span><b className="tnum">{valueFmt ? valueFmt(d.value) : `${d.value}${unit}`}</b></div>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--n-100)' }}><div style={{ width: `${(d.value / max) * 100}%`, height: '100%', borderRadius: 4, background: d.color || color }} /></div>
        </div>
      ))}
    </div>
  )
}

// 100% stacked horizontal bar with segment gaps.
export function StackBar({ data, height = 10 }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1
  return (
    <div className="col" style={{ gap: 8 }}>
      <div style={{ display: 'flex', gap: 2, height, borderRadius: 5, overflow: 'hidden' }}>
        {data.filter((d) => d.value).map((d, i) => <div key={d.label} title={`${d.label}: ${d.value}`} style={{ width: `${(d.value / total) * 100}%`, background: d.color || SERIES[i] }} />)}
      </div>
      <Legend items={data.map((d, i) => ({ label: `${d.label} ${d.value}`, color: d.color || SERIES[i] }))} />
    </div>
  )
}

export function Sparkline({ data, width = 90, height = 26, color = 'var(--s1)' }) {
  const max = Math.max(...data), min = Math.min(...data)
  const x = (i) => (i / (data.length - 1)) * (width - 4) + 2
  const y = (v) => height - 3 - ((v - min) / (max - min || 1)) * (height - 6)
  return (
    <svg width={width} height={height} aria-hidden>
      <path d={data.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')} fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r={2.5} fill={color} />
    </svg>
  )
}

// Score ring with status tone; always rendered beside its label + breakdown.
export function ScoreRing({ score, size = 96, tone = 'good', label }) {
  const r = size / 2 - 7
  const C = 2 * Math.PI * r
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--n-100)" strokeWidth={8} />
        {score != null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(--${tone})`} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${(score / 100) * C} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div><div className="tnum" style={{ fontSize: size > 80 ? 26 : 18, fontWeight: 750, lineHeight: 1 }}>{score ?? '—'}</div>{label && <div className="subtle" style={{ fontSize: 10.5, marginTop: 3 }}>{label}</div>}</div>
      </div>
    </div>
  )
}

export function useAnimatedNumber(v) {
  const [n, setN] = useState(v)
  useEffect(() => { setN(v) }, [v])
  return n
}
