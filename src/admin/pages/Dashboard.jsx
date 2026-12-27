import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Truck, Path, IdentificationCard, WifiHigh, WifiSlash, ArrowRight, MapTrifold, Lightning, BatteryHigh, Waveform, NavigationArrow,
} from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../../ds/icons.jsx'
import { useFleet, effectiveLimit, limitSetting, heldByRule } from '../../data/store.jsx'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, PageHeader, Button, Empty } from '../../ds/index.jsx'
import { Donut, BarList } from '../../ds/charts.jsx'
import { ago, EVENT_LABEL, fmtTime } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleQuick, LiveDuration, DriverCell, VehicleCell } from '../shared.jsx'
import { Stat } from './SpeedLimits.jsx'

// Operator overview: built around the three core jobs – speed control, live tracking, trips.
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
      online: db.vehicles.filter((v) => v.device?.online).length,
      offline: db.vehicles.filter((v) => v.device && !v.device.online).length,
      recsToday: db.recordings.filter((r) => Date.now() - (r.start ?? r.at ?? 0) < 864e5).length,
      active,
    }
  }, [db])
  const moving = vehicles.filter((v) => v.live.motion === 'moving').length
  const heldList = vehicles.filter((v) => effectiveLimit(v))
  const limited = heldList.length
  const byOwn = heldList.filter((v) => !heldByRule(v))
  const fixed = byOwn.filter((v) => limitSetting(v)?.mode === 'fixed').length
  const road = byOwn.filter((v) => limitSetting(v)?.mode === 'road').length
  const group = heldList.length - byOwn.length

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const selV = vehicles.find((v) => v.id === sel)

  const evCounts = {}
  db.trips.forEach((t) => t.events.forEach((e) => { evCounts[e.type] = (evCounts[e.type] || 0) + 1 }))
  const scored = db.drivers.filter((d) => d.safetyScore != null)
  const risk = [
    { label: 'Low risk (85+)', value: scored.filter((d) => d.safetyScore >= 85).length, color: 'var(--good)' },
    { label: 'Moderate (75–84)', value: scored.filter((d) => d.safetyScore >= 75 && d.safetyScore < 85).length, color: 'var(--warning)' },
    { label: 'High (65–74)', value: scored.filter((d) => d.safetyScore >= 65 && d.safetyScore < 75).length, color: 'var(--serious)' },
    { label: 'Severe (<65)', value: scored.filter((d) => d.safetyScore < 65).length, color: 'var(--critical)' },
  ]
  const attention = db.vehicles.filter((v) => v.device && (!v.device.online || v.device?.power === 'backup' || v.device?.tamper)).sort((a, b) => (b.device.lastComm || 0) - (a.device.lastComm || 0))

  return (
    <>
      <PageHeader title={`${greet}, ${me.name.split(' ')[0]}`} sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        actions={<><Button icon={MapTrifold} onClick={() => nav('/admin/live')}>Live tracking</Button><Button variant="primary" icon={Speedometer} onClick={() => nav('/admin/speed-limits')}>Speed limits</Button></>} />

      <div className="dash-grid">
        <div className="dash-col dash-main">
          <Card title="Live fleet map" sub="Select a truck to see it in detail" icon={MapTrifold} pad={false}
            actions={<Link to="/admin/live" className="btn btn-ghost btn-sm btn-soft" style={{ textDecoration: 'none' }}>Open live tracking <ArrowRight size={14} /></Link>}>
            <div style={{ position: 'relative' }}>
              <FleetMap vehicles={vehicles} selectedId={sel} onSelect={setSel} height={440} />
              {selV && <div className="map-overlay-card"><VehicleQuick v={selV} onClose={() => setSel(null)} /></div>}
            </div>
          </Card>
          <Card title="Active trips" icon={Path} pad={false} className="card-ic"
            actions={<Link to="/admin/trips" className="btn btn-ghost btn-sm btn-soft" style={{ textDecoration: 'none' }}>All trips <ArrowRight size={14} /></Link>}
            footer={<span>{k.active.length > 8 ? `Latest 8 of ${k.active.length.toLocaleString()} active trips` : 'Trips start when a driver scans the truck QR code'}</span>}>
            {k.active.length === 0 ? <Empty icon={Path} title="No active trips">Trips appear here as soon as a driver confirms a truck in the app.</Empty> : (
              <div className="table-wrap">
                <table className="table stack">
                  <thead><tr><th>Truck</th><th>Driver</th><th>Duration</th></tr></thead>
                  <tbody>
                    {[...k.active].sort((a, b) => b.start - a.start).slice(0, 8).map((t) => {
                      return (
                        <tr key={t.id} className="clickable" onClick={() => nav(`/admin/trips/${t.id}`)}>
                          <td data-label="Truck"><VehicleCell v={V[t.vehicleId]} sub={t.id} /></td>
                          <td data-label="Driver"><DriverCell d={D[t.driverId]} noAvatar /></td>
                                                    <td data-label="Duration"><div className="cell-stack"><LiveDuration start={t.start} /><span className="cell-sub tnum">from {fmtTime(t.start)}</span></div></td>
                            </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
        <div className="dash-col dash-side">
          <div className="card sl-stats dash-stats">
            <Stat label="Speed limited" value={limited} of={k.total} onClick={() => nav('/admin/speed-limits')}
              parts={[[fixed, 'Fixed', 'a'], [road, 'Road', 'b'], [group, 'Group', 'c']]} total={k.total} />
            <Stat label="Moving now" value={moving} of={k.total} onClick={() => nav('/admin/live')}
              parts={[[moving, 'Moving', 'a'], [Math.max(0, k.onTrip - moving), 'Stopped', 'c']]} total={k.total} />
            <Stat label="Trips in progress" value={k.active.length} onClick={() => nav('/admin/trips')}
              parts={[[k.active.length, 'Active', 'a']]} total={k.total} note={`${db.trips.length} trips in the last 30 days`} />
            <Stat label="Black boxes online" value={k.online} of={k.total} warn={k.offline > 0} onClick={() => nav('/admin/live')}
              parts={[[k.online, 'Online', 'a'], [k.offline, 'Offline', 'w']]} total={k.total} />
          </div>
          <Card title="Driver risk" sub={`${scored.length} rated drivers · 30 days`} icon={IdentificationCard}
            footer={<><span>Weighted violations per 100 km</span><Link to="/admin/behavior">Details</Link></>}>
            <Donut data={risk} centerSub="drivers" />
          </Card>
          <Card title="Black boxes needing attention" sub={attention.length > 3 ? `Latest 3 of ${attention.length.toLocaleString()} trucks` : `${attention.length} trucks`} icon={WifiHigh} pad={false}
            footer={<><span>{k.recsToday} recordings in the last 24 h</span><Link to="/admin/audio"><Waveform size={13} /> Recordings</Link></>}>
            {attention.length === 0 && <Empty icon={WifiHigh} title="All black boxes are healthy" />}
            {attention.slice(0, 3).map((v) => (
              <Link key={v.id} to={`/admin/live/${v.id}?tab=device`} className="list-row">
                <span className={`ic-box tone-${v.device?.online ? 'warning' : 'critical'}`}>{v.device?.online ? <BatteryHigh size={16} /> : <WifiSlash size={16} />}</span>
                <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{v.plate}</b><span className="cell-sub">{v.device?.online ? (v.device?.tamper || 'Running on backup battery') : 'No signal'} · {v.device?.serial}</span></div>
                <span className="subtle" style={{ fontSize: 12 }}>{ago(v.device?.lastComm)}</span>
              </Link>
            ))}
          </Card>
          <Card title="Most frequent violations" sub="All trips · 30 days" icon={Lightning}
            footer={<><span>{Object.values(evCounts).reduce((x, y) => x + y, 0)} events in total</span><Link to="/admin/behavior">Details</Link></>}>
            <BarList data={Object.entries(evCounts).sort((a, b) => b[1] - a[1]).map(([t, c]) => ({ label: EVENT_LABEL[t], value: c }))} unit=" events" />
          </Card>
        </div>
      </div>
    </>
  )
}
