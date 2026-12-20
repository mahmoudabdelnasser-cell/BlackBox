import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Gauge, Info } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Badge, Select, Seg, Callout, Tabs } from '../../ds/index.jsx'
import { LineChart, BarChart, Donut, Sparkline } from '../../ds/charts.jsx'
import { EVENT_LABEL, scoreTone, riskLabel, num } from '../../data/format.js'
import { useLookups, DriverCell, VehicleCell, PERIODS } from '../shared.jsx'
import { ScoreBreakdown } from './DriverProfile.jsx'

const TYPES = ['overspeed', 'harsh_brake', 'rapid_accel', 'sharp_turn', 'idle']

export default function Behavior() {
  const { db } = useFleet()
  const { V } = useLookups()
  const nav = useNavigate()
  const [period, setPeriod] = useState('30')
  const [cmp, setCmp] = useState('drivers')
  const [focus, setFocus] = useState(null)

  const stats = useMemo(() => {
    const per = (key, list) => list.map((x) => {
      const trips = db.trips.filter((t) => t[key] === x.id && t.status !== 'cancelled')
      const evs = trips.flatMap((t) => t.events)
      const km = trips.reduce((a, t) => a + (t.km || 0), 0)
      const by = Object.fromEntries(TYPES.map((k) => [k, evs.filter((e) => e.type === k).length]))
      return { ...x, trips, km, evs: evs.length, by, per100: km ? +((evs.length / km) * 100).toFixed(2) : 0, score: x.safetyScore }
    })
    return { drivers: per('driverId', db.drivers.filter((d) => d.safetyScore != null)), vehicles: per('vehicleId', db.vehicles) }
  }, [db])

  const allEvents = db.trips.flatMap((t) => t.events)
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 86400000); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) })
  const byDay = (type) => days.map((_, i) => allEvents.filter((e) => e.type === type && Math.floor((Date.now() - e.at) / 86400000) === 13 - i).length)
  const scored = stats.drivers
  const avg = Math.round(scored.reduce((a, d) => a + d.score, 0) / scored.length)
  const sel = scored.find((d) => d.id === focus) || [...scored].sort((a, b) => a.score - b.score)[0]

  return (
    <>
      <PageHeader title="Driving behavior" sub="Safety events detected by the black box accelerometer and GPS. Scores are explained, never a bare number."
        actions={<Select value={period} onChange={setPeriod} options={PERIODS} label="Period" width={160} />} />
      <div className="kpis">
        {[['Fleet safety score', avg, `${riskLabel(avg)}`], ['Events per 100 km', ((allEvents.length / Math.max(1, db.trips.reduce((a, t) => a + (t.km || 0), 0))) * 100).toFixed(2), 'All event types'], ['Overspeeding events', allEvents.filter((e) => e.type === 'overspeed').length, 'Most common risk'], ['High-risk drivers', scored.filter((d) => d.score < 75).length, 'Score below 75']].map(([l, v, s], k) => (
          <div key={l} className="kpi"><span className="kpi-label">{l}</span><div className="kpi-value tnum">{v}</div><div className="kpi-sub">{k === 0 ? <Badge tone={scoreTone(avg)}>{s}</Badge> : s}</div></div>
        ))}
      </div>
      <div className="g-dash">
        <Card title="Violations over time" sub="Daily events, last 14 days · one line per event type">
          <LineChart labels={days} series={TYPES.slice(0, 4).map((k) => ({ name: EVENT_LABEL[k], data: byDay(k) }))} />
        </Card>
        <Card title="Risk classification" sub={`${scored.length} rated drivers`}>
          <Donut data={[
            { label: 'Low risk (85+)', value: scored.filter((d) => d.score >= 85).length, color: 'var(--good)' },
            { label: 'Moderate (75–84)', value: scored.filter((d) => d.score >= 75 && d.score < 85).length, color: 'var(--warning)' },
            { label: 'High (65–74)', value: scored.filter((d) => d.score >= 65 && d.score < 75).length, color: 'var(--serious)' },
            { label: 'Severe (<65)', value: scored.filter((d) => d.score < 65).length, color: 'var(--critical)' },
          ]} centerSub="drivers" />
          <div style={{ marginTop: 14 }}><Callout tone="info" icon={Info}>Bands use the 30-day score. Drivers in High or Severe are flagged for coaching.</Callout></div>
        </Card>
      </div>
      <div className="g-side">
        <Card pad={false} title="Comparison" actions={<Seg value={cmp} onChange={setCmp} options={[{ value: 'drivers', label: 'Drivers' }, { value: 'vehicles', label: 'Vehicles' }]} />}>
          {cmp === 'drivers' ? (
            <DataTable rows={stats.drivers} onRowClick={(d) => setFocus(d.id)} initialSort={{ key: 'score', dir: 'asc' }} pageSize={8} columns={[
              { key: 'name', header: 'Driver', sort: (d) => d.name, render: (d) => <DriverCell d={d} /> },
              { key: 'score', header: 'Score', num: true, sort: (d) => d.score, render: (d) => <Badge tone={scoreTone(d.score)}>{d.score}</Badge> },
              { key: 'trend', header: 'Trend', render: (d) => <Sparkline data={[d.score - 5, d.score - 1, d.score - 3, d.score + 2, d.score]} color={d.score < 75 ? 'var(--s8)' : 'var(--s1)'} /> },
              { key: 'risk', header: 'Risk', sort: (d) => d.score, render: (d) => riskLabel(d.score) },
              ...TYPES.slice(0, 4).map((k) => ({ key: k, header: EVENT_LABEL[k].replace('Excessive ', ''), num: true, sort: (d) => d.by[k], render: (d) => d.by[k] || <span className="subtle">0</span> })),
              { key: 'km', header: 'Distance', num: true, sort: (d) => d.km, render: (d) => `${num(d.km)} km` },
            ]} />
          ) : (
            <DataTable rows={stats.vehicles} onRowClick={(v) => nav(`/admin/vehicles/${v.id}?tab=behavior`)} initialSort={{ key: 'per100', dir: 'desc' }} pageSize={8} columns={[
              { key: 'v', header: 'Vehicle', sort: (v) => v.plate, render: (v) => <VehicleCell v={V[v.id]} /> },
              { key: 'score', header: 'Score', num: true, sort: (v) => v.score, render: (v) => <Badge tone={scoreTone(v.score)}>{v.score}</Badge> },
              { key: 'per100', header: 'Events / 100 km', num: true, sort: (v) => v.per100, render: (v) => v.per100 },
              ...TYPES.slice(0, 4).map((k) => ({ key: k, header: EVENT_LABEL[k].replace('Excessive ', ''), num: true, sort: (v) => v.by[k], render: (v) => v.by[k] || <span className="subtle">0</span> })),
            ]} />
          )}
        </Card>
        {sel && (
          <Card title="Why this score?" sub={sel.name}>
            <div className="row" style={{ gap: 10, marginBottom: 14 }}><Badge tone={scoreTone(sel.score)}>{sel.score} · {riskLabel(sel.score)}</Badge><span className="subtle" style={{ fontSize: 12 }}>{sel.trips.length} trips · {num(sel.km)} km</span></div>
            <ScoreBreakdown score={sel.score} trips={sel.trips} />
            <div style={{ marginTop: 12 }}><button className="btn btn-secondary btn-sm" onClick={() => nav(`/admin/drivers/${sel.id}?tab=safety`)}>Open driver profile</button></div>
          </Card>
        )}
      </div>
      <Card title="Events by type and weekday" sub="Where to focus coaching">
        <BarChart labels={['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']} stacked series={TYPES.slice(0, 4).map((k, i) => ({ name: EVENT_LABEL[k], data: [0, 1, 2, 3, 4, 5, 6].map((wd) => allEvents.filter((e) => e.type === k && (new Date(e.at).getDay() + 1) % 7 === wd).length) }))} />
      </Card>
    </>
  )
}

export { Gauge, Tabs }
