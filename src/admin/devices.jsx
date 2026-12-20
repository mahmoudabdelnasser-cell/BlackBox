import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cpu, QrCode, DownloadSimple, ArrowsClockwise, Truck, ArrowRight, PaperPlaneTilt, ArrowCounterClockwise, Warning } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { Badge, Button, Modal, Field, Select, Seg, Toggle, Callout, Status, Unsupported, Card, Dot, useToast } from '../ds/index.jsx'
import { QrArt } from '../ds/QrArt.jsx'
import { DEVICE_STATUS, CONFIG_STATE, ago, fmtDate, fmtDateTime } from '../data/format.js'

export function DeviceCell({ d, sub }) {
  if (!d) return <span className="subtle">No black box</span>
  return (
    <span className="cell-person">
      <span className="avatar sq" style={{ width: 30, height: 30 }}><Cpu size={15} /></span>
      <span className="cell-stack"><Link to={`/config/devices/${d.id}`} onClick={(e) => e.stopPropagation()} className="cell-main mono" style={{ color: 'inherit' }}>{d.serial}</Link><span className="cell-sub">{sub ?? d.label}</span></span>
    </span>
  )
}

export function Connection({ d }) {
  if (!d) return <span className="subtle">—</span>
  if (d.status !== 'installed') return <span className="row" style={{ gap: 6 }}><Dot tone="neutral" /> Not installed</span>
  return d.online
    ? <span className="row" style={{ gap: 6 }}><Dot tone="good" /> Online · {ago(d.lastComm)}</span>
    : <span className="row" style={{ gap: 6 }}><Dot tone="critical" /> Offline · {ago(d.lastComm)}</span>
}

// ---------- Install / move / replace ----------
// Opened from a black box (pick a truck) or from a truck (pick a black box).
export function AssignModal({ open, onClose, device, vehicle }) {
  const { db, actions } = useFleet()
  const toast = useToast()
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => { if (open) { setPick(''); setNote('') } }, [open])
  const fromDevice = !!device
  const options = useMemo(() => fromDevice
    ? db.vehicles.filter((v) => v.id !== device.vehicleId).map((v) => ({
      value: v.id, label: `${v.plate} · ${v.make} ${v.model}${v.status === 'on_trip' ? ' — on a trip' : v.device ? ` — has ${v.device.serial}` : ' — no black box'}`, disabled: v.status === 'on_trip',
    }))
    : db.devices.filter((d) => d.id !== vehicle.deviceId && ['in_stock', 'installed'].includes(d.status)).map((d) => {
      const on = db.vehicles.find((v) => v.id === d.vehicleId)
      return { value: d.id, label: `${d.serial} · ${d.label}${on ? ` — in ${on.plate}${on.status === 'on_trip' ? ' (on a trip)' : ''}` : ' — in stock'}`, disabled: on?.status === 'on_trip' }
    }), [db, device, vehicle, fromDevice])

  const dev = fromDevice ? device : db.devices.find((d) => d.id === pick)
  const truck = fromDevice ? db.vehicles.find((v) => v.id === pick) : vehicle
  const fromTruck = dev && db.vehicles.find((v) => v.id === dev.vehicleId && v.id !== truck?.id)
  const replaced = truck?.device && truck.device.id !== dev?.id ? truck.device : null
  const busy = (fromDevice && db.vehicles.find((v) => v.id === device.vehicleId)?.status === 'on_trip') || (!fromDevice && vehicle.status === 'on_trip')

  const save = () => {
    actions.assignDevice(dev.id, truck.id, note.trim())
    toast(`${dev.serial} installed in ${truck.plate}`, `Drivers now scan ${dev.qr.code} to start trips with this truck.`)
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} icon={Cpu} width={560}
      title={fromDevice ? (device.vehicleId ? `Move ${device.serial} to another truck` : `Install ${device.serial} in a truck`) : (vehicle.device ? `Replace the black box in ${vehicle.plate}` : `Install a black box in ${vehicle.plate}`)}
      description="The trip QR code is printed on the black box, so it moves with the box."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!pick || busy} onClick={save}>{fromDevice ? 'Install in truck' : 'Install black box'}</Button></>}>
      {busy ? <Callout tone="warning" title="Truck is on a trip.">A black box cannot be removed or swapped while a trip is running. End the trip first.</Callout> : (
        <div className="col" style={{ gap: 14 }}>
          <Field label={fromDevice ? 'Truck' : 'Black box'} required hint={fromDevice ? 'Trucks on a trip cannot be changed.' : 'Boxes from stock, or moved from another truck.'}>
            <select className="select" data-autofocus value={pick} onChange={(e) => setPick(e.target.value)} aria-label={fromDevice ? 'Truck' : 'Black box'}>
              <option value="">{fromDevice ? 'Choose a truck…' : 'Choose a black box…'}</option>
              {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
            </select>
          </Field>
          {dev && truck && (
            <div className="col" style={{ gap: 8 }}>
              <div className="label">What will happen</div>
              <div className="row" style={{ gap: 8, fontSize: 13 }}><Cpu size={16} /> <span className="mono">{dev.serial}</span> <ArrowRight size={14} /> <Truck size={16} /> <b>{truck.plate}</b></div>
              {fromTruck && <div className="muted" style={{ fontSize: 13 }}>• {fromTruck.plate} will be left without a black box, and drivers cannot start trips with it until one is installed.</div>}
              {replaced && <div className="muted" style={{ fontSize: 13 }}>• {replaced.serial}, now in {truck.plate}, goes back to stock.</div>}
              <div className="muted" style={{ fontSize: 13 }}>• Drivers will scan <span className="mono">{dev.qr.code}</span> to start trips with {truck.plate}.</div>
              {!dev.canbus && truck.diag && <div className="muted" style={{ fontSize: 13 }}>• {dev.label} cannot read engine data, so diagnostics for {truck.plate} will stop.</div>}
            </div>
          )}
          <Field label="Note" hint="Optional, e.g. the work order or installer."><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Work order WO-1182, Eng. Samy" /></Field>
        </div>
      )}
    </Modal>
  )
}

