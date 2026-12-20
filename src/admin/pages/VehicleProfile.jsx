import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  Truck, Info, MapTrifold, Path, Waveform, Gauge, Siren, Wrench, Cpu, QrCode, Play, Pause, PencilSimple, CaretLeft, Engine, BatteryFull,
  Drop, Thermometer, Clock, WarningOctagon, ShieldWarning, Plugs, DownloadSimple, ArrowClockwise,
} from '@phosphor-icons/react'
import { useFleet, vehicleLive, useNow } from '../../data/store.jsx'
import { ROUTES } from '../../data/seed.js'
import { CITIES, slicePath, along } from '../../data/geo.js'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, Tabs, Badge, Status, Button, KV, DataTable, Empty, Callout, Modal, Cond, Unsupported, Meter, Seg, useToast } from '../../ds/index.jsx'
import { LineChart, BarList, ScoreRing } from '../../ds/charts.jsx'
import {
  VEHICLE_STATUS, MOTION, TRIP_STATUS, SEVERITY, INCIDENT_STATUS, REC_STATUS, EVENT_LABEL, AUDIT_LABEL, ago, fmtDate, fmtDateTime, fmtDur, fmtTime, fmtSec, num, scoreTone, riskLabel,
} from '../../data/format.js'
import { useLookups, DriverCell, TripLink, AudioPlayer, DeviceSignal, CapList, AdminName, LiveDuration } from '../shared.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info }, { id: 'live', label: 'Live tracking', icon: MapTrifold }, { id: 'trips', label: 'Trips', icon: Path },
  { id: 'audio', label: 'Audio', icon: Waveform }, { id: 'behavior', label: 'Driving behavior', icon: Gauge }, { id: 'incidents', label: 'Incidents', icon: Siren },
  { id: 'diagnostics', label: 'Diagnostics', icon: Wrench }, { id: 'device', label: 'Device', icon: Cpu },
]

export default function VehicleProfile() {
  const { id } = useParams()
  const { db } = useFleet()
  const now = useNow(2000)
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'overview'
  const v0 = db.vehicles.find((x) => x.id === id)
  if (!v0) return <Empty icon={Truck} title="Vehicle not found" action={<Link to="/admin/vehicles">Back to vehicles</Link>} />
  const v = { ...v0, live: vehicleLive(v0, db, now) }
  const trips = db.trips.filter((t) => t.vehicleId === id).sort((a, b) => b.start - a.start)
  const incidents = db.incidents.filter((i) => i.vehicleId === id)
  const recs = db.recordings.filter((r) => r.vehicleId === id)

  return (
    <>
      <div className="crumbs"><Link to="/admin/vehicles"><CaretLeft size={12} /> Vehicles</Link> / <span>{v.plate}</span></div>
      <Card pad={false}>
        <div className="profile-h">
          <div className="ph-icon"><Truck size={28} weight="duotone" /></div>
          <div className="grow col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1>{v.plate}</h1><Status map={VEHICLE_STATUS} value={v.status} /><Badge tone={MOTION[v.live.motion].tone}>{MOTION[v.live.motion].label}</Badge></div>
            <span className="muted">{v.make} {v.model} · {v.type} · {v.year} · <span className="mono">{v.id}</span></span>
          </div>
          <div className="row wrap">
            <Button icon={QrCode} onClick={() => setSp({ tab: 'device' })}>QR code</Button>
            <Button icon={PencilSimple}>Edit</Button>
          </div>
        </div>
        <div className="profile-stats">
          <div><span className="ps-l">Current driver</span><span className="ps-v">{v.driverId ? <Link to={`/admin/drivers/${v.driverId}`}>{db.drivers.find((d) => d.id === v.driverId).name}</Link> : 'None'}</span></div>
          <div><span className="ps-l">Black box</span><span className="ps-v"><DeviceSignal v={v} /></span></div>
          <div><span className="ps-l">Odometer</span><span className="ps-v tnum">{num(v.odometer)} km</span></div>
          <div><span className="ps-l">Trips (30 days)</span><span className="ps-v tnum">{trips.length}</span></div>
          <div><span className="ps-l">Safety score</span><span className="ps-v"><Badge tone={scoreTone(v.safetyScore)}>{v.safetyScore ?? '—'}</Badge></span></div>
        </div>
        <div style={{ padding: '0 12px' }}>
          <Tabs value={tab} onChange={(t) => setSp({ tab: t })} tabs={TABS.map((t) => ({ ...t, count: t.id === 'trips' ? trips.length : t.id === 'incidents' ? incidents.length : t.id === 'audio' ? recs.length : undefined }))} />
        </div>
      </Card>

      {tab === 'overview' && <Overview v={v} trips={trips} />}
      {tab === 'live' && <LiveTab v={v} trips={trips} />}
      {tab === 'trips' && <TripsTab trips={trips} />}
      {tab === 'audio' && <AudioTab v={v} recs={recs} />}
      {tab === 'behavior' && <BehaviorTab v={v} trips={trips} />}
      {tab === 'incidents' && <IncidentsTab incidents={incidents} />}
      {tab === 'diagnostics' && <DiagnosticsTab v={v} />}
      {tab === 'device' && <DeviceTab v={v} />}
    </>
  )
}

