import { memo, useEffect, useMemo, useRef, useState } from 'react'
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
const WARM = { land: '#f2efe8', sea: '#d7e6f3', delta: '#e3ead7', water: '#a9c8e4', casing: '#fff', road: '#e4d6b4', city: '#8d96a5', label: '#5a6372' }
const LIGHT = { land: '#eceef1', sea: '#dbe3eb', delta: '#e5e9e4', water: '#bccbdb', casing: '#dcdfe5', road: '#fff', city: '#9aa1ad', label: '#6b7280' }

export default function FleetMap({ vehicles = [], selectedId, onSelect, routes = [], markers = [], height = 420, fit, legend = true, labels = true, compact, onMapClick, onMapMove, overlay, drawing, look, tools, noReset }) {
  // look 'light': a calm grey base map (white roads on grey), for pages where the page's own drawing should stand out
  const C = look === 'light' ? LIGHT : WARM
  const base = useMemo(() => (fit && fit.length ? boundsOf(fit, compact ? 40 : 70) : { x: 0, y: 0, w: MAP_W, h: MAP_H }), [fit, compact])
  const [view, setView] = useState(null)
  useEffect(() => { setView(null) }, [base]) // a new area to fit moves the map to it
  const vb = view || base
  const drag = useRef(null)
  const lastPos = useRef(new Map()) // id -> last drawn [x, y], to decide whether a truck glides or jumps
  const scale = vb.w / MAP_W

  const zoom = (f) => setView(() => {
    const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2
    const w = Math.min(MAP_W * 1.2, Math.max(120, vb.w * f)), h = w * (MAP_H / MAP_W)
    return { x: cx - w / 2, y: cy - h / 2, w, h }
  })
  // map units under the pointer, for drawing on the map
  const toMap = (e) => { const svg = e.currentTarget.ownerSVGElement || e.currentTarget; const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const m = pt.matrixTransform(svg.getScreenCTM().inverse()); return [m.x, m.y] }
  const onDown = (e) => { drag.current = { x: e.clientX, y: e.clientY, vb, rect: e.currentTarget.getBoundingClientRect(), moved: false }; e.currentTarget.setPointerCapture(e.pointerId) }
  const onMove = (e) => {
    if (onMapMove) onMapMove(toMap(e), scale)
    if (!drag.current) return
    const { x, y, vb: v, rect } = drag.current
    if (Math.hypot(e.clientX - x, e.clientY - y) > 4) drag.current.moved = true
    if (!drag.current.moved) return
    const dx = ((e.clientX - x) / rect.width) * v.w, dy = ((e.clientY - y) / rect.height) * v.h
    setView({ ...v, x: v.x - dx, y: v.y - dy })
  }
  // a press that did not move is a click: it places a point when drawing
  const onUp = (e) => { if (drag.current && !drag.current.moved && onMapClick && e.type === 'pointerup') onMapClick(toMap(e), scale); drag.current = null }

  // Only draw trucks inside the current view. With many on screen: no plate labels (hover shows the plate),
  // no shadows and no gliding, so a 1,000-truck fleet stays smooth. Zoom in to get labels and motion back.
  const pad = 30 * scale
  const inView = []
  for (const v of vehicles) {
    if (!v.live.at) continue
    const [x, y] = project(v.live.at)
    if (x < vb.x - pad || x > vb.x + vb.w + pad || y < vb.y - pad || y > vb.y + vb.h + pad) continue
    inView.push({ v, x, y })
  }
  const rank = (o) => (o.v.id === selectedId ? 2 : o.v.live.motion === 'moving' ? 1 : 0)
  inView.sort((a, b) => rank(a) - rank(b))
  const crowded = inView.length > 50
  // zoomed in on a busy area: label the moving trucks (parked ones in a yard keep just their hover title)
  const zoomedIn = scale <= 0.35
  const busy = inView.length > 150

  const counts = vehicles.reduce((a, v) => { a[v.live.motion] = (a[v.live.motion] || 0) + 1; return a }, {})

  return (
    <div className={`map${drawing ? ' map-drawing' : ''}${look === 'light' ? ' map-light' : ''}`} style={{ height }}>
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio={fit && fit.length ? 'xMidYMid meet' : 'xMidYMid slice'} width="100%" height="100%"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} role="img" aria-label="Fleet map">
        <rect x={-500} y={-500} width={MAP_W + 1000} height={MAP_H + 1000} fill={C.land} />
        {/* sea */}
        <path d={`${toD(COAST)} L${MAP_W + 500},-500 L-500,-500 Z`} fill={C.sea} />
        <path d={`${toD(GULF)} Z`} fill={C.sea} />
        <path d={`${toD(DELTA)} Z`} fill={C.delta} />
        {/* water lines */}
        {[NILE_MAIN, NILE_ROSETTA, NILE_DAMIETTA].map((p, i) => <path key={i} d={toD(p)} fill="none" stroke={C.water} strokeWidth={3 * scale + 1} strokeLinecap="round" />)}
        <path d={toD(CANAL)} fill="none" stroke={C.water} strokeWidth={4 * scale + 1.5} />
        {/* roads */}
        {Object.values(ROADS).map((p, i) => <path key={i} d={toD(p)} fill="none" stroke={C.casing} strokeWidth={7 * scale + 1.5} strokeLinecap="round" strokeLinejoin="round" />)}
        {Object.values(ROADS).map((p, i) => <path key={'c' + i} d={toD(p)} fill="none" stroke={C.road} strokeWidth={3.5 * scale + 0.5} strokeLinecap="round" strokeLinejoin="round" />)}
        {/* city labels */}
        {labels && Object.entries(CITIES).map(([k, c]) => {
          const [x, y] = project(c.at)
          return (
            <g key={k} style={{ pointerEvents: 'none' }}>
              <circle cx={x} cy={y} r={3.2 * scale + 0.6} fill="#fff" stroke={C.city} strokeWidth={1.2 * scale + 0.3} />
              <text x={x + 7 * scale} y={y - 6 * scale} fontSize={12 * scale + 1} fontWeight="600" fill={C.label} stroke={C.land} strokeWidth={3 * scale} paintOrder="stroke">{c.name}</text>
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
        {/* vehicles: a top-down truck in its status colour, pointing where it drives */}
        <defs>
          <filter id="trk-shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="1.4" floodColor="#09090b" floodOpacity=".35" /></filter>
        </defs>
        {inView.map(({ v, x, y }) => {
          // glide between position updates; jump without animation when a demo trip starts over or the view changes
          const prev = lastPos.current.get(v.id)
          const glide = !busy && !!prev && Math.hypot(prev[0] - x, prev[1] - y) < 40 * scale
          lastPos.current.set(v.id, [x, y])
          const sel = v.id === selectedId
          return (
            <TruckMarker key={v.id} id={v.id} plate={v.plate} motion={v.live.motion} heading={v.live.heading || 0}
              x={Math.round(x * 10) / 10} y={Math.round(y * 10) / 10} sel={sel} s={scale * (sel ? 1.25 : crowded ? 0.8 : 1)}
              crowded={crowded} glide={glide} labeled={sel || (!compact && (!crowded || (zoomedIn && v.live.motion === 'moving')))} onSelect={onSelect} />
          )
        })}
        {/* overlays drawn by the page (road sections) sit on top, so they stay readable on a busy road */}
        {overlay && overlay(scale, vb)}
      </svg>
      <div className="map-ctrl">
        <button onClick={() => zoom(0.7)} aria-label="Zoom in"><Plus size={14} /></button>
        <button onClick={() => zoom(1.4)} aria-label="Zoom out"><Minus size={14} /></button>
        {!noReset && <button onClick={() => setView(null)} aria-label="Reset view"><ArrowsOut size={14} /></button>}
        {tools /* extra buttons from the page, e.g. undo and redo */}
      </div>
      {legend && vehicles.length > 1 && (
        <div className="map-legend">
          {[['moving', 'Moving'], ['idle', 'Idle'], ['stopped', 'Stopped'], ['offline', 'Offline']].map(([k, l]) => (
            <span key={k}><i style={{ background: MOTION_COLOR[k] }} />{l} <b className="tnum">{counts[k] || 0}</b></span>
          ))}
        </div>
      )}
      {vehicles.length === 0 && routes.length === 0 && !markers.length && !overlay && (
        <div className="map-empty"><Truck size={20} /> No location to show</div>
      )}
    </div>
  )
}

// One truck on the map. Memoised: parked trucks are not redrawn when the moving ones update.
// On a crowded map it is a single shape (no panel lines, windscreen or shadow), which keeps thousands of trucks smooth.
const TRUCK_SIMPLE = 'M-16-4.5a2.5 2.5 0 0 1 2.5-2.5H4V7h-17.5a2.5 2.5 0 0 1-2.5-2.5ZM5-3a3.5 3.5 0 0 1 3.5-3.5h4a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5Z'
const TruckMarker = memo(function TruckMarker({ id, plate, motion, heading, x, y, sel, s, crowded, glide, labeled, onSelect }) {
  const color = MOTION_COLOR[motion]
  return (
    <g className="map-truck" onClick={(e) => { e.stopPropagation(); onSelect?.(id) }}
      style={{ cursor: onSelect ? 'pointer' : 'default', transform: `translate(${x}px,${y}px)`, transition: glide ? 'transform 2s linear' : 'none' }}
      role={onSelect ? 'button' : undefined} aria-label={`${plate}, ${motion}`} tabIndex={onSelect ? 0 : undefined} onKeyDown={(e) => e.key === 'Enter' && onSelect?.(id)}>
      {crowded && !sel && <title>{plate}</title>}
      {/* a round badge in the status colour with a truck icon, upright so it reads at any heading */}
      {sel && <circle className="map-truck-halo" r={26 * s} fill={color} />}
      {(() => {
        const r = (sel ? 15 : crowded ? 10.5 : 12) * s
        const k = r / 12
        return (
          <g filter={crowded && !sel ? undefined : 'url(#trk-shadow)'}>
            <circle r={r} fill={color} stroke="#fff" strokeWidth={(crowded && !sel ? 1.4 : 2) * s} />
            <g transform={`scale(${k})`} fill="none" stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
              <path d="M-6.5 -4.5h7.5v7.5h-7.5z" />
              <path d="M1 -1.5h3.2l2.3 2.5v3.5h-5.5z" />
              <circle cx={-3.6} cy={4.4} r={1.35} fill={color} />
              <circle cx={3.6} cy={4.4} r={1.35} fill={color} />
            </g>
          </g>
        )
      })()}
      {labeled && (
        <g transform={`translate(${(sel ? 21 : 17) * s},${1 * s})`}>
          <rect x={0} y={-10 * s} width={plate.length * 7.4 * s + 12 * s} height={18 * s} rx={5 * s} fill={sel ? 'var(--n-900)' : '#fff'} stroke={sel ? 'none' : 'var(--n-200)'} strokeWidth={s} />
          <text x={6 * s} y={3 * s} fontSize={11 * s} fontWeight="650" fill={sel ? '#fff' : 'var(--n-800)'} style={{ fontFamily: 'var(--font)' }}>{plate}</text>
        </g>
      )}
    </g>
  )
})
