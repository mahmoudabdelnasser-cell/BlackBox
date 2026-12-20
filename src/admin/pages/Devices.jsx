import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Cpu, WifiHigh, WifiSlash, Package, Warning, Gear, FunnelSimple, X } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { DEVICE_MODELS } from '../../data/seed.js'
import { PageHeader, Card, DataTable, Search, Select, Button, Badge, Status, Modal, Field, KPI, Empty, useToast } from '../../ds/index.jsx'
import { DEVICE_STATUS, CONFIG_STATE } from '../../data/format.js'
import { VehicleCell } from '../shared.jsx'
import { DeviceCell, Connection } from '../devices.jsx'

export default function Devices() {
  const { db } = useFleet()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [model, setModel] = useState('all')
  const [adding, setAdding] = useState(false)
  const V = useMemo(() => Object.fromEntries(db.vehicles.map((v) => [v.id, v])), [db.vehicles])
  const devs = db.devices

  const rows = useMemo(() => devs.filter((d) =>
    (status === 'all' || d.status === status || (status === 'offline' && d.status === 'installed' && !d.online) || (status === 'pending' && d.configState.status === 'pending')) &&
    (model === 'all' || d.model === model) &&
    `${d.serial} ${d.qr.code} ${V[d.vehicleId]?.plate || ''}`.toLowerCase().includes(q.toLowerCase())), [devs, status, model, q, V])
  const filtered = status !== 'all' || model !== 'all' || q
  const installed = devs.filter((d) => d.status === 'installed')
  const noBox = db.vehicles.filter((v) => !v.device)

  return (
    <>
      <PageHeader title="Black boxes" sub="Every device, its configuration and the truck it is installed in. The trip QR code is printed on each box."
        actions={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add black box</Button>} />
      <div className="kpis">
        <KPI label="Installed" value={installed.length} icon={Cpu} tone="info" sub={`${noBox.length ? `${noBox.length} truck${noBox.length > 1 ? 's' : ''} without a box` : 'Every truck has a box'}`} onClick={() => setStatus('installed')} />
        <KPI label="Online now" value={installed.filter((d) => d.online).length} icon={WifiHigh} tone="good" sub={`${installed.filter((d) => !d.online).length} installed boxes offline`} onClick={() => setStatus('offline')} />
        <KPI label="In stock" value={devs.filter((d) => d.status === 'in_stock').length} icon={Package} tone="neutral" sub={`${devs.filter((d) => d.status === 'faulty').length} faulty`} onClick={() => setStatus('in_stock')} />
        <KPI label="Waiting for config" value={devs.filter((d) => d.configState.status === 'pending').length} icon={Gear} tone="warning" sub="Sent, not yet confirmed" onClick={() => setStatus('pending')} />
      </div>
      <Card pad={false}>
        <DataTable rows={rows} onRowClick={(d) => nav(`/config/devices/${d.id}`)} pageSize={12} initialSort={{ key: 'serial', dir: 'asc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search serial, QR code or plate" width={280} />
              <FunnelSimple size={16} className="subtle" />
              <Select value={status} onChange={setStatus} label="Status" width={170} options={[{ value: 'all', label: 'All statuses' }, ...Object.entries(DEVICE_STATUS).map(([k, s]) => ({ value: k, label: s.label })), { value: 'offline', label: 'Installed, offline' }, { value: 'pending', label: 'Config waiting' }]} />
              <Select value={model} onChange={setModel} label="Model" width={140} options={[{ value: 'all', label: 'All models' }, ...Object.entries(DEVICE_MODELS).map(([k, m]) => ({ value: k, label: m.label }))]} />
              {filtered && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setStatus('all'); setModel('all') }}>Clear</Button>}
              <span className="grow" />
              <span className="subtle tnum">{rows.length} black boxes</span>
            </div>
          }
          columns={[
            { key: 'serial', header: 'Black box', sort: (d) => d.serial, render: (d) => <DeviceCell d={d} /> },
            { key: 'truck', header: 'Installed in', sort: (d) => V[d.vehicleId]?.plate || 'zz', render: (d) => d.vehicleId ? <VehicleCell v={V[d.vehicleId]} /> : <span className="subtle">—</span> },
            { key: 'status', header: 'Status', sort: (d) => d.status, render: (d) => <Status map={DEVICE_STATUS} value={d.status} /> },
            { key: 'conn', header: 'Connection', sort: (d) => (d.status === 'installed' ? (d.online ? 0 : 1) : 2), render: (d) => <Connection d={d} /> },
            { key: 'qr', header: 'Trip QR code', sort: (d) => d.qr.status, render: (d) => <div className="cell-stack"><span className="mono" style={{ fontSize: 12 }}>{d.qr.code}</span><span className="cell-sub">{d.qr.status === 'active' ? 'Active' : <span style={{ color: 'var(--critical)' }}>Deactivated</span>}</span></div> },
            { key: 'cfg', header: 'Configuration', sort: (d) => d.configState.status, render: (d) => <div className="cell-stack"><Status map={CONFIG_STATE} value={d.configState.status} /><span className="cell-sub">v{d.configState.version}</span></div> },
            { key: 'fw', header: 'Firmware', sort: (d) => d.firmware, render: (d) => <span className="mono">{d.firmware}</span> },
          ]}
          empty={<Empty icon={Cpu} title="No black boxes match" action={filtered && <Button size="sm" onClick={() => { setQ(''); setStatus('all'); setModel('all') }}>Clear filters</Button>} />} />
      </Card>
      {noBox.length > 0 && (
        <Card title="Trucks without a black box" icon={Warning} sub="Drivers cannot start trips with these trucks">
          <div className="row wrap" style={{ gap: 16 }}>{noBox.map((v) => <VehicleCell key={v.id} v={v} />)}</div>
        </Card>
      )}
      <AddDevice open={adding} onClose={() => setAdding(false)} existing={devs.map((d) => d.serial)} />
    </>
  )
}

