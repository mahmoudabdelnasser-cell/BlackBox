import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, DownloadSimple, QrCode, Truck, FunnelSimple, X } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Badge, Status, Modal, Field, useToast, Empty, Dot } from '../../ds/index.jsx'
import { VEHICLE_STATUS, MOTION, ago } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleCell, DriverCell } from '../shared.jsx'
import { CITIES } from '../../data/geo.js'
import { SpeedLimitBadge } from '../speedLimit.jsx'
import { effectiveLimit } from '../../data/store.jsx'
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

  const rows = useMemo(() => vehicles.filter((v) =>
    (type === 'all' || v.type === type) && (status === 'all' || v.status === status) &&
    (device === 'all' || (device === 'online' ? v.device?.online : !v.device?.online)) &&
    `${v.plate} ${v.make} ${v.model} ${v.device?.serial} ${D[v.driverId]?.name || ''}`.toLowerCase().includes(q.toLowerCase())), [vehicles, type, status, device, q, D])

  const filtered = type !== 'all' || status !== 'all' || device !== 'all' || q

  const cols = [
    { key: 'plate', header: 'Vehicle / plate', sort: (v) => v.plate, render: (v) => <VehicleCell v={v} sub={v.id} /> },
    { key: 'model', header: 'Model', sort: (v) => v.model, render: (v) => <div className="cell-stack"><span>{v.make} {v.model}</span><span className="cell-sub">{v.year}</span></div> },
    { key: 'type', header: 'Type', sort: (v) => v.type, render: (v) => v.type },
    { key: 'box', header: 'Black box', sort: (v) => v.device?.serial, render: (v) => v.device ? <div className="cell-stack"><span className="cell-main mono">{v.device.serial}</span><span className="cell-sub">{v.device.label}</span></div> : <Badge tone="warning">No black box</Badge> },
    { key: 'driver', header: 'Current driver', sort: (v) => D[v.driverId]?.name, render: (v) => v.driverId ? <DriverCell d={D[v.driverId]} sub="On trip" /> : <span className="subtle">—</span> },
    { key: 'loc', header: 'Current location', render: (v) => v.tripId ? <div className="cell-stack"><span>{v.live.motion === 'idle' ? 'Idle on route' : `${v.live.speed} km/h`}</span><span className="cell-sub">{Math.round(v.live.progress * 100)}% to {CITIES[ROUTES[v.live.trip.routeKey].to].name}</span></div> : <span className="cell-sub" style={{ whiteSpace: 'normal', maxWidth: 200, display: 'inline-block' }}>{v.parkedAt?.label}</span> },
    { key: 'limit', header: 'Speed limit', sort: (v) => effectiveLimit(v) ?? 999, render: (v) => v.device ? <SpeedLimitBadge v={v} none={<span className="subtle">—</span>} /> : <span className="subtle">—</span> },
    { key: 'status', header: 'Vehicle status', sort: (v) => v.status, render: (v) => <Status map={VEHICLE_STATUS} value={v.status} /> },
    { key: 'device', header: 'Device', sort: (v) => v.device?.online, render: (v) => !v.device ? <span className="subtle">—</span> : v.device.online ? <Badge tone="good">Online</Badge> : <Badge tone="critical">Offline</Badge> },
    { key: 'last', header: 'Last activity', sort: (v) => -v.device?.lastComm, render: (v) => <span className="tnum muted">{ago(v.device?.lastComm)}</span> },
  ]

  return (
    <>
      <PageHeader title="Vehicles" sub={`${db.vehicles.length} trucks registered · ${db.vehicles.filter((v) => v.status === 'on_trip').length} on a trip now`}
        actions={<><Button icon={DownloadSimple} onClick={() => toast('Export started', 'vehicles.csv will download when ready.', 'info')}>Export</Button></>} />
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
          </>}
          empty={<Empty icon={Truck} title="No vehicles match these filters" action={<Button onClick={() => { setQ(''); setType('all'); setStatus('all'); setDevice('all') }}>Clear filters</Button>} />}
        />
      </Card>
    </>
  )
}

export { MOTION }
