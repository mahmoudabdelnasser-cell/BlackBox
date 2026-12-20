import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CaretLeft, Path, Flag, FlagCheckered, Clock, Gauge, Waveform, Siren, BellRinging, StopCircle, Truck, User, ShieldCheck } from '@phosphor-icons/react'
import { useFleet, useNow, tripProgress } from '../../data/store.jsx'
import { ROUTES } from '../../data/seed.js'
import { CITIES, along, slicePath } from '../../data/geo.js'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, Badge, Status, Button, KV, Empty, Callout, Modal, Field, useToast } from '../../ds/index.jsx'
import { TRIP_STATUS, SEVERITY, INCIDENT_STATUS, REC_STATUS, EVENT_LABEL, ago, fmtDateTime, fmtDur, fmtTime, fmtSec, scoreTone } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, AlertGlyph, AudioPlayer } from '../shared.jsx'

export default function TripProfile() {
  const { id } = useParams()
  const { db, actions, me } = useFleet()
  const { V, D } = useLookups()
  const now = useNow(2000)
  const toast = useToast()
  const [endOpen, setEndOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [rec, setRec] = useState(null)
  const t = db.trips.find((x) => x.id === id)
  if (!t) return <Empty icon={Path} title="Trip not found" action={<Link to="/admin/trips">Back to trips</Link>} />
  const v = V[t.vehicleId], d = D[t.driverId]
  const route = ROUTES[t.routeKey]
  const p = tripProgress(t, now)
  const pos = along(route.path, p)
  const alerts = db.alerts.filter((a) => a.tripId === t.id || (a.vehicleId === t.vehicleId && a.at >= t.start && a.at <= (t.end ?? now)))
  const incidents = db.incidents.filter((i) => i.tripId === t.id)
  const recs = db.recordings.filter((r) => r.tripId === t.id)
  const km = t.status === 'active' ? Math.round(route.km * p) : t.km
  const dur = (t.end ?? now) - t.start
  const active = t.status === 'active'
  const evScore = Math.max(55, 100 - t.events.length * 6)

  return (
    <>
      <div className="crumbs"><Link to="/admin/trips"><CaretLeft size={12} /> Trips & routes</Link> / <span className="mono">{t.id}</span></div>
      <Card pad={false}>
        <div className="profile-h">
          <div className="ph-icon"><Path size={28} weight="duotone" /></div>
          <div className="grow col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1 className="mono" style={{ fontFamily: 'var(--font)' }}>{t.id}</h1><Status map={TRIP_STATUS} value={t.status} /></div>
            <span className="muted">{CITIES[t.from].name} → {t.destinationDefined || t.end ? CITIES[t.to].name : 'no destination set'} · started {fmtDateTime(t.start)} from the driver app</span>
          </div>
          {active && <Button variant="danger-soft" icon={StopCircle} onClick={() => setEndOpen(true)}>End trip (override)</Button>}
        </div>
        <div className="profile-stats">
          <div><span className="ps-l">Distance</span><span className="ps-v tnum">{km} km {active && <span className="subtle" style={{ fontWeight: 400 }}>of ~{route.km}</span>}</span></div>
          <div><span className="ps-l">Duration</span><span className="ps-v tnum">{fmtDur(dur)}</span></div>
          <div><span className="ps-l">Stops / idle</span><span className="ps-v tnum">{t.stops} stops · {t.idleMin} min</span></div>
          <div><span className="ps-l">Driving events</span><span className="ps-v tnum">{t.events.length}</span></div>
          <div><span className="ps-l">Trip score</span><span className="ps-v"><Badge tone={scoreTone(evScore)}>{evScore}</Badge></span></div>
        </div>
      </Card>

      <div className="g-side">
        <div className="col" style={{ gap: 16 }}>
          <Card title="Route" sub={active ? 'Live · solid line is the distance covered so far' : 'Recorded GPS route'} pad={false}>
            <FleetMap height={420} legend={false} fit={route.path}
              vehicles={active ? [{ id: v.id, plate: v.plate, live: { at: pos.at, heading: pos.heading, motion: 'moving' } }] : []} selectedId={v.id}
              routes={[{ path: t.status === 'completed' ? route.path : route.path, travelled: t.status === 'completed' ? route.path : slicePath(route.path, p) }]}
              markers={t.events.map((e) => ({ at: along(route.path, e.frac * (active ? p : 1)).at, tone: e.type === 'overspeed' ? 'critical' : 'serious', label: `${EVENT_LABEL[e.type]} · ${e.value}` }))} />
          </Card>
          <Card title="Driving behavior events" icon={Gauge} pad={false}>
            {t.events.length === 0 ? <Empty icon={ShieldCheck} title="No events on this trip">No overspeeding, harsh braking, rapid acceleration or sharp turns detected.</Empty> :
              [...t.events].sort((a, b) => a.at - b.at).map((e, i) => (
                <div key={i} className="list-row">
                  <AlertGlyph type={e.type} tone={e.type === 'overspeed' ? 'critical' : 'serious'} />
                  <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{EVENT_LABEL[e.type]}</b><span className="cell-sub">{e.value}</span></div>
                  <span className="tnum subtle">{fmtTime(e.at)}</span>
                </div>
              ))}
          </Card>
          <Card title="Associated audio recordings" icon={Waveform} pad={false} sub="Access is permission-controlled and logged">
            {recs.length === 0 ? <Empty icon={Waveform} title="No recordings for this trip">{v.device.audio === 'event' ? 'This black box only records when an event triggers it. None was triggered.' : 'No segments were uploaded for this trip.'}</Empty> : recs.map((r) => (
              <div key={r.id} className="list-row">
                <span className="ic-box tone-info"><Waveform size={16} /></span>
                <div className="cell-stack grow"><b className="mono" style={{ fontWeight: 600 }}>{r.id}</b><span className="cell-sub">{r.trigger} · {fmtTime(r.at)} · {fmtSec(r.durationS)}</span></div>
                <Status map={REC_STATUS} value={r.status} />
                <Button size="sm" disabled={r.status !== 'available'} onClick={() => setRec(r)}>Open</Button>
              </div>
            ))}
          </Card>
        </div>
        <div className="col" style={{ gap: 16 }}>
          <Card title="Trip details" icon={Clock}>
            <KV items={[['Start location', <span><Flag size={13} /> {CITIES[t.from].name}</span>], ['Start time', fmtDateTime(t.start)], ['End location', t.end ? (t.status === 'completed' ? CITIES[t.to].name : `Near ${CITIES[route.path.length > 3 ? t.to : t.from].name}`) : '—'], ['End time', t.end ? fmtDateTime(t.end) : <Badge tone="info">In progress</Badge>],
              ['Destination', t.destinationDefined ? CITIES[t.to].name : 'Not defined'], ['Ended by', t.endedBy || '—']]} />
          </Card>
          <Card title="Driver" icon={User}><DriverCell d={d} sub={d.phone} /></Card>
          <Card title="Vehicle" icon={Truck}><VehicleCell v={v} /></Card>
          <Card title="Start validation" icon={ShieldCheck} sub="Checks run when the driver confirmed the truck">
            <div className="col" style={{ gap: 8, fontSize: 13 }}>
              {[['QR code genuine and active', true], ['Vehicle registered and free', true], ['Driver verified, license valid', true], ['Black box online', t.validation.device === 'online'], [`Phone within ${t.validation.proximityM} m of the truck`, true]].map(([l, ok]) => (
                <div key={l} className="row" style={{ gap: 8 }}><Badge tone={ok ? 'good' : 'critical'} icon dot={false}>{ok ? 'Pass' : 'Fail'}</Badge><span>{l}</span></div>
              ))}
            </div>
          </Card>
          <Card title="Alerts during trip" icon={BellRinging} pad={false}>
            {alerts.length === 0 ? <Empty title="No alerts" /> : alerts.map((a) => (
              <Link key={a.id} to="/admin/alerts" className="list-row"><AlertGlyph type={a.type} tone={SEVERITY[a.severity].tone} /><div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{a.label}</b><span className="cell-sub">{fmtTime(a.at)}</span></div></Link>
            ))}
          </Card>
          <Card title="Incidents" icon={Siren} pad={false}>
            {incidents.length === 0 ? <Empty title="No incidents" /> : incidents.map((i) => (
              <Link key={i.id} to={`/admin/incidents/${i.id}`} className="list-row"><div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{i.label}</b><span className="cell-sub mono">{i.id}</span></div><Status map={INCIDENT_STATUS} value={i.status} /></Link>
            ))}
          </Card>
        </div>
      </div>

      <Modal open={endOpen} onClose={() => setEndOpen(false)} icon={StopCircle} tone="critical" title={`End ${t.id} as an administrator?`}
        description={`This releases ${v.plate} and ${d.name} so they can start new trips. Use it only when the driver cannot end the trip in the app. The action is recorded in the audit log.`}
        footer={<><Button onClick={() => setEndOpen(false)}>Keep trip running</Button><Button variant="danger" disabled={reason.trim().length < 5} onClick={() => { actions.endTrip(t.id, me, reason); setEndOpen(false); toast('Trip ended by administrator', `${t.id} is marked as interrupted.`, 'warning') }}>End trip</Button></>}>
        <Callout tone="warning">The black box reports the truck as moving. Call the driver before ending the trip.</Callout>
        <Field label="Reason" required><input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Driver phone broken, confirmed by call" /></Field>
      </Modal>
      <Modal open={!!rec} onClose={() => setRec(null)} icon={Waveform} title={rec?.id} description={rec && `${rec.trigger} · ${fmtDateTime(rec.at)}`} width={600} footer={<Button onClick={() => setRec(null)}>Close</Button>}>
        {rec && <AudioPlayer rec={rec} />}
      </Modal>
    </>
  )
}

export { FlagCheckered, ago }
