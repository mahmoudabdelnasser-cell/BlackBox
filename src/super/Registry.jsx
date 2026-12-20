import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Truck, FunnelSimple, X, CaretLeft, Cpu, QrCode, PencilSimple, ArrowsLeftRight, SignOut, Faders, Info, Warning } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Badge, Status, Modal, Field, KPI, Empty, Callout, KV, Seg, useToast, Dot } from '../ds/index.jsx'
import { VEHICLE_STATUS, CONFIG_STATE, fmtDate, num } from '../data/format.js'
import { CapList } from '../admin/shared.jsx'
import { DeviceCell, Connection, AssignModal, RemoveModal, QrPanel } from '../admin/devices.jsx'

const TYPES = ['Tractor unit', 'Tanker', 'Flatbed', 'Refrigerated', 'Box truck', 'Tipper']
const SETUP = { available: 'Available', out_of_service: 'Out of service', inactive: 'Inactive' }

export function Registry() {
  const { db, actions } = useFleet()
  const nav = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [box, setBox] = useState('all')
  const [adding, setAdding] = useState(false)
  const rows = useMemo(() => db.vehicles.filter((v) =>
    (type === 'all' || v.type === type) && (box === 'all' || (box === 'none' ? !v.device : box === 'with' ? !!v.device : v.device?.configState.status === 'pending')) &&
    `${v.plate} ${v.vin} ${v.make} ${v.model} ${v.device?.serial || ''}`.toLowerCase().includes(q.toLowerCase())), [db.vehicles, type, box, q])
  const filtered = type !== 'all' || box !== 'all' || q
  const expiring = db.vehicles.filter((v) => v.registrationExpiry - Date.now() < 60 * 86400000)
  return (
    <>
      <PageHeader title="Vehicle registry" sub="Register trucks, keep their records and install black boxes. Operators see these trucks in tracking."
        actions={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add vehicle</Button>} />
      <div className="kpis">
        <KPI label="Registered trucks" value={db.vehicles.length} icon={Truck} tone="info" sub={`${db.vehicles.filter((v) => v.status === 'inactive').length} inactive`} onClick={() => setBox('all')} />
        <KPI label="Without a black box" value={db.vehicles.filter((v) => !v.device).length} icon={Cpu} tone="serious" sub="Cannot start trips" onClick={() => setBox('none')} />
        <KPI label="Config waiting" value={db.vehicles.filter((v) => v.device?.configState.status === 'pending').length} icon={Faders} tone="warning" sub="Box has not confirmed" onClick={() => setBox('pending')} />
        <KPI label="Registration expiring" value={expiring.length} icon={Warning} tone="critical" sub="Within 60 days" />
      </div>
      <Card pad={false}>
        <DataTable rows={rows} onRowClick={(v) => nav(`/config/vehicles/${v.id}`)} pageSize={14} initialSort={{ key: 'plate', dir: 'asc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search plate, VIN, model, serial" width={280} />
              <FunnelSimple size={16} className="subtle" />
              <Select value={type} onChange={setType} label="Vehicle type" width={150} options={[{ value: 'all', label: 'All types' }, ...TYPES]} />
              <Select value={box} onChange={setBox} label="Black box" width={170} options={[{ value: 'all', label: 'Any black box state' }, { value: 'with', label: 'Has a black box' }, { value: 'none', label: 'No black box' }, { value: 'pending', label: 'Config waiting' }]} />
              {filtered && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setType('all'); setBox('all') }}>Clear</Button>}
              <span className="grow" /><span className="subtle tnum">{rows.length} trucks</span>
            </div>
          }
          columns={[
            { key: 'plate', header: 'Plate', sort: (v) => v.plate, render: (v) => <span className="cell-person"><span className="avatar sq" style={{ width: 30, height: 30 }}><Truck size={15} /></span><span className="cell-stack"><Link to={`/config/vehicles/${v.id}`} onClick={(e) => e.stopPropagation()} className="cell-main" style={{ color: 'inherit' }}>{v.plate}</Link><span className="cell-sub mono">{v.id}</span></span></span> },
            { key: 'model', header: 'Make and model', sort: (v) => v.make, render: (v) => <div className="cell-stack"><span>{v.make} {v.model}</span><span className="cell-sub">{v.type} · {v.year}</span></div> },
            { key: 'vin', header: 'VIN', render: (v) => <span className="mono" style={{ fontSize: 12 }}>{v.vin}</span> },
            { key: 'reg', header: 'Registration expiry', sort: (v) => v.registrationExpiry, render: (v) => <span className={v.registrationExpiry - Date.now() < 60 * 86400000 ? '' : 'muted'} style={v.registrationExpiry - Date.now() < 60 * 86400000 ? { color: 'var(--critical-ink)', fontWeight: 600 } : undefined}>{fmtDate(v.registrationExpiry)}</span> },
            { key: 'box', header: 'Black box', sort: (v) => v.device?.serial || 'zz', render: (v) => v.device ? <DeviceCell d={v.device} /> : <Badge tone="warning">No black box</Badge> },
            { key: 'cfg', header: 'Box config', render: (v) => v.device ? <Status map={CONFIG_STATE} value={v.device.configState.status} /> : <span className="subtle">—</span> },
            { key: 'status', header: 'Operational status', sort: (v) => v.status, render: (v) => <Status map={VEHICLE_STATUS} value={v.status} /> },
          ]}
          empty={<Empty icon={Truck} title="No trucks match" />} />
      </Card>
      <AddVehicle open={adding} onClose={() => setAdding(false)} boxes={db.devices.filter((d) => d.status === 'in_stock')}
        onSave={(d, b) => { const id = actions.addVehicle(d, b); setAdding(false); toast('Vehicle added', b ? `${d.plate} has black box ${b}. Operators can track it now.` : `${d.plate} has no black box yet.`); nav(`/config/vehicles/${id}`) }} />
    </>
  )
}

