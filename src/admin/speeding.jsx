import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Path, Speedometer, ArrowSquareOut, CheckCircle, CircleNotch } from '@phosphor-icons/react'
import { useFleet, limitSetting } from '../data/store.jsx'
import { CITY_SPEED } from '../data/seed.js'
import { Card, Button, Modal, useToast } from '../ds/index.jsx'
import { useLookups } from './shared.jsx'
import { limitBlocker, limitLabel } from './speedLimit.jsx'

const SHOWN = 5 // trucks on the card; the rest are in "Show all"
const REVEAL_MS = 900 // new trucks join one at a time, about one per second
const HOLD_MS = 20000 // a truck stays listed for 20 s after it drops back under, so rows don't jump away mid-click

// Trucks going faster than the posted limit where they are right now.
export function Speeding({ vehicles, onLimit }) {
  const { db, actions } = useFleet()
  const { D } = useLookups()
  const toast = useToast()
  const seen = useRef({}) // id -> { lastOver, peak }
  const [confirm, setConfirm] = useState(false)
  const [all, setAll] = useState(false)
  const cleared = useRef({}) // id -> time it was sent to road speed from this card
  const shown = useRef(new Set()) // trucks already on the card
  const lastReveal = useRef(0)
  const [done, setDone] = useState(null) // { n, at } after "All to road speed"
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])

  const now = Date.now()
  vehicles.forEach((v) => {
    const over = v.live.motion === 'moving' && v.live.roadLimit != null && v.live.speed > v.live.roadLimit
    if (over) seen.current[v.id] = { lastOver: now, peak: Math.max(seen.current[v.id]?.peak || 0, v.live.speed - v.live.roadLimit) }
  })
  const waiting = vehicles
    .filter((v) => !(cleared.current[v.id] && (v.speedLimit?.status === 'pending' || now - cleared.current[v.id] < HOLD_MS)))
    .filter((v) => seen.current[v.id] && now - seen.current[v.id].lastOver < HOLD_MS)
    .map((v) => ({ v, over: v.live.motion === 'moving' && v.live.speed > v.live.roadLimit, by: v.live.speed - v.live.roadLimit }))
    .sort((a, b) => (b.over - a.over) || (b.by - a.by))
  // Let at most one new truck in per REVEAL_MS, so arrivals read one by one.
  const ids = new Set(waiting.map((x) => x.v.id))
  shown.current.forEach((id) => { if (!ids.has(id)) shown.current.delete(id) })
  const next = waiting.find((x) => !shown.current.has(x.v.id))
  if (next && now - lastReveal.current >= REVEAL_MS) { shown.current.add(next.v.id); lastReveal.current = now }
  const list = waiting.filter((x) => shown.current.has(x.v.id))
  const nowOver = list.filter((x) => x.over).length
  const canFix = list.filter(({ v }) => !limitBlocker(v) && limitSetting(v)?.mode !== 'road' && v.speedLimit?.status !== 'pending')

  const roadName = (v) => {
    if (v.live.roadLimit === CITY_SPEED && (v.live.progress < 0.06 || v.live.progress > 0.94)) return 'City streets'
    const id = v.live.place?.roads?.[0]
    return db.roads?.find((r) => r.id === id)?.name || 'Open road'
  }

  const limitAll = () => {
    canFix.forEach(({ v }) => { actions.setSpeedLimit(v.id, { mode: 'road' }); cleared.current[v.id] = Date.now(); delete seen.current[v.id] })
    list.filter((x) => !x.over).forEach(({ v }) => { cleared.current[v.id] = Date.now(); delete seen.current[v.id] }) // already back under: nothing left to show
    setDone({ n: canFix.length, at: Date.now() })
    toast('Road speed sent', `${canFix.length} ${canFix.length === 1 ? 'truck' : 'trucks'} will follow each road’s limit once the black box confirms.`, 'info')
    setConfirm(false)
  }

  const row = ({ v, over }) => {
    const d = D[v.driverId]
    const blocked = limitBlocker(v)
    const pending = v.speedLimit?.status === 'pending'
    const st = limitSetting(v)
    const limitNote = pending ? 'Limit on its way' : st ? `Limit: ${limitLabel(v)}` : 'No limit set'
    return (
      <li key={v.id} className={over ? '' : 'calm'}>
        <span className="spd-speed tnum" title={`${v.live.speed} km/h on a ${v.live.roadLimit} km/h road`}><b>{v.live.speed ?? '—'}</b>/{v.live.roadLimit}</span>
        <span className="spd-who">
          <span className="row" style={{ gap: 6 }}>
            <Link to={`/admin/live/${v.id}`} className="spd-plate">{v.plate}</Link>
            {!over && <span className="spd-back">Back under</span>}
            {pending && <CircleNotch size={12} className="spin subtle" aria-label="Limit on its way" />}
          </span>
          <span className="cell-sub" title={`${d ? d.name : 'No driver'} · ${roadName(v)} · ${limitNote}`}>{d ? d.name : 'No driver'} · {roadName(v)}</span>
        </span>
        <span className="spd-act">
          <Link to={`/admin/live/${v.id}`} className="btn btn-ghost btn-sm btn-icon" aria-label={`Open ${v.plate}`} title="Open profile"><ArrowSquareOut size={15} /></Link>
          {blocked ? <span className="btn btn-ghost btn-sm btn-icon" aria-disabled="true" title="Cannot be limited: BX-300 Lite or no black box"><Speedometer size={15} /></span>
            : <Button size="sm" variant="secondary" icon={Speedometer} disabled={pending} onClick={() => { setAll(false); onLimit(v.id) }} aria-label={`Limit speed of ${v.plate}`} title={`Limit speed · ${limitNote}`} />}
        </span>
      </li>
    )
  }

  return (
    <Card className="spd-card" pad={false}
      title={<>Speeding now{nowOver > 0 && <span className="spd-count tnum" aria-label={`${nowOver} speeding`}>{nowOver}</span>}</>}
      actions={list.length > 0 && <Button size="sm" variant="secondary" className="spd-showall" onClick={() => setAll(true)}>Show all {list.length}</Button>}>
      {list.length === 0 ? (
        <div className="spd-empty" role="status">
          <span className="spd-empty-ic"><CheckCircle size={26} /></span>
          {done && now - done.at < 60000 ? (
            <>
              <b>{done.n} {done.n === 1 ? 'truck' : 'trucks'} held to road speed</b>
              <span>Each one slows to the road’s limit once its black box confirms. Anyone who speeds next shows up here.</span>
            </>
          ) : (
            <>
              <b>Everyone is within the limit</b>
              <span>Trucks show up here, one by one, the moment they go over the road’s limit.</span>
            </>
          )}
        </div>
      ) : (
        <>
        <ul className="spd-list">{list.slice(0, SHOWN).map(row)}</ul>
        <div className="spd-more">
          <Button size="sm" variant="primary" icon={Path} disabled={canFix.length === 0} onClick={() => setConfirm(true)}
            title={canFix.length ? 'Hold every listed truck to the posted limit of its road' : 'Every listed truck is already on road speed, waiting for its box, or cannot be limited'}>All to road speed</Button>
        </div>
        </>
      )}
      <Modal open={all && list.length > 0} onClose={() => setAll(false)} icon={Speedometer} title={`Speeding now · ${list.length} ${list.length === 1 ? 'truck' : 'trucks'}`}
        description="Trucks over the posted limit of the road they are on, fastest first."
        footer={<>{canFix.length > 0 && <Button variant="primary" icon={Path} onClick={() => { setAll(false); setConfirm(true) }}>All to road speed</Button>}<Button onClick={() => setAll(false)}>Close</Button></>}>
        <ul className="spd-list spd-all">{list.map(row)}</ul>
      </Modal>
      <Modal open={confirm} onClose={() => setConfirm(false)} icon={Path} tone="info" title={`Hold ${canFix.length} ${canFix.length === 1 ? 'truck' : 'trucks'} to road speed?`}
        description="Each truck will follow the posted limit of the road it is on, and keep doing so until you change it."
        footer={<><Button onClick={() => setConfirm(false)}>Cancel</Button><Button variant="primary" icon={Path} onClick={limitAll}>Limit {canFix.length} to road speed</Button></>}>
        <div className="spd-chips">{canFix.map(({ v }) => <span key={v.id} className="chip">{v.plate} · {v.live.speed} of {v.live.roadLimit}</span>)}</div>
        {list.length > canFix.length && <span className="hint">{list.length - canFix.length} other {list.length - canFix.length === 1 ? 'truck is' : 'trucks are'} left out: already on road speed, waiting for the box, or cannot be limited.</span>}
      </Modal>
    </Card>
  )
}
