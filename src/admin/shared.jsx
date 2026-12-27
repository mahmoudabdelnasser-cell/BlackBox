import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Truck, Play, Pause, DownloadSimple, Lock, Gauge, Warning, Lightning, MapPin, WifiSlash, PlugsConnected, HandPalm, Siren,
  Engine, BatteryLow, ArrowsClockwise, Timer, SteeringWheel, X, Path, User, Broadcast, SpeakerHigh, SpeakerSlash, Stop, Headphones, CircleNotch,
} from '@phosphor-icons/react'
import { useFleet, vehicleLive, useNow, effectiveLimit, limitSetting } from '../data/store.jsx'
import { ADMINS } from '../data/seed.js'
import { Avatar, Badge, Button, KV, Modal, Field, Select, Status, Dot, Cond } from '../ds/index.jsx'
import { startCabinAudio, stopCabinAudio } from './cabinAudio.js'
import { MOTION, VEHICLE_STATUS, ago, fmtDur, fmtSec, fmtDateTime, num } from '../data/format.js'

// Links stay inside the console in use: /admin (operator) or /super (Config).
export function useBase() { return useLocation().pathname.startsWith('/config') ? '/config' : '/admin' }
// Trucks and drivers are managed in Config. The operator opens a truck in Live tracking (map, recordings, trips).
export const truckPath = (base, id, tab) => (base === '/config' ? `/config/vehicles/${id}` : `/admin/live/${id}`) + (tab && base !== '/config' ? `?tab=${tab}` : '')
export const driverPath = (base, id) => (base === '/config' ? `/config/drivers/${id}` : null)

export function VehicleCell({ v, sub }) {
  const base = useBase()
  if (!v) return <span className="subtle">—</span>
  const stop = (e) => e.stopPropagation()
  // The plate is the link, so a link in `sub` (e.g. a trip) never nests inside another anchor.
  return (
    <span className="cell-person">
      <span className="avatar sq" style={{ width: 30, height: 30 }}><Truck size={15} /></span>
      <span className="cell-stack"><Link to={truckPath(base, v.id)} onClick={stop} className="cell-main" style={{ color: 'inherit' }}>{v.plate}</Link><span className="cell-sub">{sub ?? `${v.make} ${v.model}`}</span></span>
    </span>
  )
}

export function DriverCell({ d, sub, plain, noAvatar }) {
  const to = driverPath(useBase(), d?.id)
  if (!d) return <span className="subtle">—</span>
  const stop = (e) => e.stopPropagation()
  const name = plain || !to ? <span className="cell-main">{d.name}</span> : <Link to={to} onClick={stop} className="cell-main" style={{ color: 'inherit' }}>{d.name}</Link>
  return <span className="cell-person">{!noAvatar && <Avatar name={d.name} />}<span className="cell-stack">{name}<span className="cell-sub">{sub ?? d.id}</span></span></span>
}

export function TripLink({ id }) {
  const base = useBase()
  if (!id) return <span className="subtle">—</span>
  if (base === '/config') return <span className="mono" style={{ fontWeight: 600 }}>{id}</span>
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
  return <span className={`ic-box tone-${tone}`} style={{ width: size, height: size }}><Icon size={size * 0.5} /></span>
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

// Live positions for the whole fleet, worked out once per 2-second tick and shared by every
// component on the page (map, lists, stats, assistant), so a big fleet is only computed once.
let liveCache = { db: null, tick: -1, list: [] }
export function useLiveVehicles() {
  const { db } = useFleet()
  const now = useNow(2000)
  const tick = Math.floor(now / 2000)
  return useMemo(() => {
    if (liveCache.db !== db || liveCache.tick !== tick) {
      const at = tick * 2000
      liveCache = { db, tick, list: db.vehicles.map((v) => ({ ...v, live: vehicleLive(v, db, at) })) }
    }
    return liveCache.list
  }, [db, tick])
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
        <div className="row wrap"><Badge tone={m.tone}>{m.label}</Badge><Status map={VEHICLE_STATUS} value={v.status} />{!v.device?.online && <Badge tone="critical">Device offline</Badge>}</div>
        <KV compact items={[
          ['Speed', v.live.speed != null ? `${v.live.speed} km/h` : 'Unknown'],
          effectiveLimit(v) && ['Speed limit', `${effectiveLimit(v)} km/h${limitSetting(v)?.mode === 'road' ? ' (road speed)' : ''}`],
          ['Driver', d ? d.name : 'No active driver'],
          ['Trip', t ? <TripLink id={t.id} /> : 'Not on a trip'],
          t && ['Trip time', <LiveDuration start={t.start} />],
          ['Last signal', ago(v.device?.lastComm)],
          ['Location', v.parkedAt?.label || (t ? `${Math.round(v.live.progress * 100)}% along route` : '—')],
        ]} />
        <div className="row" style={{ marginTop: 4 }}>
          <Link to={`/admin/live/${v.id}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>Open truck</Link>
          {t && <Link to={`/admin/trips/${t.id}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Trip details</Link>}
        </div>
      </div>
    </div>
  )
}

