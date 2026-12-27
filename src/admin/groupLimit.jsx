import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { UsersFour, PencilSimple, Trash, CheckCircle, Info, CircleNotch, X, Truck, MapPin, CaretDown, MagnifyingGlass, Check } from '@phosphor-icons/react'
import { useFleet, effectiveLimit } from '../data/store.jsx'
import { CARGOS, cargoOf, ruleMatches, ruleLabel, isStanding, whereKey } from '../data/speedRules.js'
import { Button, Badge, Card, Empty, Modal, useToast } from '../ds/index.jsx'
import { ago } from '../data/format.js'
import { ADMINS } from '../data/seed.js'
import { useLiveVehicles } from './shared.jsx'
import { Dial, NumEdit, hue, ink, mood, BURST, limitBlocker } from './speedLimit.jsx'

const PRESETS = [40, 50, 60, 70, 80, 90]
const EMPTY = { type: [], cargo: [], gov: [], road: [], trucks: [] }
const asList = (x) => Array.isArray(x) ? x : x ? [x] : []

// ---------- Group limits: the rules in force, and one expandable section to add or change a rule ----------
// pick: truck ids chosen in the table, to start a rule for exactly those trucks.
// slot: where the hidden rule section opens (under the page header). toggle: changes each time "Apply speed limit" is clicked.
// onEdit: when set (Operator v2), adding or changing a rule opens its own page instead of the panel here.
export function GroupLimits({ pick, onPickUsed, slot, toggle, onOpenChange, compact = false, onEdit }) {
  const { db, actions } = useFleet()
  const toast = useToast()
  const vehicles = useLiveVehicles()
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [where, setWhere] = useState(EMPTY)
  const [kmh, setKmh] = useState(70)
  const [done, setDone] = useState(false)
  const [settled, setSettled] = useState(false) // open and done sliding, so dropdowns can spill out
  const [flash, setFlash] = useState(null)
  const [removing, setRemoving] = useState(null)
  const sectionRef = useRef(null)
  const rules = db.speedRules || []

  const start = (w = EMPTY, k = 70, id = null) => {
    if (onEdit) return onEdit(id)
    const road = asList(w.road)
    setWhere({ type: asList(w.type), cargo: asList(w.cargo), road, trucks: asList(w.trucks),
      gov: asList(w.gov).length ? asList(w.gov) : [...new Set(road.map((r) => govOfRoad(r, db.roads)).filter(Boolean))] }); setKmh(k); setEditId(id); setDone(false); setOpen(true)
    setTimeout(() => sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }
  const close = () => { setSettled(false); setOpen(false); setEditId(null); setDone(false) }
  useEffect(() => { if (pick?.length) { start({ trucks: pick }); onPickUsed?.() } }, [pick]) // eslint-disable-line
  useEffect(() => { if (toggle) { if (open) close(); else start() } }, [toggle]) // eslint-disable-line
  useEffect(() => { onOpenChange?.(open) }, [open]) // eslint-disable-line

  // Roads already lie in their governorates, so once roads are chosen the rule keeps only the roads.
  const rule = where.road.length ? { ...where, gov: [] } : where
  // Who the rule covers right now.
  const trucks = vehicles.filter((v) => v.status !== 'inactive' && ruleMatches({ where: rule }, v, v.live?.place))
  const limitable = trucks.filter((v) => !limitBlocker(v))
  const blocked = trucks.length - limitable.length
  const standing = !!(where.road.length || where.gov.length)
  const twin = rules.find((r) => r.id !== editId && whereKey(r.where) === whereKey(rule))
  const editing = rules.find((r) => r.id === editId)
  const same = editing && whereKey(editing.where) === whereKey(rule) && editing.kmh === kmh
  const moving = limitable.filter((v) => v.live?.motion === 'moving')
  const fastest = moving.length ? Math.max(...moving.map((v) => v.live.speed)) : null
  const faster = moving.filter((v) => v.live.speed > kmh)
  const lower = limitable.filter((v) => { const own = effectiveLimit({ ...v, live: { ...v.live, rule: null } }); return own != null && own < kmh })
  const label = ruleLabel({ where: rule }, db.roads, db.vehicles)
  // Changing the governorates drops chosen roads outside them.
  const set = (k, val) => setWhere((w) => ({ ...w, [k]: val,
    ...(k === 'gov' && val.length ? { road: w.road.filter((r) => val.includes(govOfRoad(r, db.roads))) } : {}) }))

  const save = () => {
    const id = actions.saveSpeedRule({ id: editId, where: rule, kmh })
    setDone(true)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => {
      toast(`${label}: ${kmh} km/h`, standing ? 'Trucks are held to it while they are there. The boxes confirm in a few seconds.' : 'The boxes confirm in a few seconds.', 'good')
      close(); setFlash(id); setTimeout(() => setFlash(null), 2200)
    }, reduce ? 300 : 1300)
  }

  const held = (r) => vehicles.filter((v) => v.live?.rule?.id === r.id).length
  const there = (r) => vehicles.filter((v) => v.status !== 'inactive' && !limitBlocker(v) && ruleMatches(r, v, v.live?.place)).length

  const builder = (
      <div ref={sectionRef} id="speed-rule-panel" className={`gl-expand ${open ? 'open' : ''} ${open && settled ? 'settled' : ''}`} onTransitionEnd={(e) => { if (e.target === e.currentTarget && open) setSettled(true) }} inert={!open} aria-label="Apply speed limit">
        <div className="gl-expand-in"><div className="gl-panel">
          <div className="gl-builder">
            <div className="gl-form">
              <div className="gl-form-h">{editing ? 'Change speed limit' : 'Apply speed limit'}</div>
              <fieldset>
                <legend><Truck size={14} />Which trucks</legend>
                <div className="gl-fields">
                  <Pick label="Truck type" value={where.type} onChange={(x) => set('type', x)} any="Any type" placeholder="Search truck types" noun="types"
                    options={[...new Set(db.vehicles.map((v) => v.type))].sort().map((t) => [t, `${t} (${db.vehicles.filter((v) => v.type === t).length})`])} />
                  <Pick label="Cargo" value={where.cargo} onChange={(x) => set('cargo', x)} any="Any cargo" placeholder="Search cargo" noun="cargos"
                    options={CARGOS.map((c) => [c, `${c} (${db.vehicles.filter((v) => cargoOf(v) === c).length})`])} />
                </div>
                {where.trucks.length > 0 && (
                  <div className="gl-chosen">
                    Only {where.trucks.length === 1 ? db.vehicles.find((v) => v.id === where.trucks[0])?.plate : `${where.trucks.length} chosen trucks`}
                    <button type="button" onClick={() => set('trucks', [])} aria-label="Remove the chosen trucks condition"><X size={13} /></button>
                  </div>
                )}
              </fieldset>
              <fieldset>
                <legend><MapPin size={14} />Where</legend>
                <div className="gl-fields">
                  <Pick label="Governorate" value={where.gov} onChange={(x) => set('gov', x)} any="Anywhere" placeholder="Search governorates" noun="governorates"
                    options={db.roads.filter((r) => r.level === 'gov').sort((a, b) => a.name.localeCompare(b.name)).map((g) => [g.id, g.name, g.nameAr])} />
                  <RoadPick value={where.road} gov={where.gov} onChange={(x) => set('road', x)} vehicles={vehicles} />
                </div>
              </fieldset>
              <div className="gl-sum" aria-live="polite">
                <div className="gl-sentence"><b>{label}</b> <span className="subtle">→</span> <b className="tnum" style={{ color: ink(kmh) }}>{kmh} km/h</b></div>
                <div className="subtle">
                  {trucks.length === 0 ? (standing ? 'No matching trucks are there right now. The rule waits for them.' : 'No trucks match yet.')
                    : <>{limitable.length} {limitable.length === 1 ? 'truck' : 'trucks'} {standing ? 'there right now' : 'match'}{blocked ? ` · ${blocked} cannot be limited` : ''}</>}
                </div>
                {trucks.length > 0 && <div className="gl-plates">{trucks.slice(0, 8).map((v) => <span key={v.id} className={limitBlocker(v) ? 'off' : ''} title={limitBlocker(v) || undefined}>{v.plate}</span>)}{trucks.length > 8 && <span>+{trucks.length - 8}</span>}</div>}
                {twin && <span className="gl-note"><Info size={14} />A rule with these conditions exists ({twin.kmh} km/h). Saving replaces it.</span>}
              </div>
            </div>
            <div className="gl-speed">
              <div className={`sl-stage ${done ? 'done' : ''}`}>
                <Dial kmh={kmh} onChange={(k) => !done && setKmh(k)} now={fastest} />
                <div className="sl-readout">
                  <NumEdit value={kmh} onCommit={setKmh} disabled={done} />
                  <span className="sl-unit">km/h max</span>
                  <span key={mood(kmh)} className="sl-mood" style={{ color: ink(kmh) }}>{mood(kmh)}</span>
                </div>
                {done && (
                  <div className="sl-locked" role="status">
                    {BURST.map((i) => <i key={i} style={{ '--a': `${(i / BURST.length) * 360}deg`, '--c': ['#16a34a', '#f59e0b', '#2563eb', '#e8590c'][i % 4] }} />)}
                    <span className="sl-stamp"><CheckCircle size={30} /></span>
                    <b>Held at {kmh} km/h</b>
                  </div>
                )}
              </div>
              <div className="sl-chips">
                {PRESETS.map((p) => <button key={p} type="button" aria-pressed={kmh === p} onClick={() => setKmh(p)} disabled={done} style={{ '--c': hue(p) }}>{p}</button>)}
              </div>
              <div className="sl-msg gl-msg" aria-live="polite">
                {same ? <span>Nothing changed yet.</span>
                  : faster.length ? <span className="warn"><b>{faster.length === 1 ? `${faster[0].plate} is at ${faster[0].live.speed} km/h.` : `${faster.length} trucks are faster right now.`}</b> {faster.length === 1 ? 'It' : 'They'} will slow down gradually.</span>
                  : lower.length ? <span>{lower.length === 1 ? `${lower[0].plate} has` : `${lower.length} trucks have`} a lower limit of {lower.length === 1 ? 'its' : 'their'} own and {lower.length === 1 ? 'keeps it' : 'keep it'}.</span>
                  : standing ? <span>Trucks that leave go back to their own limit.</span>
                  : <span>Trucks that match later are held to it too.</span>}
              </div>
            </div>
          </div>
          <div className="gl-actions">
            <Button onClick={close} disabled={done}>Cancel</Button>
            <span className="grow" />
            <Button variant="primary" onClick={save} disabled={done || same}>{editing ? `Save · ${kmh} km/h` : `Hold at ${kmh} km/h`}</Button>
          </div>
        </div></div>
      </div>
  )

  return (
    <>
    {slot ? createPortal(builder, slot) : builder}
    <Card title={<>Group limits{rules.length > 0 && <span className="gl-n tnum">{rules.length}</span>}</>} icon={UsersFour} pad={false} className={`gl-card${compact ? ' compact' : ''}`}
      sub={compact ? 'One speed for a whole group of trucks' : 'Rules that hold every matching truck to one speed. Use Apply speed limit to add one.'}>

      {rules.length === 0 ? (
        <div style={{ padding: 16 }}><Empty icon={UsersFour} title="No group limits yet" action={<Button size="sm" onClick={() => start()}>Apply speed limit</Button>}>For example: tankers on the Cairo–Suez Road at 60 km/h.</Empty></div>
      ) : (
        <ul className="gl-rules">
          {rules.map((r) => {
            const n = there(r)
            const h = held(r)
            const name = ruleLabel(r, db.roads, db.vehicles)
            return (
              <li key={r.id} className={`${flash === r.id ? 'flash' : ''} ${editId === r.id && open ? 'editing' : ''}`}>
                <span className="gl-ric">{isStanding(r) ? <MapPin size={18} /> : <UsersFour size={18} />}</span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b className="gl-rname">{name}</b>
                  <span className="gl-rsub">{n} {n === 1 ? 'truck' : 'trucks'} {isStanding(r) ? 'there now' : 'match'}{r.status === 'active' && n > 0 ? ` · ${h} held by it` : ''}</span>
                  {compact && r.status !== 'pending' && <span className="gl-rsub">Set by {ADMINS.find((a) => a.id === r.by)?.name || "unknown"} · {ago(r.at)}</span>}
                </span>
                {r.status === 'pending'
                  ? <Badge tone="info" icon={CircleNotch}>Sending</Badge>
                  : !compact && <span className="gl-rmeta subtle">Set by {ADMINS.find((a) => a.id === r.by)?.name || "unknown"} · {ago(r.at)}</span>}
                <span className="rd-lim tnum gl-rlim" style={{ borderColor: hue(r.kmh) }} aria-label={`${r.kmh} km/h`}>{r.kmh}</span>
                <Button size="sm" icon={PencilSimple} onClick={() => start(r.where, r.kmh, r.id)} disabled={done} aria-label={`Change ${name}`} title="Change">{compact ? null : "Change"}</Button>
                <Button size="sm" variant="ghost" icon={Trash} onClick={() => setRemoving(r)} disabled={done} aria-label={`Remove ${name}`} />
              </li>
            )
          })}
        </ul>
      )}


      <Modal open={!!removing} onClose={() => setRemoving(null)} tone="critical" icon={Trash}
        title={removing ? `Remove the limit for ${ruleLabel(removing, db.roads, db.vehicles)}?` : ''}
        description="The trucks go back to their own limit. Trucks without one can go at any speed again."
        footer={<><Button onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" onClick={() => { actions.removeSpeedRule(removing.id); toast(`${ruleLabel(removing, db.roads, db.vehicles)}: limit removed`, null, 'good'); if (editId === removing.id) close(); setRemoving(null) }}>Remove rule</Button></>} />
    </Card>
    </>
  )
}

const govOfRoad = (id, roads) => { const byId = Object.fromEntries(roads.map((r) => [r.id, r])); let x = byId[id]; while (x && x.level !== 'gov') x = byId[x.parent]; return x?.id || '' }

// A multi-select dropdown with a search box. value: chosen values ([] = any).
// options: [value, label, extra search text?, group?]
// single: pick one value (or none); choosing closes the list.
export function Pick({ label, value, onChange, options, any, disabled, placeholder = 'Search', noun = 'selected', single = false }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const box = useRef(null)
  const input = useRef(null)
  const list = useRef(null)
  const words = q.trim().toLowerCase()
  const shown = [['', any], ...(words ? options.filter(([, t, extra, g]) => `${t} ${extra || ''} ${g || ''}`.toLowerCase().includes(words)) : options)]
  const names = value.map((v) => options.find(([o]) => o === v)?.[1]?.split(' · ')[0].replace(/^— /, '').replace(/ \(\d+\)$/, '')).filter(Boolean)
  const current = !names.length ? any : names.length <= 2 ? names.join(', ') : `${names.length} ${noun}`
  const show = () => { if (disabled) return; setQ(''); setHi(0); setOpen(true); setTimeout(() => input.current?.focus(), 0) }
  const toggle = (v) => {
    if (single) { onChange(v === '' ? [] : [v]); setOpen(false); box.current?.querySelector('.gl-pick-btn')?.focus(); return }
    onChange(v === '' ? [] : value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  }
  useEffect(() => {
    if (!open) return
    const off = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [open])
  useEffect(() => { list.current?.querySelector('[data-hi="1"]')?.scrollIntoView({ block: 'nearest' }) }, [hi, open])
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[hi]) toggle(shown[hi][0]) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); box.current?.querySelector('.gl-pick-btn')?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }
  let lastGroup = null
  return (
    <div className="gl-field" ref={box}>
      <label id={`${id}-l`}>{label}</label>
      <button type="button" className={`input gl-pick-btn ${value.length ? 'set' : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}-l ${id}-v`} disabled={disabled}
        onClick={() => open ? setOpen(false) : show()} onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show() } }}>
        <span id={`${id}-v`} className="gl-pick-val" title={names.length > 2 ? names.join(', ') : undefined}>{current}</span>
        {value.length > 2 && <span className="gl-pick-n">{value.length}</span>}
        <CaretDown size={14} />
      </button>
      {open && (
        <div className="gl-pop">
          <div className="gl-pop-search">
            <MagnifyingGlass size={15} />
            <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setHi(0) }} onKeyDown={key} placeholder={placeholder}
              role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={shown[hi] ? `${id}-o${hi}` : undefined} aria-label={placeholder} />
            {q && <button type="button" onClick={() => { setQ(''); setHi(0); input.current?.focus() }} aria-label="Clear search"><X size={12} /></button>}
          </div>
          <ul ref={list} id={`${id}-list`} role="listbox" aria-multiselectable={!single} aria-labelledby={`${id}-l`} className="gl-pop-list">
            {shown.map(([v, t, , group], i) => {
              const on = v === '' ? !value.length : value.includes(v)
              const head = group && group !== lastGroup ? group : null
              lastGroup = group ?? lastGroup
              return [
                head && <li key={`g${i}`} role="presentation" className="gl-pop-group">{head}</li>,
                <li key={`${v}${i}`} id={`${id}-o${i}`} role="option" aria-selected={on} data-hi={i === hi ? '1' : undefined}
                  className={`${i === hi ? 'hi' : ''} ${v === '' ? 'any' : ''}`} onPointerMove={() => setHi(i)} onClick={() => toggle(v)}>
                  <span className={`gl-box ${v === '' || single ? 'round' : ''}`} aria-hidden="true">{on && <Check size={11} />}</span><span>{t}</span>
                </li>,
              ]
            })}
            {shown.length === 1 && words && <li className="gl-pop-none">No matches for “{q}”</li>}
          </ul>
          {value.length > 0 && !single && (
            <div className="gl-pop-foot">
              <span>{value.length} selected</span>
              <button type="button" onClick={() => onChange([])}>Clear</button>
              <button type="button" className="done" onClick={() => { setOpen(false); box.current?.querySelector('.gl-pick-btn')?.focus() }}>Done</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Streets and branch streets of the road network, in the chosen governorates or all of them.
// Roads with trucks on them now come first. Governorate headings only when two or more governorates are chosen.
export function RoadPick({ value, gov, onChange, vehicles }) {
  const { db } = useFleet()
  const options = useMemo(() => {
    const count = {}
    for (const v of vehicles) for (const rid of v.live?.place?.roads || []) count[rid] = (count[rid] || 0) + 1
    const govs = db.roads.filter((r) => r.level === 'gov' && (!gov.length || gov.includes(r.id))).sort((a, b) => a.name.localeCompare(b.name))
    const grouped = gov.length > 1
    const name = (s) => `${s.level === 'branch' ? '— ' : ''}${s.name} · ${s.limit} km/h${count[s.id] ? ` · ${count[s.id]} ${count[s.id] === 1 ? 'truck' : 'trucks'} now` : ''}`
    const order = (a, b) => (count[b.id] || 0) - (count[a.id] || 0)
    const streetsOf = (g) => db.roads.filter((r) => (r.level === 'street' || r.level === 'branch') && govOfRoad(r.id, db.roads) === g.id).map((st) => [st, g])
    const rows = grouped
      ? govs.flatMap((g) => streetsOf(g).sort(([a], [b]) => order(a, b))) // one block per governorate
      : govs.flatMap(streetsOf).sort(([a], [b]) => order(a, b))           // one list, busiest roads first
    return rows.map(([st, g]) => [st.id, name(st), `${st.nameAr || ''} ${g.name}`, grouped ? g.name : undefined])
  }, [db.roads, vehicles, gov])
  const govName = gov.length === 1 && db.roads.find((r) => r.id === gov[0])?.name
  return <Pick label="Road" value={value} onChange={onChange} any={govName ? `Any road in ${govName}` : gov.length > 1 ? 'Any road in these' : 'Any road'} placeholder="Search roads" options={options} noun="roads" />
}
