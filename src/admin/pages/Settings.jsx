import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Buildings, QrCode, BellRinging, MapPin, Waveform, UsersThree, Translate, Check, Minus, Plus, ShieldCheck } from '@phosphor-icons/react'
import { PageHeader, Card, Toggle, Field, Select, Button, Badge, Callout, useToast, Cond, Avatar } from '../../ds/index.jsx'
import { ADMINS } from '../../data/seed.js'
import { useFleet } from '../../data/store.jsx'

const SECTIONS = [
  { id: 'fleet', label: 'Fleet profile', icon: Buildings },
  { id: 'trip', label: 'Trip start policy', icon: QrCode },
  { id: 'alerts', label: 'Alert rules', icon: BellRinging },
  { id: 'geofence', label: 'Geofences', icon: MapPin },
  { id: 'audio', label: 'Audio & privacy', icon: Waveform },
  { id: 'roles', label: 'Users & permissions', icon: UsersThree },
  { id: 'region', label: 'Language & region', icon: Translate },
]

function Row({ title, desc, children, cond }) {
  return (
    <div className="set-row">
      <div className="col" style={{ gap: 2, maxWidth: 560 }}><b style={{ fontWeight: 600 }}>{title} {cond && <Cond />}</b>{desc && <span className="muted" style={{ fontSize: 12.5 }}>{desc}</span>}</div>
      <div className="row">{children}</div>
    </div>
  )
}