export function VehicleSetup() {
  const { id } = useParams()
  const { db, actions } = useFleet()
  const toast = useToast()
  const [modal, setModal] = useState(null)
  const [next, setNext] = useState(null)
  const [reason, setReason] = useState('')
  const v = db.vehicles.find((x) => x.id === id)
  if (!v) return <Empty icon={Truck} title="Vehicle not found" action={<Link to="/config/vehicles">Back to registry</Link>} />
  const d = v.device
  const onTrip = v.status === 'on_trip'
  return (
    <>
      <div className="crumbs"><Link to="/config/vehicles"><CaretLeft size={12} /> Vehicle registry</Link> / <span>{v.plate}</span></div>
      <PageHeader title={v.plate} sub={`${v.make} ${v.model} · ${v.type} · ${v.year} · ${v.id}`} actions={<Button icon={PencilSimple} onClick={() => setModal('edit')}>Edit details</Button>} />
      <div className="g-side">
        <div className="col" style={{ gap: 16 }}>
          <Card title="Vehicle record" icon={Info}>
            <div className="g-2" style={{ gap: 24 }}>
              <KV items={[['Plate number', <b>{v.plate}</b>], ['Manufacturer', v.make], ['Model', v.model], ['Vehicle type', v.type], ['Model year', v.year], ['Payload', `${v.payloadT} t`]]} />
              <KV items={[['VIN', <span className="mono">{v.vin}</span>], ['Registration no.', <span className="mono">{v.registrationNo}</span>], ['Registration expiry', fmtDate(v.registrationExpiry)], ['Color', v.color], ['Odometer', `${num(v.odometer)} km`]]} />
            </div>
          </Card>
          <Card title="Operational status" sub="Decides whether drivers can start trips with this truck">
            {onTrip ? <Callout tone="info" title="On a trip now.">The status can be changed after the trip ends.</Callout> : (
              <div className="row between wrap" style={{ gap: 12 }}>
                <Seg value={v.status} onChange={(s) => { if (s !== v.status) { setNext(s); setReason('') } }} options={Object.entries(SETUP).map(([value, label]) => ({ value, label }))} />
                <span className="subtle" style={{ fontSize: 12.5 }}>{v.status === 'available' ? 'Drivers can start trips.' : v.status === 'out_of_service' ? 'Drivers see “This truck is not available”.' : 'Hidden from daily work. Trips cannot start.'}</span>
              </div>
            )}
          </Card>
          <Card title="Installed black box" icon={Cpu} actions={d && <Link to={`/config/devices/${d.id}`} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Open black box</Link>}>
            {d ? (
              <>
                <div className="g-2" style={{ gap: 24 }}>
                  <KV items={[['Serial number', <Link to={`/config/devices/${d.id}`} className="mono">{d.serial}</Link>], ['Model', d.label], ['Connection', <Connection d={d} />]]} />
                  <KV items={[['Installed', fmtDate(d.installedAt)], ['Configuration', <span><Status map={CONFIG_STATE} value={d.configState.status} /> <Link to={`/config/devices/${d.id}?tab=config`} style={{ fontSize: 12 }}>Edit</Link></span>], ['Firmware', d.firmware]]} />
                </div>
                <div className="divider" style={{ margin: '14px 0' }} />
                <div className="row wrap"><Button icon={ArrowsLeftRight} onClick={() => setModal('assign')}>Replace black box</Button><Button variant="danger-soft" icon={SignOut} onClick={() => setModal('remove')}>Remove from truck</Button></div>
              </>
            ) : <Empty icon={Cpu} title="No black box installed" action={<Button variant="primary" icon={Cpu} onClick={() => setModal('assign')}>Install black box</Button>}>Without a box there is no tracking, no audio and no trip QR code.</Empty>}
          </Card>
          {d && <Card title="Capabilities" sub="From the installed black box model"><CapList d={d} /></Card>}
        </div>
        <Card title="Trip QR code" icon={QrCode} sub={d ? `Printed on ${d.serial}` : undefined}>
          {d ? <QrPanel device={d} compact /> : <Empty icon={QrCode} title="No QR code">The QR code comes with the black box.</Empty>}
        </Card>
      </div>
      <AssignModal open={modal === 'assign'} onClose={() => setModal(null)} vehicle={v} />
      {d && <RemoveModal open={modal === 'remove'} onClose={() => setModal(null)} device={d} />}
      <EditVehicle open={modal === 'edit'} onClose={() => setModal(null)} v={v} />
      <Modal open={!!next} onClose={() => setNext(null)} icon={Truck} tone={next === 'available' ? 'info' : 'warning'} title={`Set ${v.plate} to ${SETUP[next] || ''}?`}
        description={next === 'available' ? 'Drivers will be able to start trips with this truck again.' : 'Drivers will not be able to start trips with this truck. Operators still see it in tracking.'}
        footer={<><Button onClick={() => setNext(null)}>Cancel</Button><Button variant="primary" disabled={next !== 'available' && reason.trim().length < 3} onClick={() => { actions.setVehicleStatus(v.id, next, reason.trim()); toast('Status updated', `${v.plate} is now ${SETUP[next].toLowerCase()}.`); setNext(null) }}>Confirm</Button></>}>
        {next !== 'available' && <Field label="Reason" required hint="Shown in the audit log."><input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Fuel system repair at Abu Rawash" /></Field>}
      </Modal>
    </>
  )
}

function EditVehicle({ open, onClose, v }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [f, setF] = useState(null)
  const cur = f || { model: v.model, color: v.color, registrationNo: v.registrationNo, payloadT: v.payloadT, regExp: new Date(v.registrationExpiry).toISOString().slice(0, 10) }
  const set = (k) => (e) => setF({ ...cur, [k]: e.target.value })
  const close = () => { setF(null); onClose() }
  return (
    <Modal open={open} onClose={close} icon={PencilSimple} title={`Edit ${v.plate}`} width={540}
      footer={<><Button onClick={close}>Cancel</Button><Button variant="primary" disabled={!f} onClick={() => { actions.patchVehicle(v.id, { model: cur.model, color: cur.color, registrationNo: cur.registrationNo, payloadT: +cur.payloadT, registrationExpiry: new Date(cur.regExp).getTime() }); toast('Vehicle updated', v.plate); close() }}>Save changes</Button></>}>
      <div className="g-2" style={{ gap: 12 }}>
        <Field label="Model"><input className="input" data-autofocus value={cur.model} onChange={set('model')} /></Field>
        <Field label="Color"><input className="input" value={cur.color} onChange={set('color')} /></Field>
        <Field label="Registration no."><input className="input mono" value={cur.registrationNo} onChange={set('registrationNo')} /></Field>
        <Field label="Registration expiry"><input className="input" type="date" value={cur.regExp} onChange={set('regExp')} /></Field>
        <Field label="Payload (t)"><input className="input" type="number" value={cur.payloadT} onChange={set('payloadT')} /></Field>
      </div>
    </Modal>
  )
}

function AddVehicle({ open, onClose, onSave, boxes }) {
  const [f, setF] = useState({ plate: '', make: 'Mercedes-Benz', model: '', type: 'Tractor unit', year: 2024, serial: '' })
  const [touched, setTouched] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e })
  const errs = { plate: !/^[A-Z]{3} \d{4}$/.test(f.plate.trim().toUpperCase()) && 'Use 3 letters, a space, then 4 digits (e.g. QSN 4821)', model: !f.model.trim() && 'Enter the model' }
  const ok = !Object.values(errs).some(Boolean)
  const submit = () => {
    setTouched(true)
    if (!ok) return
    onSave({ plate: f.plate.trim().toUpperCase(), make: f.make, model: f.model, type: f.type, year: +f.year }, f.serial || null)
    setF({ plate: '', make: 'Mercedes-Benz', model: '', type: 'Tractor unit', year: 2024, serial: '' }); setTouched(false)
  }
  return (
    <Modal open={open} onClose={onClose} icon={Truck} title="Add vehicle" description="Register a truck and install a black box from stock. The trip QR code is on the black box." width={560}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Add vehicle</Button></>}>
      <div className="g-2" style={{ gap: 12 }}>
        <Field label="Plate number" required error={touched && errs.plate}><input className={`input ${touched && errs.plate ? 'err' : ''}`} data-autofocus value={f.plate} onChange={set('plate')} placeholder="QSN 4821" /></Field>
        <Field label="Vehicle type" required><select className="select" value={f.type} onChange={set('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Manufacturer" required><select className="select" value={f.make} onChange={set('make')}>{['Mercedes-Benz', 'Volvo', 'MAN', 'Scania', 'DAF', 'Iveco'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Model" required error={touched && errs.model}><input className={`input ${touched && errs.model ? 'err' : ''}`} value={f.model} onChange={set('model')} placeholder="Actros 3344" /></Field>
        <Field label="Year"><input className="input" type="number" value={f.year} onChange={set('year')} /></Field>
        <Field label="Black box" hint="Boxes in stock. You can also install one later."><select className="select mono" value={f.serial} onChange={set('serial')}><option value="">Install later</option>{boxes.map((b) => <option key={b.id} value={b.id}>{b.serial} · {b.label}</option>)}</select></Field>
      </div>
      <div className="callout tone-info"><Dot tone="info" /> Drivers can start trips once a black box is installed and has reported at least once.</div>
    </Modal>
  )
}

