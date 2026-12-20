import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, DownloadSimple, QrCode, Truck, FunnelSimple, X } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Badge, Status, Modal, Field, useToast, Empty, Dot } from '../../ds/index.jsx'
import { VEHICLE_STATUS, MOTION, ago } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleCell, DriverCell } from '../shared.jsx'
import { CITIES } from '../../data/geo.js'
import { ROUTES } from '../../data/seed.js'

const TYPES = ['Tractor unit', 'Tanker', 'Flatbed', 'Refrigerated', 'Box truck', 'Tipper']

export default function Vehicles() {
  const { db, actions } = useFleet()
  const vehicles = useLiveVehicles()
  const { D } = useLookups()
  const nav = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [status, setStatus] = useState('all')
  const [device, setDevice] = useState('all')
  const [adding, setAdding] = useState(false)

  const rows = useMemo(() => vehicles.filter((v) =>
    (type === 'all' || v.type === type) && (status === 'all' || v.status === status) &&
    (device === 'all' || (device === 'online' ? v.device.online : !v.device.online)) &&
    `${v.plate} ${v.make} ${v.model} ${v.device.serial} ${D[v.driverId]?.name || ''}`.toLowerCase().includes(q.toLowerCase())), [vehicles, type, status, device, q, D])

  const filtered = type !== 'all' || status !== 'all' || device !== 'all' || q

  const cols = [
    { key: 'plate', header: 'Vehicle / plate', sort: (v) => v.plate, render: (v) => <VehicleCell v={v} sub={v.id} /> },
    { key: 'model', header: 'Model', sort: (v) => v.model, render: (v) => <div className="cell-stack"><span>{v.make} {v.model}</span><span className="cell-sub">{v.year}</span></div> },
    { key: 'type', header: 'Type', sort: (v) => v.type, render: (v) => v.type },
    { key: 'box', header: 'Black box', sort: (v) => v.device.serial, render: (v) => <div className="cell-stack"><span className="mono">{v.device.serial}</span><span className="cell-sub">{v.device.model}</span></div> },
    { key: 'driver', header: 'Current driver', sort: (v) => D[v.driverId]?.name, render: (v) => v.driverId ? <DriverCell d={D[v.driverId]} sub="On trip" /> : <span className="subtle">—</span> },
    { key: 'loc', header: 'Current location', render: (v) => v.tripId ? <div className="cell-stack"><span>{v.live.motion === 'idle' ? 'Idle on route' : `${v.live.speed} km/h`}</span><span className="cell-sub">{Math.round(v.live.progress * 100)}% to {CITIES[ROUTES[v.live.trip.routeKey].to].name}</span></div> : <span className="cell-sub" style={{ whiteSpace: 'normal', maxWidth: 200, display: 'inline-block' }}>{v.parkedAt?.label}</span> },
    { key: 'status', header: 'Vehicle status', sort: (v) => v.status, render: (v) => <Status map={VEHICLE_STATUS} value={v.status} /> },
    { key: 'device', header: 'Device', sort: (v) => v.device.online, render: (v) => v.device.online ? <Badge tone="good">Online</Badge> : <Badge tone="critical">Offline</Badge> },
    { key: 'last', header: 'Last activity', sort: (v) => -v.device.lastComm, render: (v) => <span className="tnum muted">{ago(v.device.lastComm)}</span> },
  ]

  return (
    <>
      <PageHeader title="Vehicles" sub={`${db.vehicles.length} trucks registered · ${db.vehicles.filter((v) => v.status === 'on_trip').length} on a trip now`}
        actions={<><Button icon={DownloadSimple} onClick={() => toast('Export started', 'vehicles.csv will download when ready.', 'info')}>Export</Button><Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add vehicle</Button></>} />
      <Card pad={false}>
        <DataTable rows={rows} columns={cols} onRowClick={(v) => nav(`/admin/vehicles/${v.id}`)} selectable pageSize={10}
          initialSort={{ key: 'plate', dir: 'asc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search plate, model, serial, driver" width={300} />
              <FunnelSimple size={16} className="subtle" />
              <Select value={type} onChange={setType} label="Vehicle type" width={150} options={[{ value: 'all', label: 'All types' }, ...TYPES]} />
              <Select value={status} onChange={setStatus} label="Vehicle status" width={160} options={[{ value: 'all', label: 'All statuses' }, ...Object.entries(VEHICLE_STATUS).map(([k, s]) => ({ value: k, label: s.label }))]} />
              <Select value={device} onChange={setDevice} label="Device status" width={150} options={[{ value: 'all', label: 'Any device state' }, { value: 'online', label: 'Device online' }, { value: 'offline', label: 'Device offline' }]} />
              {filtered && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setType('all'); setStatus('all'); setDevice('all') }}>Clear</Button>}
              <span className="grow" />
              <span className="subtle tnum">{rows.length} vehicles</span>
            </div>
          }
          bulkActions={(ids, clear) => <>
            <Button size="sm" icon={DownloadSimple} onClick={() => { toast(`${ids.length} vehicles exported`, null, 'info'); clear() }}>Export</Button>
            <Button size="sm" icon={QrCode} onClick={() => { toast(`QR labels for ${ids.length} vehicles`, 'Print-ready PDF generated.', 'info'); clear() }}>Print QR labels</Button>
          </>}
          empty={<Empty icon={Truck} title="No vehicles match these filters" action={<Button onClick={() => { setQ(''); setType('all'); setStatus('all'); setDevice('all') }}>Clear filters</Button>} />}
        />
      </Card>
      <AddVehicle open={adding} onClose={() => setAdding(false)} onSave={(d) => { actions.addVehicle(d); setAdding(false); toast('Vehicle added', `${d.plate} is ready. Print its QR code from the vehicle profile.`) }} />
    </>
  )
}

