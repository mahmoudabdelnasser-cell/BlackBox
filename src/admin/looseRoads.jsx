import { useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, CircleNotch } from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../ds/icons.jsx'
import { useFleet, effectiveLimit } from '../data/store.jsx'
import { Card, Button } from '../ds/index.jsx'
import { limitBlocker } from './speedLimit.jsx'

// Operator v2: the roads where the most moving trucks have no speed limit, so the operator sees where a road limit
// does the most. "Limit" opens Apply speed limit with the road and its posted speed filled in.
export function LooseRoads({ vehicles }) {
  const { db } = useFleet()
  const nav = useNavigate()
  const rules = db.speedRules || []

  const by = {}
  for (const v of vehicles) {
    const id = v.live.place?.roads?.[0]
    if (v.live.motion !== 'moving' || !id || limitBlocker(v)) continue
    const r = (by[id] ||= { id, moving: 0, loose: 0, over: 0, posted: 0 })
    r.moving++
    r.posted = Math.max(r.posted, v.live.roadLimit || 0) // the ends of a route are city streets, posted lower
    if (effectiveLimit(v)) continue
    r.loose++
    if (v.live.roadLimit != null && v.live.speed > v.live.roadLimit) r.over++
  }
  // Counts are live, but the order only changes when a limit does, so a row never jumps away mid-click
  const order = useRef({ key: null, ids: [] })
  const key = rules.map((r) => `${r.id}:${r.kmh}:${r.status}`).join('|')
  if (order.current.key !== key) order.current = { key, ids: Object.values(by).sort((a, b) => b.loose - a.loose).map((r) => r.id) }
  const names = useMemo(() => Object.fromEntries((db.roads || []).map((r) => [r.id, r.name])), [db.roads])
  const rank = (id) => { const i = order.current.ids.indexOf(id); return i < 0 ? 999 : i }
  const list = Object.values(by).filter((r) => r.loose > 0).sort((a, b) => rank(a.id) - rank(b.id))

  return (
    <Card className="lr-card" title="Roads to limit next" sub="Where the most moving trucks have no speed limit" pad={false}>
      {list.length === 0 ? (
        <div className="lr-empty" role="status"><CheckCircle size={26} /><b>Every moving truck has a limit</b><span>Roads show up here when trucks without a limit drive on them.</span></div>
      ) : (
        <ul className="lr-list">
          {list.map((r) => {
            const name = names[r.id] || 'Unnamed road'
            const pending = rules.some((x) => x.status === 'pending' && [].concat(x.where?.road || []).includes(r.id))
            return (
              <li key={r.id}>
                <div className="lr-main">
                  <b className="lr-name" title={name}>{name}</b>
                  <span className="sl-bar" aria-hidden="true"><i className="t-w" style={{ width: `${(r.loose / r.moving) * 100}%` }} /></span>
                  <span className="lr-note tnum">{r.loose} of {r.moving} no limit{r.over > 0 && ` · ${r.over} speeding`}</span>
                </div>
                {pending ? <span className="lr-wait"><CircleNotch size={13} className="spin" />On its way</span>
                  : <Button size="sm" variant="secondary" icon={Speedometer} aria-label={`Limit speed on ${name}`} onClick={() => nav('/admin/speed-limits/new', { state: { road: r.id, kmh: r.posted || undefined } })}>Limit</Button>}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
