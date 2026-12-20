import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Truck, Play, Pause, DownloadSimple, Lock, Gauge, Warning, Lightning, MapPin, WifiSlash, PlugsConnected, HandPalm, Siren,
  Engine, BatteryLow, ArrowsClockwise, Timer, SteeringWheel, X, Path, User, Broadcast,
} from '@phosphor-icons/react'
import { useFleet, vehicleLive, useNow } from '../data/store.jsx'
import { ADMINS } from '../data/seed.js'
import { Avatar, Badge, Button, KV, Modal, Field, Select, Status, Dot, Cond } from '../ds/index.jsx'
import { MOTION, VEHICLE_STATUS, ago, fmtDur, fmtSec, fmtDateTime, num } from '../data/format.js'

export function VehicleCell({ v, sub }) {
  if (!v) return <span className="subtle">—</span>
  const stop = (e) => e.stopPropagation()
  // The plate is the link, so a link in `sub` (e.g. a trip) never nests inside another anchor.
  return (
    <span className="cell-person">
      <span className="avatar sq" style={{ width: 30, height: 30 }}><Truck size={15} /></span>
      <span className="cell-stack"><Link to={`/admin/vehicles/${v.id}`} onClick={stop} className="cell-main" style={{ color: 'inherit' }}>{v.plate}</Link><span className="cell-sub">{sub ?? `${v.make} ${v.model}`}</span></span>
    </span>
  )
}

export function DriverCell({ d, sub, plain }) {
  if (!d) return <span className="subtle">—</span>
  const stop = (e) => e.stopPropagation()
  const name = plain ? <span className="cell-main">{d.name}</span> : <Link to={`/admin/drivers/${d.id}`} onClick={stop} className="cell-main" style={{ color: 'inherit' }}>{d.name}</Link>
  return <span className="cell-person"><Avatar name={d.name} /><span className="cell-stack">{name}<span className="cell-sub">{sub ?? d.id}</span></span></span>
}

export function TripLink({ id }) {
  if (!id) return <span className="subtle">—</span>
  return <Link to={`/admin/trips/${id}`} onClick={(e) => e.stopPropagation()} className="mono" style={{ fontWeight: 600 }}>{id}</Link>
}

export function AdminName({ id }) {
  const a = ADMINS.find((x) => x.id === id)
  if (!a) return <span className="subtle">Unassigned</span>
  return <span className="row" style={{ gap: 7 }}><Avatar name={a.name} /><span>{a.name}</span></span>
}

export const ALERT_ICON = {
  overspeed: Gauge, harsh_brake: HandPalm, rapid_accel: Lightning, sharp_turn: ArrowsClockwise, idle: Timer, unexpected_stop: Timer,
  geofence: MapPin, device_offline: WifiSlash, power_disconnect: PlugsConnected, tamper: Warning, sos: Siren, engine_fault: Engine,
  low_battery: BatteryLow,
}
export function AlertGlyph({ type, tone = 'neutral', size = 32 }) {
  const Icon = ALERT_ICON[type] || Warning
  return <span className={`ic-box tone-${tone}`} style={{ width: size, height: size }}><Icon size={size * 0.5} weight="duotone" /></span>
}

export function useLookups() {
  const { db } = useFleet()
  return useMemo(() => {
    const V = Object.fromEntries(db.vehicles.map((v) => [v.id, v]))
    const D = Object.fromEntries(db.drivers.map((d) => [d.id, d]))
    const T = Object.fromEntries(db.trips.map((t) => [t.id, t]))
    return { V, D, T }
  }, [db])
}

export function useLiveVehicles() {
  const { db } = useFleet()
  const now = useNow(2000)
  return useMemo(() => db.vehicles.map((v) => ({ ...v, live: vehicleLive(v, db, now) })), [db, now])
}

export function LiveDuration({ start }) {
  const now = useNow(15000)
  return <span className="tnum">{fmtDur(now - start)}</span>
}

// Compact vehicle summary used on maps.
export function VehicleQuick({ v, onClose }) {
  const { D, T } = useLookups()
  const d = D[v.driverId]
  const t = T[v.tripId]
  const m = MOTION[v.live.motion]
  return (
    <div>
      <div className="row between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
        <div className="row" style={{ gap: 10 }}>
          <span className="avatar sq" style={{ width: 36, height: 36 }}><Truck size={18} /></span>
          <div className="cell-stack"><b style={{ fontSize: 15 }}>{v.plate}</b><span className="cell-sub">{v.make} {v.model} · {v.type}</span></div>
        </div>
        {onClose && <Button size="sm" variant="ghost" icon={X} onClick={onClose} aria-label="Close" />}
      </div>
      <div style={{ padding: 14 }} className="col">
        <div className="row wrap"><Badge tone={m.tone}>{m.label}</Badge><Status map={VEHICLE_STATUS} value={v.status} />{!v.device.online && <Badge tone="critical">Device offline</Badge>}</div>
        <KV compact items={[
          ['Speed', v.live.speed != null ? `${v.live.speed} km/h` : 'Unknown'],
          ['Driver', d ? d.name : 'No active driver'],
          ['Trip', t ? <TripLink id={t.id} /> : 'Not on a trip'],
          t && ['Trip time', <LiveDuration start={t.start} />],
          ['Last signal', ago(v.device.lastComm)],
          ['Location', v.parkedAt?.label || (t ? `${Math.round(v.live.progress * 100)}% along route` : '—')],
        ]} />
        <div className="row" style={{ marginTop: 4 }}>
          <Link to={`/admin/vehicles/${v.id}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>Open profile</Link>
          {t && <Link to={`/admin/trips/${t.id}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Trip details</Link>}
        </div>
      </div>
    </div>
  )
}

