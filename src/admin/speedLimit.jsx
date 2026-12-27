import { useEffect, useRef, useState } from 'react'
import { CircleNotch, X, ArrowClockwise, PencilSimple, Path, CheckCircle, Lock, UsersFour } from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../ds/icons.jsx'
import { useFleet, limitSetting, limitText, effectiveLimit, heldByRule, SPEED_MIN, SPEED_MAX } from '../data/store.jsx'
import { Badge, Button, Callout, Card, Empty, Modal, useToast } from '../ds/index.jsx'
import { ago, fmtDateTime } from '../data/format.js'
import { AdminName } from './shared.jsx'
import { CITY_SPEED } from '../data/seed.js'

const PRESETS = [60, 70, 80, 90]

// Why a truck cannot be limited, or null when it can.
export function limitBlocker(v) {
  if (!v.device) return 'No black box is installed in this truck.'
  if (!v.device.speedLimiter) return `${v.device.label} is not connected to the engine, so it cannot limit speed. A BX-500 or BX-700 is needed.`
  return null
}

// "Road speed · 80 km/h now" while the truck is on a road, "Road speed" when parked.
export function limitLabel(v, st = limitSetting(v)) {
  if (st?.mode === 'road') return v.live?.roadLimit ? `Road · ${v.live.roadLimit} km/h` : 'Road speed'
  return limitText(st)
}

// Compact state for tables and headers.
export function SpeedLimitBadge({ v, none = <span className="subtle">No limit</span> }) {
  const s = v.speedLimit
  if (!v.device?.speedLimiter) return <span className="subtle">Not supported</span>
  if (s?.status === 'pending') return <Badge tone="info" icon={CircleNotch}>Sending {limitText(s)}</Badge>
  const st = limitSetting(v)
  if (!st && heldByRule(v)) return <Badge tone="serious" icon={UsersFour}>{`${v.live.rule.kmh} km/h · group`}</Badge>
  if (!st) return none
  return <Badge tone="serious" icon={st.mode === 'road' ? Path : Speedometer}>{limitLabel(v, st)}</Badge>
}

// ---------- The speed limit dialog: a dial you can drag, a road that moves with the limit, a stamp when it locks in ----------
const G = { cx: 120, cy: 118, r: 92, max: 120 }
const ang = (kmh) => 135 + (Math.min(G.max, Math.max(0, kmh)) / G.max) * 270
const pt = (a, r = G.r) => [G.cx + r * Math.cos((a * Math.PI) / 180), G.cy + r * Math.sin((a * Math.PI) / 180)]
const arc = (from, to, r = G.r) => { const [x1, y1] = pt(ang(from), r); const [x2, y2] = pt(ang(to), r); return `M${x1} ${y1} A${r} ${r} 0 ${ang(to) - ang(from) > 180 ? 1 : 0} 1 ${x2} ${y2}` }
// One peach for every speed: the dial, its knob, the preset chips and group limit rings
export const hue = () => '#F4A27A'
export const ink = () => '#B4532A' // peach text, readable on white
export const mood = (k) => k <= 40 ? 'Gentle crawl' : k <= 60 ? 'Easy cruise' : k <= 80 ? 'Steady haul' : k <= 100 ? 'Highway pace' : 'Fast lane'
const snap = (k) => Math.min(SPEED_MAX, Math.max(SPEED_MIN, Math.round(k / 5) * 5))

// The big number on the dial. Click it and type any whole speed from SPEED_MIN to SPEED_MAX; Enter or leaving the field applies it.
export function NumEdit({ value, onCommit, disabled }) {
  const [draft, setDraft] = useState(null)
  const [bad, setBad] = useState(false)
  const commit = () => {
    if (draft == null) return
    const n = Number(draft)
    if (draft !== '' && Number.isInteger(n) && n >= SPEED_MIN && n <= SPEED_MAX) { if (n !== value) onCommit(n); setBad(false) }
    else { setBad(true); setTimeout(() => setBad(false), 1800) }
    setDraft(null)
  }
  return (
    <>
      <input className={`sl-num sl-numin tnum ${bad ? 'bad' : ''}`} value={draft ?? String(value)} inputMode="numeric" maxLength={3} disabled={disabled}
        aria-label={`Speed limit in km/h, ${SPEED_MIN} to ${SPEED_MAX}`} title="Type a speed"
        onFocus={(e) => { setDraft(String(value)); requestAnimationFrame(() => e.target.select()) }}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } if (e.key === 'Escape') { e.stopPropagation(); setDraft(null); e.target.blur() } }}
        onBlur={commit} style={{ width: `${Math.max(2, (draft ?? String(value)).length) + 0.6}ch` }} />
      {bad && <span className="sl-numerr" role="alert">{SPEED_MIN}–{SPEED_MAX} km/h</span>}
    </>
  )
}