// Audio player. Playing starts at once and is logged; downloading still needs a reason.
export function AudioPlayer({ rec, compact }) {
  const { actions } = useFleet()
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [gate, setGate] = useState(null) // 'played' | 'downloaded'
  const [reason, setReason] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const timer = useRef(null)
  const bars = useMemo(() => Array.from({ length: compact ? 48 : 72 }, (_, i) => 0.2 + Math.abs(Math.sin(i * 1.7 + rec.id.charCodeAt(6)) * Math.cos(i * 0.37)) * 0.8), [rec.id, compact])
  const sound = useRef(null)
  useEffect(() => {
    if (!playing) return
    // Recordings play in real time with synthesized cabin audio (prototype stand-in for the stored file).
    sound.current = startCabinAudio({ seed: rec.id.charCodeAt(7) + rec.id.charCodeAt(8), event: rec.kind === 'event', moving: true })
    timer.current = setInterval(() => setPos((p) => { if (p >= rec.durationS) { setPlaying(false); return 0 } return p + 1 }), 1000)
    return () => { clearInterval(timer.current); sound.current?.stop() }
  }, [playing, rec.id, rec.durationS, rec.kind])
  useEffect(() => () => stopCabinAudio(), [])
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
          onClick={() => { if (!unlocked) { actions.recordingAction(rec.id, 'played', ''); setUnlocked(true) } setPlaying((p) => !p) }}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="wave" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos(Math.round(((e.clientX - r.left) / r.width) * rec.durationS)) }}>
          {bars.map((h, i) => <i key={i} className={i / bars.length < pos / rec.durationS ? 'on' : ''} style={{ height: `${h * 100}%` }} />)}
        </div>
        <span className="tnum subtle" style={{ fontSize: 12, minWidth: 74, textAlign: 'end' }}>{fmtSec(pos)} / {fmtSec(rec.durationS)}</span>
        <Button size="sm" variant="ghost" icon={DownloadSimple} disabled={!available} onClick={() => setGate('downloaded')} aria-label="Download" />
      </div>
      <Modal open={!!gate} onClose={() => setGate(null)} icon={Lock} tone="warning"
        title={`Download ${rec.id}?`}
        description="Audio recordings contain personal data. This action is recorded in the audit trail with your name, time and reason."
        footer={<><Button onClick={() => setGate(null)}>Cancel</Button><Button variant="primary" disabled={reason.trim().length < 5} onClick={confirm}>Download</Button></>}>
        <Field label="Reason for access" required hint="At least 5 characters, e.g. the complaint or case number.">
          <input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Complaint CMP-2207 review" />
        </Field>
      </Modal>
    </>
  )
}

export function DeviceSignal({ v }) {
  if (!v.device) return <span className="row" style={{ gap: 6 }}><Dot tone="neutral" /> No black box installed</span>
  if (!v.device?.online) return <span className="row" style={{ gap: 6 }}><Dot tone="critical" /> Offline · {ago(v.device?.lastComm)}</span>
  return <span className="row" style={{ gap: 6 }}><Dot tone="good" /> Online · {ago(v.device?.lastComm)}</span>
}

