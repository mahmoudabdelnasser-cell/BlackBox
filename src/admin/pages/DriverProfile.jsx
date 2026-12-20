import { useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  CaretLeft, IdentificationCard, ShieldCheck, Path, Gauge, Warning, UserGear, Phone, ChatText, Prohibit, CheckCircle, XCircle, MagnifyingGlassPlus,
  Clock, Key, ClockCounterClockwise, DeviceMobile, IdentificationBadge,
} from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { Card, Tabs, Badge, Status, Button, KV, DataTable, Empty, Callout, Modal, Field, useToast, Avatar } from '../../ds/index.jsx'
import { LineChart, BarList, ScoreRing } from '../../ds/charts.jsx'
import { DRIVER_STATUS, IDENTITY, LICENSE, TRIP_STATUS, EVENT_LABEL, AUDIT_LABEL, ago, fmtDate, fmtDateTime, fmtDur, num, scoreTone, riskLabel } from '../../data/format.js'
import { useLookups, VehicleCell, TripLink, LiveDuration, AdminName } from '../shared.jsx'
import { CITIES } from '../../data/geo.js'

const TABS = [
  { id: 'overview', label: 'Overview', icon: IdentificationCard }, { id: 'verification', label: 'Verification', icon: ShieldCheck },
  { id: 'trips', label: 'Trip history', icon: Path }, { id: 'violations', label: 'Violations', icon: Warning },
  { id: 'safety', label: 'Safety score', icon: Gauge }, { id: 'account', label: 'Account', icon: UserGear },
]

export default function DriverProfile() {
  const { id } = useParams()
  const { db } = useFleet()
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'overview'
  const d = db.drivers.find((x) => x.id === id)
  if (!d) return <Empty title="Driver not found" action={<Link to="/admin/drivers">Back to drivers</Link>} />
  const trips = db.trips.filter((t) => t.driverId === id).sort((a, b) => b.start - a.start)
  const canDrive = d.identity === 'verified' && d.license === 'valid' && !['suspended', 'invited', 'profile_incomplete'].includes(d.status)

  return (
    <>
      <div className="crumbs"><Link to="/admin/drivers"><CaretLeft size={12} /> Drivers</Link> / <span>{d.name}</span></div>
      <Card pad={false}>
        <div className="profile-h">
          <Avatar name={d.name} size="lg" />
          <div className="grow col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1>{d.name}</h1><Status map={DRIVER_STATUS} value={d.status} /></div>
            <span className="muted"><span className="mono">{d.id}</span> · <span className="ltr">{d.phone}</span> · {d.city}</span>
          </div>
          <div className="row wrap">
            <Button icon={Phone}>Call</Button>
            <Button icon={ChatText}>Message</Button>
          </div>
        </div>
        <div className="profile-stats">
          <div><span className="ps-l">Identity</span><span className="ps-v"><Status map={IDENTITY} value={d.identity} /></span></div>
          <div><span className="ps-l">Driving license</span><span className="ps-v"><Status map={LICENSE} value={d.license} /></span></div>
          <div><span className="ps-l">Can start trips</span><span className="ps-v">{canDrive ? <Badge tone="good" icon>Yes</Badge> : <Badge tone="critical" icon>No</Badge>}</span></div>
          <div><span className="ps-l">Current trip</span><span className="ps-v">{d.activeTripId ? <TripLink id={d.activeTripId} /> : 'None'}</span></div>
          <div><span className="ps-l">Safety score</span><span className="ps-v">{d.safetyScore != null ? <Badge tone={scoreTone(d.safetyScore)}>{d.safetyScore} · {riskLabel(d.safetyScore)}</Badge> : 'Not rated yet'}</span></div>
        </div>
        <div style={{ padding: '0 12px' }}><Tabs value={tab} onChange={(t) => setSp({ tab: t })} tabs={TABS.map((t) => ({ ...t, count: t.id === 'trips' ? trips.length : undefined }))} /></div>
      </Card>
      {tab === 'overview' && <Overview d={d} trips={trips} canDrive={canDrive} />}
      {tab === 'verification' && <Verification d={d} />}
      {tab === 'trips' && <TripHistory trips={trips} />}
      {tab === 'violations' && <Violations trips={trips} />}
      {tab === 'safety' && <Safety d={d} trips={trips} />}
      {tab === 'account' && <Account d={d} />}
    </>
  )
}