// Moves a number smoothly toward its target, frame by frame, so the knob always travels along the arc
// (never a straight line across the dial) and never overshoots the end. Instant while dragging or with reduced motion.
function useGlide(target, instant) {
  const [v, setV] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (instant || reduce) { cur.current = target; setV(target); return }
    const from = cur.current, t0 = performance.now(), dur = 420
    let raf
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur)
      const val = from + (target - from) * (1 - Math.pow(1 - k, 3))
      cur.current = val; setV(val)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, instant])
  return v
}

export function Dial({ kmh: target, onChange, now, road }) {
  const ref = useRef(null)
  const [drag, setDrag] = useState(false)
  const kmh = useGlide(target, drag)
  const dragging = useRef(false)
  const end = () => { dragging.current = false; setDrag(false) }
  const fromPointer = (e) => {
    const b = ref.current.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * 240 - G.cx
    const y = ((e.clientY - b.top) / b.height) * 196 - G.cy
    let a = (Math.atan2(y, x) * 180) / Math.PI
    if (a < 90) a += 360
    onChange(snap(((Math.min(405, Math.max(135, a)) - 135) / 270) * G.max))
  }
  const ticks = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]
  return (
    <svg ref={ref} viewBox="0 0 240 196" className={`sl-gauge ${drag ? 'dragging' : ''} ${road ? 'road' : ''}`} role="presentation"
      onPointerDown={road ? undefined : (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); dragging.current = true; setDrag(true); fromPointer(e) }}
      onPointerMove={(e) => dragging.current && fromPointer(e)} onPointerUp={(e) => { if (dragging.current) fromPointer(e); end() }} onPointerCancel={end}>
      <path d={arc(0, G.max)} className="sl-track" />
      <path d={arc(0, kmh)} className="sl-fill" style={{ stroke: hue(kmh) }} />
      {ticks.map((t) => { const [x1, y1] = pt(ang(t), G.r - 14); const [x2, y2] = pt(ang(t), G.r - 22); const [tx, ty] = pt(ang(t), G.r - 34); return <g key={t}><line x1={x1} y1={y1} x2={x2} y2={y2} className="sl-tick" /><text x={tx} y={ty + 3.5} className="sl-tl">{t}</text></g> })}
      {(() => { const [x, y] = pt(ang(kmh)); return road
        ? <g className="sl-lockknob"><circle cx={x} cy={y} r="12" /><Lock x={x - 7} y={y - 7} size={14} color="#fff" /></g>
        : <circle cx={x} cy={y} r="9" className="sl-knob" style={{ stroke: hue(kmh) }} /> })()}
    </svg>
  )
}

export const BURST = Array.from({ length: 14 }, (_, i) => i)

