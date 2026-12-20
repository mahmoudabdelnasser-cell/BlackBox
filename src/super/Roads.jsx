import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CaretRight, GlobeHemisphereEast, Buildings, Path, GitBranch, Plus, PencilSimple, Trash, ArrowsInSimple, ArrowsOutSimple, Speedometer, WarningCircle, MagnifyingGlass } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { ROAD_LEVELS, STREET_KINDS, ROAD_LIMIT_MIN, ROAD_LIMIT_MAX } from '../data/roads.js'
import { PageHeader, Card, Button, Badge, Modal, Field, Select, Callout, KPI, Empty, useToast } from '../ds/index.jsx'

const ICON = { country: GlobeHemisphereEast, gov: Buildings, street: Path, branch: GitBranch }
const PRESETS = [30, 40, 50, 60, 70, 80, 90, 100]
const hasLimit = (r) => r.level === 'street' || r.level === 'branch'
const validLimit = (n) => Number.isInteger(n) && n >= ROAD_LIMIT_MIN && n <= ROAD_LIMIT_MAX

export default function Roads() {
  const { db } = useFleet()
  const roads = db.roads || []
  const [params, setParams] = useSearchParams()
  const byId = useMemo(() => Object.fromEntries(roads.map((r) => [r.id, r])), [roads])
  const kids = useMemo(() => {
    const m = {}
    for (const r of roads) (m[r.parent] ||= []).push(r)
    for (const k in m) m[k].sort((a, b) => a.level === 'gov' ? a.name.localeCompare(b.name) : 0)
    return m
  }, [roads])
  const root = roads.find((r) => r.level === 'country')
  const selId = byId[params.get('node')] ? params.get('node') : root?.id
  const select = (id) => setParams((p) => { const n = new URLSearchParams(p); n.set('node', id); return n }, { replace: true })

  const count = (lvl) => roads.filter((r) => r.level === lvl).length
  const limits = roads.filter(hasLimit).map((r) => r.limit)

  if (!root) return <><PageHeader title="Road network" /><Card><Empty icon={Path} title="No road network yet" /></Card></>
  return (
    <>
      <PageHeader title="Road network" sub="Every governorate, street and branch street in the country, with the speed limit heavy vehicles must keep on each." />
      <div className="kpis">
        <KPI label="Governorates" value={count('gov')} icon={Buildings} tone="info" />
        <KPI label="Streets" value={count('street')} icon={Path} tone="info" />
        <KPI label="Branch streets" value={count('branch')} icon={GitBranch} tone="info" />
        <KPI label="Speed limits" value={limits.length ? `${Math.min(...limits)}–${Math.max(...limits)}` : '—'} sub="km/h" icon={Speedometer} tone="info" />
      </div>
      <div className="rd-split">
        <Tree root={root} kids={kids} byId={byId} selId={selId} onSelect={select} />
        <Detail node={byId[selId]} kids={kids} byId={byId} onSelect={select} />
      </div>
    </>
  )
}