function Overview({ d, trips, canDrive }) {
  const { V } = useLookups()
  const active = trips.find((t) => t.status === 'active')
  const blockers = []
  if (d.status === 'invited') blockers.push('The driver has not signed in to the app yet.')
  if (d.status === 'profile_incomplete' || d.identity === 'incomplete') blockers.push('The profile and documents are not complete.')
  if (d.identity === 'pending') blockers.push('National ID is waiting for review.')
  if (d.identity === 'rejected') blockers.push('National ID was rejected. The driver must upload new images.')
  if (d.license === 'pending') blockers.push('Driving license is waiting for review.')
  if (d.license === 'expired') blockers.push(`Driving license expired on ${fmtDate(d.licenseExpiry)}.`)
  if (d.status === 'suspended') blockers.push('The account is suspended.')
  const km = trips.reduce((a, t) => a + (t.km || 0), 0)
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        {!canDrive && <Callout tone="critical" title="This driver cannot start trips.">{blockers.join(' ')}</Callout>}
        <Card title="Active trip" icon={Path}>
          {active ? (
            <div className="g-2" style={{ gap: 24 }}>
              <KV items={[['Trip', <TripLink id={active.id} />], ['Vehicle', <VehicleCell v={V[active.vehicleId]} />], ['Started', fmtDateTime(active.start)]]} />
              <KV items={[['Duration', <LiveDuration start={active.start} />], ['From', CITIES[active.from].name], ['Destination', active.destinationDefined ? CITIES[active.to].name : 'Not defined']]} />
            </div>
          ) : <Empty icon={Path} title="Not on a trip">{canDrive ? 'The driver can start a trip by scanning a truck QR code.' : 'Resolve the verification issues first.'}</Empty>}
        </Card>
        <Card title="Recent activity" icon={ClockCounterClockwise} pad={false}>
          {trips.slice(0, 5).map((t) => (
            <Link key={t.id} to={`/admin/trips/${t.id}`} className="list-row">
              <span className="ic-box tone-neutral"><Path size={16} /></span>
              <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{CITIES[t.from].name} → {CITIES[t.to].name}</b><span className="cell-sub">{V[t.vehicleId]?.plate} · {fmtDateTime(t.start)}</span></div>
              <Status map={TRIP_STATUS} value={t.status} />
            </Link>
          ))}
          {trips.length === 0 && <Empty title="No activity yet" />}
        </Card>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <Card title="Personal information" icon={IdentificationBadge}>
          <KV items={[['Full name', d.name], ['Name (Arabic)', <span lang="ar">{d.nameAr}</span>], ['Phone', <span className="ltr">{d.phone}</span>], ['National ID', d.nationalId ? <span className="mono">{d.nationalId.slice(0, 3)}••••••••{d.nationalId.slice(-3)}</span> : '—'], ['License no.', d.licenseNumber ? <span className="mono">{d.licenseNumber}</span> : '—'], ['License expiry', d.licenseExpiry ? fmtDate(d.licenseExpiry) : '—'], ['City', d.city]]} />
        </Card>
        <Card title="Totals" icon={Gauge}>
          <KV items={[['Trips', trips.length], ['Distance', `${num(km)} km`], ['Driving time', fmtDur(trips.reduce((a, t) => a + ((t.end ?? Date.now()) - t.start), 0))], ['Violations', trips.reduce((a, t) => a + t.events.length, 0)]]} />
        </Card>
      </div>
    </div>
  )
}

function DocThumb({ label, present, onOpen }) {
  return (
    <div className="doc">
      <div className="doc-img">
        {present ? <div className="idcard"><div className="ph" /><div><div className="ln" style={{ width: '90%' }} /><div className="ln" style={{ width: '70%' }} /><div className="ln" style={{ width: '80%' }} /><div className="ln" style={{ width: '50%' }} /></div></div> : <span>Not uploaded</span>}
      </div>
      <div className="doc-cap"><span>{label}</span>{present && <Button size="sm" variant="ghost" icon={MagnifyingGlassPlus} onClick={onOpen} aria-label={`View ${label}`} />}</div>
    </div>
  )
}