function AddDevice({ open, onClose, existing }) {
  const { actions } = useFleet()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ serial: '', model: 'BX-700', note: '' })
  const [touched, setTouched] = useState(false)
  const serial = f.serial.trim().toUpperCase()
  const err = !/^BBX-\d{3}-\d{5}$/.test(serial) ? 'Use the format BBX-700-12345, as printed on the label' : existing.includes(serial) ? 'This serial is already registered' : null
  const save = () => {
    setTouched(true)
    if (err) return
    actions.addDevice(serial, f.model, f.note.trim())
    toast(`${serial} added to stock`, 'A trip QR code was issued. Install it in a truck to use it.')
    onClose(); setF({ serial: '', model: 'BX-700', note: '' }); setTouched(false)
    nav(`/config/devices/${serial}`)
  }
  return (
    <Modal open={open} onClose={onClose} icon={Cpu} title="Add a black box" description="New boxes go into stock with their own trip QR code. Install them in a truck from the box’s page."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Add to stock</Button></>}>
      <div className="col" style={{ gap: 14 }}>
        <Field label="Serial number" required error={touched && err} hint="Printed on the device label"><input className={`input mono ${touched && err ? 'err' : ''}`} data-autofocus value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} placeholder="BBX-700-25210" /></Field>
        <Field label="Model" required hint="The model decides which features the box supports.">
          <Select value={f.model} onChange={(m) => setF({ ...f, model: m })} label="Model" options={Object.entries(DEVICE_MODELS).map(([k, m]) => ({ value: k, label: `${m.label}${m.remoteAudio ? ' · live audio, CAN bus' : m.canbus ? ' · CAN bus' : ' · GPS and event audio only'}` }))} />
        </Field>
        <Field label="Note" hint="Optional, e.g. the supplier or delivery note."><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Delivered by TechServ Egypt" /></Field>
      </div>
    </Modal>
  )
}

export { Badge, WifiSlash }