// ---------- The tree: Country → Governorates → Streets → Branch streets ----------
function Tree({ root, kids, byId, selId, onSelect }) {
  const [open, setOpen] = useState(() => new Set([root.id]))
  const [q, setQ] = useState('')
  const listRef = useRef(null)

  // Opening a node from a link or the detail panel reveals it in the tree.
  useEffect(() => {
    setOpen((o) => { const n = new Set(o); let p = byId[selId]?.parent; while (p) { n.add(p); p = byId[p]?.parent } return n.size === o.size ? o : n })
  }, [selId, byId])

  const needle = q.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!needle) return null
    const keep = new Set()
    const hit = (r) => r.name.toLowerCase().includes(needle) || (r.nameAr || '').includes(q.trim())
    const walk = (r) => { let any = hit(r); for (const c of kids[r.id] || []) if (walk(c)) any = true; if (any) keep.add(r.id); return any }
    walk(root)
    return keep
  }, [needle, q, kids, root])

  // The rows on screen, in order, so arrow keys can move through them.
  const rows = []
  const walk = (r, depth) => {
    if (matches && !matches.has(r.id)) return
    const children = (kids[r.id] || []).filter((c) => !matches || matches.has(c.id))
    const expanded = matches ? children.length > 0 : open.has(r.id)
    rows.push({ r, depth, hasKids: (kids[r.id] || []).length > 0, expanded })
    if (expanded) children.forEach((c) => walk(c, depth + 1))
  }
  walk(root, 1)

  const toggle = (id, force) => setOpen((o) => { const n = new Set(o); (force ?? !n.has(id)) ? n.add(id) : n.delete(id); return n })
  const focusRow = (id) => requestAnimationFrame(() => listRef.current?.querySelector(`[data-id="${id}"]`)?.focus())
  const onKey = (e, i) => {
    const row = rows[i]
    const go = (j) => { if (rows[j]) { e.preventDefault(); onSelect(rows[j].r.id); focusRow(rows[j].r.id) } }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(rows.length - 1)
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (row.hasKids && !row.expanded) toggle(row.r.id, true); else if (row.expanded) go(i + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (row.expanded && !matches) toggle(row.r.id, false); else if (row.r.parent) { onSelect(row.r.parent); focusRow(row.r.parent) } }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (row.hasKids) toggle(row.r.id) }
  }

  const allIds = Object.keys(byId).filter((id) => (kids[id] || []).length)
  return (
    <Card pad={false} className="rd-tree-card">
      <div className="rd-tools">
        <label className="rd-search">
          <MagnifyingGlass size={16} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search in English or Arabic" aria-label="Search roads" />
        </label>
        <Button size="sm" variant="ghost" icon={ArrowsOutSimple} onClick={() => setOpen(new Set(allIds))} disabled={!!matches} aria-label="Expand all" title="Expand all" />
        <Button size="sm" variant="ghost" icon={ArrowsInSimple} onClick={() => setOpen(new Set([root.id]))} disabled={!!matches} aria-label="Collapse all" title="Collapse all" />
      </div>
      {matches && matches.size === 0 ? (
        <div style={{ padding: 16 }}><Empty icon={MagnifyingGlass} title="No roads match" action={<Button size="sm" onClick={() => setQ('')}>Clear search</Button>}>Try another spelling, or search in Arabic.</Empty></div>
      ) : (
        <ul className="rd-tree" role="tree" aria-label="Road network" ref={listRef}>
          {rows.map(({ r, depth, hasKids, expanded }, i) => {
            const Icon = ICON[r.level]
            const sel = r.id === selId
            const n = (kids[r.id] || []).length
            return (
              <li key={r.id} role="treeitem" aria-level={depth} aria-selected={sel} aria-expanded={hasKids ? expanded : undefined}
                data-id={r.id} tabIndex={sel ? 0 : -1} className={`rd-row lv-${r.level} ${sel ? 'sel' : ''}`} style={{ '--d': depth - 1 }}
                onClick={() => onSelect(r.id)} onKeyDown={(e) => onKey(e, i)}>
                <span className={`rd-caret ${hasKids ? '' : 'none'} ${expanded ? 'open' : ''}`}
                  onClick={(e) => { if (!hasKids || matches) return; e.stopPropagation(); toggle(r.id) }}><CaretRight size={12} weight="bold" /></span>
                <Icon size={16} weight={sel ? 'fill' : 'regular'} className="rd-ic" />
                <span className="rd-name">{r.name}<span className="rd-ar" lang="ar" dir="rtl">{r.nameAr}</span></span>
                {hasLimit(r) ? <span className="rd-lim tnum">{r.limit}</span> : n > 0 && <span className="rd-count tnum">{n}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

// ---------- The selected node: its speed limit and what sits under it ----------
function Detail({ node, kids, byId, onSelect }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [form, setForm] = useState(null) // { mode: 'add'|'edit', level, parent?, node? }
  const [removing, setRemoving] = useState(false)
  if (!node) return null
  const Icon = ICON[node.level]
  const lvl = ROAD_LEVELS[node.level]
  const children = kids[node.id] || []
  const childLvl = lvl.child && ROAD_LEVELS[lvl.child]
  const parent = byId[node.parent]
  const path = []
  for (let p = parent; p; p = byId[p.parent]) path.unshift(p)
  const descendants = (() => { let n = 0; const w = (id) => (kids[id] || []).forEach((c) => { n++; w(c.id) }); w(node.id); return n })()

  return (
    <div className="rd-detail" key={node.id}>
      <Card>
        <nav className="rd-crumbs" aria-label="Location in the road network">
          {path.map((p) => <span key={p.id}><button type="button" className="rd-link" onClick={() => onSelect(p.id)}>{p.name}</button><CaretRight size={11} /></span>)}
          <span aria-current="page">{node.name}</span>
        </nav>
        <div className="rd-head">
          <span className={`rd-badge lv-${node.level}`}><Icon size={22} weight="duotone" /></span>
          <div className="grow">
            <h2>{node.name}</h2>
            <div className="rd-head-ar" lang="ar" dir="rtl">{node.nameAr || <span className="subtle" dir="ltr">No Arabic name</span>}</div>
            <div className="rd-tags">
              <Badge tone="neutral" dot={false}>{lvl.label}</Badge>
              {node.level === 'street' && <Badge tone="info" dot={false}>{STREET_KINDS[node.kind]?.label}</Badge>}
              {parent && <span className="subtle">in {parent.name}</span>}
            </div>
          </div>
          <div className="rd-head-act">
            <Button size="sm" icon={PencilSimple} onClick={() => setForm({ mode: 'edit', level: node.level, node })}>Edit</Button>
            {node.level !== 'country' && <Button size="sm" variant="ghost" icon={Trash} onClick={() => setRemoving(true)} aria-label={`Remove ${node.name}`} />}
          </div>
        </div>
        {hasLimit(node) && <LimitEditor node={node} parent={parent} kids={children} onSave={(limit) => { actions.updateRoad(node.id, { limit }); toast(`${node.name}: ${limit} km/h`, 'The new speed limit is saved.', 'good') }} />}
      </Card>

      {childLvl && (
        <Card pad={false} title={`${childLvl.plural[0].toUpperCase()}${childLvl.plural.slice(1)}`} sub={`${children.length} in ${node.name}`} icon={ICON[lvl.child]}
          actions={<Button size="sm" variant="primary" icon={Plus} onClick={() => setForm({ mode: 'add', level: lvl.child, parent: node })}>Add {childLvl.label.toLowerCase()}</Button>}>
          {children.length === 0 ? (
            <div style={{ padding: 16 }}><Empty icon={ICON[lvl.child]} title={`No ${childLvl.plural} yet`}>Add the first {childLvl.label.toLowerCase()} in {node.name}.</Empty></div>
          ) : (
            <ul className="rd-kids">
              {children.map((c) => {
                const CI = ICON[c.level]
                const sub = kids[c.id] || []
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => onSelect(c.id)}>
                      <CI size={16} className="rd-ic" />
                      <span className="rd-name grow">{c.name}<span className="rd-ar" lang="ar" dir="rtl">{c.nameAr}</span></span>
                      {c.level === 'street' && <span className="subtle rd-kind">{STREET_KINDS[c.kind]?.label}</span>}
                      {sub.length > 0 && <span className="subtle tnum rd-kind">{sub.length} {ROAD_LEVELS[ROAD_LEVELS[c.level].child].plural}</span>}
                      {hasLimit(c) && <span className="rd-lim tnum">{c.limit}</span>}
                      <CaretRight size={14} className="subtle" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      {form && <RoadForm {...form} kids={kids} onClose={() => setForm(null)} onDone={(id, msg) => { setForm(null); toast(msg, null, 'good'); if (id) onSelect(id) }} />}

      <Modal open={removing} onClose={() => setRemoving(false)} tone="critical" icon={Trash}
        title={`Remove ${node.name}${descendants ? ` and everything under it` : ''}?`}
        description={descendants ? `${descendants} ${descendants === 1 ? 'road' : 'roads'} under it will be removed too. This cannot be undone.` : 'This cannot be undone.'}
        footer={<><Button onClick={() => setRemoving(false)}>Cancel</Button><Button variant="danger" onClick={() => { const to = node.parent; actions.removeRoad(node.id); setRemoving(false); onSelect(to); toast(`${node.name} removed`, null, 'good') }}>Remove {lvl.label.toLowerCase()}</Button></>} />
    </div>
  )
}

// The speed limit of one street or branch street: type a number or pick a common value.
function LimitEditor({ node, parent, kids, onSave }) {
  const [draft, setDraft] = useState(String(node.limit))
  useEffect(() => setDraft(String(node.limit)), [node.id, node.limit])
  const n = Number(draft)
  const ok = draft !== '' && validLimit(n)
  const changed = ok && n !== node.limit
  const overParent = node.level === 'branch' && parent && ok && n > parent.limit
  const fasterKids = node.level === 'street' && ok ? kids.filter((k) => k.limit > n) : []
  return (
    <form className="rd-limit" onSubmit={(e) => { e.preventDefault(); if (changed) onSave(n) }}>
      <div className="rd-limit-top">
        <div className="rd-sign" aria-hidden="true"><span className="tnum">{ok ? n : '?'}</span></div>
        <Field label="Speed limit for heavy vehicles" error={draft !== '' && !ok ? `Enter a whole number from ${ROAD_LIMIT_MIN} to ${ROAD_LIMIT_MAX}.` : null}>
          <div className="rd-limit-in">
            <input className="input tnum" inputMode="numeric" maxLength={3} value={draft} onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))} aria-label={`Speed limit for ${node.name} in km/h`} />
            <span className="subtle">km/h</span>
            <Button type="submit" variant="primary" size="sm" disabled={!changed}>Save limit</Button>
            {changed && <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(String(node.limit))}>Undo</Button>}
          </div>
        </Field>
      </div>
      <div className="rd-presets" role="group" aria-label="Common speed limits">
        {PRESETS.map((p) => <button key={p} type="button" aria-pressed={n === p} onClick={() => setDraft(String(p))} className="tnum">{p}</button>)}
      </div>
      {overParent && <Callout tone="warning" icon={WarningCircle}>This is faster than {parent.name} ({parent.limit} km/h). Branch streets are usually the same speed or slower.</Callout>}
      {fasterKids.length > 0 && <Callout tone="warning" icon={WarningCircle}>{fasterKids.length === 1 ? `${fasterKids[0].name} is` : `${fasterKids.length} branch streets are`} faster than this ({fasterKids.map((k) => k.limit).join(', ')} km/h). Check {fasterKids.length === 1 ? 'it' : 'them'} after saving.</Callout>}
    </form>
  )
}

// Add or edit a governorate, street or branch street.
function RoadForm({ mode, level, parent, node, kids, onClose, onDone }) {
  const { actions } = useFleet()
  const lvl = ROAD_LEVELS[level]
  const [name, setName] = useState(node?.name || '')
  const [nameAr, setNameAr] = useState(node?.nameAr || '')
  const [kind, setKind] = useState(node?.kind || 'main')
  const startLimit = node?.limit ?? (level === 'street' ? STREET_KINDS.main.limit : level === 'branch' ? Math.min(parent?.limit ?? 40, 40) : null)
  const [limit, setLimit] = useState(startLimit == null ? '' : String(startLimit))
  const [tried, setTried] = useState(false)
  const siblings = (kids[mode === 'add' ? parent.id : node.parent] || []).filter((s) => s.id !== node?.id)
  const dup = siblings.some((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase())
  const needsLimit = level === 'street' || level === 'branch'
  const n = Number(limit)
  const errs = {
    name: !name.trim() ? 'Enter the English name.' : dup ? `There is already a ${lvl.label.toLowerCase()} with this name here.` : null,
    limit: needsLimit && !(limit !== '' && validLimit(n)) ? `Enter a whole number from ${ROAD_LIMIT_MIN} to ${ROAD_LIMIT_MAX}.` : null,
  }
  const submit = (e) => {
    e.preventDefault()
    setTried(true)
    if (errs.name || errs.limit) return
    const data = { name: name.trim(), nameAr: nameAr.trim(), ...(level === 'street' ? { kind } : {}), ...(needsLimit ? { limit: n } : {}) }
    if (mode === 'add') { const id = actions.addRoad(parent.id, level, data); onDone(id, `${data.name} added to ${parent.name}`) }
    else { actions.updateRoad(node.id, data); onDone(null, `${data.name} saved`) }
  }
  const title = mode === 'add' ? `Add a ${lvl.label.toLowerCase()} to ${parent.name}` : `Edit ${node.name}`
  return (
    <Modal open onClose={onClose} title={title} icon={ICON[level]} width={480}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="rd-form">{mode === 'add' ? `Add ${lvl.label.toLowerCase()}` : 'Save changes'}</Button></>}>
      <form id="rd-form" className="rd-form" onSubmit={submit} noValidate>
        <Field label="Name in English" required error={tried ? errs.name : null}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Name in Arabic" hint="Shown to drivers using the app in Arabic.">
          <input className="input" lang="ar" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </Field>
        {level === 'street' && (
          <Field label="Type of street">
            <Select value={kind} label="Type of street" options={Object.entries(STREET_KINDS).map(([value, k]) => ({ value, label: k.label }))}
              onChange={(k) => { if (mode === 'add' && Number(limit) === STREET_KINDS[kind].limit) setLimit(String(STREET_KINDS[k].limit)); setKind(k) }} />
          </Field>
        )}
        {needsLimit && (
          <Field label="Speed limit for heavy vehicles (km/h)" required error={tried ? errs.limit : null}
            hint={level === 'branch' && parent ? `${parent.name} is ${parent.limit} km/h.` : `${ROAD_LIMIT_MIN}–${ROAD_LIMIT_MAX} km/h`}>
            <input className="input tnum" inputMode="numeric" maxLength={3} value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ''))} style={{ width: 120 }} />
          </Field>
        )}
      </form>
    </Modal>
  )
}
