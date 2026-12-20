import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CaretLeft, Siren, MapPin, Waveform, NotePencil, CheckCircle, Eye, MagnifyingGlass, Lock, Robot, UserCircle, Gauge, Path, Truck, User, Phone, DeviceMobile } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { ROUTES, ADMINS } from '../../data/seed.js'
import { along, CITIES } from '../../data/geo.js'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, Badge, Status, Button, KV, Empty, Callout, Modal, Field, useToast, Select, Cond, Unsupported } from '../../ds/index.jsx'
import { SEVERITY, INCIDENT_STATUS, REC_STATUS, ago, fmtDateTime, fmtTime, fmtSec } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, TripLink, AdminName, AudioPlayer } from '../shared.jsx'

const NEXT = {
  new: [{ to: 'acknowledged', label: 'Acknowledge', icon: Eye }],
  acknowledged: [{ to: 'investigating', label: 'Start investigation', icon: MagnifyingGlass }],
  investigating: [{ to: 'resolved', label: 'Mark as resolved', icon: CheckCircle, needs: true }],
  resolved: [{ to: 'closed', label: 'Close incident', icon: Lock }],
  closed: [],
}
const FLOW = ['new', 'acknowledged', 'investigating', 'resolved', 'closed']

export default function IncidentProfile() {
  const { id } = useParams()
  const { db, actions } = useFleet()
  const { V, D, T } = useLookups()
  const toast = useToast()
  const [note, setNote] = useState('')
  const [resolve, setResolve] = useState(false)
  const [resText, setResText] = useState('')
  const i = db.incidents.find((x) => x.id === id)
  if (!i) return <Empty icon={Siren} title="Incident not found" action={<Link to="/admin/incidents">Back to incidents</Link>} />
  const v = V[i.vehicleId], d = D[i.driverId], t = T[i.tripId]
  const recs = db.recordings.filter((r) => r.incidentId === i.id || (t && r.tripId === t.id && Math.abs(r.at - i.at) < 6 * 3600000))
  const at = i.at_coords || (t ? along(ROUTES[t.routeKey].path, 0.45).at : v.parkedAt?.at)
  const step = FLOW.indexOf(i.status)

  const advance = (n) => {
    if (n.needs) return setResolve(true)
    actions.setIncidentStatus(i.id, n.to)
    toast(`${i.id}: ${INCIDENT_STATUS[n.to].label}`)
  }

  return (
    <>
      <div className="crumbs"><Link to="/admin/incidents"><CaretLeft size={12} /> Incidents</Link> / <span className="mono">{i.id}</span></div>
      <Card pad={false}>
        <div className="profile-h">
          <div className={`ph-icon tone-${SEVERITY[i.severity].tone}`}><Siren size={28} weight="duotone" /></div>
          <div className="grow col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1>{i.label}</h1><Status map={SEVERITY} value={i.severity} /><Status map={INCIDENT_STATUS} value={i.status} /></div>
            <span className="muted"><span className="mono">{i.id}</span> · {fmtDateTime(i.at)} ({ago(i.at)}) · {i.location}</span>
          </div>
          <div className="row wrap">
            {i.driverId && <Button icon={Phone}>Call driver</Button>}
            {NEXT[i.status].map((n) => <Button key={n.to} variant="primary" icon={n.icon} onClick={() => advance(n)}>{n.label}</Button>)}
          </div>
        </div>
        <div style={{ display: 'flex', borderTop: '1px solid var(--border)' }}>
          {FLOW.map((s, k) => (
            <div key={s} style={{ flex: 1, padding: '10px 16px', borderInlineEnd: k < 4 ? '1px solid var(--border)' : 0, background: k === step ? 'var(--brand-50)' : 'transparent' }}>
              <div className="row" style={{ gap: 6, fontSize: 12.5, fontWeight: 600, color: k <= step ? 'var(--text)' : 'var(--text-3)' }}>
                {k < step ? <CheckCircle size={15} weight="fill" color="var(--good)" /> : <span style={{ width: 15, height: 15, borderRadius: '50%', border: `2px solid ${k === step ? 'var(--brand-500)' : 'var(--n-300)'}` }} />}
                {INCIDENT_STATUS[s].label}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="g-side">
        <div className="col" style={{ gap: 16 }}>
          <Card title="Incident details" icon={Siren}>
            <p style={{ fontSize: 14, marginBottom: 14 }}>{i.summary}</p>
            {i.fromDriver && <div style={{ marginBottom: 12 }}><Callout tone="info" icon={DeviceMobile}>Reported by the driver from the mobile app.</Callout></div>}
            <div className="g-2" style={{ gap: 24 }}>
              <KV items={[['Type', i.label], ['Severity', <Status map={SEVERITY} value={i.severity} />], ['Detected', fmtDateTime(i.at)], ['Assigned to', <AdminName id={i.assignee} />]]} />
              <KV items={[['Location', i.location], ['Coordinates', at ? <span className="mono">{at[1].toFixed(5)}, {at[0].toFixed(5)}</span> : '—'], ['Trip', <TripLink id={i.tripId} />], ['Speed at event', `${i.speedAtEvent} km/h`]]} />
            </div>
          </Card>
          <Card title="Location" icon={MapPin} pad={false}>
            <FleetMap height={300} legend={false} fit={at ? [at] : undefined} compact markers={at ? [{ at, tone: SEVERITY[i.severity].tone === 'critical' ? 'critical' : 'serious', label: i.label }] : []}
              routes={t ? [{ path: ROUTES[t.routeKey].path, showEnds: true, color: 'var(--n-500)' }] : []} />
          </Card>
          <div className="g-2">
            <Card title="GPS & movement" icon={Gauge}>
              <KV compact items={[['Speed at event', `${i.speedAtEvent} km/h`], ['Speed 30 s before', `${i.speedAtEvent + (i.type === 'harsh_event' ? 38 : 6)} km/h`], ['Heading', 'North-east (48°)'], ['Ignition', i.type === 'movement' ? <Badge tone="critical">Off – vehicle moved</Badge> : 'On'], ['GPS accuracy', '± 4 m']]} />
            </Card>
            <Card title="Sensor data" icon={Robot} actions={<Cond>Device dependent</Cond>}>
              {i.sensor ? <KV compact items={[['Peak force', `${i.sensor.peakG} g`], ['Axis', i.sensor.axis], ['Duration', i.sensor.duration], ['Device', v.device.label]]} /> : <Unsupported text={v.device.collision ? 'No sensor event recorded for this incident type.' : `${v.device.label} has no motion sensor.`} />}
            </Card>
          </div>
          <Card title="Related audio" icon={Waveform} sub="Restricted · access is logged" pad={false}>
            {recs.length === 0 ? <Empty icon={Waveform} title="No related recordings">{v.device.audio === 'none' ? 'This device cannot record audio.' : 'No audio was captured around this time.'}</Empty> : (
              <div className="col" style={{ padding: 16, gap: 14 }}>
                {recs.map((r) => (
                  <div key={r.id} className="col" style={{ gap: 6 }}>
                    <div className="row between"><span><b className="mono">{r.id}</b> <span className="subtle">· {r.trigger} · {fmtTime(r.at)}</span></span><Status map={REC_STATUS} value={r.status} /></div>
                    {r.status === 'available' ? <AudioPlayer rec={r} compact /> : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="col" style={{ gap: 16 }}>
          <Card title="People & vehicle">
            <div className="col" style={{ gap: 12 }}>
              <VehicleCell v={v} />
              {d ? <DriverCell d={d} sub={d.phone} /> : <span className="subtle">No driver on a trip at the time</span>}
            </div>
          </Card>
          <Card title="Assignment">
            <Select value={i.assignee || ''} onChange={(val) => { actions.assignIncident(i.id, val); toast('Incident reassigned') }} label="Assigned administrator"
              options={[{ value: '', label: 'Unassigned' }, ...ADMINS.map((a) => ({ value: a.id, label: `${a.name} · ${a.role}` }))]} />
          </Card>
          {i.resolution && <Card title="Resolution" icon={CheckCircle}><p>{i.resolution}</p></Card>}
          <Card title="Timeline & investigation history" pad={false}>
            <div className="timeline" style={{ padding: 16 }}>
              {[...i.timeline].sort((a, b) => a.at - b.at).map((e, k) => (
                <div key={k} className="tl-item">
                  <span className={`tl-dot tone-${e.kind === 'system' ? 'neutral' : e.kind === 'driver' ? 'warning' : 'info'}`}>{e.kind === 'system' ? <Robot size={12} /> : <UserCircle size={12} />}</span>
                  <div className="col" style={{ gap: 2 }}>
                    <span style={{ fontSize: 13 }}>{e.text}</span>
                    <span className="subtle" style={{ fontSize: 11.5 }}>{e.who ? `${ADMINS.find((a) => a.id === e.who)?.name} · ` : e.kind === 'system' ? 'System · ' : 'Driver · '}{fmtDateTime(e.at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Administrator notes" icon={NotePencil} pad={false}>
            {i.notes.map((n, k) => (
              <div key={k} className="list-row" style={{ alignItems: 'flex-start' }}>
                <div className="col" style={{ gap: 4 }}><span style={{ fontSize: 13 }}>{n.text}</span><span className="subtle" style={{ fontSize: 11.5 }}>{ADMINS.find((a) => a.id === n.by)?.name} · {ago(n.at)}</span></div>
              </div>
            ))}
            <div className="col" style={{ padding: 12, gap: 8 }}>
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the investigation…" aria-label="New note" style={{ minHeight: 64 }} />
              <div className="row" style={{ justifyContent: 'flex-end' }}><Button size="sm" variant="primary" disabled={!note.trim()} onClick={() => { actions.addIncidentNote(i.id, note.trim()); setNote('') }}>Add note</Button></div>
            </div>
          </Card>
        </div>
      </div>

      <Modal open={resolve} onClose={() => setResolve(false)} icon={CheckCircle} tone="good" title={`Resolve ${i.id}?`} description="Describe what happened and what was done. This is kept in the incident record."
        footer={<><Button onClick={() => setResolve(false)}>Cancel</Button><Button variant="primary" disabled={resText.trim().length < 10} onClick={() => { actions.setIncidentStatus(i.id, 'resolved', resText.trim()); setResolve(false); setResText(''); toast(`${i.id} resolved`) }}>Mark as resolved</Button></>}>
        <Field label="Resolution details" required hint="At least 10 characters"><textarea className="textarea" data-autofocus value={resText} onChange={(e) => setResText(e.target.value)} /></Field>
      </Modal>
    </>
  )
}

export { Path, Truck, User, CITIES, fmtSec }