export function CapList({ v, d = v?.device }) {
  if (!d) return <span className="subtle">No black box installed.</span>
  const items = [
    ['GPS tracking', true], ['Audio', d.audio === 'continuous' ? 'Continuous + event' : d.audio === 'event' ? 'Event-triggered only' : false],
    ['Remote audio request', d.remoteAudio], ['Engine data (CAN bus)', d.canbus], ['Fuel level', d.fuel], ['Engine temperature', d.temp],
    ['Collision detection', d.collision], ['Speed limiting', d.speedLimiter], ['Backup battery', d.backupBattery],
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

// Live cabin audio from the black box. Needs a model with remote audio, the setting enabled and the device online.
// Every session needs a reason and is written to the audit trail.
export function LiveListen({ v }) {
  const { actions } = useFleet()
  const d = v.device
  const [phase, setPhase] = useState('idle') // idle | gate | connecting | live
  const [reason, setReason] = useState('')
  const [secs, setSecs] = useState(0)
  const [vol, setVol] = useState(0.7)
  const [levels, setLevels] = useState(() => Array(32).fill(0.05))
  const snd = useRef(null)
  const LIMIT = 300
  const stop = () => { snd.current?.stop(); snd.current = null; setPhase('idle'); setSecs(0) }
  useEffect(() => () => snd.current?.stop(), [])
  useEffect(() => {
    if (phase !== 'live') return
    const tick = setInterval(() => setSecs((x) => { if (x + 1 >= LIMIT) { stop(); return 0 } return x + 1 }), 1000)
    const meter = setInterval(() => setLevels((l) => [...l.slice(1), Math.max(0.05, snd.current?.level() ?? 0)]), 90)
    return () => { clearInterval(tick); clearInterval(meter) }
  }, [phase]) // eslint-disable-line
  const why = !d ? 'No black box is installed in this truck.'
    : !d.remoteAudio ? `${d.label} cannot stream live audio. Only BX-700 Pro supports live listening.`
    : !d.config.liveListening ? 'Live listening is turned off in this black box’s configuration.'
    : !d.online ? `The black box is offline (last signal ${ago(d.lastComm)}). Live audio needs a connection.` : null
  const begin = () => {
    actions.listenLive(v.id, reason)
    setPhase('connecting'); setReason('')
    setTimeout(() => { snd.current = startCabinAudio({ seed: v.id.charCodeAt(4) * 3, moving: v.live?.motion === 'moving', volume: vol }); setPhase('live') }, 1400)
  }
  return (
    <div className="card" style={{ padding: 16 }}>
      <div className="row between wrap" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <span className={`ic-box tone-${phase === 'live' ? 'critical' : why ? 'neutral' : 'info'}`} style={{ width: 40, height: 40 }}><Headphones size={20} /></span>
          <div className="cell-stack">
            <b style={{ fontSize: 15 }}>Live cabin audio {phase === 'live' && <Badge tone="critical">Live {fmtSec(secs)}</Badge>}</b>
            <span className="cell-sub">{phase === 'live' ? `Streaming from ${d.serial}. The session ends automatically after 5 minutes.` : phase === 'connecting' ? `Opening an audio channel to ${d.serial}…` : why || `Listen to the cabin in real time through ${d.serial}. Your access is logged.`}</span>
          </div>
        </div>
        {phase === 'live' ? <Button variant="danger" icon={Stop} onClick={stop}>Stop listening</Button>
          : phase === 'connecting' ? <Button disabled icon={CircleNotch}>Connecting…</Button>
          : <Button variant="primary" icon={Headphones} disabled={!!why} onClick={() => setPhase('gate')}>Listen live</Button>}
      </div>
      {phase === 'live' && (
        <div className="row" style={{ gap: 14, marginTop: 14 }}>
          <div className="live-meter grow" aria-hidden="true">{levels.map((h, i) => <i key={i} style={{ height: `${Math.round(h * 100)}%` }} />)}</div>
          <span className="row" style={{ gap: 6 }}>
            <Button size="sm" variant="ghost" icon={vol === 0 ? SpeakerSlash : SpeakerHigh} aria-label={vol === 0 ? 'Unmute' : 'Mute'} onClick={() => { const nv = vol === 0 ? 0.7 : 0; setVol(nv); snd.current?.setVolume(nv) }} />
            <input type="range" min={0} max={100} value={vol * 100} aria-label="Volume" onChange={(e) => { const nv = e.target.value / 100; setVol(nv); snd.current?.setVolume(nv) }} style={{ width: 110 }} />
          </span>
        </div>
      )}
      <Modal open={phase === 'gate'} onClose={() => setPhase('idle')} icon={Lock} tone="warning" title={`Listen live to ${v.plate}?`}
        description="Live audio is personal data. The session is recorded in the audit trail with your name, time and reason. The driver is not notified."
        footer={<><Button onClick={() => setPhase('idle')}>Cancel</Button><Button variant="primary" disabled={reason.trim().length < 5} onClick={begin}>Start listening</Button></>}>
        <Field label="Reason for listening" required hint="At least 5 characters, e.g. an SOS, a complaint or a safety check.">
          <input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. SOS button pressed, checking on driver" />
        </Field>
      </Modal>
    </div>
  )
}

export const PERIODS = [
  { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' },
]

export { Path, User, Broadcast, Cond, SteeringWheel, fmtDateTime, num }