function Verification({ d }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [reject, setReject] = useState(null)
  const [reason, setReason] = useState('')
  const [zoom, setZoom] = useState(null)
  const decide = (which, decision, r) => {
    actions.verifyDriver(d.id, which, decision, r)
    toast(which === 'identity' ? 'Identity updated' : 'Driving license updated', `${d.name}: ${decision === 'verified' || decision === 'valid' ? 'approved' : decision}. The driver is notified in the app.`, decision === 'rejected' ? 'warning' : 'good')
  }
  return (
    <div className="col" style={{ gap: 16 }}>
      <Callout tone="info" title="Two separate checks.">Verifying identity confirms who the driver is. It does not confirm they may legally drive a heavy truck. Both must be approved before the driver can start trips.</Callout>
      <div className="g-2">
        <Card title="Identity verification" icon={IdentificationCard} actions={<Status map={IDENTITY} value={d.identity} />}
          footer={d.identity === 'pending' ? <><span>Submitted {ago(d.invitedAt + 86400000 * 5)}</span><div className="row"><Button size="sm" variant="danger-soft" icon={XCircle} onClick={() => setReject('identity')}>Reject</Button><Button size="sm" variant="primary" icon={CheckCircle} onClick={() => decide('identity', 'verified')}>Verify identity</Button></div></> : null}>
          <div className="g-2" style={{ gap: 12 }}>
            <DocThumb label="National ID – front" present={d.docs.idFront} onOpen={() => setZoom('National ID – front')} />
            <DocThumb label="National ID – back" present={d.docs.idBack} onOpen={() => setZoom('National ID – back')} />
          </div>
          <div style={{ marginTop: 14 }}><KV compact items={[['Name on ID', d.identity === 'incomplete' ? '—' : d.name], ['National ID no.', d.nationalId ? <span className="mono">{d.nationalId}</span> : '—']]} /></div>
          {d.identity === 'rejected' && <div style={{ marginTop: 12 }}><Callout tone="critical" title="Rejected:">{d.rejectionReason}</Callout></div>}
          {d.identity === 'incomplete' && <div style={{ marginTop: 12 }}><Callout tone="neutral">The driver has not uploaded ID images yet.</Callout></div>}
        </Card>
        <Card title="Driving license verification" icon={ShieldCheck} actions={<Status map={LICENSE} value={d.license} />}
          footer={['pending', 'expired'].includes(d.license) ? <><span>{d.license === 'expired' ? 'Waiting for a renewed license' : 'Check class and expiry date'}</span><div className="row"><Button size="sm" variant="danger-soft" icon={XCircle} onClick={() => setReject('license')}>Reject</Button>{d.license === 'pending' && <Button size="sm" variant="primary" icon={CheckCircle} onClick={() => decide('license', 'valid')}>Approve license</Button>}</div></> : null}>
          <DocThumb label="Driving license" present={d.docs.license} onOpen={() => setZoom('Driving license')} />
          <div style={{ marginTop: 14 }}><KV compact items={[['License no.', d.licenseNumber ? <span className="mono">{d.licenseNumber}</span> : '—'], ['Class', d.licenseNumber ? d.licenseClass : '—'], ['Expiry', d.licenseExpiry ? <span>{fmtDate(d.licenseExpiry)} {d.licenseExpiry < Date.now() ? <Badge tone="critical">Expired</Badge> : d.licenseExpiry - Date.now() < 45 * 86400000 ? <Badge tone="warning">Expires soon</Badge> : null}</span> : '—']]} /></div>
          {d.license === 'expired' && <div style={{ marginTop: 12 }}><Callout tone="critical" title="License expired.">The driver is blocked from trips until a renewed license is uploaded and approved.</Callout></div>}
        </Card>
      </div>
      <Modal open={!!reject} onClose={() => setReject(null)} icon={XCircle} tone="critical" title={reject === 'identity' ? 'Reject identity documents?' : 'Reject driving license?'}
        description="The driver sees your reason in the app and can upload new documents."
        footer={<><Button onClick={() => setReject(null)}>Cancel</Button><Button variant="danger" disabled={reason.trim().length < 8} onClick={() => { decide(reject, 'rejected', reason); setReject(null); setReason('') }}>Reject</Button></>}>
        <Field label="Reason shown to the driver" required hint="Use simple words. Say what to fix."><textarea className="textarea" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The photo is blurry. Take a new photo in good light." /></Field>
      </Modal>
      <Modal open={!!zoom} onClose={() => setZoom(null)} title={zoom} width={640} footer={<Button onClick={() => setZoom(null)}>Close</Button>}>
        <div className="doc-img" style={{ height: 300, borderRadius: 10 }}><div className="idcard" style={{ transform: 'scale(2)' }}><div className="ph" /><div><div className="ln" style={{ width: '90%' }} /><div className="ln" style={{ width: '70%' }} /><div className="ln" style={{ width: '80%' }} /><div className="ln" style={{ width: '50%' }} /></div></div></div>
        <span className="subtle" style={{ fontSize: 12 }}>Viewing documents is logged in the audit trail.</span>
      </Modal>
    </div>
  )
}