function Overview({ v, trips }) {
  const { D } = useLookups()
  const t = trips.find((x) => x.status === 'active')
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        <Card title="Vehicle information" icon={Truck}>
          <div className="g-2" style={{ gap: 24 }}>
            <KV items={[['Plate number', <b>{v.plate}</b>], ['Manufacturer', v.make], ['Model', v.model], ['Vehicle type', v.type], ['Model year', v.year], ['Payload', `${v.payloadT} t`], ['Color', v.color]]} />
            <KV items={[['VIN', <span className="mono">{v.vin}</span>], ['Registration no.', <span className="mono">{v.registrationNo}</span>], ['Registration expiry', <span>{fmtDate(v.registrationExpiry)} <span className="subtle">({ago(v.registrationExpiry)})</span></span>], ['Operational status', <Status map={VEHICLE_STATUS} value={v.status} />], ['Engine hours', `${num(v.engineHours)} h`], ['Odometer', `${num(v.odometer)} km`]]} />
          </div>
        </Card>
        <Card title="Current trip" icon={Path} actions={t && <Link to={`/admin/trips/${t.id}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Open trip</Link>}>
          {t ? (
            <div className="g-2" style={{ gap: 24 }}>
              <KV items={[['Trip', <TripLink id={t.id} />], ['Driver', <DriverCell d={D[t.driverId]} />], ['Started', fmtDateTime(t.start)], ['Duration', <LiveDuration start={t.start} />]]} />
              <KV items={[['From', CITIES[t.from].name], ['Destination', t.destinationDefined ? CITIES[t.to].name : 'Not defined'], ['Speed', v.live.speed != null ? `${v.live.speed} km/h` : '—'], ['Progress', <div style={{ width: 140 }}><Meter value={Math.round(v.live.progress * 100)} /></div>]]} />
            </div>
          ) : <Empty icon={Path} title="Not on a trip">A trip starts when a verified driver scans this truck’s QR code and confirms it in the driver app.</Empty>}
        </Card>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <Card pad={false}><FleetMap vehicles={[v]} selectedId={v.id} height={220} legend={false} compact fit={v.live.at ? [v.live.at] : undefined} routes={v.live.trip ? [{ path: v.live.route.path, travelled: v.live.travelled }] : []} /></Card>
        <Card title="Black box" icon={Cpu} actions={<Link to="?tab=device">Details</Link>}>
          <KV compact items={[['Serial', <span className="mono">{v.device.serial}</span>], ['Model', v.device.label], ['Connection', <DeviceSignal v={v} />], ['Firmware', v.device.firmware], ['Power', v.device.power === 'main' ? 'Vehicle power' : v.device.power === 'backup' ? <Badge tone="warning">Backup battery</Badge> : 'Unknown']]} />
        </Card>
        <Card title="Trip QR code" icon={QrCode}>
          <div className="row" style={{ gap: 14 }}>
            <QrArt code={v.qr.code} size={72} />
            <div className="col" style={{ gap: 4 }}>
              <span className="mono" style={{ fontSize: 12 }}>{v.qr.code}</span>
              {v.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated</Badge>}
              <span className="subtle" style={{ fontSize: 12 }}>Issued {fmtDate(v.qr.issued)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

export function QrArt({ code, size = 120 }) {
  const cells = useMemo(() => {
    let h = 0
    for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const n = 21
    const out = []
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
      if (finder) {
        const fx = x > 13 ? x - 14 : x, fy = y > 13 ? y - 14 : y
        if (fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5)) out.push([x, y])
        continue
      }
      h = (h * 1103515245 + 12345) >>> 0
      if ((h >> 16) & 1) out.push([x, y])
    }
    return out
  }, [code])
  return (
    <svg width={size} height={size} viewBox="-1 -1 23 23" style={{ background: '#fff', borderRadius: 6, border: '1px solid var(--border)', flex: 'none' }} aria-label={`QR code ${code}`}>
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill="#121826" />)}
    </svg>
  )
}

function LiveTab({ v, trips }) {
  const [mode, setMode] = useState(v.live.trip ? 'live' : 'history')
  const past = trips.filter((t) => t.status !== 'active' && t.status !== 'cancelled')
  const [tripId, setTripId] = useState(past[0]?.id)
  const [t, setT] = useState(0)
  const [play, setPlay] = useState(false)
  const pt = past.find((x) => x.id === tripId)
  useEffect(() => {
    if (!play) return
    const i = setInterval(() => setT((x) => { if (x >= 1) { setPlay(false); return 1 } return Math.min(1, x + 0.01) }), 60)
    return () => clearInterval(i)
  }, [play])
  const route = pt && ROUTES[pt.routeKey]
  const frac = pt ? Math.min(1, pt.km / pt.plannedKm || 1) : 1
  const pos = route && along(route.path, t * frac)

  return (
    <div className="g-side">
      <Card pad={false} title={mode === 'live' ? 'Live position' : 'Route playback'} actions={<Seg value={mode} onChange={setMode} options={[{ value: 'live', label: 'Live' }, { value: 'history', label: 'History & playback' }]} />}>
        {mode === 'live' ? (
          <FleetMap vehicles={[v]} selectedId={v.id} height={460} legend={false} fit={v.live.trip ? v.live.route.path : v.live.at ? [v.live.at] : undefined}
            routes={v.live.trip ? [{ path: v.live.route.path, travelled: v.live.travelled }] : []} />
        ) : pt ? (
          <>
            <FleetMap height={410} legend={false} fit={route.path} vehicles={[{ id: 'pb', plate: v.plate, live: { at: pos.at, heading: pos.heading, motion: 'moving' } }]} selectedId="pb"
              routes={[{ path: route.path, travelled: slicePath(route.path, t * frac) }]}
              markers={pt.events.map((e) => ({ at: along(route.path, e.frac * frac).at, tone: e.type === 'overspeed' ? 'critical' : 'serious', label: EVENT_LABEL[e.type] }))} />
            <div className="row" style={{ padding: 12, gap: 12, borderTop: '1px solid var(--border)' }}>
              <Button variant="primary" icon={play ? Pause : Play} onClick={() => { if (t >= 1) setT(0); setPlay((p) => !p) }} aria-label={play ? 'Pause playback' : 'Play route'} />
              <input type="range" min={0} max={1000} value={t * 1000} onChange={(e) => setT(e.target.value / 1000)} className="grow" aria-label="Playback position" />
              <span className="tnum subtle" style={{ fontSize: 12, minWidth: 110, textAlign: 'end' }}>{fmtTime(pt.start + (pt.end - pt.start) * t)} · {Math.round(pt.km * t)} km</span>
            </div>
          </>
        ) : <Empty icon={MapTrifold} title="No location history yet" />}
      </Card>
      <div className="col" style={{ gap: 16 }}>
        {mode === 'live' ? (
          <Card title="Movement" icon={Gauge}>
            <KV items={[['Status', <Badge tone={MOTION[v.live.motion].tone}>{MOTION[v.live.motion].label}</Badge>], ['Speed', v.live.speed != null ? `${v.live.speed} km/h` : 'Unknown'],
              ['Heading', v.live.motion === 'moving' ? `${Math.round((v.live.heading + 450) % 360)}°` : '—'], ['GPS fix', v.device.gpsFix ? 'Yes · 9 satellites' : 'No fix'],
              ['Last known location', v.parkedAt?.label || `${v.live.at[1].toFixed(4)}, ${v.live.at[0].toFixed(4)}`], ['Last update', ago(v.device.lastComm)]]} />
            {!v.device.online && <div style={{ marginTop: 12 }}><Callout tone="critical" title="Device offline.">Showing the last known location from {ago(v.device.lastComm)}.</Callout></div>}
          </Card>
        ) : (
          <Card title="Location history" icon={Clock} pad={false}>
            {past.slice(0, 8).map((x) => (
              <button key={x.id} className={`list-row ${x.id === tripId ? 'active' : ''}`} onClick={() => { setTripId(x.id); setT(0); setPlay(false) }}>
                <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{CITIES[x.from].name} → {CITIES[x.to].name}</b><span className="cell-sub">{fmtDateTime(x.start)} · {x.km} km</span></div>
                <Status map={TRIP_STATUS} value={x.status} />
              </button>
            ))}
          </Card>
        )}
        <Card title="Stops & idle" icon={Clock}>
          <KV items={[['Stops (last trip)', pt ? pt.stops : '—'], ['Idle time (last trip)', pt ? `${pt.idleMin} min` : '—'], ['Longest stop', '22 min · Sadat City rest area'], ['Idle today', `${v.live.motion === 'idle' ? 38 : 12} min`]]} />
        </Card>
      </div>
    </div>
  )
}

function TripsTab({ trips }) {
  const { D } = useLookups()
  const nav = useNavigate()
  return (
    <Card pad={false} title="Trip history" sub={`${trips.length} trips`}>
      <DataTable rows={trips} onRowClick={(t) => nav(`/admin/trips/${t.id}`)} pageSize={8} initialSort={{ key: 'start', dir: 'desc' }} columns={[
        { key: 'id', header: 'Trip', render: (t) => <TripLink id={t.id} /> },
        { key: 'driver', header: 'Driver', sort: (t) => D[t.driverId]?.name, render: (t) => <DriverCell d={D[t.driverId]} /> },
        { key: 'route', header: 'Start → end', render: (t) => `${CITIES[t.from].name} → ${t.destinationDefined || t.end ? CITIES[t.to].name : '—'}` },
        { key: 'start', header: 'Started', sort: (t) => t.start, render: (t) => fmtDateTime(t.start) },
        { key: 'dur', header: 'Duration', num: true, sort: (t) => (t.end ?? Date.now()) - t.start, render: (t) => t.end ? fmtDur(t.end - t.start) : <LiveDuration start={t.start} /> },
        { key: 'km', header: 'Distance', num: true, sort: (t) => t.km, render: (t) => t.km != null ? `${t.km} km` : '—' },
        { key: 'status', header: 'Status', sort: (t) => t.status, render: (t) => <Status map={TRIP_STATUS} value={t.status} /> },
      ]} empty={<Empty icon={Path} title="No trips yet" />} />
    </Card>
  )
}

export function AudioCapNote({ v }) {
  const d = v.device
  return (
    <Callout tone={d.audio === 'none' ? 'neutral' : 'info'} title={`${d.label}:`}>
      {d.audio === 'continuous' ? 'Records continuously in 30-minute segments and tags safety events.' : d.audio === 'event' ? 'Records only when a safety event or the SOS button triggers it. Continuous recording is not supported.' : 'This device has no microphone.'}
      {d.remoteAudio ? ' Recordings can be requested from the device remotely.' : ' Remote requests are not supported. Recordings upload when the truck has signal.'}
    </Callout>
  )
}

function AudioTab({ v, recs }) {
  const { db } = useFleet()
  const [sel, setSel] = useState(recs.find((r) => r.status === 'available')?.id)
  const r = recs.find((x) => x.id === sel)
  const audit = db.audit.filter((a) => recs.some((x) => x.id === a.target))
  return (
    <div className="col" style={{ gap: 16 }}>
      <AudioCapNote v={v} />
      <div className="g-side">
        <Card pad={false} title="Recording archive" sub={`${recs.length} recordings · kept for 90 days`}>
          <DataTable rows={recs} onRowClick={(x) => setSel(x.id)} pageSize={8} initialSort={{ key: 'at', dir: 'desc' }} columns={[
            { key: 'id', header: 'Recording', render: (x) => <span className="mono" style={{ fontWeight: x.id === sel ? 700 : 500 }}>{x.id}</span> },
            { key: 'at', header: 'Date & time', sort: (x) => x.at, render: (x) => fmtDateTime(x.at) },
            { key: 'dur', header: 'Duration', num: true, sort: (x) => x.durationS, render: (x) => fmtSec(x.durationS) },
            { key: 'trigger', header: 'Trigger', render: (x) => <span className="chip">{x.trigger}</span> },
            { key: 'trip', header: 'Trip', render: (x) => <TripLink id={x.tripId} /> },
            { key: 'status', header: 'Status', render: (x) => <Status map={REC_STATUS} value={x.status} /> },
          ]} empty={<Empty icon={Waveform} title="No recordings">No audio has been uploaded from this vehicle in the retention period.</Empty>} />
        </Card>
        <div className="col" style={{ gap: 16 }}>
          {r && <Card title={r.id} sub={`${r.trigger} · ${fmtDateTime(r.at)}`}><AudioPlayer rec={r} compact />{r.status !== 'available' && <div style={{ marginTop: 10 }}><Callout tone={REC_STATUS[r.status].tone}>{REC_STATUS[r.status].label}. Playback is unavailable.</Callout></div>}</Card>}
          <Card title="Access audit trail" pad={false}>
            {audit.length === 0 ? <Empty title="No access yet" /> : audit.slice(0, 6).map((a) => (
              <div key={a.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div className="cell-stack grow"><b style={{ fontWeight: 600, fontSize: 12.5 }}>{AUDIT_LABEL[a.action]} <span className="mono subtle">{a.target}</span></b><span className="cell-sub"><AdminName id={a.who} /></span><span className="cell-sub">“{a.reason}”</span></div>
                <span className="subtle" style={{ fontSize: 11.5 }}>{ago(a.at)}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  )
}

function BehaviorTab({ v, trips }) {
  const evs = trips.flatMap((t) => t.events)
  const count = (k) => evs.filter((e) => e.type === k).length
  const weeks = ['W45', 'W46', 'W47', 'W48', 'W49', 'W50', 'W51']
  return (
    <div className="g-side">
      <Card title="Safety trend" sub="Weekly vehicle safety score">
        <LineChart labels={weeks} series={[{ name: 'Safety score', data: [78, 81, 80, 84, 82, 86, v.safetyScore] }]} min={60} max={100} area />
      </Card>
      <Card title="Vehicle safety score" sub="Last 30 days, all drivers">
        <div className="row" style={{ gap: 16 }}>
          <ScoreRing score={v.safetyScore} tone={scoreTone(v.safetyScore)} label="of 100" />
          <div className="col" style={{ gap: 4 }}><Badge tone={scoreTone(v.safetyScore)}>{riskLabel(v.safetyScore)}</Badge><span className="subtle" style={{ fontSize: 12 }}>Based on {trips.length} trips and {num(trips.reduce((a, t) => a + (t.km || 0), 0))} km</span></div>
        </div>
        <div className="divider" style={{ margin: '14px 0' }} />
        <BarList data={[['overspeed', 'Overspeeding'], ['harsh_brake', 'Harsh braking'], ['rapid_accel', 'Rapid acceleration'], ['sharp_turn', 'Sharp turns'], ['idle', 'Excessive idling']].map(([k, l]) => ({ label: l, value: count(k) }))} unit=" events" />
      </Card>
    </div>
  )
}

function IncidentsTab({ incidents }) {
  const { D } = useLookups()
  const nav = useNavigate()
  return (
    <Card pad={false} title="Incident history">
      <DataTable rows={incidents} onRowClick={(i) => nav(`/admin/incidents/${i.id}`)} initialSort={{ key: 'at', dir: 'desc' }} columns={[
        { key: 'id', header: 'Incident', render: (i) => <span className="mono" style={{ fontWeight: 600 }}>{i.id}</span> },
        { key: 'type', header: 'Type', render: (i) => i.label },
        { key: 'sev', header: 'Severity', render: (i) => <Status map={SEVERITY} value={i.severity} /> },
        { key: 'driver', header: 'Driver', render: (i) => <DriverCell d={D[i.driverId]} /> },
        { key: 'loc', header: 'Location', render: (i) => i.location },
        { key: 'at', header: 'Date', sort: (i) => i.at, render: (i) => fmtDateTime(i.at) },
        { key: 'evidence', header: 'Evidence', render: (i) => <span className="row" style={{ gap: 6 }}><span className="chip">GPS</span>{i.sensor && <span className="chip">Sensor</span>}</span> },
        { key: 'status', header: 'Status', render: (i) => <Status map={INCIDENT_STATUS} value={i.status} /> },
      ]} empty={<Empty icon={Siren} title="No incidents">This vehicle has no recorded incidents.</Empty>} />
    </Card>
  )
}

export function DiagnosticsTab({ v }) {
  const { db } = useFleet()
  const g = v.diag
  const mnt = db.maintenance.filter((m) => m.vehicleId === v.id)
  const Tile = ({ icon: Icon, label, value, ok = true, sub, unsupported }) => (
    <div className="card" style={{ padding: 14 }}>
      <div className="row between"><span className="muted" style={{ fontSize: 12.5, fontWeight: 550 }}>{label}</span><Icon size={18} color="var(--text-3)" /></div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }} className="tnum">{unsupported ? <Unsupported /> : value}</div>
      {!unsupported && sub && <div className="row" style={{ gap: 6, marginTop: 4 }}>{ok ? <Badge tone="good">Normal</Badge> : <Badge tone="critical" icon>Check</Badge>}<span className="subtle" style={{ fontSize: 12 }}>{sub}</span></div>}
    </div>
  )
  if (!g) return (
    <Card><Empty icon={Engine} title="Engine diagnostics not available">{v.device.label} is not connected to the vehicle CAN bus, so engine data cannot be read. Only GPS, device power and movement data are collected. Upgrade to BX-500 or later for diagnostics.</Empty></Card>
  )
  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="g-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <Tile icon={Engine} label="Engine status" value={g.engine === 'ok' ? 'Running normally' : 'Fault detected'} ok={g.engine === 'ok'} sub={g.engine === 'ok' ? 'No active codes' : `${g.faults.length} active codes`} />
        <Tile icon={BatteryFull} label="Battery voltage" value={`${g.battery} V`} ok={g.battery > 24} sub="24 V system" />
        <Tile icon={Drop} label="Fuel level" value={`${g.fuel}%`} ok={g.fuel > 20} sub="Tank sensor" unsupported={g.fuel == null} />
        <Tile icon={Thermometer} label="Engine temperature" value={`${g.coolant} °C`} ok={g.coolant < 100} sub="Coolant" unsupported={g.coolant == null} />
        <Tile icon={Clock} label="Engine hours" value={`${num(v.engineHours)} h`} sub="Total" />
      </div>
      <div className="g-2">
        <Card title="Active fault codes" icon={WarningOctagon} pad={false}>
          {g.faults.length === 0 ? <Empty icon={Engine} title="No active fault codes">The engine control unit reports no faults.</Empty> : g.faults.map((f) => (
            <div key={f.code} className="list-row">
              <span className={`ic-box tone-${f.severity === 'critical' ? 'critical' : 'warning'}`}><WarningOctagon size={16} /></span>
              <div className="cell-stack grow"><b className="mono">{f.code}</b><span className="cell-sub">{f.desc}</span></div>
              <span className="subtle" style={{ fontSize: 12 }}>since {ago(f.since)}</span>
            </div>
          ))}
        </Card>
        <Card title="Maintenance" icon={Wrench} pad={false}>
          {mnt.map((m) => (
            <div key={m.id} className="list-row">
              <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{m.task}</b><span className="cell-sub">{m.status === 'done' ? `Done ${fmtDate(m.at)} · ${m.vendor}` : `Due ${fmtDate(m.at)} · or at ${num(m.dueKm)} km`}</span></div>
              {m.status === 'done' ? <Badge tone="good">Done</Badge> : m.status === 'overdue' ? <Badge tone="critical">Overdue</Badge> : <Badge tone="info">Scheduled</Badge>}
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function DeviceTab({ v }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [qrModal, setQrModal] = useState(false)
  const d = v.device
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        {d.tamper && <Callout tone="critical" icon={ShieldWarning} title="Tampering alert.">{d.tamper}. Inspect the unit before the next trip.</Callout>}
        <Card title="Black box" icon={Cpu} actions={<Button size="sm" icon={ArrowClockwise} onClick={() => toast('Ping sent', `${d.serial} will respond within 30 seconds if reachable.`, 'info')}>Ping device</Button>}>
          <div className="g-2" style={{ gap: 24 }}>
            <KV items={[['Serial number', <span className="mono">{d.serial}</span>], ['Model', d.label], ['Firmware', <span>{d.firmware} {d.firmware === '4.2.1' || d.model !== 'BX-700' ? <Badge tone="good">Latest</Badge> : null}</span>], ['Connection', <DeviceSignal v={v} />], ['Signal', d.signal], ['GPS', d.gpsFix ? 'Fix acquired' : 'No fix']]} />
            <KV items={[['Power source', d.power === 'main' ? 'Vehicle power' : d.power === 'backup' ? <Badge tone="warning">Backup battery</Badge> : 'Unknown'], ['Main voltage', d.mainVoltage ? `${d.mainVoltage} V` : '—'], ['Backup battery', d.backupBattery != null ? `${d.backupBattery}%` : <Unsupported text="No backup battery" />], ['Installed', fmtDate(d.installedAt)], ['Installed by', d.installedBy], ['Tamper sensor', d.tamper ? <Badge tone="critical">Triggered</Badge> : <Badge tone="good">Sealed</Badge>]]} />
          </div>
        </Card>
        <Card title="Capabilities of this device" sub="Features depend on the installed model and the vehicle">
          <CapList v={v} />
        </Card>
      </div>
      <Card title="Trip QR code" icon={QrCode}>
        <div className="col" style={{ alignItems: 'center', gap: 10 }}>
          <QrArt code={v.qr.code} size={168} />
          <span className="mono">{v.qr.code}</span>
          {v.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated – scans are refused</Badge>}
          <p className="subtle" style={{ fontSize: 12, textAlign: 'center' }}>Mounted inside the cab. Drivers scan it to start a trip. A scan alone is not proof of presence; the phone location is also checked.</p>
          <div className="row"><Button size="sm" icon={DownloadSimple}>Print label</Button>
            <Button size="sm" variant={v.qr.status === 'active' ? 'danger-soft' : 'secondary'} onClick={() => setQrModal(true)}>{v.qr.status === 'active' ? 'Deactivate' : 'Reactivate'}</Button></div>
        </div>
      </Card>
      <Modal open={qrModal} onClose={() => setQrModal(false)} icon={QrCode} tone={v.qr.status === 'active' ? 'critical' : 'info'}
        title={v.qr.status === 'active' ? `Deactivate the QR code for ${v.plate}?` : `Reactivate the QR code for ${v.plate}?`}
        description={v.qr.status === 'active' ? 'Drivers will not be able to start trips with this truck until a new code is issued or this one is reactivated. Active trips are not affected.' : 'Drivers will be able to start trips with this truck again.'}
        footer={<><Button onClick={() => setQrModal(false)}>Cancel</Button><Button variant={v.qr.status === 'active' ? 'danger' : 'primary'} onClick={() => { actions.setQrStatus(v.id, v.qr.status === 'active' ? 'deactivated' : 'active'); setQrModal(false); toast('QR code updated', 'The change is recorded in the audit log.') }}>{v.qr.status === 'active' ? 'Deactivate QR code' : 'Reactivate'}</Button></>} />
    </div>
  )
}

export { Plugs, Cond }
