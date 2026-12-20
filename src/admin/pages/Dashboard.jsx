import { CITIES } from '../../data/geo.js'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Truck, Path, CheckCircle, IdentificationCard, Siren, BellRinging, WifiHigh, WifiSlash, ArrowRight, MapTrifold, Lightning, BatteryHigh,
} from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, KPI, PageHeader, Badge, Status, Button, Empty } from '../../ds/index.jsx'
import { Donut, BarList } from '../../ds/charts.jsx'
import { SEVERITY, INCIDENT_STATUS, ago, EVENT_LABEL, scoreTone, fmtTime } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleQuick, AlertGlyph, LiveDuration, DriverCell, VehicleCell, TripLink } from '../shared.jsx'

export default function Dashboard() {
  const { db, me } = useFleet()
  const vehicles = useLiveVehicles()
  const { V, D } = useLookups()
  const nav = useNavigate()
  const [sel, setSel] = useState(null)

  const k = useMemo(() => {
    const active = db.trips.filter((t) => t.status === 'active')
    return {
      total: db.vehicles.length,
      onTrip: db.vehicles.filter((v) => v.status === 'on_trip').length,
      available: db.vehicles.filter((v) => v.status === 'available').length,
      drivers: db.drivers.filter((d) => d.activeTripId).length,
      driversTotal: db.drivers.filter((d) => ['active', 'verified'].includes(d.status)).length,
      incidents: db.incidents.filter((i) => ['new', 'acknowledged', 'investigating'].includes(i.status)).length,
      critical: db.incidents.filter((i) => i.severity === 'critical' && ['new', 'acknowledged', 'investigating'].includes(i.status)).length,
      alerts: db.alerts.filter((a) => a.status !== 'resolved').length,
      newAlerts: db.alerts.filter((a) => a.status === 'new').length,
      online: db.vehicles.filter((v) => v.device.online).length,
      offline: db.vehicles.filter((v) => !v.device.online).length,
      active,
    }
  }, [db])

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const selV = vehicles.find((v) => v.id === sel)

  // behaviour aggregates (last 30 days of trips)
  const evCounts = {}
  db.trips.forEach((t) => t.events.forEach((e) => { evCounts[e.type] = (evCounts[e.type] || 0) + 1 }))
  const scored = db.drivers.filter((d) => d.safetyScore != null)
  const risk = [
    { label: 'Low risk (85+)', value: scored.filter((d) => d.safetyScore >= 85).length, color: 'var(--good)' },
    { label: 'Moderate (75–84)', value: scored.filter((d) => d.safetyScore >= 75 && d.safetyScore < 85).length, color: 'var(--warning)' },
    { label: 'High (65–74)', value: scored.filter((d) => d.safetyScore >= 65 && d.safetyScore < 75).length, color: 'var(--serious)' },
    { label: 'Severe (<65)', value: scored.filter((d) => d.safetyScore < 65).length, color: 'var(--critical)' },
  ]

  return (
    <>
      <PageHeader title={`${greet}, ${me.name.split(' ')[0]}`} sub={`Fleet operations overview · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`}
        actions={<><Button icon={MapTrifold} onClick={() => nav('/admin/live')}>Open live tracking</Button><Button variant="primary" icon={Siren} onClick={() => nav('/admin/incidents')}>Incidents ({k.incidents})</Button></>} />

      <div className="kpis">
        <KPI label="Total vehicles" value={k.total} icon={Truck} tone="neutral" sub={`${db.vehicles.filter((v) => v.status === 'maintenance').length} in maintenance`} onClick={() => nav('/admin/vehicles')} />
        <KPI label="Vehicles on active trips" value={k.onTrip} icon={Path} tone="info" sub={`${Math.round((k.onTrip / k.total) * 100)}% utilization now`} onClick={() => nav('/admin/trips')} />
        <KPI label="Available vehicles" value={k.available} icon={CheckCircle} tone="good" sub="Ready for a QR trip start" onClick={() => nav('/admin/vehicles')} />
        <KPI label="Active drivers" value={k.drivers} icon={IdentificationCard} tone="info" sub={`of ${k.driversTotal} verified drivers`} onClick={() => nav('/admin/drivers')} />
        <KPI label="Active incidents" value={k.incidents} icon={Siren} tone="critical" delta={k.critical ? { text: `${k.critical} critical`, tone: 'down' } : null} onClick={() => nav('/admin/incidents')} />
        <KPI label="Unresolved alerts" value={k.alerts} icon={BellRinging} tone="serious" sub={`${k.newAlerts} not yet acknowledged`} onClick={() => nav('/admin/alerts')} />
        <KPI label="Online devices" value={k.online} icon={WifiHigh} tone="good" sub={`${Math.round((k.online / k.total) * 100)}% of black boxes`} onClick={() => nav('/admin/maintenance')} />
        <KPI label="Offline devices" value={k.offline} icon={WifiSlash} tone="critical" sub="No data for 30+ min" onClick={() => nav('/admin/maintenance')} />
      </div>

      <div className="g-dash">
        <Card title="Live fleet map" sub="Updates every few seconds · select a truck for its quick profile" icon={MapTrifold} pad={false}
          actions={<Link to="/admin/live" className="btn btn-ghost btn-sm" style={{ textDecoration: 'none' }}>Full screen <ArrowRight size={14} /></Link>}>
          <div style={{ position: 'relative' }}>
            <FleetMap vehicles={vehicles} selectedId={sel} onSelect={setSel} height={440} />
            {selV && <div className="map-overlay-card"><VehicleQuick v={selV} onClose={() => setSel(null)} /></div>}
          </div>
        </Card>

        <Card title="Recent alerts" sub={`${k.newAlerts} new`} icon={BellRinging} pad={false}
          footer={<><span>Showing latest 7</span><Link to="/admin/alerts">View all alerts</Link></>}>
          {[...db.alerts].sort((a, b) => b.at - a.at).slice(0, 7).map((a) => (
            <Link key={a.id} to="/admin/alerts" className="list-row">
              <AlertGlyph type={a.type} tone={SEVERITY[a.severity].tone} />
              <div className="cell-stack grow">
                <span className="row" style={{ gap: 6 }}><b style={{ fontWeight: 600 }}>{a.label}</b>{a.status === 'new' && <Badge tone="critical">New</Badge>}</span>
                <span className="cell-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{V[a.vehicleId]?.plate} · {a.location}</span>
              </div>
              <span className="subtle tnum" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{ago(a.at)}</span>
            </Link>
          ))}
        </Card>
      </div>

      <div className="g-dash">
        <Card title="Active trips" sub={`${k.active.length} in progress`} icon={Path} pad={false}
          footer={<><span>Trips start when a driver scans the truck QR code</span><Link to="/admin/trips">All trips</Link></>}>
          {k.active.length === 0 ? <Empty icon={Path} title="No trips in progress">Trips appear here as soon as a driver confirms a truck in the app.</Empty> : (
            <div className="table-wrap">
              <table className="table stack">
                <thead><tr><th>Trip</th><th>Vehicle</th><th>Driver</th><th>Started</th><th>Duration</th><th>Current location</th></tr></thead>
                <tbody>
                  {k.active.map((t) => {
                    const lv = vehicles.find((v) => v.id === t.vehicleId)
                    return (
                      <tr key={t.id} className="clickable" onClick={() => nav(`/admin/trips/${t.id}`)}>
                        <td data-label="Trip"><TripLink id={t.id} /></td>
                        <td data-label="Vehicle"><VehicleCell v={V[t.vehicleId]} sub={V[t.vehicleId].type} /></td>
                        <td data-label="Driver"><DriverCell d={D[t.driverId]} /></td>
                        <td data-label="Started" className="tnum">{fmtTime(t.start)}</td>
                        <td data-label="Duration"><LiveDuration start={t.start} /></td>
                        <td data-label="Current location">
                          <div className="cell-stack"><span>{lv.live.motion === 'idle' ? <Badge tone="warning">Idle</Badge> : <span className="tnum">{lv.live.speed} km/h</span>}</span>
                            <span className="cell-sub">{Math.round(lv.live.progress * 100)}% to {t.destinationDefined ? CITIES[t.to].name : 'no set destination'}</span></div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Incident overview" icon={Siren} pad={false} footer={<><span>{k.incidents} open</span><Link to="/admin/incidents">Manage incidents</Link></>}>
          {[...db.incidents].sort((a, b) => b.at - a.at).slice(0, 5).map((i) => (
            <Link key={i.id} to={`/admin/incidents/${i.id}`} className="list-row">
              <span className={`ic-box tone-${SEVERITY[i.severity].tone}`}><Siren size={16} weight="duotone" /></span>
              <div className="cell-stack grow" style={{ minWidth: 0 }}>
                <span className="row" style={{ gap: 6 }}><b style={{ fontWeight: 600 }}>{i.label}</b><span className="subtle mono" style={{ fontSize: 11 }}>{i.id}</span></span>
                <span className="cell-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{V[i.vehicleId]?.plate}{i.driverId ? ` · ${D[i.driverId]?.name}` : ''} · {i.location}</span>
              </div>
              <div className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
                <Status map={INCIDENT_STATUS} value={i.status} />
                <span className="subtle" style={{ fontSize: 11.5 }}>{ago(i.at)}</span>
              </div>
            </Link>
          ))}
        </Card>
      </div>

      <div className="g-3">
        <Card title="Driver risk distribution" sub={`${scored.length} rated drivers · 30 days`} icon={IdentificationCard}
          footer={<><span>Score = weighted violations per 100 km</span><Link to="/admin/behavior">Details</Link></>}>
          <Donut data={risk} centerSub="drivers" />
        </Card>
        <Card title="Most frequent violations" sub="All trips · 30 days" icon={Lightning}>
          <BarList data={Object.entries(evCounts).sort((a, b) => b[1] - a[1]).map(([t, c]) => ({ label: EVENT_LABEL[t], value: c }))} unit=" events" />
          <div className="divider" style={{ margin: '14px 0 10px' }} />
          <div className="label" style={{ marginBottom: 8 }}>Lowest safety scores</div>
          {[...scored].sort((a, b) => a.safetyScore - b.safetyScore).slice(0, 3).map((d) => (
            <div key={d.id} className="row between" style={{ padding: '5px 0' }}>
              <DriverCell d={d} />
              <Badge tone={scoreTone(d.safetyScore)}>{d.safetyScore}</Badge>
            </div>
          ))}
        </Card>
        <Card title="Device health" sub="Black box connectivity and power" icon={WifiHigh} pad={false} footer={<><span>Firmware 4.2.1 is the latest</span><Link to="/admin/maintenance">Diagnostics</Link></>}>
          <div style={{ padding: 16, borderBottom: '1px solid var(--border)' }}>
            <Donut size={104} thickness={13} data={[
              { label: 'Online', value: k.online, color: 'var(--good)' },
              { label: 'Offline', value: k.offline, color: 'var(--critical)' },
              { label: 'On backup power', value: db.vehicles.filter((v) => v.device.power === 'backup').length, color: 'var(--warning)' },
            ]} center={`${Math.round((k.online / k.total) * 100)}%`} centerSub="online" />
          </div>
          {db.vehicles.filter((v) => !v.device.online || v.device.power === 'backup' || v.device.tamper).map((v) => (
            <Link key={v.id} to={`/admin/vehicles/${v.id}?tab=device`} className="list-row">
              <span className={`ic-box tone-${v.device.online ? 'warning' : 'critical'}`}>{v.device.online ? <BatteryHigh size={16} /> : <WifiSlash size={16} />}</span>
              <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{v.plate}</b><span className="cell-sub">{v.device.online ? (v.device.tamper || 'Running on backup battery') : 'No signal'} · {v.device.serial}</span></div>
              <span className="subtle" style={{ fontSize: 12 }}>{ago(v.device.lastComm)}</span>
            </Link>
          ))}
        </Card>
      </div>
    </>
  )
}
