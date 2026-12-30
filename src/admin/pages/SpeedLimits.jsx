import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, FunnelSimple, PencilSimple, UsersFour, Truck, MapPin } from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../../ds/icons.jsx'
import { useFleet } from '../../data/store.jsx'
import { limitSetting, heldByRule, effectiveLimit } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Button, Empty } from '../../ds/index.jsx'
import { useLiveVehicles, VehicleCell } from '../shared.jsx'
import { CITY_SPEED } from '../../data/seed.js'

import { SpeedLimitBadge, SpeedLimitModal, limitBlocker } from '../speedLimit.jsx'
import { GroupLimits, Pick, RoadPick } from '../groupLimit.jsx'
import { CARGOS, cargoOf, ruleMatches } from '../../data/speedRules.js'
import { Speeding } from '../speeding.jsx'
import { LooseRoads } from '../looseRoads.jsx'
import { useExp } from '../experience.js'

// One row per truck. The operator forces a maximum speed and changes it at any time.
export default function SpeedLimits() {
  const vehicles = useLiveVehicles()
  const { db } = useFleet()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const NO_WHERE = { type: [], cargo: [], gov: [], road: [] }
  const [where, setWhere] = useState(NO_WHERE) // same fields as a group speed limit
  const [filtersOpen, setFiltersOpen] = useState(false)
  const setW = (k, x) => setWhere((w) => ({ ...w, [k]: x, ...(k === 'gov' ? { road: [] } : {}) }))
  const nFilters = Object.values(where).filter((x) => x.length).length
  const clearAll = () => { setQ(''); setWhere(NO_WHERE) }
  const [editId, setEditId] = useState(null)
  const editing = vehicles.find((v) => v.id === editId)
  const [slot, setSlot] = useState(null) // where the Apply speed limit section opens
  const [toggle, setToggle] = useState(0)
  const [applying, setApplying] = useState(false)
  // Operator v2: Apply speed limit is its own page, with a map to draw a stretch of road on
  const v2 = useExp() === 'v2'
  const openPage = (id) => nav(id ? `/admin/speed-limits/${id}` : '/admin/speed-limits/new')

  const state = (v) => limitBlocker(v) ? 'unsupported' : v.speedLimit?.status === 'pending' ? 'pending' : !limitSetting(v) ? 'none' : limitSetting(v).mode === 'road' ? 'road' : 'limited'
  const count = (k) => vehicles.filter((v) => state(v) === k).length
  // Card figures
  const heldList = vehicles.filter((v) => effectiveLimit(v))
  const held = heldList.length
  const pendingN = count('pending')
  const byOwn = heldList.filter((v) => !heldByRule(v))
  const fixedN = byOwn.filter((v) => limitSetting(v)?.mode === 'fixed').length
  const roadN = byOwn.filter((v) => limitSetting(v)?.mode === 'road').length
  const groupN = heldList.filter((v) => heldByRule(v)).length
  const moving = vehicles.filter((v) => v.live.motion === 'moving')
  const looseMoving = moving.filter((v) => !effectiveLimit(v) && !limitBlocker(v)).length
  const under = moving.filter((v) => v.live.roadLimit == null || v.live.speed <= v.live.roadLimit).length
  const onRoad = vehicles.filter((v) => v.status === 'on_trip')
  const idleOnRoad = onRoad.filter((v) => v.live.motion !== 'moving').length
  const roadName = (v) => {
    if (v.live.roadLimit === CITY_SPEED && (v.live.progress < 0.06 || v.live.progress > 0.94)) return 'City streets'
    const id = v.live.place?.roads?.[0]
    return db.roads?.find((r) => r.id === id)?.name || 'Open road'
  }
  const [multi, setMulti] = useState(null) // truck ids chosen in the table, limited together
  const multiVs = (multi || []).map((id) => vehicles.find((v) => v.id === id)).filter(Boolean)
  const rows = useMemo(() => vehicles.filter((v) => v.status === 'on_trip' && ruleMatches({ where }, v, v.live.place) && `${v.plate} ${v.make} ${v.model}`.toLowerCase().includes(q.toLowerCase())), [vehicles, q, where]) // eslint-disable-line

  const cols = [
    { key: 'plate', header: 'Vehicle', sort: (v) => v.plate, render: (v) => <VehicleCell v={v} /> },
    { key: 'cargo', header: 'Cargo', sort: (v) => cargoOf(v), render: (v) => <span className="sl-cargo">{cargoOf(v)}</span> },
    { key: 'limit', header: 'Speed limit', sort: (v) => !limitSetting(v) ? 999 : limitSetting(v).mode === 'road' ? 0 : limitSetting(v).kmh, render: (v) => limitBlocker(v) ? <span className="subtle">{v.device ? 'Not supported' : 'No black box'}</span> : <span className="cell-stack"><SpeedLimitBadge v={v} />{heldByRule(v) && <span className="cell-sub gl-held" title={`Held to ${effectiveLimit(v)} km/h by ${v.live.rule.label}`}><UsersFour size={13} />Held to {effectiveLimit(v)} by a group</span>}</span> },
    { key: 'speed', header: 'Speed', num: true, sort: (v) => v.live.speed ?? -1, render: (v) => v.live.speed == null ? <span className="subtle">Offline</span> : v.live.motion === 'moving' ? <span className="tnum">{v.live.speed} km/h</span> : <span className="subtle">{v.live.motion === 'idle' ? 'Idle' : 'Parked'}</span> },
    { key: 'road', header: 'Current road', sort: (v) => roadName(v), render: (v) => <span className="sl-road" title={roadName(v)}>{roadName(v)}<span className="cell-sub tnum">{v.live.roadLimit} km/h limit</span></span> },
  ]

  return (
    <>
      <PageHeader title="Speed limits" actions={<Button variant={applying ? 'secondary' : 'primary'} icon={applying ? X : Speedometer} aria-expanded={applying} aria-controls="speed-rule-panel" onClick={() => v2 ? openPage() : setToggle((n) => n + 1)}>{applying ? 'Close' : 'Apply speed limit'}</Button>} sub="Cap the speed of one truck or a whole group. Trucks slow down gradually, never brake." />
      <div ref={setSlot} className="sl-slot" />
      <div className="sl-top">
      {/* the right column has its own flow, so the lists on the left never change its heights */}
      <div className="sl-right">
      <div className="sl-side">
        {v2 ? <LooseRoads vehicles={vehicles} /> : <Speeding vehicles={vehicles} onLimit={setEditId} />}
      </div>
      <div className="card sl-stats">
        <Stat label="Held to a limit" value={held} of={vehicles.length}
          parts={[[fixedN, 'Fixed', 'a'], [roadN, 'Road', 'b'], [groupN, 'Group', 'c']]} total={vehicles.length} />
        <Stat label="Moving with no limit" value={looseMoving} of={moving.length} warn={looseMoving > 0}
          parts={[[looseMoving, 'No limit', 'w']]} total={moving.length} note={looseMoving ? 'Can be limited' : 'All moving trucks held'} />
        <Stat label="Within the road limit" value={moving.length ? Math.round((under / moving.length) * 100) : '—'} unit={moving.length ? '%' : ''}
          parts={[[under, 'Within', 'a']]} total={moving.length} note={`${under} of ${moving.length} moving now`} />
        <Stat label="Vehicles on road" value={onRoad.length} of={vehicles.length} onClick={() => nav('/admin/live')}
          parts={[[onRoad.length - idleOnRoad, 'Moving', 'a'], [idleOnRoad, 'Stopped', 'c']]} total={vehicles.length} />
      </div>
      </div>
      <div className="sl-group"><GroupLimits slot={slot} toggle={toggle} onOpenChange={setApplying} onEdit={v2 ? openPage : undefined} /></div>
      <div className="sl-main">
        <Card pad={false}>
          <DataTable rows={rows} columns={cols} selectable rowKey={(v) => v.id}
            bulkActions={(ids, clear) => <Button size="sm" variant="primary" icon={Speedometer} disabled={!ids.some((id) => !limitBlocker(vehicles.find((v) => v.id === id)))} onClick={() => { setMulti(ids.filter((id) => !limitBlocker(vehicles.find((v) => v.id === id)))); clear() }}>Limit speed</Button>} onRowClick={(v) => nav(`/admin/live/${v.id}?tab=speed`)} pageSize={10} initialSort={{ key: 'plate', dir: 'asc' }}
            toolbar={
              <div className="sl-thead">
                <div className="sl-thead-row">
                  <h3 className="sl-thead-title">Vehicles on trips <span className="sl-thead-n tnum">{rows.length}</span></h3>
                  <Search value={q} onChange={setQ} placeholder="Search plate or model" width={220} />
                  <button type="button" className={`sl-filter-btn${filtersOpen ? ' on' : ''}`} aria-expanded={filtersOpen} aria-controls="sl-filters" aria-label="Filters" title="Filters" onClick={() => setFiltersOpen((o) => !o)}>
                    <FunnelSimple size={18} />{nFilters > 0 && <span className="sl-filter-n tnum">{nFilters}</span>}
                  </button>
                </div>
                <div id="sl-filters" className={`sl-filters${filtersOpen ? ' open' : ''}`} hidden={!filtersOpen}>
                  <fieldset>
                    <legend><Truck size={14} />Which trucks</legend>
                    <div className="gl-fields">
                      <Pick label="Truck type" value={where.type} onChange={(x) => setW('type', x)} any="Any type" placeholder="Search truck types" noun="types"
                        options={[...new Set(db.vehicles.map((v) => v.type))].sort().map((t) => [t, `${t} (${db.vehicles.filter((v) => v.type === t).length})`])} />
                      <Pick label="Cargo" value={where.cargo} onChange={(x) => setW('cargo', x)} any="Any cargo" placeholder="Search cargo" noun="cargos"
                        options={CARGOS.map((c) => [c, `${c} (${db.vehicles.filter((v) => cargoOf(v) === c).length})`])} />
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend><MapPin size={14} />Where</legend>
                    <div className="gl-fields">
                      <Pick label="Governorate" value={where.gov} onChange={(x) => setW('gov', x)} any="Anywhere" placeholder="Search governorates" noun="governorates"
                        options={db.roads.filter((r) => r.level === 'gov').sort((a, b) => a.name.localeCompare(b.name)).map((g) => [g.id, g.name, g.nameAr])} />
                      <RoadPick value={where.road} gov={where.gov} onChange={(x) => setW('road', x)} vehicles={vehicles} />
                    </div>
                  </fieldset>
                  {nFilters > 0 && <div className="sl-filters-f"><Button size="sm" variant="ghost" icon={X} onClick={clearAll}>Clear filters</Button></div>}
                </div>
              </div>
            }
            empty={<Empty icon={Speedometer} title="No trucks on trips match" action={<Button onClick={clearAll}>Clear filters</Button>} />} />
        </Card>
      </div>
      </div>
      {multiVs.length > 0 && <SpeedLimitModal vs={multiVs} open onClose={() => setMulti(null)} />}
      {editing && <SpeedLimitModal key={editing.id} v={editing} open onClose={() => setEditId(null)} />}
    </>
  )
}

// One figure in the stats strip: label, big number, a thin bar of its share, and a legend or note.
export function Stat({ label, value, of, unit, parts, total, note, warn, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`sl-stat${warn ? ' warn' : ''}`} {...(onClick ? { type: 'button', onClick } : {})}>
      <span className="sl-stat-label">{label}</span>
      <span className="sl-stat-value tnum">{value}{unit && <small>{unit}</small>}{of != null && <small>/{of}</small>}</span>
      <span className="sl-bar" aria-hidden="true">
        {parts.map(([n, , tone], i) => n > 0 && <i key={i} className={`t-${tone}`} style={{ width: `${total ? (n / total) * 100 : 0}%` }} />)}
      </span>
      {note ? <span className="sl-stat-note">{note}</span> : (
        <span className="sl-stat-note sl-legend">{parts.filter(([n]) => n > 0).map(([n, name, tone]) => <span key={name}><i className={`t-${tone}`} />{n} {name.toLowerCase()}</span>)}</span>
      )}
    </Tag>
  )
}