// Authorized audio player — every play/download is audit-logged and needs a reason.
export function AudioPlayer({ rec, compact }) {
  const { actions } = useFleet()
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [gate, setGate] = useState(null) // 'played' | 'downloaded'
  const [reason, setReason] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const timer = useRef(null)
  const bars = useMemo(() => Array.from({ length: compact ? 48 : 72 }, (_, i) => 0.2 + Math.abs(Math.sin(i * 1.7 + rec.id.charCodeAt(6)) * Math.cos(i * 0.37)) * 0.8), [rec.id, compact])
  useEffect(() => {
    if (!playing) return
    timer.current = setInterval(() => setPos((p) => { if (p >= rec.durationS) { setPlaying(false); return 0 } return p + 1 }), 1000 / 4)
    return () => clearInterval(timer.current)
  }, [playing, rec.durationS])
  const available = rec.status === 'available'
  const confirm = () => {
    actions.recordingAction(rec.id, gate, reason)
    if (gate === 'played') { setUnlocked(true); setPlaying(true) }
    setGate(null); setReason('')
  }
  return (
    <>
      <div className="player" style={!available ? { opacity: 0.6 } : undefined}>
        <button className="play-btn" disabled={!available} aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => (unlocked ? setPlaying((p) => !p) : setGate('played'))}>
          {playing ? <Pause size={16} weight="fill" /> : unlocked ? <Play size={16} weight="fill" /> : <Lock size={15} weight="fill" />}
        </button>
        <div className="wave" onClick={(e) => { if (!unlocked) return; const r = e.currentTarget.getBoundingClientRect(); setPos(Math.round(((e.clientX - r.left) / r.width) * rec.durationS)) }}>
          {bars.map((h, i) => <i key={i} className={i / bars.length < pos / rec.durationS ? 'on' : ''} style={{ height: `${h * 100}%` }} />)}
        </div>
        <span className="tnum subtle" style={{ fontSize: 12, minWidth: 74, textAlign: 'end' }}>{fmtSec(pos)} / {fmtSec(rec.durationS)}</span>
        <Button size="sm" variant="ghost" icon={DownloadSimple} disabled={!available} onClick={() => setGate('downloaded')} aria-label="Download" />
      </div>
      {!unlocked && available && <div className="hint" style={{ marginTop: 6, display: 'flex', gap: 6, alignItems: 'center' }}><Lock size={12} /> Playback is restricted. Your access is logged with a reason.</div>}
      <Modal open={!!gate} onClose={() => setGate(null)} icon={Lock} tone="warning"
        title={gate === 'played' ? `Listen to ${rec.id}?` : `Download ${rec.id}?`}
        description="Audio recordings contain personal data. This action is recorded in the audit trail with your name, time and reason."
        footer={<><Button onClick={() => setGate(null)}>Cancel</Button><Button variant="primary" disabled={reason.trim().length < 5} onClick={confirm}>{gate === 'played' ? 'Listen' : 'Download'}</Button></>}>
        <Field label="Reason for access" required hint="At least 5 characters, e.g. the incident or complaint number.">
          <input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Investigation INC-3108" />
        </Field>
      </Modal>
    </>
  )
}

export function DeviceSignal({ v }) {
  if (!v.device.online) return <span className="row" style={{ gap: 6 }}><Dot tone="critical" /> Offline · {ago(v.device.lastComm)}</span>
  return <span className="row" style={{ gap: 6 }}><Dot tone="good" /> Online · {ago(v.device.lastComm)}</span>
}

export function CapList({ v }) {
  const d = v.device
  const items = [
    ['GPS tracking', true], ['Audio', d.audio === 'continuous' ? 'Continuous + event' : d.audio === 'event' ? 'Event-triggered only' : false],
    ['Remote audio request', d.remoteAudio], ['Engine data (CAN bus)', d.canbus], ['Fuel level', d.fuel], ['Engine temperature', d.temp],
    ['Collision detection', d.collision], ['Backup battery', d.backupBattery],
  ]
  return (
    <div className="col" style={{ gap: 8 }}>
      {items.map(([k, val]) => (
        <div key={k} className="row between" style={{ fontSize: 13 }}>
          <span className="muted">{k}</span>
          {val ? <Badge tone="good" icon>{val === true ? 'Supported' : val}</Badge> : <Badge tone="neutral">Not supported</Badge>}
        </div>
      ))}
    </div>
  )
}

export const PERIODS = [
  { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' },
]

export { Path, User, Broadcast, Cond, SteeringWheel, fmtDateTime, num }