export function RemoveModal({ open, onClose, device }) {
  const { db, actions } = useFleet()
  const toast = useToast()
  const [to, setTo] = useState('in_stock')
  const [note, setNote] = useState('')
  useEffect(() => { if (open) { setTo('in_stock'); setNote('') } }, [open])
  const v = db.vehicles.find((x) => x.id === device.vehicleId)
  const busy = v?.status === 'on_trip'
  return (
    <Modal open={open} onClose={onClose} icon={Warning} tone="critical" title={`Remove ${device.serial} from ${v?.plate}?`}
      description={`${v?.plate} will have no black box. Drivers cannot start trips with it, and tracking and audio stop until another box is installed.`}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="danger" disabled={busy || note.trim().length < 3} onClick={() => { actions.removeDevice(device.id, to, note.trim()); toast(`${device.serial} removed`, `${v.plate} has no black box now.`, 'info'); onClose() }}>Remove black box</Button></>}>
      {busy ? <Callout tone="warning" title="Truck is on a trip.">End the trip before removing the black box.</Callout> : (
        <div className="col" style={{ gap: 14 }}>
          <Field label="After removal"><Seg value={to} onChange={setTo} options={[{ value: 'in_stock', label: 'Return to stock' }, { value: 'faulty', label: 'Mark as faulty' }]} /></Field>
          <Field label="Reason" required hint="At least 3 characters."><input className="input" data-autofocus value={note} onChange={(e) => setNote(e.target.value)} placeholder={to === 'faulty' ? 'e.g. GPS antenna fault' : 'e.g. Truck sold'} /></Field>
        </div>
      )}
    </Modal>
  )
}

