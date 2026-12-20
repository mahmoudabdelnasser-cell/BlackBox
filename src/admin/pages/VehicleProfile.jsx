import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  Truck, Info, MapTrifold, Path, Waveform, Gauge, Wrench, Cpu, QrCode, Play, Pause, PencilSimple, CaretLeft, Engine, BatteryFull,
  Speedometer, Drop, Thermometer, Clock, WarningOctagon, ShieldWarning, Plugs, DownloadSimple, ArrowClockwise, ArrowsLeftRight, SignOut,
} from '@phosphor-icons/react'
import { useFleet, vehicleLive, useNow } from '../../data/store.jsx'
import { ROUTES } from '../../data/seed.js'
import { CITIES, slicePath, along } from '../../data/geo.js'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, Tabs, Badge, Status, Button, KV, DataTable, Empty, Callout, Modal, Cond, Unsupported, Meter, Seg, useToast } from '../../ds/index.jsx'
import { LineChart, BarList, ScoreRing } from '../../ds/charts.jsx'
import {
  CONFIG_STATE, VEHICLE_STATUS, MOTION, TRIP_STATUS, SEVERITY, REC_STATUS, EVENT_LABEL, AUDIT_LABEL, ago, fmtDate, fmtDateTime, fmtDur, fmtTime, fmtSec, num, scoreTone, riskLabel,
} from '../../data/format.js'
import { useLookups, DriverCell, TripLink, AudioPlayer, DeviceSignal, CapList, AdminName, LiveDuration, LiveListen } from '../shared.jsx'
import { QrArt } from '../../ds/QrArt.jsx'
import { Connection } from '../devices.jsx'
import { SpeedLimitCard, SpeedLimitBadge, SpeedLog, limitLabel } from '../speedLimit.jsx'
import { effectiveLimit } from '../../data/store.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info }, { id: 'live', label: 'Live tracking', icon: MapTrifold }, { id: 'trips', label: 'Trips', icon: Path },
  { id: 'audio', label: 'Audio', icon: Waveform }, { id: 'speed', label: 'Speed limit', icon: Speedometer }, { id: 'behavior', label: 'Driving behavior', icon: Gauge },
  { id: 'diagnostics', label: 'Diagnostics', icon: Wrench }, { id: 'device', label: 'Black box', icon: Cpu },
]

