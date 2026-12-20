import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DownloadSimple, X, Path } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Status, Tabs, Empty, Badge } from '../../ds/index.jsx'
import { TRIP_STATUS, fmtDateTime, fmtDur } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, TripLink, LiveDuration, PERIODS } from '../shared.jsx'
import { CITIES } from '../../data/geo.js'

export default function Trips() {
  const { db } = useFleet()
  const { V, D } = useLookups()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [period, setPeriod] = useState('30')
  const [vehicle, setVehicle] = useState('all')

  const since = Date.now() - +period * 86400000
  const rows = useMemo(() => db.trips.filter((t) => (status === 'all' || t.status === status) && (vehicle === 'all' || t.vehicleId === vehicle) && (t.status === 'active' || t.start > since) &&
    `${t.id} ${V[t.vehicleId]?.plate} ${D[t.driverId]?.name} ${CITIES[t.from].name} ${CITIES[t.to].name}`.toLowerCase().includes(q.toLowerCase())), [db.trips, status, vehicle, since, q, V, D])

  const counts = Object.fromEntries(Object.keys(TRIP_STATUS).map((k) => [k, db.trips.filter((t) => t.status === k).length]))
  const totalKm = rows.reduce((a, t) => a + (t.km || 0), 0)

  return (
    <>
      <PageHeader title="Trips & routes" sub="Every trip links one driver to one truck. Drivers start trips by scanning the truck QR code in the app." actions={<Button icon={DownloadSimple}>Export</Button>} />
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}>
          <Tabs value={status} onChange={setStatus} tabs={[{ id: 'all', label: 'All', count: db.trips.length }, ...Object.entries(TRIP_STATUS).map(([k, s]) => ({ id: k, label: s.label, count: counts[k] }))]} />
        </div>
        <DataTable rows={rows} onRowClick={(t) => nav(`/admin/trips/${t.id}`)} pageSize={12} initialSort={{ key: 'start', dir: 'desc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Trip ID, plate, driver, city" width={270} />
              <Select value={period} onChange={setPeriod} options={PERIODS} label="Period" width={150} />
              <Select value={vehicle} onChange={setVehicle} label="Vehicle" width={160} options={[{ value: 'all', label: 'All vehicles' }, ...db.vehicles.map((v) => ({ value: v.id, label: v.plate }))]} />
              {(q || vehicle !== 'all') && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setVehicle('all') }}>Clear</Button>}
              <span className="grow" /><span className="subtle tnum">{rows.length} trips · {totalKm.toLocaleString()} km</span>
            </div>
          }
          columns={[
            { key: 'id', header: 'Trip ID', sort: (t) => t.id, render: (t) => <TripLink id={t.id} /> },
            { key: 'driver', header: 'Driver', sort: (t) => D[t.driverId]?.name, render: (t) => <DriverCell d={D[t.driverId]} /> },
            { key: 'v', header: 'Vehicle', sort: (t) => V[t.vehicleId]?.plate, render: (t) => <VehicleCell v={V[t.vehicleId]} sub={V[t.vehicleId]?.type} /> },
            { key: 'from', header: 'Start location', render: (t) => CITIES[t.from].name },
            { key: 'to', header: 'Destination', render: (t) => t.destinationDefined ? CITIES[t.to].name : <span className="subtle">Not defined</span> },
            { key: 'start', header: 'Start', sort: (t) => t.start, render: (t) => <span className="tnum">{fmtDateTime(t.start)}</span> },
            { key: 'end', header: 'End', sort: (t) => t.end ?? Infinity, render: (t) => t.end ? <span className="tnum">{fmtDateTime(t.end)}</span> : <Badge tone="info">In progress</Badge> },
            { key: 'km', header: 'Distance', num: true, sort: (t) => t.km ?? -1, render: (t) => t.km != null ? `${t.km} km` : '—' },
            { key: 'dur', header: 'Duration', num: true, sort: (t) => (t.end ?? Date.now()) - t.start, render: (t) => t.end ? fmtDur(t.end - t.start) : <LiveDuration start={t.start} /> },
            { key: 'status', header: 'Status', sort: (t) => t.status, render: (t) => <Status map={TRIP_STATUS} value={t.status} /> },
          ]}
          empty={<Empty icon={Path} title="No trips in this view">Change the period or status filter.</Empty>}
        />
      </Card>
    </>
  )
}
