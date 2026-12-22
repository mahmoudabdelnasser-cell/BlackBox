import { CITIES } from '../../data/geo.js'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Truck, Path, IdentificationCard, WifiHigh, WifiSlash, ArrowRight, MapTrifold, Lightning, BatteryHigh, Speedometer, Waveform, MapPin, UsersFour, NavigationArrow,
} from '@phosphor-icons/react'
import { useFleet, effectiveLimit, limitSetting } from '../../data/store.jsx'
import { ruleLabel } from '../../data/speedRules.js'
import FleetMap from '../../ds/FleetMap.jsx'
import { Card, KPI, PageHeader, Badge, Button, Empty } from '../../ds/index.jsx'
import { Donut, BarList } from '../../ds/charts.jsx'
import { ago, EVENT_LABEL, scoreTone, fmtTime } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleQuick, LiveDuration, DriverCell, VehicleCell, TripLink } from '../shared.jsx'
import { hue } from '../speedLimit.jsx'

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
  const limited = vehicles.filter((v) => effectiveLimit(v)).length
  const fixed = vehicles.filter((v) => limitSetting(v)?.mode === 'fixed').length
  const road = vehicles.filter((v) => limitSetting(v)?.mode === 'road').length
  const rules = db.speedRules || []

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
  const attention = db.vehicles.filter((v) => v.device && (!v.device.online || v.device?.power === 'backup' || v.device?.tamper))

  return (
    <>
      <PageHeader title={`${greet}, ${me.name.split(' ')[0]}`} sub={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        actions={<><Button icon={MapTrifold} onClick={() => nav('/admin/live')}>Live tracking</Button><Button variant="primary" icon={Speedometer} onClick={() => nav('/admin/speed-limits')}>Speed limits</Button></>} />

      <div className="kpis">
        <KPI label="Speed limited" value={limited} icon={Speedometer} tone="neutral" sub={`${fixed} fixed · ${road} road speed · ${rules.length} group rules`} onClick={() => nav('/admin/speed-limits')} />
        <KPI label="Moving now" value={moving} icon={NavigationArrow} tone="good" sub={`${k.onTrip} of ${k.total} trucks on a trip`} onClick={() => nav('/admin/live')} />
        <KPI label="Trips in progress" value={k.active.length} icon={Path} tone="info" sub={`${db.trips.length} trips in the last 30 days`} onClick={() => nav('/admin/trips')} />
        <KPI label="Black boxes online" value={`${k.online}/${k.total}`} icon={WifiHigh} tone={k.offline ? 'warning' : 'good'} sub={k.offline ? `${k.offline} offline for 30+ min` : 'All reporting'} onClick={() => nav('/admin/live')} />
      </div>

      <div className="g-dash">
        <Card title="Live fleet map" sub="Select a truck to see it in detail" icon={MapTrifold} pad={false}
          actions={<Link to="/admin/live" className="btn btn-ghost btn-sm" style={{ textDecoration: 'none' }}>Open live tracking <ArrowRight size={14} /></Link>}>
          <div style={{ position: 'relative' }}>
            <FleetMap vehicles={vehicles} selectedId={sel} onSelect={setSel} height={440} />
            {selV && <div className="map-overlay-card"><VehicleQuick v={selV} onClose={() => setSel(null)} /></div>}
          </div>
        </Card>

        <Card title="Speed control" sub={`${limited} of ${k.total} trucks held`} icon={Speedometer} pad={false}
          footer={<><span>Changes reach the black box in seconds</span><Link to="/admin/speed-limits">Manage</Link></>}>
          <div className="dash-split">
            <div><span className="ds-v tnum">{fixed}</span><span className="ds-l">Fixed limit</span></div>
            <div><span className="ds-v tnum">{road}</span><span className="ds-l">Road speed</span></div>
            <div><span className="ds-v tnum">{rules.length}</span><span className="ds-l">Group rules</span></div>
          </div>
          {rules.length === 0 && <Empty icon={UsersFour} title="No group rules">Hold a whole truck type, cargo or road to one speed.</Empty>}
          {rules.map((r) => (
            <Link key={r.id} to="/admin/speed-limits" className="list-row">
              <span className="ic-box tone-neutral">{r.where?.road?.length ? <MapPin size={16} /> : <UsersFour size={16} />}</span>
              <div className="cell-stack grow" style={{ minWidth: 0 }}>
                <b style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ruleLabel(r, db.roads, db.vehicles)}</b>
                <span className="cell-sub">{r.status === 'pending' ? 'Sending to the trucks…' : `Applied ${ago(r.appliedAt || r.at)}`}</span>
              </div>
              <span className="kmh-pill" style={{ '--c': hue(r.kmh) }}>{r.kmh}</span>
            </Link>
          ))}
        </Card>
      </div>

      <Card title="Trips in progress" sub={`${k.active.length} active`} icon={Path} pad={false}
        footer={<><span>Trips start when a driver scans the truck QR code</span><Link to="/admin/trips">All trips</Link></>}>
        {k.active.length === 0 ? <Empty icon={Path} title="No trips in progress">Trips appear here as soon as a driver confirms a truck in the app.</Empty> : (
          <div className="table-wrap">
            <table className="table stack">
              <thead><tr><th>Trip</th><th>Truck</th><th>Driver</th><th>Started</th><th>Duration</th><th>Progress</th></tr></thead>
              <tbody>
                {k.active.map((t) => {
                  const lv = vehicles.find((v) => v.id === t.vehicleId)
                  const pct = Math.round(lv.live.progress * 100)
                  return (
                    <tr key={t.id} className="clickable" onClick={() => nav(`/admin/trips/${t.id}`)}>
                      <td data-label="Trip"><TripLink id={t.id} /></td>
                      <td data-label="Truck"><VehicleCell v={V[t.vehicleId]} sub={V[t.vehicleId].type} /></td>
                      <td data-label="Driver"><DriverCell d={D[t.driverId]} /></td>
                      <td data-label="Started" className="tnum">{fmtTime(t.start)}</td>
                      <td data-label="Duration"><LiveDuration start={t.start} /></td>
                      <td data-label="Progress" style={{ minWidth: 200 }}>
                        <div className="cell-stack" style={{ gap: 6 }}>
                          <span className="row between" style={{ fontSize: 12 }}><span className="muted">{t.destinationDefined ? `To ${CITIES[t.to].name}` : 'No set destination'}</span><span className="tnum">{lv.live.motion === 'idle' ? <Badge tone="warning">Idle</Badge> : `${lv.live.speed} km/h`}</span></span>
                          <div className="meter"><i style={{ width: `${pct}%` }} /></div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="g-3">
        <Card title="Driver risk" sub={`${scored.length} rated drivers · 30 days`} icon={IdentificationCard}
          footer={<><span>Weighted violations per 100 km</span><Link to="/admin/behavior">Details</Link></>}>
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
        <Card title="Black boxes needing attention" sub={`${attention.length} trucks`} icon={WifiHigh} pad={false}
          footer={<><span>{k.recsToday} recordings in the last 24 h</span><Link to="/admin/audio"><Waveform size={13} /> Recordings</Link></>}>
          {attention.length === 0 && <Empty icon={WifiHigh} title="All black boxes are healthy" />}
          {attention.map((v) => (
            <Link key={v.id} to={`/admin/live/${v.id}?tab=device`} className="list-row">
              <span className={`ic-box tone-${v.device?.online ? 'warning' : 'critical'}`}>{v.device?.online ? <BatteryHigh size={16} /> : <WifiSlash size={16} />}</span>
              <div className="cell-stack grow"><b style={{ fontWeight: 600 }}>{v.plate}</b><span className="cell-sub">{v.device?.online ? (v.device?.tamper || 'Running on backup battery') : 'No signal'} · {v.device?.serial}</span></div>
              <span className="subtle" style={{ fontSize: 12 }}>{ago(v.device?.lastComm)}</span>
            </Link>
          ))}
        </Card>
      </div>
    </>
  )
}
