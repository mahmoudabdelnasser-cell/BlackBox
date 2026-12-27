import { useEffect, useMemo, useState } from 'react'
import { Truck } from '@phosphor-icons/react'
import FleetMap from '../../ds/FleetMap.jsx'
import { PageHeader, Search, Seg, Badge, Card, Empty } from '../../ds/index.jsx'
import { MOTION } from '../../data/format.js'
import { useLiveVehicles, useLookups, VehicleQuick } from '../shared.jsx'
import { ROUTES } from '../../data/seed.js'
import { CITIES } from '../../data/geo.js'

export default function LiveTracking() {
  const vehicles = useLiveVehicles()
  const { D } = useLookups()
  const [q, setQ] = useState('')
  const [f, setF] = useState('all')
  const [sel, setSel] = useState(null)
  // the list draws rows in pages as you scroll, so a fleet of thousands stays quick
  const PAGE = 60
  const [limit, setLimit] = useState(PAGE)
  useEffect(() => { setLimit(PAGE) }, [f, q])
  const onScroll = (e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 300) setLimit((n) => n + PAGE) }

  const list = useMemo(() => vehicles.filter((v) => (f === 'all' || v.live.motion === f) && `${v.plate} ${v.make} ${v.model} ${D[v.driverId]?.name || ''}`.toLowerCase().includes(q.toLowerCase())), [vehicles, f, q, D])
  const selV = vehicles.find((v) => v.id === sel)
  const counts = vehicles.reduce((a, v) => { a[v.live.motion] = (a[v.live.motion] || 0) + 1; return a }, {})

  return (
    <>
      <PageHeader title="Live tracking" sub="Real-time GPS position of every black box. Positions refresh every 2 seconds." />
      <Card pad={false}>
        <div className="g-live">
          <div className="live-list" style={{ borderInlineEnd: '1px solid var(--border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="col" style={{ padding: 12, borderBottom: '1px solid var(--border)', gap: 10 }}>
              <Search value={q} onChange={setQ} placeholder="Plate, model or driver" width="100%" />
              <Seg value={f} onChange={setF} options={[
                { value: 'all', label: `All ${vehicles.length}` }, { value: 'moving', label: `Moving ${counts.moving || 0}` },
                { value: 'idle', label: `Idle ${counts.idle || 0}` }, { value: 'stopped', label: `Stopped ${counts.stopped || 0}` }, { value: 'offline', label: `Offline ${counts.offline || 0}` },
              ]} />
            </div>
            <div style={{ overflowY: 'auto', flex: 1 }} onScroll={onScroll}>
              {list.length === 0 && <Empty icon={Truck} title="No vehicles match">Change the search or status filter.</Empty>}
              {list.slice(0, limit).map((v) => {
                const m = MOTION[v.live.motion]
                const d = D[v.driverId]
                return (
                  <button key={v.id} className={`list-row ${sel === v.id ? 'active' : ''}`} onClick={() => setSel(v.id)}>
                    <span className={`ic-box tone-${m.tone}`}><Truck size={16} /></span>
                    <div className="cell-stack grow" style={{ minWidth: 0 }}>
                      <b style={{ fontWeight: 650 }}>{v.plate}</b>
                      <span className="cell-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {d ? d.name : 'No driver'} · {v.tripId ? `${Math.round(v.live.progress * 100)}% to ${CITIES[ROUTES[v.live.trip.routeKey].to].name}` : v.parkedAt?.label}
                      </span>
                    </div>
                    <div className="col" style={{ alignItems: 'flex-end', gap: 3 }}>
                      <Badge tone={m.tone}>{m.label}</Badge>
                      <span className="subtle tnum" style={{ fontSize: 11.5 }}>{v.live.speed != null ? `${v.live.speed} km/h` : '—'}</span>
                    </div>
                  </button>
                )
              })}
              {list.length > limit && <div className="subtle" style={{ padding: '12px 16px', fontSize: 12.5, textAlign: 'center' }}>Showing {limit} of {list.length.toLocaleString()} · scroll for more</div>}
            </div>
          </div>
          <div style={{ position: 'relative', minHeight: 520 }}>
            <FleetMap vehicles={list} selectedId={sel} onSelect={setSel} height="100%"
              routes={selV?.live.trip ? [{ path: selV.live.route.path, travelled: selV.live.travelled }] : []} />
            {selV && <div className="map-overlay-card"><VehicleQuick v={selV} onClose={() => setSel(null)} /></div>}
          </div>
        </div>
      </Card>
    </>
  )
}