export default function Settings() {
  const [sp, setSp] = useSearchParams()
  const s = sp.get('s') || 'trip'
  const toast = useToast()
  const { fleet } = useFleet()
  const [p, setP] = useState({ device: true, proximity: true, radius: 150, ignition: false, endMoving: true, offline: true, autoEnd: false, gpsRequired: true })
  const [al, setAl] = useState({ speed: 90, stop: 15, offline: 30, brake: 0.45, sms: true, email: true, push: true })
  const [au, setAu] = useState({ retention: '90', continuous: true, events: true, remote: true, reason: true, download: 'managers' })
  const set = (obj, setter, k) => (v) => setter({ ...obj, [k]: v })
  const save = () => toast('Settings saved', 'Changes apply to new trips and alerts.', 'good')

  return (
    <>
      <PageHeader title="Settings" sub={`Configuration for ${fleet.name}`} />
      <div style={{ display: 'grid', gridTemplateColumns: '230px minmax(0,1fr)', gap: 16, alignItems: 'start' }} className="reports-grid">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map((x) => <button key={x.id} aria-current={s === x.id} onClick={() => setSp({ s: x.id })}><x.icon size={16} /> {x.label}</button>)}
        </nav>
        <div className="col" style={{ gap: 16 }}>
          {s === 'fleet' && (
            <Card title="Fleet profile" footer={<><span /><Button variant="primary" onClick={save}>Save changes</Button></>}>
              <div className="g-2" style={{ gap: 14 }}>
                <Field label="Company name"><input className="input" defaultValue={fleet.name} /></Field>
                <Field label="Commercial register no."><input className="input mono" defaultValue="CR-114872" /></Field>
                <Field label="Operations phone"><input className="input ltr" defaultValue="+20 2 2614 7700" /></Field>
                <Field label="Driver support number" hint="Shown in the driver app under Help"><input className="input ltr" defaultValue="+20 2 2614 7711" /></Field>
              </div>
            </Card>
          )}
          {s === 'trip' && (
            <>
              <Callout tone="info" icon={ShieldCheck} title="Why extra checks?">A QR code can be photographed and shared. Scanning it does not prove the driver is in the truck, so the app also compares locations and device status before a trip starts.</Callout>
              <Card title="Checks before a trip can start" footer={<><span className="subtle">Always required: valid QR, registered and free vehicle, verified driver with valid license, one active trip per driver and per vehicle.</span><Button variant="primary" onClick={save}>Save policy</Button></>}>
                <Row title="Black box must be online" desc="Block the start if the truck’s device has not reported in the last 10 minutes."><Toggle checked={p.device} onChange={set(p, setP, 'device')} label="Require online device" /></Row>
                <Row title="Phone must be near the truck" desc="Compare the phone GPS with the black box GPS." cond>
                  <Toggle checked={p.proximity} onChange={set(p, setP, 'proximity')} label="Require proximity" />
                </Row>
                {p.proximity && (
                  <Row title="Maximum distance" desc="Distances above this show “You are too far from the truck”.">
                    <div className="row"><Button size="sm" icon={Minus} onClick={() => setP({ ...p, radius: Math.max(50, p.radius - 50) })} aria-label="Decrease" /><b className="tnum" style={{ minWidth: 60, textAlign: 'center' }}>{p.radius} m</b><Button size="sm" icon={Plus} onClick={() => setP({ ...p, radius: Math.min(1000, p.radius + 50) })} aria-label="Increase" /></div>
                  </Row>
                )}
                <Row title="Phone location is required" desc="If off, a driver with GPS disabled can still start, and the trip is flagged for review."><Toggle checked={p.gpsRequired} onChange={set(p, setP, 'gpsRequired')} label="Require phone GPS" /></Row>
                <Row title="Ignition must be on" desc="Only for trucks whose black box reads ignition state." cond><Toggle checked={p.ignition} onChange={set(p, setP, 'ignition')} label="Require ignition" /></Row>
              </Card>
              <Card title="Ending trips" footer={<><span /><Button variant="primary" onClick={save}>Save policy</Button></>}>
                <Row title="Block ending while the truck is moving" desc="The driver sees “Stop the truck to end your trip”. Uses movement data from the black box." cond><Toggle checked={p.endMoving} onChange={set(p, setP, 'endMoving')} label="Block end while moving" /></Row>
                <Row title="Capture trip data offline" desc="If the phone loses internet, keep the trip running and sync when back online."><Toggle checked={p.offline} onChange={set(p, setP, 'offline')} label="Offline capture" /></Row>
                <Row title="Automatic end after 12 hours parked" desc="Off: trips stay active until the driver or an administrator ends them."><Toggle checked={p.autoEnd} onChange={set(p, setP, 'autoEnd')} label="Auto end" /></Row>
              </Card>
            </>
          )}
          {s === 'alerts' && (
            <Card title="Alert rules" footer={<><span /><Button variant="primary" onClick={save}>Save rules</Button></>}>
              <Row title="Overspeeding" desc="Alert when speed stays above the limit for 30 seconds."><div className="row"><input className="input tnum" type="number" value={al.speed} onChange={(e) => setAl({ ...al, speed: +e.target.value })} style={{ width: 80 }} aria-label="Speed limit" /> km/h</div></Row>
              <Row title="Unexpected stop" desc="Stopped outside a rest area or geofence."><div className="row"><input className="input tnum" type="number" value={al.stop} onChange={(e) => setAl({ ...al, stop: +e.target.value })} style={{ width: 80 }} aria-label="Stop minutes" /> min</div></Row>
              <Row title="Device offline" desc="No data received from the black box."><div className="row"><input className="input tnum" type="number" value={al.offline} onChange={(e) => setAl({ ...al, offline: +e.target.value })} style={{ width: 80 }} aria-label="Offline minutes" /> min</div></Row>
              <Row title="Harsh braking threshold" desc="Deceleration force." cond><div className="row"><input className="input tnum" type="number" step="0.05" value={al.brake} onChange={(e) => setAl({ ...al, brake: +e.target.value })} style={{ width: 80 }} aria-label="Brake g" /> g</div></Row>
              <Row title="Power disconnection, tampering, SOS" desc="Always on. Critical alerts are sent to the safety on-call group."><Badge tone="good" icon>Always on</Badge></Row>
              <div className="label" style={{ margin: '16px 0 4px' }}>Delivery channels</div>
              <Row title="Push notifications (web)"><Toggle checked={al.push} onChange={set(al, setAl, 'push')} label="Push" /></Row>
              <Row title="Email to assigned administrator"><Toggle checked={al.email} onChange={set(al, setAl, 'email')} label="Email" /></Row>
              <Row title="SMS for critical alerts"><Toggle checked={al.sms} onChange={set(al, setAl, 'sms')} label="SMS" /></Row>
            </Card>
          )}
          {s === 'geofence' && (
            <Card title="Geofences" sub="Approved corridors and sites" pad={false} actions={<Button size="sm" icon={Plus}>Add geofence</Button>}>
              {[['Canal freight route', 'Corridor · 4 km wide', 'Alert on exit'], ['Ain Sokhna Port – DP World', 'Site · 1.2 km²', 'Alert on unplanned stop'], ['Obour Logistics Hub', 'Site · 0.6 km²', 'Depot'], ['Cairo–Alex Desert Road', 'Corridor · 3 km wide', 'Alert on exit'], ['Katameya depot', 'Site · 0.3 km²', 'Depot']].map(([n, t, r]) => (
                <div key={n} className="list-row"><span className="ic-box tone-info"><MapPin size={16} /></span><div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{n}</b><span className="cell-sub">{t}</span></div><span className="chip">{r}</span></div>
              ))}
            </Card>
          )}
          {s === 'audio' && (
            <>
              <Callout tone="warning" title="Personal data.">Inform drivers that cabin audio may be recorded. Access is limited to listed roles and every play, download and request is logged.</Callout>
              <Card title="Recording" footer={<><span /><Button variant="primary" onClick={save}>Save</Button></>}>
                <Row title="Continuous recording" desc="Only BX-700 Pro devices support continuous recording. Other models ignore this setting." cond><Toggle checked={au.continuous} onChange={set(au, setAu, 'continuous')} label="Continuous" /></Row>
                <Row title="Event-triggered recording" desc="Record 60 s before and after SOS, collision and harsh events." cond><Toggle checked={au.events} onChange={set(au, setAu, 'events')} label="Event" /></Row>
                <Row title="Allow remote requests" desc="Ask a device to upload a stored recording. BX-700 Pro only." cond><Toggle checked={au.remote} onChange={set(au, setAu, 'remote')} label="Remote" /></Row>
                <Row title="Retention period" desc="Recordings are deleted automatically after this period unless linked to an open incident."><Select value={au.retention} onChange={set(au, setAu, 'retention')} width={130} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '180', label: '180 days' }]} /></Row>
                <Row title="Require a reason before listening"><Toggle checked={au.reason} onChange={set(au, setAu, 'reason')} label="Require reason" /></Row>
                <Row title="Who can download"><Select value={au.download} onChange={set(au, setAu, 'download')} width={200} options={[{ value: 'managers', label: 'Fleet managers only' }, { value: 'safety', label: 'Managers + safety officers' }, { value: 'none', label: 'Nobody' }]} /></Row>
              </Card>
            </>
          )}
          {s === 'roles' && (
            <>
              <Card title="Administrators" pad={false} actions={<Button size="sm" icon={Plus}>Invite admin</Button>}>
                {ADMINS.map((a) => <div key={a.id} className="list-row"><Avatar name={a.name} /><div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{a.name}</b><span className="cell-sub">{a.role}</span></div><span className="chip">{a.role}</span></div>)}
              </Card>
              <Card title="Permissions by role" pad={false}>
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>Permission</th>{['Fleet Manager', 'Safety Officer', 'Operations Supervisor', 'Compliance Lead'].map((r) => <th key={r} style={{ textAlign: 'center' }}>{r}</th>)}</tr></thead>
                  <tbody>
                    {[['View live tracking', 1, 1, 1, 1], ['Play audio recordings', 1, 1, 0, 0], ['Download audio recordings', 1, 0, 0, 0], ['Request recordings from devices', 1, 1, 0, 0], ['Verify driver documents', 1, 0, 0, 1], ['Suspend drivers', 1, 0, 0, 1], ['End trips (override)', 1, 0, 1, 0], ['Manage vehicles & QR codes', 1, 0, 1, 0], ['Manage incidents', 1, 1, 1, 0], ['Change settings', 1, 0, 0, 0]].map(([p, ...r]) => (
                      <tr key={p}><td>{p}</td>{r.map((x, i) => <td key={i} style={{ textAlign: 'center' }}>{x ? <Check size={16} weight="bold" color="var(--good-ink)" aria-label="Allowed" /> : <Minus size={16} color="var(--n-300)" aria-label="Not allowed" />}</td>)}</tr>
                    ))}
                  </tbody>
                </table></div>
              </Card>
            </>
          )}
          {s === 'region' && (
            <Card title="Language & region" footer={<><span /><Button variant="primary" onClick={save}>Save</Button></>}>
              <Row title="Dashboard language"><Select value="en" onChange={() => {}} width={160} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} /></Row>
              <Row title="Driver app default language" desc="Drivers can switch in the app."><Select value="ar" onChange={() => {}} width={160} options={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} /></Row>
              <Row title="Time zone"><span>Africa/Cairo (UTC+2)</span></Row>
              <Row title="Units"><span>Kilometres, km/h, °C</span></Row>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
