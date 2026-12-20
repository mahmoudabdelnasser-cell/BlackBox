import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Siren, X, DownloadSimple } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Status, Tabs, Empty, KPI } from '../../ds/index.jsx'
import { SEVERITY, INCIDENT_STATUS, fmtDateTime, ago } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, AdminName } from '../shared.jsx'
import { ADMINS } from '../../data/seed.js'

export default function Incidents() {
  const { db } = useFleet()
  const { V, D } = useLookups()
  const nav = useNavigate()
  const [view, setView] = useState('open')
  const [q, setQ] = useState('')
  const [sev, setSev] = useState('all')
  const [who, setWho] = useState('all')
  const open = (i) => ['new', 'acknowledged', 'investigating'].includes(i.status)
  const rows = useMemo(() => db.incidents.filter((i) => (view === 'all' || (view === 'open' ? open(i) : !open(i))) && (sev === 'all' || i.severity === sev) && (who === 'all' || (who === 'none' ? !i.assignee : i.assignee === who)) &&
    `${i.id} ${i.label} ${V[i.vehicleId]?.plate} ${D[i.driverId]?.name || ''} ${i.location}`.toLowerCase().includes(q.toLowerCase())), [db.incidents, view, sev, who, q, V, D])
  const c = (s) => db.incidents.filter((i) => i.status === s).length

  return (
    <>
      <PageHeader title="Incidents & emergencies" sub="Safety and security events that need an administrator to follow up." actions={<Button icon={DownloadSimple}>Export</Button>} />
      <div className="kpis">
        <KPI label="New" value={c('new')} icon={Siren} tone="critical" sub="Not acknowledged" />
        <KPI label="Acknowledged" value={c('acknowledged')} icon={Siren} tone="serious" sub="Owner assigned" />
        <KPI label="Under investigation" value={c('investigating')} icon={Siren} tone="warning" sub="Evidence being reviewed" />
        <KPI label="Resolved (30 days)" value={c('resolved') + c('closed')} icon={Siren} tone="good" sub="Median time to resolve 3 h 10 m" />
      </div>
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}><Tabs value={view} onChange={setView} tabs={[{ id: 'open', label: 'Open', count: db.incidents.filter(open).length }, { id: 'done', label: 'Resolved & closed', count: db.incidents.filter((i) => !open(i)).length }, { id: 'all', label: 'All', count: db.incidents.length }]} /></div>
        <DataTable rows={rows} onRowClick={(i) => nav(`/admin/incidents/${i.id}`)} initialSort={{ key: 'at', dir: 'desc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Incident, plate, driver, place" width={260} />
              <Select value={sev} onChange={setSev} label="Severity" width={150} options={[{ value: 'all', label: 'All severities' }, ...Object.entries(SEVERITY).map(([k, s]) => ({ value: k, label: s.label }))]} />
              <Select value={who} onChange={setWho} label="Assignee" width={190} options={[{ value: 'all', label: 'Anyone' }, { value: 'none', label: 'Unassigned' }, ...ADMINS.map((a) => ({ value: a.id, label: a.name }))]} />
              {(q || sev !== 'all' || who !== 'all') && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setSev('all'); setWho('all') }}>Clear</Button>}
            </div>
          }
          columns={[
            { key: 'id', header: 'Incident ID', sort: (i) => i.id, render: (i) => <span className="mono" style={{ fontWeight: 600 }}>{i.id}</span> },
            { key: 'type', header: 'Type', sort: (i) => i.label, render: (i) => <b style={{ fontWeight: 600 }}>{i.label}</b> },
            { key: 'sev', header: 'Severity', sort: (i) => ['low', 'medium', 'high', 'critical'].indexOf(i.severity), render: (i) => <Status map={SEVERITY} value={i.severity} /> },
            { key: 'v', header: 'Vehicle', render: (i) => <VehicleCell v={V[i.vehicleId]} sub={V[i.vehicleId]?.type} /> },
            { key: 'd', header: 'Driver', render: (i) => i.driverId ? <DriverCell d={D[i.driverId]} /> : <span className="subtle">No active driver</span> },
            { key: 'loc', header: 'Location', render: (i) => <span style={{ whiteSpace: 'normal', display: 'inline-block', maxWidth: 200 }}>{i.location}</span> },
            { key: 'at', header: 'Date & time', sort: (i) => i.at, render: (i) => <div className="cell-stack"><span className="tnum">{fmtDateTime(i.at)}</span><span className="cell-sub">{ago(i.at)}</span></div> },
            { key: 'status', header: 'Status', sort: (i) => i.status, render: (i) => <Status map={INCIDENT_STATUS} value={i.status} /> },
            { key: 'who', header: 'Assigned to', render: (i) => <AdminName id={i.assignee} /> },
          ]}
          empty={<Empty icon={Siren} title={view === 'open' ? 'No open incidents' : 'No incidents'}>{view === 'open' ? 'Everything is under control.' : 'Try different filters.'}</Empty>}
        />
      </Card>
    </>
  )
}
