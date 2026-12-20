import { useMemo, useState } from 'react'
import {
  ChartBar, Truck, Path, IdentificationCard, Warning, Clock, Siren, Waveform, WifiHigh, Wrench, DownloadSimple, FilePdf, FileXls, CalendarBlank,
} from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, Select, Button, Badge, DataTable, useToast, KPI } from '../../ds/index.jsx'
import { BarChart, LineChart, BarList, Donut } from '../../ds/charts.jsx'
import { EVENT_LABEL, num, fmtDur, scoreTone } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell } from '../shared.jsx'

const REPORTS = [
  { id: 'utilization', label: 'Fleet utilization', icon: Truck },
  { id: 'trips', label: 'Trip performance', icon: Path },
  { id: 'drivers', label: 'Driver performance', icon: IdentificationCard },
  { id: 'violations', label: 'Driving violations', icon: Warning },
  { id: 'activity', label: 'Vehicle activity', icon: ChartBar },
  { id: 'downtime', label: 'Vehicle downtime', icon: Clock },
  { id: 'incidents', label: 'Incident report', icon: Siren },
  { id: 'audio', label: 'Audio recording activity', icon: Waveform },
  { id: 'devices', label: 'Device availability', icon: WifiHigh },
  { id: 'maintenance', label: 'Maintenance & diagnostics', icon: Wrench },
]