export function SpeedLimitModal({ v: one, vs, open, onClose }) {
  const { actions } = useFleet()
  const toast = useToast()
  const list = vs?.length ? vs : [one]
  const many = list.length > 1
  const v = list[0]
  const key = (st) => st ? (st.mode === 'road' ? 'road' : st.kmh) : 'none'
  const sameNow = list.every((x) => key(limitSetting(x)) === key(limitSetting(v)))
  const current = sameNow ? limitSetting(v) : null
  const [mode, setMode] = useState(current?.mode === 'road' ? 'road' : 'fixed')
  const [kmh, setKmh] = useState(current?.mode === 'fixed' ? current.kmh : 80)
  const [done, setDone] = useState(false)
  const setting = mode === 'road' ? { mode: 'road', kmh: null } : { mode: 'fixed', kmh }
  const same = current && current.mode === setting.mode && (setting.mode === 'road' || current.kmh === setting.kmh)
  const speeds = list.filter((x) => x.live?.motion === 'moving').map((x) => x.live.speed)
  const speed = speeds.length ? Math.max(...speeds) : null
  const roads = [...new Set(list.map((x) => x.live?.roadLimit).filter(Boolean))]
  const roadNow = roads.length === 1 ? roads[0] : null
  const roadShown = roadNow ?? CITY_SPEED
  const shown = mode === 'road' ? roadShown : kmh
  const slows = speed != null && speed > shown
  const submit = () => {
    list.forEach((x) => actions.setSpeedLimit(x.id, setting))
    setDone(true)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => {
      const who = many ? `${list.length} trucks` : v.plate
      toast(mode === 'road' ? `${who} now ${many ? 'follow' : 'follows'} road speed` : `${who} locked at ${kmh} km/h`, list.every((x) => x.device.online) ? 'The black box will confirm in a few seconds.' : 'The box is offline. It will apply the change when it reconnects.', 'good')
      onClose()
    }, reduce ? 300 : 1400)
  }
  const pickKmh = (k) => { setMode('fixed'); setKmh(k) }
  return (
    <Modal open={open} closable={false} onClose={done ? undefined : onClose} icon={Speedometer} title={many ? `Speed limit for ${list.length} trucks` : `Speed limit for ${v.plate}`} width={500}
      description={many ? list.map((x) => x.plate).join(', ') : current ? `Current limit: ${limitLabel(v, current)}` : 'No speed limit yet'}
      footer={<>
        <Button onClick={onClose} disabled={done}>Cancel</Button>
        <Button variant="primary" disabled={same || done} onClick={submit}>{mode === 'road' ? 'Use road speed' : `Lock at ${kmh} km/h`}</Button>
      </>}>
      <div className="col" style={{ gap: 12 }}>
        <div className={`sl-stage ${done ? 'done' : ''}`}>
          {mode === 'fixed' ? (
            <>
              <Dial kmh={kmh} onChange={(k) => !done && pickKmh(k)} now={speed} />
              <div className="sl-readout">
                <NumEdit value={kmh} onCommit={pickKmh} disabled={done} />
                <span className="sl-unit">km/h max</span>
                <span key={mood(kmh)} className="sl-mood" style={{ color: ink(kmh) }}>{mood(kmh)}</span>
              </div>
            </>
          ) : (
            <>
              {/* Road speed: the dial follows the road's limit and is locked, so it cannot be dragged */}
              <Dial kmh={roadShown} now={speed} road />
              <div className="sl-readout">
                <NumEdit value={roadShown} onCommit={pickKmh} disabled={done} />
                <span className="sl-unit">{many ? (roadNow ? 'km/h · their road' : 'km/h · each road') : roadNow ? 'km/h · this road' : 'km/h · city roads'}</span>
                <span className="sl-lockpill" role="img" aria-label="Locked to road speed"><Lock size={20} /></span>
              </div>
            </>
          )}
          {done && (
            <div className="sl-locked" role="status">
              {BURST.map((i) => <i key={i} style={{ '--a': `${(i / BURST.length) * 360}deg`, '--c': ['#16a34a', '#f59e0b', '#2563eb', '#e8590c'][i % 4] }} />)}
              <span className="sl-stamp"><CheckCircle size={30} /></span>
              <b>{mode === 'road' ? 'Road speed on' : `Locked at ${kmh} km/h`}</b>
            </div>
          )}
        </div>
        <div className="sl-chips">
          <button type="button" className="road" aria-pressed={mode === 'road'} onClick={() => setMode('road')} disabled={done} style={{ '--c': 'var(--n-600, #4b5563)' }}><Path size={15} />Road speed</button>
          {PRESETS.map((p) => <button key={p} type="button" aria-pressed={mode === 'fixed' && kmh === p} onClick={() => pickKmh(p)} disabled={done} style={{ '--c': hue(p) }}>{p}</button>)}
        </div>
        {/* one fixed slot, so the dialog never changes height while the slider moves */}
        <div className="sl-msg" aria-live="polite">
          {same ? <span>{many ? 'This is already their limit.' : 'This is already the truck’s limit.'}</span>
            : slows ? <span className="warn"><b>{many ? `The fastest is at ${speed} km/h.` : `The truck is at ${speed} km/h.`}</b> {many ? 'They' : 'It'} will slow down gradually to {shown} km/h.</span>
            : null}
        </div>
        {!many && v.live?.rule && !done && (mode === 'road' || kmh > v.live.rule.kmh) && <Callout tone="info" icon={UsersFour}>A group limit for <b>{v.live.rule.label}</b> holds this truck to {v.live.rule.kmh} km/h{v.live.rule.standing ? ' while it is there' : ''}. The stricter limit always wins.</Callout>}
        {many && list.some((x) => !x.device.online) && !done && <Callout tone="critical" title="Some black boxes are offline.">Their change is sent when each box reconnects.</Callout>}
        {!many && !v.device.online && !done && <Callout tone="critical" title="Black box offline.">The change is saved and sent when the box reconnects. Until then, {current ? `${limitText(current)} stays` : 'the truck stays unlimited'}.</Callout>}
      </div>
    </Modal>
  )
}