// ---------- QR code on the black box ----------
export function QrPanel({ device, compact }) {
  const { db, actions } = useFleet()
  const toast = useToast()
  const [modal, setModal] = useState(null) // 'toggle' | 'reissue'
  const v = db.vehicles.find((x) => x.id === device.vehicleId)
  const active = device.qr.status === 'active'
  return (
    <>
      <div className="col" style={{ alignItems: 'center', gap: 10 }}>
        <QrArt code={device.qr.code} size={compact ? 120 : 168} />
        <span className="mono">{device.qr.code}</span>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          {active ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated – scans are refused</Badge>}
          <span className="subtle" style={{ fontSize: 12 }}>Issued {fmtDate(device.qr.issued)}</span>
        </div>
        <p className="subtle" style={{ fontSize: 12, textAlign: 'center', margin: 0 }}>
          Printed on the black box. {v ? <>Scanning it starts a trip with <b>{v.plate}</b>.</> : 'This box is not in a truck, so scans are refused.'} The phone location is also checked, because a photo of the code is not proof of presence.
        </p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <Button size="sm" icon={DownloadSimple} onClick={() => toast('Label ready', `QR label for ${device.serial} generated.`, 'info')}>Print label</Button>
          <Button size="sm" icon={ArrowsClockwise} onClick={() => setModal('reissue')}>Issue new code</Button>
          <Button size="sm" variant={active ? 'danger-soft' : 'secondary'} onClick={() => setModal('toggle')}>{active ? 'Deactivate' : 'Reactivate'}</Button>
        </div>
      </div>
      <Modal open={modal === 'toggle'} onClose={() => setModal(null)} icon={QrCode} tone={active ? 'critical' : 'info'}
        title={active ? `Deactivate the QR code on ${device.serial}?` : `Reactivate the QR code on ${device.serial}?`}
        description={active ? `Drivers will not be able to start trips${v ? ` with ${v.plate}` : ''} until the code is reactivated or replaced. Active trips are not affected.` : `Drivers will be able to start trips${v ? ` with ${v.plate}` : ''} again.`}
        footer={<><Button onClick={() => setModal(null)}>Cancel</Button><Button variant={active ? 'danger' : 'primary'} onClick={() => { actions.setQrStatus(device.id, active ? 'deactivated' : 'active'); setModal(null); toast('QR code updated', 'The change is recorded in the audit log.') }}>{active ? 'Deactivate QR code' : 'Reactivate'}</Button></>} />
      <Modal open={modal === 'reissue'} onClose={() => setModal(null)} icon={ArrowsClockwise} tone="warning" title={`Issue a new QR code for ${device.serial}?`}
        description={`The current code ${device.qr.code} stops working immediately. Print the new label and stick it on the box, otherwise drivers cannot start trips.`}
        footer={<><Button onClick={() => setModal(null)}>Cancel</Button><Button variant="primary" onClick={() => { actions.reissueQr(device.id); setModal(null); toast('New QR code issued', 'Print the new label for the black box.') }}>Issue new code</Button></>} />
    </>
  )
}

// ---------- Configuration ----------
function Row({ title, desc, children, unsupported }) {
  return (
    <div className="set-row">
      <div className="col" style={{ gap: 2, maxWidth: 520 }}><b style={{ fontWeight: 600 }}>{title}</b>{desc && <span className="muted" style={{ fontSize: 12.5 }}>{desc}</span>}</div>
      <div className="row">{unsupported ? <Unsupported text={unsupported} /> : children}</div>
    </div>
  )
}
const num = (o) => o.map((x) => ({ value: String(x[0]), label: x[1] }))