export default function Reports() {
  const { db } = useFleet()
  const { V, D } = useLookups()
  const toast = useToast()
  const [rep, setRep] = useState('utilization')
  const [range, setRange] = useState('30')
  const [veh, setVeh] = useState('all')
  const [drv, setDrv] = useState('all')

  const days = +range
  const trips = useMemo(() => db.trips.filter((t) => t.start > Date.now() - days * 86400000 && (veh === 'all' || t.vehicleId === veh) && (drv === 'all' || t.driverId === drv)), [db.trips, days, veh, drv])
  const weeks = ['W46', 'W47', 'W48', 'W49', 'W50', 'W51']
  const R = REPORTS.find((r) => r.id === rep)
  const evs = trips.flatMap((t) => t.events)
  const per = (list, key) => list.map((x) => { const ts = trips.filter((t) => t[key] === x.id); return { x, n: ts.length, km: ts.reduce((a, t) => a + (t.km || 0), 0), h: ts.reduce((a, t) => a + ((t.end ?? Date.now()) - t.start), 0), ev: ts.reduce((a, t) => a + t.events.length, 0) } })

  const body = {
    utilization: (
      <>
        <div className="kpis"><KPI label="Average utilization" value="61%" sub="Time on trips vs available time" /><KPI label="Trips" value={trips.length} /><KPI label="Distance" value={`${num(trips.reduce((a, t) => a + (t.km || 0), 0))} km`} /><KPI label="Idle vehicles (7+ days)" value={1} sub="GNE 2671" /></div>
        <Card title="Utilization by week" sub="Share of available hours spent on trips"><LineChart labels={weeks} series={[{ name: 'Utilization', data: [54, 57, 60, 58, 63, 61] }]} unit="%" min={0} max={100} area /></Card>
        <Card title="Hours on trips by vehicle" pad={false}><DataTable rows={per(db.vehicles, 'vehicleId').sort((a, b) => b.h - a.h)} rowKey={(r) => r.x.id} columns={[{ key: 'v', header: 'Vehicle', render: (r) => <VehicleCell v={r.x} /> }, { key: 'n', header: 'Trips', num: true, render: (r) => r.n }, { key: 'h', header: 'Hours on trips', num: true, render: (r) => fmtDur(r.h) }, { key: 'km', header: 'Distance', num: true, render: (r) => `${num(r.km)} km` }]} /></Card>
      </>
    ),
    trips: (
      <>
        <div className="kpis"><KPI label="Completed" value={trips.filter((t) => t.status === 'completed').length} /><KPI label="Interrupted" value={trips.filter((t) => t.status === 'interrupted').length} /><KPI label="Average duration" value={fmtDur(trips.reduce((a, t) => a + ((t.end ?? Date.now()) - t.start), 0) / Math.max(1, trips.length))} /><KPI label="Average distance" value={`${Math.round(trips.reduce((a, t) => a + (t.km || 0), 0) / Math.max(1, trips.length))} km`} /></div>
        <Card title="Trips per week by outcome"><BarChart labels={weeks} stacked series={[{ name: 'Completed', data: [14, 16, 15, 18, 17, 19], color: 'var(--s1)' }, { name: 'Interrupted', data: [1, 0, 2, 1, 0, 1], color: 'var(--s2)' }, { name: 'Cancelled', data: [0, 1, 0, 0, 1, 0], color: 'var(--s7)' }]} /></Card>
      </>
    ),
    drivers: (
      <Card title="Driver performance" pad={false}><DataTable rows={per(db.drivers.filter((d) => d.safetyScore != null), 'driverId')} rowKey={(r) => r.x.id} initialSort={{ key: 's', dir: 'desc' }} columns={[{ key: 'd', header: 'Driver', render: (r) => <DriverCell d={r.x} /> }, { key: 's', header: 'Safety score', num: true, sort: (r) => r.x.safetyScore, render: (r) => <Badge tone={scoreTone(r.x.safetyScore)}>{r.x.safetyScore}</Badge> }, { key: 'n', header: 'Trips', num: true, sort: (r) => r.n, render: (r) => r.n }, { key: 'km', header: 'Distance', num: true, sort: (r) => r.km, render: (r) => `${num(r.km)} km` }, { key: 'h', header: 'Driving time', num: true, sort: (r) => r.h, render: (r) => fmtDur(r.h) }, { key: 'ev', header: 'Violations', num: true, sort: (r) => r.ev, render: (r) => r.ev }]} /></Card>
    ),
    violations: (
      <div className="g-2">
        <Card title="Violations by type"><BarList data={Object.keys(EVENT_LABEL).map((k) => ({ label: EVENT_LABEL[k], value: evs.filter((e) => e.type === k).length }))} unit=" events" /></Card>
        <Card title="Violations per week"><BarChart labels={weeks} series={[{ name: 'Violations', data: [22, 19, 24, 17, 15, evs.length % 20 + 8] }]} /></Card>
      </div>
    ),
    activity: <Card title="Distance by vehicle" sub="km in period"><BarChart labels={db.vehicles.map((v) => v.plate.split(' ')[1])} series={[{ name: 'Distance', data: per(db.vehicles, 'vehicleId').map((r) => r.km) }]} unit="" /></Card>,
    downtime: (
      <>
        <div className="kpis"><KPI label="Total downtime" value="146 h" sub="Maintenance + device offline" /><KPI label="Maintenance" value="98 h" /><KPI label="Device offline" value="48 h" /><KPI label="Longest" value="KBL 9047" sub="Fuel system fault" /></div>
        <Card title="Downtime hours by cause"><BarChart labels={weeks} stacked series={[{ name: 'Maintenance', data: [12, 18, 9, 22, 15, 22] }, { name: 'Device offline', data: [4, 6, 10, 3, 9, 16] }]} unit=" h" /></Card>
      </>
    ),
    incidents: (
      <div className="g-2">
        <Card title="Incidents by type"><Donut data={Object.entries(db.incidents.reduce((a, i) => { a[i.label] = (a[i.label] || 0) + 1; return a }, {})).slice(0, 5).map(([l, v]) => ({ label: l, value: v }))} centerSub="incidents" /></Card>
        <Card title="Time to resolve" sub="Median hours, by severity"><BarList data={[{ label: 'Critical', value: 2.4 }, { label: 'High', value: 5.1 }, { label: 'Medium', value: 19 }]} unit=" h" /></Card>
      </div>
    ),
    audio: (
      <div className="g-2">
        <Card title="Recordings captured"><BarChart labels={weeks} stacked series={[{ name: 'Event-triggered', data: [9, 7, 11, 8, 6, 10] }, { name: 'Continuous', data: [40, 44, 39, 47, 42, 45] }]} /></Card>
        <Card title="Access by administrators" sub="Plays, downloads and requests"><BarList data={[{ label: 'Rania Mostafa · Safety Officer', value: 6 }, { label: 'Hany Shokry · Operations', value: 2 }, { label: 'Nour El-Din Fahmy · Fleet Manager', value: 1 }]} unit=" accesses" /></Card>
      </div>
    ),
    devices: (
      <>
        <div className="kpis"><KPI label="Average availability" value="97.2%" /><KPI label="Online now" value={db.vehicles.filter((v) => v.device.online).length} /><KPI label="Outages" value={7} /><KPI label="Tamper events" value={1} /></div>
        <Card title="Daily device availability"><LineChart labels={weeks} series={[{ name: 'Availability', data: [98, 97, 99, 96, 97, 95] }]} unit="%" min={90} max={100} /></Card>
      </>
    ),
    maintenance: <Card title="Maintenance cost by month" sub="EGP"><BarChart labels={['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']} series={[{ name: 'Cost (k EGP)', data: [42, 38, 55, 47, 61, 33] }]} /></Card>,
  }[rep]

  return (
    <>
      <PageHeader title="Reports & analytics" sub="Pick a report, set the period and scope, then export." />
      <div style={{ display: 'grid', gridTemplateColumns: '240px minmax(0,1fr)', gap: 16, alignItems: 'start' }} className="reports-grid">
        <Card pad={false}>
          <div className="settings-nav" style={{ padding: 8 }}>
            {REPORTS.map((r) => <button key={r.id} aria-current={rep === r.id} onClick={() => setRep(r.id)}><r.icon size={16} /> {r.label}</button>)}
          </div>
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card pad={false}>
            <div className="table-toolbar" style={{ borderBottom: 0 }}>
              <h3 style={{ fontSize: 16, fontWeight: 650, display: 'flex', alignItems: 'center', gap: 8 }}><R.icon size={18} /> {R.label}</h3>
              <span className="grow" />
              <CalendarBlank size={16} className="subtle" />
              <Select value={range} onChange={setRange} label="Date range" width={150} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last quarter' }]} />
              <Select value={veh} onChange={setVeh} label="Vehicle" width={150} options={[{ value: 'all', label: 'All vehicles' }, ...db.vehicles.map((v) => ({ value: v.id, label: v.plate }))]} />
              <Select value={drv} onChange={setDrv} label="Driver" width={170} options={[{ value: 'all', label: 'All drivers' }, ...db.drivers.map((d) => ({ value: d.id, label: d.name }))]} />
              <Button icon={FileXls} onClick={() => toast('Excel export started', `${R.label} · ${range} days`, 'info')}>Excel</Button>
              <Button icon={FilePdf} onClick={() => toast('PDF export started', `${R.label} · ${range} days`, 'info')}>PDF</Button>
            </div>
          </Card>
          {body}
        </div>
      </div>
      <style>{`@media (max-width: 960px){ .reports-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </>
  )
}

export { DownloadSimple }