// Vehicle profile card: what the truck is held to, who set it and a way to change it.
export function SpeedLimitCard({ v }) {
  const { actions } = useFleet()
  const [open, setOpen] = useState(false)
  const s = v.speedLimit
  const st = limitSetting(v)
  const lim = effectiveLimit(v)
  const block = limitBlocker(v)
  const editable = !block && v.status !== 'inactive'
  return (
    <Card title="Speed limit" icon={Speedometer} actions={!block && <Button size="sm" icon={PencilSimple} onClick={() => setOpen(true)} disabled={!editable}>{st || s?.status === 'pending' ? 'Change' : 'Set limit'}</Button>}>
      {block ? <Empty icon={Speedometer} title="Speed limiting not available">{block}</Empty> : (
        <div className="col" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 14, alignItems: 'center' }}>
            <div className="sl-dial" data-on={st || lim ? 'yes' : 'no'}>
              {st?.mode === 'road' && !lim ? <><Path size={26} /><small>Road speed</small></> : <><span className="tnum">{lim ?? '—'}</span><small>{heldByRule(v) ? 'group limit' : st?.mode === 'road' ? 'road limit' : st ? 'km/h max' : 'No limit'}</small></>}
            </div>
            <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
              {s?.status === 'pending' ? (
                <>
                  <Badge tone="info" icon={CircleNotch}>Sending {limitText(s)}</Badge>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{v.device.online ? 'Waiting for the black box to confirm.' : `Box offline since ${ago(v.device.lastComm)}. Sent when it reconnects.`}</span>
                </>
              ) : st?.mode === 'road' ? (
                <>
                  <b style={{ fontWeight: 600 }}>Follows road speed</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{lim ? `Held to ${lim} km/h on the current road. ` : 'Uses the posted truck limit of each road once the truck moves. '}Active since {fmtDateTime(s.appliedAt || s.at)}</span>
                </>
              ) : st ? (
                <>
                  <b style={{ fontWeight: 600 }}>Forced by the operator</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>Active since {fmtDateTime(s.appliedAt || s.at)}</span>
                </>
              ) : (
                <>
                  <b style={{ fontWeight: 600 }}>{heldByRule(v) ? 'No limit of its own' : 'Not limited'}</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{heldByRule(v) ? 'Only the group limit below holds it.' : 'The truck can go at any speed. Overspeeding still raises alerts.'}</span>
                </>
              )}
            </div>
          </div>
          {heldByRule(v) && <Callout tone="info" icon={UsersFour}>Held to <b>{v.live.rule.kmh} km/h</b> by the group limit for {v.live.rule.label}{v.live.rule.standing ? ' while it is there' : ''}. Change it on the Speed Limits page.</Callout>}
          {s?.by && (s.status === 'pending' || st) && <div className="sl-meta"><span className="row" style={{ gap: 6 }}>Set by <AdminName id={s.by} /></span></div>}
          {s?.status === 'pending' && (
            <div className="row" style={{ gap: 8 }}>
              <Button size="sm" icon={X} onClick={() => actions.cancelSpeedLimit(v.id)}>Cancel change</Button>
              {!v.device.online && <span className="subtle" style={{ fontSize: 12 }}>{s.prev ? `${limitText(s.prev)} stays until then` : 'No limit until then'}</span>}
            </div>
          )}
          {v.status === 'inactive' && <Callout tone="neutral">This truck is inactive. Reactivate it to change its limit.</Callout>}
        </div>
      )}
      {!block && <SpeedLimitModal key={open ? 'o' : 'c'} v={v} open={open} onClose={() => setOpen(false)} />}
    </Card>
  )
}

const EV = { sent: 'Sent', applied: 'Applied by the black box', cancelled: 'Cancelled before applying' }

export function SpeedLog({ v }) {
  const log = v.speedLog || []
  return (
    <Card title="Speed limit history" icon={ArrowClockwise} pad={false}>
      {log.length === 0 ? <Empty title="No limit has been set on this truck" /> : log.slice(0, 8).map((e, i) => (
        <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
          <div className="cell-stack grow">
            <b style={{ fontWeight: 600, fontSize: 12.5 }}>{limitText(e)} · <span className="muted" style={{ fontWeight: 500 }}>{EV[e.event]}</span></b>
            {e.by && <span className="cell-sub"><AdminName id={e.by} /></span>}
          </div>
          <span className="subtle" style={{ fontSize: 11.5 }}>{ago(e.at)}</span>
        </div>
      ))}
    </Card>
  )
}
