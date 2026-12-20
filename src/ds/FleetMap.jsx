import { useMemo, useRef, useState } from 'react'
import { Plus, Minus, ArrowsOut, Truck } from '@phosphor-icons/react'
import { project, MAP_W, MAP_H, ROADS, CITIES, COAST, NILE_MAIN, NILE_ROSETTA, NILE_DAMIETTA, CANAL, GULF, DELTA } from '../data/geo.js'

const toD = (path) => path.map((p, i) => { const [x, y] = project(p); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}` }).join(' ')
const MOTION_COLOR = { moving: 'var(--good)', idle: 'var(--warning)', stopped: 'var(--n-500)', offline: 'var(--critical)' }

function boundsOf(points, pad = 60) {
  const xs = points.map((p) => project(p)[0]), ys = points.map((p) => project(p)[1])
  let x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad
  const ratio = MAP_W / MAP_H
  let w = x1 - x0, h = y1 - y0
  if (w / h > ratio) { const nh = w / ratio; y0 -= (nh - h) / 2; h = nh } else { const nw = h * ratio; x0 -= (nw - w) / 2; w = nw }
  return { x: x0, y: y0, w, h }
}

/**
 * vehicles: [{ id, plate, live: { at, heading, motion } }]
 * routes:   [{ path, travelled?, color? }]
 * markers:  [{ at, tone, label, icon? }]
 */
export default function FleetMap({ vehicles = [], selectedId, onSelect, routes = [], markers = [], height = 420, fit, legend = true, labels = true, compact }) {
  const base = useMemo(() => (fit && fit.length ? boundsOf(fit, compact ? 40 : 70) : { x: 0, y: 0, w: MAP_W, h: MAP_H }), [fit, compact])
  const [view, setView] = useState(null)
  const vb = view || base
  const drag = useRef(null)
  const scale = vb.w / MAP_W

  const zoom = (f) => setView(() => {
    const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2
    const w = Math.min(MAP_W * 1.2, Math.max(120, vb.w * f)), h = w * (MAP_H / MAP_W)
    return { x: cx - w / 2, y: cy - h / 2, w, h }
  })
  const onDown = (e) => { drag.current = { x: e.clientX, y: e.clientY, vb, rect: e.currentTarget.getBoundingClientRect() }; e.currentTarget.setPointerCapture(e.pointerId) }
  const onMove = (e) => {
    if (!drag.current) return
    const { x, y, vb: v, rect } = drag.current
    const dx = ((e.clientX - x) / rect.width) * v.w, dy = ((e.clientY - y) / rect.height) * v.h
    setView({ ...v, x: v.x - dx, y: v.y - dy })
  }
  const onUp = () => { drag.current = null }

  const counts = vehicles.reduce((a, v) => { a[v.live.motion] = (a[v.live.motion] || 0) + 1; return a }, {})

  return (
    <div className="map" style={{ height }}>
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio={fit && fit.length ? 'xMidYMid meet' : 'xMidYMid slice'} width="100%" height="100%"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} role="img" aria-label="Fleet map">
        <rect x={-500} y={-500} width={MAP_W + 1000} height={MAP_H + 1000} fill="#f2efe8" />
        {/* sea */}
        <path d={`${toD(COAST)} L${MAP_W + 500},-500 L-500,-500 Z`} fill="#d7e6f3" />
        <path d={`${toD(GULF)} Z`} fill="#d7e6f3" />
        <path d={`${toD(DELTA)} Z`} fill="#e3ead7" />
        {/* water lines */}
        {[NILE_MAIN, NILE_ROSETTA, NILE_DAMIETTA].map((p, i) => <path key={i} d={toD(p)} fill="none" stroke="#a9c8e4" strokeWidth={3 * scale + 1} strokeLinecap="round" />)}
        <path d={toD(CANAL)} fill="none" stroke="#a9c8e4" strokeWidth={4 * scale + 1.5} />
        {/* roads */}
        {Object.values(ROADS).map((p, i) => <path key={i} d={toD(p)} fill="none" stroke="#fff" strokeWidth={7 * scale + 1.5} strokeLinecap="round" strokeLinejoin="round" />)}
        {Object.values(ROADS).map((p, i) => <path key={'c' + i} d={toD(p)} fill="none" stroke="#e4d6b4" strokeWidth={3.5 * scale + 0.5} strokeLinecap="round" strokeLinejoin="round" />)}
        {/* city labels */}
        {labels && Object.entries(CITIES).map(([k, c]) => {
          const [x, y] = project(c.at)
          return (
            <g key={k} style={{ pointerEvents: 'none' }}>
              <circle cx={x} cy={y} r={3.2 * scale + 0.6} fill="#fff" stroke="#8d96a5" strokeWidth={1.2 * scale + 0.3} />
              <text x={x + 7 * scale} y={y - 6 * scale} fontSize={12 * scale + 1} fontWeight="600" fill="#5a6372" stroke="#f2efe8" strokeWidth={3 * scale} paintOrder="stroke">{c.name}</text>
            </g>
          )
        })}
        {/* routes */}
        {routes.map((r, i) => (
          <g key={i}>
            <path d={toD(r.path)} fill="none" stroke={r.color || 'var(--brand-500)'} strokeOpacity={0.35} strokeWidth={4 * scale + 1.5} strokeDasharray={`${8 * scale} ${6 * scale}`} strokeLinecap="round" />
            {r.travelled && <path d={toD(r.travelled)} fill="none" stroke={r.color || 'var(--brand-500)'} strokeWidth={4.5 * scale + 1.5} strokeLinecap="round" strokeLinejoin="round" />}
            {r.showEnds !== false && <>
              <circle cx={project(r.path[0])[0]} cy={project(r.path[0])[1]} r={6 * scale + 1} fill="#fff" stroke={r.color || 'var(--brand-500)'} strokeWidth={3 * scale + 0.5} />
              <rect x={project(r.path[r.path.length - 1])[0] - 6 * scale} y={project(r.path[r.path.length - 1])[1] - 6 * scale} width={12 * scale} height={12 * scale} rx={2 * scale} fill={r.color || 'var(--brand-500)'} stroke="#fff" strokeWidth={2 * scale} />
            </>}
          </g>
        ))}
        {/* event markers */}
        {markers.map((m, i) => {
          const [x, y] = project(m.at)
          return (
            <g key={i}>
              <title>{m.label}</title>
              <circle cx={x} cy={y} r={8 * scale + 1.5} fill={`var(--${m.tone})`} stroke="#fff" strokeWidth={2.5 * scale + 0.5} />
              <text x={x} y={y + 3.6 * scale} fontSize={10 * scale + 0.5} textAnchor="middle" fill="#fff" fontWeight="800">!</text>
            </g>
          )
        })}
        {/* vehicles */}
        {vehicles.filter((v) => v.live.at).map((v) => {
          const [x, y] = project(v.live.at)
          const sel = v.id === selectedId
          const color = MOTION_COLOR[v.live.motion]
          const s = scale * (sel ? 1.25 : 1)
          return (
            <g key={v.id} transform={`translate(${x},${y})`} onClick={(e) => { e.stopPropagation(); onSelect?.(v.id) }} style={{ cursor: onSelect ? 'pointer' : 'default' }}
              role={onSelect ? 'button' : undefined} aria-label={`${v.plate}, ${v.live.motion}`} tabIndex={onSelect ? 0 : undefined} onKeyDown={(e) => e.key === 'Enter' && onSelect?.(v.id)}>
              {sel && <circle r={22 * s} fill={color} opacity={0.16} />}
              {v.live.motion === 'moving' && <path d={`M0,${-17 * s} L${6 * s},${-9 * s} L${-6 * s},${-9 * s} Z`} fill={color} transform={`rotate(${v.live.heading + 90})`} />}
              <circle r={11 * s} fill="#fff" stroke={color} strokeWidth={3 * s} />
              <circle r={5 * s} fill={color} />
              {(sel || !compact) && (
                <g transform={`translate(${14 * s},${-4 * s})`}>
                  <rect x={0} y={-10 * s} width={v.plate.length * 7.4 * s + 12 * s} height={18 * s} rx={5 * s} fill={sel ? 'var(--n-900)' : '#fff'} stroke={sel ? 'none' : 'var(--n-200)'} strokeWidth={s} />
                  <text x={6 * s} y={3 * s} fontSize={11 * s} fontWeight="650" fill={sel ? '#fff' : 'var(--n-800)'} style={{ fontFamily: 'var(--font)' }}>{v.plate}</text>
                </g>
              )}
            </g>
          )
        })}
      </svg>
      <div className="map-ctrl">
        <button onClick={() => zoom(0.7)} aria-label="Zoom in"><Plus size={14} weight="bold" /></button>
        <button onClick={() => zoom(1.4)} aria-label="Zoom out"><Minus size={14} weight="bold" /></button>
        <button onClick={() => setView(null)} aria-label="Reset view"><ArrowsOut size={14} weight="bold" /></button>
      </div>
      {legend && vehicles.length > 1 && (
        <div className="map-legend">
          {[['moving', 'Moving'], ['idle', 'Idle'], ['stopped', 'Stopped'], ['offline', 'Offline']].map(([k, l]) => (
            <span key={k}><i style={{ background: MOTION_COLOR[k] }} />{l} <b className="tnum">{counts[k] || 0}</b></span>
          ))}
        </div>
      )}
      {vehicles.length === 0 && routes.length === 0 && !markers.length && (
        <div className="map-empty"><Truck size={20} /> No location to show</div>
      )}
    </div>
  )
}
