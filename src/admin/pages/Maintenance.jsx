import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wrench, Engine, CalendarCheck, WarningOctagon, Plus, Cpu, CheckCircle } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Badge, Tabs, KPI, Button, Unsupported, Empty, Callout, Modal, Field, Select, useToast } from '../../ds/index.jsx'
import { ago, fmtDate, num } from '../../data/format.js'
import { useLookups, VehicleCell, DeviceSignal } from '../shared.jsx'

export default function Maintenance() {
  const { db } = useFleet()
  const { V } = useLookups()
  const nav = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState('health')
  const [plan, setPlan] = useState(false)
  const [form, setForm] = useState({ vehicle: db.vehicles[0].id, task: 'Oil & filter change', date: '' })

  const health = (v) => {
    if (!v.device.online) return { label: 'No data', tone: 'neutral', rank: 1 }
    if (v.diag?.faults.some((f) => f.severity === 'critical')) return { label: 'Critical fault', tone: 'critical', rank: 4 }
    if (v.diag?.faults.length || db.maintenance.some((m) => m.vehicleId === v.id && m.status === 'overdue')) return { label: 'Needs attention', tone: 'warning', rank: 3 }
    return { label: 'Healthy', tone: 'good', rank: 2 }
  }
  const upcoming = db.maintenance.filter((m) => m.status !== 'done').sort((a, b) => a.at - b.at)
  const faults = db.vehicles.flatMap((v) => (v.diag?.faults || []).map((f) => ({ ...f, id: `${v.id}-${f.code}`, v })))

  return (
    <>
      <PageHeader title="Maintenance & diagnostics" sub="Vehicle health from black boxes connected to the engine (CAN bus). Fields a device cannot read are marked, never estimated."
        actions={<Button variant="primary" icon={Plus} onClick={() => setPlan(true)}>Schedule maintenance</Button>} />
      <div className="kpis">
        <KPI label="Healthy vehicles" value={db.vehicles.filter((v) => health(v).tone === 'good').length} icon={CheckCircle} tone="good" sub={`of ${db.vehicles.length}`} />
        <KPI label="Active fault codes" value={faults.length} icon={Engine} tone="critical" sub={`${faults.filter((f) => f.severity === 'critical').length} critical`} onClick={() => setTab('faults')} />
        <KPI label="Overdue maintenance" value={upcoming.filter((m) => m.status === 'overdue').length} icon={WarningOctagon} tone="serious" onClick={() => setTab('schedule')} />
        <KPI label="Due in 14 days" value={upcoming.filter((m) => m.status === 'scheduled' && m.at < Date.now() + 14 * 86400000).length} icon={CalendarCheck} tone="info" onClick={() => setTab('schedule')} />
      </div>
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}><Tabs value={tab} onChange={setTab} tabs={[{ id: 'health', label: 'Vehicle health', count: db.vehicles.length }, { id: 'faults', label: 'Fault codes', count: faults.length }, { id: 'schedule', label: 'Upcoming', count: upcoming.length }, { id: 'history', label: 'History' }]} /></div>
        {tab === 'health' && (
          <DataTable rows={db.vehicles} onRowClick={(v) => nav(`/admin/vehicles/${v.id}?tab=diagnostics`)} initialSort={{ key: 'health', dir: 'desc' }} pageSize={14} columns={[
            { key: 'v', header: 'Vehicle', sort: (v) => v.plate, render: (v) => <VehicleCell v={v} sub={v.device.label} /> },
            { key: 'health', header: 'Health', sort: (v) => health(v).rank, render: (v) => <Badge tone={health(v).tone} icon>{health(v).label}</Badge> },
            { key: 'engine', header: 'Engine', render: (v) => v.diag ? (v.diag.engine === 'ok' ? 'Normal' : <b style={{ color: 'var(--critical-ink)' }}>Fault</b>) : <Unsupported text="No CAN bus" /> },
            { key: 'bat', header: 'Battery', num: true, render: (v) => v.diag ? `${v.diag.battery} V` : <Unsupported text="—" /> },
            { key: 'fuel', header: 'Fuel', num: true, render: (v) => v.diag?.fuel != null ? `${v.diag.fuel}%` : <Unsupported text="Not supported" /> },
            { key: 'temp', header: 'Engine temp', num: true, render: (v) => v.diag?.coolant != null ? `${v.diag.coolant} °C` : <Unsupported text="Not supported" /> },
            { key: 'hours', header: 'Engine hours', num: true, sort: (v) => v.engineHours, render: (v) => num(v.engineHours) },
            { key: 'dev', header: 'Black box', render: (v) => <DeviceSignal v={v} /> },
          ]} />
        )}
        {tab === 'faults' && (
          <DataTable rows={faults} onRowClick={(f) => nav(`/admin/vehicles/${f.v.id}?tab=diagnostics`)} columns={[
            { key: 'code', header: 'Code', render: (f) => <b className="mono">{f.code}</b> },
            { key: 'desc', header: 'Description', render: (f) => f.desc },
            { key: 'sev', header: 'Severity', render: (f) => <Badge tone={f.severity === 'critical' ? 'critical' : 'warning'} icon>{f.severity === 'critical' ? 'Critical' : 'Warning'}</Badge> },
            { key: 'v', header: 'Vehicle', render: (f) => <VehicleCell v={f.v} /> },
            { key: 'since', header: 'Active since', sort: (f) => f.since, render: (f) => ago(f.since) },
          ]} empty={<Empty icon={Engine} title="No active fault codes" />} />
        )}
        {tab === 'schedule' && (
          <DataTable rows={upcoming} initialSort={{ key: 'due', dir: 'asc' }} pageSize={10} columns={[
            { key: 'task', header: 'Task', render: (m) => <b style={{ fontWeight: 600 }}>{m.task}</b> },
            { key: 'v', header: 'Vehicle', render: (m) => <VehicleCell v={V[m.vehicleId]} /> },
            { key: 'due', header: 'Due date', sort: (m) => m.at, render: (m) => <div className="cell-stack"><span>{fmtDate(m.at)}</span><span className="cell-sub">{ago(m.at)}</span></div> },
            { key: 'km', header: 'Or at odometer', num: true, render: (m) => `${num(m.dueKm)} km` },
            { key: 'status', header: 'Status', render: (m) => m.status === 'overdue' ? <Badge tone="critical">Overdue</Badge> : <Badge tone="info">Scheduled</Badge> },
            { key: 'a', header: '', render: (m) => <Button size="sm" onClick={(e) => { e.stopPropagation(); toast('Marked as done', `${m.task} · ${V[m.vehicleId].plate}`) }}>Mark done</Button> },
          ]} />
        )}
        {tab === 'history' && (
          <DataTable rows={db.maintenance.filter((m) => m.status === 'done')} initialSort={{ key: 'at', dir: 'desc' }} pageSize={10} columns={[
            { key: 'task', header: 'Task', render: (m) => m.task },
            { key: 'v', header: 'Vehicle', render: (m) => <VehicleCell v={V[m.vehicleId]} /> },
            { key: 'at', header: 'Completed', sort: (m) => m.at, render: (m) => fmtDate(m.at) },
            { key: 'odo', header: 'Odometer', num: true, render: (m) => `${num(m.odometer)} km` },
            { key: 'vendor', header: 'Done by', render: (m) => m.vendor },
            { key: 'cost', header: 'Cost', num: true, sort: (m) => m.cost, render: (m) => `EGP ${num(m.cost)}` },
          ]} />
        )}
      </Card>
      <Callout tone="neutral" icon={Cpu} title="Data availability.">BX-300 Lite devices are not connected to the engine. Their trucks show GPS, power and movement only. Fuel and temperature also depend on the truck’s own sensors.</Callout>
      <Modal open={plan} onClose={() => setPlan(false)} icon={Wrench} title="Schedule maintenance" footer={<><Button onClick={() => setPlan(false)}>Cancel</Button><Button variant="primary" disabled={!form.date} onClick={() => { setPlan(false); toast('Maintenance scheduled', `${form.task} for ${V[form.vehicle].plate} on ${form.date}`) }}>Schedule</Button></>}>
        <Field label="Vehicle" required><Select value={form.vehicle} onChange={(v) => setForm({ ...form, vehicle: v })} options={db.vehicles.map((v) => ({ value: v.id, label: `${v.plate} · ${v.make} ${v.model}` }))} /></Field>
        <Field label="Task" required><Select value={form.task} onChange={(v) => setForm({ ...form, task: v })} options={['Oil & filter change', 'Brake pads – axle 2', 'Tyre rotation', 'DPF cleaning', 'Annual inspection', 'Black box inspection']} /></Field>
        <Field label="Date" required><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
      </Modal>
    </>
  )
}