function AddVehicle({ open, onClose, onSave }) {
  const [f, setF] = useState({ plate: '', make: 'Mercedes-Benz', model: '', type: 'Tractor unit', year: 2024, serial: '' })
  const [touched, setTouched] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e })
  const errs = { plate: !/^[A-Z]{3} \d{4}$/.test(f.plate.trim().toUpperCase()) && 'Use 3 letters, a space, then 4 digits (e.g. QSN 4821)', model: !f.model.trim() && 'Enter the model', serial: !/^BBX-\d{3}-\d{5}$/.test(f.serial.trim().toUpperCase()) && 'Use the serial printed on the device, e.g. BBX-700-24999' }
  const ok = !Object.values(errs).some(Boolean)
  const submit = () => {
    setTouched(true)
    if (!ok) return
    onSave({ plate: f.plate.trim().toUpperCase(), make: f.make, model: f.model, type: f.type, year: +f.year, device: { serial: f.serial.toUpperCase(), model: 'BX-700', label: 'BX-700 Pro', audio: 'continuous', remoteAudio: true, canbus: true, fuel: true, temp: true, collision: true, backupBattery: true, firmware: '4.2.1', online: true, lastComm: Date.now(), installedAt: Date.now(), installedBy: 'In-house – Workshop A', power: 'main', mainVoltage: 26.1, backupBattery: 100, signal: 'strong', gpsFix: true, tamper: null } })
    setF({ plate: '', make: 'Mercedes-Benz', model: '', type: 'Tractor unit', year: 2024, serial: '' }); setTouched(false)
  }
  return (
    <Modal open={open} onClose={onClose} icon={Truck} title="Add vehicle" description="Register a truck and link its black box. A unique QR code is generated for the cab." width={560}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Add vehicle</Button></>}>
      <div className="g-2" style={{ gap: 12 }}>
        <Field label="Plate number" required error={touched && errs.plate}><input className={`input ${touched && errs.plate ? 'err' : ''}`} data-autofocus value={f.plate} onChange={set('plate')} placeholder="QSN 4821" /></Field>
        <Field label="Vehicle type" required><select className="select" value={f.type} onChange={set('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Manufacturer" required><select className="select" value={f.make} onChange={set('make')}>{['Mercedes-Benz', 'Volvo', 'MAN', 'Scania', 'DAF', 'Iveco'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Model" required error={touched && errs.model}><input className={`input ${touched && errs.model ? 'err' : ''}`} value={f.model} onChange={set('model')} placeholder="Actros 3344" /></Field>
        <Field label="Year"><input className="input" type="number" value={f.year} onChange={set('year')} /></Field>
        <Field label="Black box serial" required error={touched && errs.serial} hint="Printed on the device label"><input className={`input mono ${touched && errs.serial ? 'err' : ''}`} value={f.serial} onChange={set('serial')} placeholder="BBX-700-24999" /></Field>
      </div>
      <div className="callout tone-info"><Dot tone="info" /> The device must report at least once before drivers can start trips with this truck.</div>
    </Modal>
  )
}

export { MOTION }