export function ConfigForm({ device }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [c, setC] = useState(device.config)
  useEffect(() => { setC(device.config) }, [device.id, device.config])
  const dirty = JSON.stringify(c) !== JSON.stringify(device.config)
  const set = (k, n) => (val) => setC((x) => ({ ...x, [k]: n ? +val : val }))
  const d = device
  const send = () => {
    actions.saveDeviceConfig(d.id, c)
    toast('Configuration sent', d.online ? `${d.serial} will confirm in a few seconds.` : `${d.serial} is offline. It applies the change when it reconnects.`, 'info')
  }
  return (
    <div className="col" style={{ gap: 16 }}>
      <Callout tone={d.configState.status === 'pending' ? 'warning' : 'info'} title={`Configuration v${d.configState.version}:`}>
        <Status map={CONFIG_STATE} value={d.configState.status} /> · sent {fmtDateTime(d.configState.at)}.
        {d.configState.status === 'pending' ? ' The device has not confirmed it yet. It keeps its previous settings until then.' : ' The device is running these settings.'}
      </Callout>
      <Card title="Audio recording" sub={`What ${d.label} records inside the cab`}>
        <Row title="Recording mode" desc="Continuous recording keeps 30-minute segments. Event mode records only around safety events and the SOS button.">
          <Seg value={c.audioMode} onChange={set('audioMode')} options={[...(d.audio === 'continuous' ? [{ value: 'continuous', label: 'Continuous' }] : []), { value: 'event', label: 'Events only' }, { value: 'off', label: 'Off' }]} />
        </Row>
        <Row title="Segment length" desc="Length of each continuous audio file." unsupported={d.audio !== 'continuous' && 'Continuous recording not supported'}>
          <Select value={String(c.segmentMin)} onChange={set('segmentMin', 1)} label="Segment length" width={130} options={num([[10, '10 min'], [15, '15 min'], [30, '30 min']])} disabled={c.audioMode !== 'continuous'} />
        </Row>
        <Row title="Event clip" desc="Audio kept before and after a harsh event, collision or SOS.">
          <Select value={String(c.preEventS)} onChange={set('preEventS', 1)} label="Before event" width={120} options={num([[15, '15 s before'], [30, '30 s before'], [60, '60 s before']])} disabled={c.audioMode === 'off'} />
          <Select value={String(c.postEventS)} onChange={set('postEventS', 1)} label="After event" width={120} options={num([[30, '30 s after'], [60, '60 s after'], [120, '2 min after']])} disabled={c.audioMode === 'off'} />
        </Row>
        <Row title="Live listening" desc="Allow authorized admins to listen to the cab in real time. Every session is logged." unsupported={!d.remoteAudio && 'Live audio not supported'}>
          <Toggle checked={c.liveListening} onChange={set('liveListening')} label="Live listening" />
        </Row>
        <Row title="Microphone sensitivity"><Seg value={c.micGain} onChange={set('micGain')} options={[{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }]} /></Row>
      </Card>
      <Card title="Tracking">
        <Row title="GPS reporting interval" desc="Shorter intervals give smoother live tracking and use more mobile data.">
          <Select value={String(c.gpsIntervalS)} onChange={set('gpsIntervalS', 1)} label="GPS interval" width={130} options={num([[5, 'Every 5 s'], [10, 'Every 10 s'], [30, 'Every 30 s'], [60, 'Every 60 s']])} />
        </Row>
        <Row title="Sleep after engine off" desc="The box keeps reporting its position every hour while asleep.">
          <Select value={String(c.sleepAfterMin)} onChange={set('sleepAfterMin', 1)} label="Sleep after" width={130} options={num([[10, '10 min'], [30, '30 min'], [60, '1 hour']])} />
        </Row>
      </Card>
      <Card title="Driving event thresholds" sub="When the box records a driving event and raises an alert">
        <Row title="Overspeeding" desc="Speed that counts as overspeeding for this truck.">
          <Select value={String(c.overspeedKmh)} onChange={set('overspeedKmh', 1)} label="Overspeed" width={120} options={num([[70, '70 km/h'], [80, '80 km/h'], [90, '90 km/h'], [100, '100 km/h']])} />
        </Row>
        <Row title="Harsh braking"><Select value={String(c.harshBrakeG)} onChange={set('harshBrakeG', 1)} label="Harsh braking" width={120} options={num([[0.35, '0.35 g'], [0.45, '0.45 g'], [0.55, '0.55 g']])} /></Row>
        <Row title="Rapid acceleration"><Select value={String(c.harshAccelG)} onChange={set('harshAccelG', 1)} label="Rapid acceleration" width={120} options={num([[0.3, '0.30 g'], [0.35, '0.35 g'], [0.45, '0.45 g']])} /></Row>
        <Row title="Sharp turn"><Select value={String(c.sharpTurnG)} onChange={set('sharpTurnG', 1)} label="Sharp turn" width={120} options={num([[0.35, '0.35 g'], [0.4, '0.40 g'], [0.5, '0.50 g']])} /></Row>
        <Row title="Idle alert" desc="Engine running without moving."><Select value={String(c.idleAlertMin)} onChange={set('idleAlertMin', 1)} label="Idle alert" width={120} options={num([[5, '5 min'], [10, '10 min'], [20, '20 min']])} /></Row>
        <Row title="Collision detection" unsupported={!d.collision && 'No collision sensor'}>
          <Select value={String(c.collisionG)} onChange={set('collisionG', 1)} label="Collision" width={120} options={num([[2, '2.0 g'], [2.5, '2.5 g'], [3, '3.0 g']])} />
        </Row>
      </Card>
      <Card title="Sensors and data">
        <Row title="Engine data (CAN bus)" desc="Read engine status, fault codes, fuel and temperature." unsupported={!d.canbus && 'Not connected to CAN bus'}><Toggle checked={c.canbus} onChange={set('canbus')} label="Engine data" /></Row>
        <Row title="Tamper alerts" desc="Alert when the casing opens or main power is cut."><Toggle checked={c.tamperAlerts} onChange={set('tamperAlerts')} label="Tamper alerts" /></Row>
        <Row title="Upload recordings" desc="Depot Wi-Fi only saves mobile data, but recordings arrive later.">
          <Seg value={c.uploadOver} onChange={set('uploadOver')} options={[{ value: 'cellular', label: 'Mobile data' }, { value: 'wifi', label: 'Depot Wi-Fi only' }]} />
        </Row>
      </Card>
      <div className="card row between wrap" style={{ padding: '12px 16px', position: 'sticky', bottom: 12, zIndex: 2 }}>
        <span className="muted" style={{ fontSize: 13 }}>{dirty ? 'You have unsent changes.' : 'No changes.'} {!d.online && d.status === 'installed' && 'The box is offline, so changes wait until it reconnects.'}</span>
        <div className="row"><Button icon={ArrowCounterClockwise} disabled={!dirty} onClick={() => setC(device.config)}>Discard</Button><Button variant="primary" icon={PaperPlaneTilt} disabled={!dirty} onClick={send}>Send to device</Button></div>
      </div>
    </div>
  )
}

export { DEVICE_STATUS }