export default function VehicleProfile() {
  const { id } = useParams()
  const { db } = useFleet()
  const now = useNow(2000)
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'overview'
  const v0 = db.vehicles.find((x) => x.id === id)
  const v = v0 ? { ...v0, live: vehicleLive(v0, db, now) } : null
  const trips = db.trips.filter((t) => t.vehicleId === id).sort((a, b) => b.start - a.start)
  const recs = db.recordings.filter((r) => r.vehicleId === id)
  if (!v0) return <Empty icon={Truck} title="Vehicle not found" action={<Link to="/admin/vehicles">Back to vehicles</Link>} />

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
            {v.device ? <Button icon={Cpu} onClick={() => setSp({ tab: 'device' })}><span className="mono">{v.device.serial}</span></Button> : <Badge tone="warning">No black box</Badge>}
          </div>
        </div>
        <div className="profile-stats">
          <div><span className="ps-l">Current driver</span><span className="ps-v">{v.driverId ? <Link to={`/admin/drivers/${v.driverId}`}>{db.drivers.find((d) => d.id === v.driverId).name}</Link> : 'None'}</span></div>
          <div><span className="ps-l">Black box</span><span className="ps-v"><DeviceSignal v={v} /></span></div>
          <div><span className="ps-l">Speed limit</span><span className="ps-v"><button className="linkish" onClick={() => setSp({ tab: 'speed' })}><SpeedLimitBadge v={v} /></button></span></div>
          <div><span className="ps-l">Odometer</span><span className="ps-v tnum">{num(v.odometer)} km</span></div>
          <div><span className="ps-l">Trips (30 days)</span><span className="ps-v tnum">{trips.length}</span></div>
          <div><span className="ps-l">Safety score</span><span className="ps-v"><Badge tone={scoreTone(v.safetyScore)}>{v.safetyScore ?? '—'}</Badge></span></div>
        </div>
        <div style={{ padding: '0 12px' }}>
          <Tabs value={tab} onChange={(t) => setSp({ tab: t })} tabs={TABS.map((t) => ({ ...t, count: t.id === 'trips' ? trips.length  : t.id === 'audio' ? recs.length : undefined }))} />
        </div>
      </Card>

      {tab === 'overview' && <Overview v={v} trips={trips} />}
      {tab === 'live' && <LiveTab v={v} trips={trips} />}
      {tab === 'trips' && <TripsTab trips={trips} recs={recs} />}
      {tab === 'audio' && <AudioTab v={v} recs={recs} />}
      {tab === 'speed' && <SpeedTab v={v} />}
      {tab === 'behavior' && <BehaviorTab v={v} trips={trips} />}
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
          ) : <Empty icon={Path} title="Not on a trip">A trip starts when a verified driver scans the QR code on this truck’s black box and confirms it in the driver app.</Empty>}
        </Card>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <SpeedLimitCard v={v} />
        <Card pad={false}><FleetMap vehicles={[v]} selectedId={v.id} height={220} legend={false} compact fit={v.live.at ? [v.live.at] : undefined} routes={v.live.trip ? [{ path: v.live.route.path, travelled: v.live.travelled }] : []} /></Card>
        <Card title="Black box" icon={Cpu} actions={v.device && <Link to="?tab=device">Details</Link>}>
          {v.device ? <KV compact items={[['Serial', <span className="mono">{v.device.serial}</span>], ['Model', v.device?.label], ['Connection', <DeviceSignal v={v} />], ['Firmware', v.device.firmware], ['Power', v.device.power === 'main' ? 'Vehicle power' : v.device.power === 'backup' ? <Badge tone="warning">Backup battery</Badge> : 'Unknown']]} />
            : <Empty icon={Cpu} title="No black box installed" >Drivers cannot start trips with this truck, and there is no tracking or audio. Ask the Config team to install one.</Empty>}
        </Card>
        {v.device && (
          <Card title="Trip QR code" icon={QrCode} sub={`Printed on black box ${v.device.serial}`}>
            <div className="row" style={{ gap: 14 }}>
              <QrArt code={v.device.qr.code} size={72} />
              <div className="col" style={{ gap: 4 }}>
                <span className="mono" style={{ fontSize: 12 }}>{v.device.qr.code}</span>
                {v.device.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated</Badge>}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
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
            <KV items={[['Status', <Badge tone={MOTION[v.live.motion].tone}>{MOTION[v.live.motion].label}</Badge>], ['Speed', v.live.speed != null ? `${v.live.speed} km/h` : 'Unknown'], ['Speed limit', <SpeedLimitBadge v={v} />],
              ['Heading', v.live.motion === 'moving' ? `${Math.round((v.live.heading + 450) % 360)}°` : '—'], ['GPS fix', v.device?.gpsFix ? 'Yes · 9 satellites' : 'No fix'],
              ['Last known location', v.parkedAt?.label || `${v.live.at[1].toFixed(4)}, ${v.live.at[0].toFixed(4)}`], ['Last update', ago(v.device?.lastComm)]]} />
            {!v.device?.online && <div style={{ marginTop: 12 }}><Callout tone="critical" title="Device offline.">Showing the last known location from {ago(v.device?.lastComm)}.</Callout></div>}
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

function TripsTab({ trips, recs }) {
  const { D } = useLookups()
  const nav = useNavigate()
  const n = (t) => recs.filter((r) => r.tripId === t.id).length
  return (
    <Card pad={false} title="Trip history" sub={`${trips.length} trips`}>
      <DataTable rows={trips} onRowClick={(t) => nav(`/admin/trips/${t.id}`)} pageSize={8} initialSort={{ key: 'start', dir: 'desc' }} columns={[
        { key: 'id', header: 'Trip', render: (t) => <TripLink id={t.id} /> },
        { key: 'driver', header: 'Driver', sort: (t) => D[t.driverId]?.name, render: (t) => <DriverCell d={D[t.driverId]} /> },
        { key: 'route', header: 'Start → end', render: (t) => `${CITIES[t.from].name} → ${t.destinationDefined || t.end ? CITIES[t.to].name : '—'}` },
        { key: 'start', header: 'Started', sort: (t) => t.start, render: (t) => fmtDateTime(t.start) },
        { key: 'dur', header: 'Duration', num: true, sort: (t) => (t.end ?? Date.now()) - t.start, render: (t) => t.end ? fmtDur(t.end - t.start) : <LiveDuration start={t.start} /> },
        { key: 'km', header: 'Distance', num: true, sort: (t) => t.km, render: (t) => t.km != null ? `${t.km} km` : '—' },
        { key: 'audio', header: 'Audio', sort: n, render: (t) => n(t) ? <Link to={`?tab=audio&trip=${t.id}`} onClick={(e) => e.stopPropagation()} className="row" style={{ gap: 5 }}><Waveform size={14} /> {n(t)} recording{n(t) > 1 ? 's' : ''}</Link> : t.status === 'active' ? <Link to="?tab=audio" onClick={(e) => e.stopPropagation()}>Listen live</Link> : <span className="subtle">—</span> },
        { key: 'status', header: 'Status', sort: (t) => t.status, render: (t) => <Status map={TRIP_STATUS} value={t.status} /> },
      ]} empty={<Empty icon={Path} title="No trips yet" />} />
    </Card>
  )
}

export function AudioCapNote({ v }) {
  const d = v.device
  if (!d) return <Callout tone="neutral" title="No black box.">Install a black box in this truck to record cabin audio.</Callout>
  const mode = d.config?.audioMode ?? d.audio
  return (
    <Callout tone={mode === 'off' ? 'warning' : 'info'} title={`${d.label} (${d.serial}):`}>
      {mode === 'off' ? 'Audio recording is turned off in this black box’s configuration.' : mode === 'continuous' ? `Records continuously in ${d.config.segmentMin}-minute segments and tags safety events.` : 'Records only when a safety event or the SOS button triggers it.'}
      {d.remoteAudio ? ' Supports live listening and remote requests.' : ' Live listening and remote requests are not supported by this model.'}
    </Callout>
  )
}

function AudioTab({ v, recs }) {
  const { db } = useFleet()
  const [sp, setSp] = useSearchParams()
  const trip = sp.get('trip') || 'all'
  const shown = trip === 'all' ? recs : recs.filter((r) => r.tripId === trip)
  const [sel, setSel] = useState(() => (shown.find((r) => r.status === 'available') || shown[0])?.id)
  useEffect(() => { setSel((shown.find((r) => r.status === 'available') || shown[0])?.id) }, [trip]) // eslint-disable-line
  const r = recs.find((x) => x.id === sel)
  const audit = db.audit.filter((a) => recs.some((x) => x.id === a.target) || (a.action === 'listened_live' && a.target === v.id))
  const tripIds = [...new Set(recs.map((x) => x.tripId))]
  const T = Object.fromEntries(db.trips.map((t) => [t.id, t]))
  return (
    <div className="col" style={{ gap: 16 }}>
      <LiveListen v={v} />
      <AudioCapNote v={v} />
      <div className="g-side">
        <Card pad={false} title="Recording history" sub={`${shown.length} recordings · kept for 90 days`}
          actions={<select className="select" value={trip} onChange={(e) => setSp({ tab: 'audio', ...(e.target.value === 'all' ? {} : { trip: e.target.value }) })} aria-label="Filter by trip" style={{ width: 230 }}>
            <option value="all">All trips</option>
            {tripIds.map((id) => <option key={id} value={id}>{id} · {T[id] ? `${CITIES[T[id].from].name} → ${CITIES[T[id].to].name}` : ''}</option>)}
          </select>}>
          <DataTable rows={shown} onRowClick={(x) => setSel(x.id)} pageSize={8} initialSort={{ key: 'at', dir: 'desc' }} columns={[
            { key: 'id', header: 'Recording', render: (x) => <span className="row" style={{ gap: 6 }}>{x.id === sel && <Waveform size={14} color="var(--brand-500)" />}<span className="mono" style={{ fontWeight: x.id === sel ? 700 : 500 }}>{x.id}</span></span> },
            { key: 'at', header: 'Date & time', sort: (x) => x.at, render: (x) => fmtDateTime(x.at) },
            { key: 'dur', header: 'Duration', num: true, sort: (x) => x.durationS, render: (x) => fmtSec(x.durationS) },
            { key: 'trigger', header: 'Trigger', render: (x) => <span className="chip">{x.trigger}</span> },
            { key: 'trip', header: 'Trip', render: (x) => <TripLink id={x.tripId} /> },
            { key: 'status', header: 'Status', render: (x) => <Status map={REC_STATUS} value={x.status} /> },
          ]} empty={<Empty icon={Waveform} title="No recordings">No audio has been uploaded from this truck in the retention period.</Empty>} />
        </Card>
        <div className="col" style={{ gap: 16 }}>
          {r ? <Card title={`Listen · ${r.id}`} sub={<>{r.trigger} · {fmtDateTime(r.at)} · <TripLink id={r.tripId} /></>} icon={Waveform}>
            <AudioPlayer key={r.id} rec={r} />
            {r.status !== 'available' && <div style={{ marginTop: 10 }}><Callout tone={REC_STATUS[r.status].tone}>{REC_STATUS[r.status].label}. Playback is unavailable.</Callout></div>}
          </Card> : <Card><Empty icon={Waveform} title="Select a recording" /></Card>}
          <Card title="Access audit trail" pad={false}>
            {audit.length === 0 ? <Empty title="No access yet" /> : audit.slice(0, 6).map((a) => (
              <div key={a.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div className="cell-stack grow"><b style={{ fontWeight: 600, fontSize: 12.5 }}>{AUDIT_LABEL[a.action]} <span className="mono subtle">{a.target}</span></b><span className="cell-sub"><AdminName id={a.who} /></span>{a.reason && <span className="cell-sub">“{a.reason}”</span>}</div>
                <span className="subtle" style={{ fontSize: 11.5 }}>{ago(a.at)}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  )
}

function SpeedTab({ v }) {
  const lim = effectiveLimit(v)
  const moving = v.live.motion === 'moving'
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        <SpeedLimitCard v={v} />
        {moving && (
          <Card title="Right now" icon={Gauge}>
            <KV items={[['Current speed', `${v.live.speed} km/h`], ['Held to', lim ? `${lim} km/h` : 'No limit'], ['Limit setting', limitLabel(v)], ['Driver', v.driverId ? 'Notified in the app when the limit changes' : '—']]} />
          </Card>
        )}
        <Callout tone="info" title="How speed limiting works.">The black box sends the limit to the engine control unit. The truck slows down gradually and cannot go faster than the limit. With road speed, the box uses the posted truck limit of the road the truck is on, from the map, and lowers it in cities. It never brakes by itself, so it is safe to change the limit while the truck is moving. Overspeeding alerts keep working.</Callout>
      </div>
      <SpeedLog v={v} />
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

export function DiagnosticsTab({ v }) {
  const { db } = useFleet()
  const g = v.diag
  const Tile = ({ icon: Icon, label, value, ok = true, sub, unsupported }) => (
    <div className="card" style={{ padding: 14 }}>
      <div className="row between"><span className="muted" style={{ fontSize: 12.5, fontWeight: 550 }}>{label}</span><Icon size={18} color="var(--text-3)" /></div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }} className="tnum">{unsupported ? <Unsupported /> : value}</div>
      {!unsupported && sub && <div className="row" style={{ gap: 6, marginTop: 4 }}>{ok ? <Badge tone="good">Normal</Badge> : <Badge tone="critical" icon>Check</Badge>}<span className="subtle" style={{ fontSize: 12 }}>{sub}</span></div>}
    </div>
  )
  if (!g) return (
    <Card><Empty icon={Engine} title="Engine diagnostics not available">{v.device?.label} is not connected to the vehicle CAN bus, so engine data cannot be read. Only GPS, device power and movement data are collected. Upgrade to BX-500 or later for diagnostics.</Empty></Card>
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
      <div>
        <Card title="Active fault codes" icon={WarningOctagon} pad={false}>
          {g.faults.length === 0 ? <Empty icon={Engine} title="No active fault codes">The engine control unit reports no faults.</Empty> : g.faults.map((f) => (
            <div key={f.code} className="list-row">
              <span className={`ic-box tone-${f.severity === 'critical' ? 'critical' : 'warning'}`}><WarningOctagon size={16} /></span>
              <div className="cell-stack grow"><b className="mono">{f.code}</b><span className="cell-sub">{f.desc}</span></div>
              <span className="subtle" style={{ fontSize: 12 }}>since {ago(f.since)}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function DeviceTab({ v }) {
  const d = v.device
  if (!d) return (
    <Card><Empty icon={Cpu} title={`No black box in ${v.plate}`} >
      Without a box there is no tracking, no audio and no trip QR code, so drivers cannot start trips with this truck. Black boxes are installed by the Config team.
    </Empty></Card>
  )
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        {d.tamper && <Callout tone="critical" icon={ShieldWarning} title="Tampering alert.">{d.tamper}. Inspect the unit before the next trip.</Callout>}
        <Card title="Installed black box" icon={Cpu}>
          <div className="g-2" style={{ gap: 24 }}>
            <KV items={[['Serial number', <span className="mono">{d.serial}</span>], ['Model', d.label], ['Firmware', d.firmware], ['Connection', <Connection d={d} />], ['Signal', d.signal], ['GPS', d.gpsFix ? 'Fix acquired' : 'No fix']]} />
            <KV items={[['Installed', fmtDate(d.installedAt)], ['Installed by', d.installedBy], ['Power source', d.power === 'main' ? 'Vehicle power' : d.power === 'backup' ? <Badge tone="warning">Backup battery</Badge> : 'Unknown'], ['Backup battery', d.backupBattery != null ? `${d.backupBattery}%` : <Unsupported text="No backup battery" />], ['Configuration', <Status map={CONFIG_STATE} value={d.configState.status} />], ['Tamper sensor', d.tamper ? <Badge tone="critical">Triggered</Badge> : <Badge tone="good">Sealed</Badge>]]} />
          </div>
          <div className="divider" style={{ margin: '14px 0' }} />
          <span className="subtle" style={{ fontSize: 12.5 }}>Installing, replacing and configuring black boxes is done by the Config team.</span>
        </Card>
        <Card title="Capabilities of this black box" sub="Features depend on the installed model"><CapList v={v} /></Card>
      </div>
      <Card title="Trip QR code" icon={QrCode} sub="Printed on the black box. It moves with the box.">
        <div className="col" style={{ alignItems: 'center', gap: 10 }}>
          <QrArt code={d.qr.code} size={150} />
          <span className="mono">{d.qr.code}</span>
          {d.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated – scans are refused</Badge>}
        </div>
      </Card>
    </div>
  )
}

export { Plugs, Cond }