function TripHistory({ trips }) {
  const { V } = useLookups()
  const nav = useNavigate()
  return (
    <Card pad={false} title="Trip history">
      <DataTable rows={trips} onRowClick={(t) => nav(`/admin/trips/${t.id}`)} initialSort={{ key: 'start', dir: 'desc' }} pageSize={10} columns={[
        { key: 'id', header: 'Trip', render: (t) => <TripLink id={t.id} /> },
        { key: 'v', header: 'Vehicle', render: (t) => <VehicleCell v={V[t.vehicleId]} /> },
        { key: 'route', header: 'Route', render: (t) => `${CITIES[t.from].name} → ${CITIES[t.to].name}` },
        { key: 'start', header: 'Started', sort: (t) => t.start, render: (t) => fmtDateTime(t.start) },
        { key: 'km', header: 'Distance', num: true, sort: (t) => t.km, render: (t) => (t.km != null ? `${t.km} km` : '—') },
        { key: 'ev', header: 'Events', num: true, sort: (t) => t.events.length, render: (t) => t.events.length || '—' },
        { key: 'status', header: 'Status', render: (t) => <Status map={TRIP_STATUS} value={t.status} /> },
      ]} empty={<Empty icon={Path} title="No trips yet">Trips appear after the driver starts one in the app.</Empty>} />
    </Card>
  )
}

function Violations({ trips }) {
  const { V } = useLookups()
  const rows = trips.flatMap((t) => t.events.map((e, i) => ({ ...e, id: `${t.id}-${i}`, trip: t })))
  return (
    <Card pad={false} title="Driving violations" sub={`${rows.length} events`}>
      <DataTable rows={rows} initialSort={{ key: 'at', dir: 'desc' }} columns={[
        { key: 'type', header: 'Event', sort: (r) => r.type, render: (r) => <b style={{ fontWeight: 600 }}>{EVENT_LABEL[r.type]}</b> },
        { key: 'value', header: 'Measured', render: (r) => r.value },
        { key: 'at', header: 'When', sort: (r) => r.at, render: (r) => fmtDateTime(r.at) },
        { key: 'v', header: 'Vehicle', render: (r) => <VehicleCell v={V[r.trip.vehicleId]} /> },
        { key: 'trip', header: 'Trip', render: (r) => <TripLink id={r.trip.id} /> },
      ]} empty={<Empty icon={CheckCircle} title="No violations">This driver has a clean record.</Empty>} />
    </Card>
  )
}

export function ScoreBreakdown({ score, trips }) {
  const evs = trips.flatMap((t) => t.events)
  const km = Math.max(1, trips.reduce((a, t) => a + (t.km || 0), 0))
  const per100 = (k) => ((evs.filter((e) => e.type === k).length / km) * 100).toFixed(2)
  const factors = [
    ['overspeed', 'Overspeeding', 35], ['harsh_brake', 'Harsh braking', 25], ['rapid_accel', 'Rapid acceleration', 15], ['sharp_turn', 'Sharp turns', 15], ['idle', 'Excessive idling', 10],
  ]
  return (
    <div className="col" style={{ gap: 10 }}>
      {factors.map(([k, l, w]) => {
        const rate = +per100(k)
        const pts = Math.min(w, Math.round(rate * w * 6))
        return (
          <div key={k} className="col" style={{ gap: 4 }}>
            <div className="row between" style={{ fontSize: 12.5 }}><span>{l} <span className="subtle">· weight {w}%</span></span><span className="tnum"><b>−{pts}</b> <span className="subtle">({rate}/100 km)</span></span></div>
            <div style={{ height: 6, borderRadius: 3, background: 'var(--n-100)' }}><div style={{ height: '100%', width: `${(pts / w) * 100}%`, borderRadius: 3, background: pts / w > 0.5 ? 'var(--critical)' : pts / w > 0.25 ? 'var(--serious)' : 'var(--good)' }} /></div>
          </div>
        )
      })}
      <span className="hint">Score starts at 100. Each factor deducts points based on events per 100 km, capped at its weight.</span>
    </div>
  )
}

