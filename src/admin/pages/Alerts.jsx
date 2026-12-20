import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRinging, X, Check, CheckCircle, GearSix } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Status, Tabs, Empty, useToast } from '../../ds/index.jsx'
import { SEVERITY, ALERT_STATUS, fmtDateTime, ago } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, AdminName, AlertGlyph, TripLink } from '../shared.jsx'

const CATS = [['overspeed', 'Overspeeding'], ['unexpected_stop', 'Unexpected stop'], ['geofence', 'Geofence violation'], ['device_offline', 'Device offline'], ['power_disconnect', 'Power disconnection'], ['tamper', 'Tampering'], ['sos', 'Emergency / SOS'], ['harsh_brake', 'Harsh braking'], ['engine_fault', 'Engine fault'], ['low_battery', 'Other hardware events']]

export default function Alerts() {
  const { db, actions } = useFleet()
  const { V, D } = useLookups()
  const toast = useToast()
  const [status, setStatus] = useState('open')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [sev, setSev] = useState('all')
  const [veh, setVeh] = useState('all')
  const [date, setDate] = useState('7')

  const rows = useMemo(() => db.alerts.filter((a) => (status === 'all' || (status === 'open' ? a.status !== 'resolved' : a.status === status)) && (cat === 'all' || a.type === cat) && (sev === 'all' || a.severity === sev) &&
    (veh === 'all' || a.vehicleId === veh) && a.at > Date.now() - +date * 86400000 &&
    `${a.id} ${a.label} ${V[a.vehicleId]?.plate} ${a.location} ${D[a.driverId]?.name || ''}`.toLowerCase().includes(q.toLowerCase())), [db.alerts, status, cat, sev, veh, date, q, V, D])
  const any = q || cat !== 'all' || sev !== 'all' || veh !== 'all'

  return (
    <>
      <PageHeader title="Alerts & notifications" sub="Real-time events from black boxes and the trip system." actions={<Link to="/admin/settings?s=alerts" className="btn btn-secondary" style={{ textDecoration: 'none' }}><GearSix size={16} /> Alert rules</Link>} />
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}><Tabs value={status} onChange={setStatus} tabs={[
          { id: 'open', label: 'Unresolved', count: db.alerts.filter((a) => a.status !== 'resolved').length }, { id: 'new', label: 'New', count: db.alerts.filter((a) => a.status === 'new').length },
          { id: 'acknowledged', label: 'Acknowledged', count: db.alerts.filter((a) => a.status === 'acknowledged').length }, { id: 'resolved', label: 'Resolved' }, { id: 'all', label: 'All' }]} /></div>
        <DataTable rows={rows} selectable initialSort={{ key: 'at', dir: 'desc' }} pageSize={12}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search alerts" width={210} />
              <Select value={cat} onChange={setCat} label="Category" width={180} options={[{ value: 'all', label: 'All categories' }, ...CATS.map(([v, l]) => ({ value: v, label: l }))]} />
              <Select value={sev} onChange={setSev} label="Severity" width={140} options={[{ value: 'all', label: 'All severities' }, ...Object.entries(SEVERITY).map(([k, s]) => ({ value: k, label: s.label }))]} />
              <Select value={date} onChange={setDate} label="Date" width={140} options={[{ value: '1', label: 'Last 24 hours' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]} />
              <Select value={veh} onChange={setVeh} label="Vehicle" width={140} options={[{ value: 'all', label: 'All vehicles' }, ...db.vehicles.map((v) => ({ value: v.id, label: v.plate }))]} />
              {any && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setCat('all'); setSev('all'); setVeh('all') }}>Clear</Button>}
            </div>
          }
          bulkActions={(ids, clear) => <>
            <Button size="sm" icon={Check} onClick={() => { ids.forEach((id) => actions.setAlertStatus(id, 'acknowledged')); toast(`${ids.length} alerts acknowledged`); clear() }}>Acknowledge</Button>
            <Button size="sm" icon={CheckCircle} onClick={() => { ids.forEach((id) => actions.setAlertStatus(id, 'resolved')); toast(`${ids.length} alerts resolved`); clear() }}>Resolve</Button>
          </>}
          columns={[
            { key: 'type', header: 'Alert', sort: (a) => a.label, render: (a) => <div className="cell-person"><AlertGlyph type={a.type} tone={SEVERITY[a.severity].tone} /><div className="cell-stack"><span className="cell-main">{a.label}</span><span className="cell-sub" style={{ whiteSpace: 'normal', maxWidth: 260 }}>{a.detail}</span></div></div> },
            { key: 'sev', header: 'Severity', sort: (a) => ['low', 'medium', 'high', 'critical'].indexOf(a.severity), render: (a) => <Status map={SEVERITY} value={a.severity} /> },
            { key: 'v', header: 'Vehicle', render: (a) => <VehicleCell v={V[a.vehicleId]} sub={a.tripId ? <TripLink id={a.tripId} /> : 'No trip'} /> },
            { key: 'd', header: 'Driver', render: (a) => a.driverId ? <DriverCell d={D[a.driverId]} /> : <span className="subtle">—</span> },
            { key: 'at', header: 'Time', sort: (a) => a.at, render: (a) => <div className="cell-stack"><span className="tnum">{fmtDateTime(a.at)}</span><span className="cell-sub">{ago(a.at)}</span></div> },
            { key: 'loc', header: 'Location', render: (a) => <span style={{ whiteSpace: 'normal', display: 'inline-block', maxWidth: 180 }}>{a.location}</span> },
            { key: 'status', header: 'Status', sort: (a) => a.status, render: (a) => <Status map={ALERT_STATUS} value={a.status} /> },
            { key: 'who', header: 'Assigned', render: (a) => <AdminName id={a.assignee} /> },
            { key: 'act', header: '', render: (a) => a.status === 'new' ? <Button size="sm" onClick={(e) => { e.stopPropagation(); actions.setAlertStatus(a.id, 'acknowledged'); toast('Alert acknowledged', `${a.label} · ${V[a.vehicleId].plate}`) }}>Acknowledge</Button>
              : a.status === 'acknowledged' ? <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); actions.setAlertStatus(a.id, 'resolved'); toast('Alert resolved') }}>Resolve</Button> : null },
          ]}
          empty={<Empty icon={BellRinging} title={any ? 'No alerts match these filters' : 'No alerts in this view'} action={any ? <Button onClick={() => { setQ(''); setCat('all'); setSev('all'); setVeh('all') }}>Clear filters</Button> : null}>{any ? null : 'New alerts appear here in real time.'}</Empty>}
        />
      </Card>
    </>
  )
}