function Safety({ d, trips }) {
  if (d.safetyScore == null) return <Card><Empty icon={Gauge} title="Not rated yet">A safety score appears after the driver completes their first trips.</Empty></Card>
  const weeks = ['W45', 'W46', 'W47', 'W48', 'W49', 'W50', 'W51']
  const base = d.safetyScore
  return (
    <div className="g-side">
      <Card title="Score over time" sub="Weekly safety score vs fleet average">
        <LineChart labels={weeks} series={[{ name: d.name.split(' ')[0], data: [base - 6, base - 2, base - 4, base + 1, base - 1, base + 2, base].map((x) => Math.min(100, x)) }, { name: 'Fleet average', data: [79, 80, 80, 81, 82, 82, 83] }]} min={50} max={100} />
      </Card>
      <Card title="Safety score" sub="Last 30 days">
        <div className="row" style={{ gap: 16, marginBottom: 16 }}>
          <ScoreRing score={d.safetyScore} tone={scoreTone(d.safetyScore)} label="of 100" />
          <div className="col" style={{ gap: 6 }}><Badge tone={scoreTone(d.safetyScore)}>{riskLabel(d.safetyScore)}</Badge><span className="subtle" style={{ fontSize: 12 }}>Fleet average is 83 · based on {trips.length} trips</span></div>
        </div>
        <ScoreBreakdown score={d.safetyScore} trips={trips} />
      </Card>
    </div>
  )
}

function Account({ d }) {
  const { db, actions } = useFleet()
  const toast = useToast()
  const [suspend, setSuspend] = useState(false)
  const [reason, setReason] = useState('')
  const log = db.audit.filter((a) => a.target === d.id)
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        <Card title="App access" icon={DeviceMobile}>
          <KV items={[['Username', <span className="ltr mono">{d.username}</span>], ['Invited', fmtDate(d.invitedAt)], ['Last sign-in', d.lastSeen ? ago(d.lastSeen) : 'Never'], ['Session', d.status === 'suspended' ? <Badge tone="critical">Revoked</Badge> : d.lastSeen ? <Badge tone="good">Signed in on 1 device</Badge> : <Badge tone="neutral">No session</Badge>], ['App version', d.lastSeen ? '2.3.0 (Android)' : '—']]} />
          <div className="row wrap" style={{ marginTop: 16 }}>
            <Button icon={Key} onClick={() => toast('Password reset sent', `A temporary password was sent by SMS to ${d.phone}.`, 'info')}>Reset password</Button>
            {d.status === 'invited' && <Button icon={ChatText} onClick={() => toast('Invitation re-sent', null, 'info')}>Resend invitation</Button>}
          </div>
        </Card>
        <Card title="Account status" icon={Prohibit}>
          {d.status === 'suspended' ? (
            <div className="col"><Callout tone="critical">This account is suspended. The driver is signed out and cannot start trips.</Callout><div><Button variant="primary" onClick={() => { actions.setDriverStatus(d.id, 'active', 'Reactivated by admin'); toast('Driver reactivated') }}>Reactivate account</Button></div></div>
          ) : (
            <div className="row between"><span className="muted">Suspending signs the driver out of the app immediately. An active trip continues until it is ended.</span><Button variant="danger-soft" icon={Prohibit} onClick={() => setSuspend(true)}>Suspend</Button></div>
          )}
        </Card>
      </div>
      <Card title="Account audit log" pad={false}>
        {log.length === 0 ? <Empty icon={Clock} title="No admin actions yet" /> : log.map((a) => (
          <div key={a.id} className="list-row" style={{ alignItems: 'flex-start' }}>
            <div className="cell-stack grow"><b style={{ fontWeight: 600, fontSize: 12.5 }}>{AUDIT_LABEL[a.action] || a.action}</b><span className="cell-sub"><AdminName id={a.who} /></span><span className="cell-sub">{a.reason}</span></div>
            <span className="subtle" style={{ fontSize: 11.5 }}>{ago(a.at)}</span>
          </div>
        ))}
      </Card>
      <Modal open={suspend} onClose={() => setSuspend(false)} icon={Prohibit} tone="critical" title={`Suspend ${d.name}?`} description="The driver is signed out on all devices and cannot start new trips. This is recorded in the audit log."
        footer={<><Button onClick={() => setSuspend(false)}>Cancel</Button><Button variant="danger" disabled={reason.trim().length < 5} onClick={() => { actions.setDriverStatus(d.id, 'suspended', reason); setSuspend(false); setReason(''); toast('Driver suspended', null, 'warning') }}>Suspend driver</Button></>}>
        <Field label="Reason" required><input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Pending HR review" /></Field>
      </Modal>
    </div>
  )
}

export { BarList }
