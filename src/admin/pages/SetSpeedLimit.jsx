// Operator v2 · Apply speed limit as its own page (no side menu, so the map gets the room).
// Two tabs. "Road or governorate": one speed for whole roads or governorates. "Draw on the map": lines on real roads
// (OpenMapTiles), each with its own colour, speed and card. A line is one section of a road:
//   – on the main road or on a service road (taken from the road clicked; the end snaps to the same kind), and
//   – one way (towards one end) or both ways; on a divided road each direction follows its own carriageway,
//     and with both ways each direction can have its own speed.
// Every section is saved as its own limit. Points are shown and typed as latitude, longitude.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Truck, MapPin, Info, CheckCircle, X, CursorClick, ArrowLeft, ArrowRight, ArrowsLeftRight, Path, ArrowCounterClockwise, ArrowClockwise, Warning } from '@phosphor-icons/react'
import RoadMap, { boundsOf } from './RoadMap.jsx'
import { Button, Tabs, useToast } from '../../ds/index.jsx'
import { useFleet, effectiveLimit, SPEED_MIN, SPEED_MAX } from '../../data/store.jsx'
import { CARGOS, cargoOf, ruleMatches, ruleLabel, whereKey } from '../../data/speedRules.js'
import { ROADS, ROAD_TITLE, roadEnds, coordAt, GOV_AREA, govFit, BBOX } from '../../data/geo.js'
import { routeOneWay, noteHeading, endAtKm, towards, schematicOf, schematicName, kmBetween, lengthKm, LANES, MAIN_CLASSES } from '../../data/roadRoute.js'
import { useLiveVehicles } from '../shared.jsx'
import { Dial, NumEdit, hue, ink, mood, BURST, limitBlocker } from '../speedLimit.jsx'
import { Pick, RoadPick } from '../groupLimit.jsx'

const PRESETS = [40, 50, 60, 70, 80, 90]
// one colour per line, taken in this order (never red: red means speeding)
const LINE_COLORS = ['#2563EB', '#7C3AED', '#0D9488', '#D97706', '#DB2777', '#0891B2', '#65A30D', '#4F46E5']
const MAX_LINES = LINE_COLORS.length
const MIN_KM = 0.2
const asList = (x) => Array.isArray(x) ? x : x ? [x] : []
const ROAD_KEYS = Object.keys(ROAD_TITLE)
const CORRIDOR = [[BBOX.minLng, BBOX.minLat], [BBOX.maxLng, BBOX.maxLat]] // the map opens on the whole freight corridor
const clampKmh = (k) => Math.min(SPEED_MAX, Math.max(SPEED_MIN, k))
const round5 = (path) => path.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)])
const rkey = (p, q) => `${p}|${q}`

// a line: { key, color, lane, a, b, dir, name, kmh, kmhBack, rid, ridBack }
//   a, b: [lng, lat] as clicked (b is null while the end is being placed); dir: 'ab' | 'ba' | 'both'
//   kmh is the speed towards b (or the only speed), kmhBack the speed towards a when dir is 'both'
const lineDone = (l) => l.a != null && l.b != null
const legsOf = (l) => !lineDone(l) ? [] : l.dir === 'ab' ? [[l.a, l.b, 'ab']] : l.dir === 'ba' ? [[l.b, l.a, 'ba']] : [[l.a, l.b, 'ab'], [l.b, l.a, 'ba']]
const snapshot = (where, lines, kmh) => JSON.stringify([where, lines.map((l) => [l.lane, l.a, l.b, l.dir, l.kmh, l.kmhBack]), lines.length ? 0 : kmh])

// the point a fraction f of the way along a path
function pointAlong(path, f) {
  const total = lengthKm(path)
  let left = total * f
  for (let i = 1; i < path.length; i++) {
    const d = kmBetween(path[i - 1], path[i])
    if (left <= d || i === path.length - 1) {
      const t = d ? Math.min(1, left / d) : 0
      return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t]
    }
    left -= d
  }
  return path[0]
}
// how far (km) a point is from a path
function kmToPath(pt, path) {
  const kx = 111.32 * Math.cos((pt[1] * Math.PI) / 180), ky = 110.57
  let best = Infinity
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][0] - pt[0]) * kx, ay = (path[i - 1][1] - pt[1]) * ky
    const bx = (path[i][0] - pt[0]) * kx, by = (path[i][1] - pt[1]) * ky
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
  }
  return best
}

// Limits drawn on the map, grouped back into lines: a line that holds the two ways at two speeds was saved as two
// limits (draw 'ab' and 'ba'). Limits saved before real roads (a stretch of a schematic road) start at its two ends.
const OLD_COLOR = '#52525b' // every line saved earlier is drawn in this one colour
function stretchLines(rules) {
  const groups = new Map()
  for (const r of rules) {
    const s = r.where?.stretch
    if (!s) continue
    const a = s.a || [coordAt(s.road, s.from).lng, coordAt(s.road, s.from).lat]
    const b = s.b || [coordAt(s.road, s.to).lng, coordAt(s.road, s.to).lat]
    const k = s.a ? JSON.stringify([a, b, r.where.type, r.where.cargo, r.where.trucks]) : r.id
    if (!groups.has(k)) groups.set(k, { id: r.id, a, b, s, rules: [] })
    groups.get(k).rules.push(r)
  }
  return [...groups.values()]
}
// one of those groups as a line on this page; orig keeps the limits it came from, so none is left behind on save
function lineFromGroup(g, key, color) {
  const ab = g.rules.find((r) => r.where.stretch.draw === 'ab'), ba = g.rules.find((r) => r.where.stretch.draw === 'ba')
  const r = g.rules[0], w = r.where
  const base = { key, color, lane: g.s.lane || 'main', a: g.a, b: g.b, name: g.s.name || '', ref: '', orig: g.rules.map((x) => x.id),
    who: { type: w.type || [], cargo: w.cargo || [], trucks: w.trucks || [] } }
  if (ab && ba) return { ...base, dir: 'both', kmh: ab.kmh, kmhBack: ba.kmh, rid: ab.id, ridBack: ba.id }
  return { ...base, dir: g.s.draw || 'both', kmh: r.kmh, kmhBack: r.kmh, rid: r.id, ridBack: null }
}
// the ways an old line is driven, each with its limit: [{ d: 'ab' | 'ba', p, q, kmh, id }]
const oldLegs = (g) => g.rules.flatMap((r) => {
  const d = r.where.stretch.draw || 'both'
  const ab = { d: 'ab', p: g.a, q: g.b, kmh: r.kmh, id: r.id, saved: r.where.stretch.geo?.ab }
  const ba = { d: 'ba', p: g.b, q: g.a, kmh: r.kmh, id: r.id, saved: r.where.stretch.geo?.ba }
  return d === 'ab' ? [ab] : d === 'ba' ? [ba] : [ab, { ...ba, same: true }]
})

export default function SetSpeedLimit() {
  const { id: editId } = useParams()
  const { state: navState } = useLocation()
  const nav = useNavigate()
  const { db, actions } = useFleet()
  const toast = useToast()
  const vehicles = useLiveVehicles()
  const rules = db.speedRules || []
  const editing = rules.find((r) => r.id === editId)

  const [where, setWhere] = useState(() => {
    const w = editing?.where || { trucks: navState?.trucks, road: navState?.road }
    return { type: asList(w.type), cargo: asList(w.cargo), gov: asList(w.gov), road: asList(w.road), trucks: asList(w.trucks) }
  })
  // editing a drawn limit opens its whole line (both ways when it was saved as two limits); the page's truck conditions are its own
  const [lines, setLines] = useState(() => {
    const g = editing?.where?.stretch && stretchLines(rules).find((x) => x.rules.some((r) => r.id === editing.id))
    if (!g) return []
    const { who: _, ...l } = lineFromGroup(g, 1, LINE_COLORS[0])
    return [l]
  })
  const [sel, setSel] = useState(() => (editing?.where?.stretch ? 1 : null))
  // undo / redo for the lines: every change keeps the lines as they were before it
  const [hist, setHist] = useState({ past: [], future: [] })
  const change = (fn) => {
    const next = fn(lines)
    if (next === lines) return
    setHist((h) => ({ past: [...h.past.slice(-49), lines], future: [] }))
    setLines(next)
  }
  const restore = (to) => { setLines(to); setHover(null); setGrabbed(null); setSel((k) => (to.some((l) => l.key === k) ? k : to[to.length - 1]?.key ?? null)) }
  const undo = () => { if (!hist.past.length || done) return; const to = hist.past[hist.past.length - 1]; setHist({ past: hist.past.slice(0, -1), future: [lines, ...hist.future] }); restore(to) }
  const redo = () => { if (!hist.future.length || done) return; const [to, ...rest] = hist.future; setHist({ past: [...hist.past, lines], future: rest }); restore(to) }
  const [hover, setHover] = useState(null)
  // the end of a line being moved (clicked or dragged): { key, end: 'a' | 'b' }
  const [grabbed, setGrabbed] = useState(null)
  const [kmh, setKmh] = useState(editing?.kmh ?? navState?.kmh ?? 70) // the speed on the first tab
  const [tab, setTab] = useState(editing?.where?.stretch ? 'map' : 'area')
  const [done, setDone] = useState(false)
  const [fit] = useState(() => (editing?.where?.stretch ? boundsOf([lines[0].a, lines[0].b]) : CORRIDOR))
  // the governorate or road the map is zoomed to (they only move the map)
  const [focusGov, setFocusGov] = useState('')
  const [focusRoad, setFocusRoad] = useState('')
  const govBox = focusGov ? GOV_AREA[db.roads.find((r) => r.id === focusGov)?.name] : null
  const mapFit = useMemo(() => (focusRoad && boundsOf(ROADS[focusRoad])) || (focusGov && govFit(db.roads.find((r) => r.id === focusGov)?.name)) || fit, [focusRoad, focusGov, fit, db.roads])
  const [initial] = useState(() => snapshot(where, lines, kmh))

  // each direction of each line, followed along the road: { 'p|q': { path, km, name, exact } }
  const [routes, setRoutes] = useState({})
  useEffect(() => {
    let live = true
    const legs = [...lines.flatMap(legsOf), ...stretchLines(rules).flatMap((g) => oldLegs(g).filter((x) => !x.saved).map((x) => [x.p, x.q]))]
    for (const [p, q] of legs) {
      const k = rkey(p, q)
      if (!routes[k]) routeOneWay(p, q).then((r) => { if (live) setRoutes((rs) => (rs[k] ? rs : { ...rs, [k]: r })) })
    }
    return () => { live = false }
  }, [lines, rules.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const routeOf = (p, q) => routes[rkey(p, q)]
  const lineInfo = (l) => {
    const legs = legsOf(l).map(([p, q, d]) => ({ d, p, q, r: routeOf(p, q) }))
    const loading = legs.some((x) => !x.r)
    const km = legs.length ? Math.max(...legs.map((x) => x.r?.km ?? kmBetween(x.p, x.q))) : 0
    const rough = legs.some((x) => x.r && !x.r.exact)
    const name = l.name || (lineDone(l) && schematicName(l.a, l.b)) || legs.find((x) => x.r?.name)?.r.name || (l.ref ? `Road ${l.ref}` : '')
    return { legs, loading, km, rough, name }
  }

  const drawing = lines.length > 0
  const onMap = tab === 'map'
  const who = { type: where.type, cargo: where.cargo, trucks: where.trucks }
  // with no line, the same rule as the Apply speed limit panel: by road or governorate, or everywhere
  const baseRule = where.road.length ? { ...where, gov: [] } : where
  const matching = (rule) => vehicles.filter((v) => v.status !== 'inactive' && ruleMatches({ where: rule }, v, v.live?.place))

  const placing = lines.find((l) => l.b == null)
  const infos = Object.fromEntries(lines.map((l) => [l.key, lineInfo(l)]))
  const shortLines = lines.filter((l) => lineDone(l) && !infos[l.key].loading && infos[l.key].km < MIN_KM)
  const loadingAny = lines.some((l) => infos[l.key].loading)
  const same = editing && snapshot(where, lines, kmh) === initial
  const set = (k, val) => setWhere((w) => ({ ...w, [k]: val }))
  const patch = (key, p) => change((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)))
  const removeLine = (key) => { change((ls) => ls.filter((l) => l.key !== key)); if (sel === key) setSel(null); if (grabbed?.key === key) setGrabbed(null); setHover(null) }
  const grabbedLine = grabbed && lines.find((l) => l.key === grabbed.key)
  const endName = (end) => (end === 'a' ? 'start' : 'end')
  // lines saved earlier, all in one colour with their speeds; a click on one opens it here to change it
  const ownIds = new Set(lines.flatMap((l) => [l.rid, l.ridBack, ...(l.orig || [])]).filter(Boolean))
  const olds = stretchLines(rules.filter((r) => !ownIds.has(r.id) && r.id !== editId))
    .map((g) => ({ ...g, legs: oldLegs(g).map((x) => ({ ...x, path: x.saved || routes[rkey(x.p, x.q)]?.path })) }))
  const openOld = (g) => {
    if (lines.length >= MAX_LINES) { toast(`Up to ${MAX_LINES} lines at a time`, 'Save these first, then open another.', 'warning'); return }
    const key = Math.max(0, ...lines.map((l) => l.key)) + 1
    const color = LINE_COLORS.find((c) => !lines.some((l) => l.color === c))
    // a saved line comes with its drawn road, so it shows at once without asking the router again
    const seed = {}
    for (const x of g.legs) if (x.saved) seed[rkey(x.p, x.q)] = { path: x.saved, km: lengthKm(x.saved), name: '', exact: true }
    setRoutes((rs) => ({ ...seed, ...rs }))
    change((ls) => [...ls, lineFromGroup(g, key, color)])
    setSel(key); setHover(null)
  }

  // ---------- drawing ----------
  const onPick = (hit) => {
    if (done) return
    if (!hit) { toast(placing ? `Click on the road where line ${lines.indexOf(placing) + 1} ends` : 'Click on a road', 'Zoom in to see service roads, or if the road is hard to hit.', 'info'); return }
    noteHeading(hit.at, hit.heading)
    // nearness is judged on screen, so it feels the same at every zoom
    const px = (km) => km / (hit.pxKm || 0.01)
    if (grabbedLine) { moveEnd(hit); return }
    if (placing) {
      if (kmBetween(placing.a, hit.at) < 0.02 || px(kmBetween(placing.a, hit.at)) < 10) { toast('Click further along the road', 'The end is too close to the start.', 'info'); return }
      patch(placing.key, { b: hit.at, name: placing.name || hit.name, ref: placing.ref || hit.ref }); setHover(null)
      return
    }
    // a click on the start or end of a line already drawn picks that point up: the next click puts it down again
    const grab = lines.filter(lineDone).flatMap((l) => [{ key: l.key, end: 'a', at: l.a }, { key: l.key, end: 'b', at: l.b }])
      .map((x) => ({ ...x, d: px(kmBetween(x.at, hit.at)) })).filter((x) => x.d < 14).sort((x, y) => x.d - y.d)[0]
    if (grab) { setGrabbed({ key: grab.key, end: grab.end }); setSel(grab.key); setHover(null); return }
    // a click on the middle of a line already drawn selects it; anywhere else on a road starts a new line
    const on = lines.find((l) => infos[l.key].legs.some((x) => x.r && px(kmToPath(hit.at, x.r.path)) < 10))
    if (on) { setSel(on.key); return }
    const old = olds.find((g) => g.legs.some((x) => x.path && px(kmToPath(hit.at, x.path)) < 12))
    if (old) { openOld(old); return }
    if (lines.length >= MAX_LINES) { toast(`Up to ${MAX_LINES} lines at a time`, 'Save these first, then draw more.', 'warning'); return }
    const key = Math.max(0, ...lines.map((l) => l.key)) + 1
    const color = LINE_COLORS.find((c) => !lines.some((l) => l.color === c))
    const last = lines[lines.length - 1]
    const k0 = last ? last.kmh : kmh
    const lane = MAIN_CLASSES.includes(hit.cls) ? 'main' : 'service'
    const a = hit.at
    change((ls) => [...ls, { key, color, lane, a, b: null, dir: 'ab', name: hit.name, ref: hit.ref, kmh: k0, kmhBack: k0, rid: null, ridBack: null }])
    setSel(key); setHover(null)
  }

  // put the end being moved down where the road was clicked (or where the drag ended)
  const moveEnd = (hit) => {
    const l = grabbedLine
    if (!l) return
    if (!hit) { toast(`Click on the road where the ${endName(grabbed.end)} of line ${lines.indexOf(l) + 1} goes`, 'Press Esc to leave it where it was.', 'info'); return }
    const other = grabbed.end === 'a' ? l.b : l.a
    if (kmBetween(other, hit.at) < 0.02 || kmBetween(other, hit.at) / (hit.pxKm || 0.01) < 10) { toast('Too close to the other end', 'Put it further along the road.', 'info'); return }
    noteHeading(hit.at, hit.heading)
    patch(l.key, { [grabbed.end]: hit.at })
    setGrabbed(null); setHover(null)
  }
  // the Length field: the end moves along the road until the line is that long, measured from its start
  const setLength = async (l, km) => {
    const r = routeOf(l.a, l.b) || (routeOf(l.b, l.a) && { path: [...routeOf(l.b, l.a).path].reverse() })
    if (!r) return
    const at = await endAtKm(r.path, km)
    if (!at) { toast('Could not follow the road that far', 'Move the end on the map instead.', 'warning'); return }
    const b = [+at[0].toFixed(6), +at[1].toFixed(6)]
    patch(l.key, { b })
  }

  // ---------- save ----------
  // one section of a line as a rule: which schematic road it lies on (to match the simulated trucks), and the drawing
  const sectionRule = (l, draw) => {
    const s = schematicOf(l.a, l.b)
    const info = infos[l.key]
    const geo = {}
    if (draw !== 'ba') geo.ab = round5(routeOf(l.a, l.b).path)
    if (draw !== 'ab') geo.ba = round5(routeOf(l.b, l.a).path)
    const ways = draw === 'both' ? 'both' : (draw === 'ab') === s.fwd ? 'fwd' : 'back'
    const toward = draw === 'ba' ? towards(l.b, l.a) : draw === 'ab' ? towards(l.a, l.b) : ''
    return { ...(l.who || who), gov: [], road: [], stretch: { road: s.road, from: s.from, to: s.to, ways, lane: l.lane, a: l.a, b: l.b, draw, name: info.name, toward, geo } }
  }
  // a line is one rule, or two when it covers both ways at two different speeds
  const sectionsOf = (l) => l.dir !== 'both' ? [{ where: sectionRule(l, l.dir), kmh: l.kmh, id: l.rid }]
    : l.kmh === l.kmhBack ? [{ where: sectionRule(l, 'both'), kmh: l.kmh, id: l.rid }]
    : [{ where: sectionRule(l, 'ab'), kmh: l.kmh, id: l.rid }, { where: sectionRule(l, 'ba'), kmh: l.kmhBack, id: l.ridBack }]

  const back = () => nav('/admin/speed-limits')
  const canSave = !done && !same && (!onMap || (drawing && !placing && !loadingAny && shortLines.length === 0))
  const count = lines.reduce((n, l) => n + (l.dir === 'both' && l.kmh !== l.kmhBack ? 2 : 1), 0)
  const saveLabel = onMap ? (drawing ? `Save ${count} ${count === 1 ? 'limit' : 'limits'}` : 'Save') : editing ? `Save · ${kmh} km/h` : `Hold at ${kmh} km/h`
  const save = () => {
    if (!canSave) return
    if (onMap) {
      const all = lines.flatMap(sectionsOf)
      const kept = new Set()
      for (const x of all) kept.add(actions.saveSpeedRule({ id: x.id || undefined, where: x.where, kmh: x.kmh }))
      // the limit this page opened on was removed from the map: remove the limit too
      if (editing && !kept.has(editing.id) && !lines.some((l) => l.orig?.includes(editing.id))) actions.removeSpeedRule(editing.id)
      // a line saved as two limits (two speeds) and now saved as one: the other limit goes
      for (const l of lines) for (const id of l.orig || []) if (!kept.has(id)) actions.removeSpeedRule(id)
      setDone(true)
      toast(all.length === 1 ? `${ruleLabel({ where: all[0].where }, db.roads, db.vehicles)}: ${all[0].kmh} km/h` : `${all.length} speed limits saved`,
        'Trucks are held to each one while they drive that section. The boxes confirm in a few seconds.', 'good')
      setTimeout(back, 400)
      return
    }
    actions.saveSpeedRule({ id: editId, where: baseRule, kmh })
    setDone(true)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const label = ruleLabel({ where: baseRule }, db.roads, db.vehicles)
    setTimeout(() => {
      toast(`${label}: ${kmh} km/h`, where.road.length || where.gov.length ? 'Trucks are held to it while they are there. The boxes confirm in a few seconds.' : 'The boxes confirm in a few seconds.', 'good')
      back()
    }, reduce ? 300 : 1300)
  }

  // ---------- what the map draws ----------
  const mapData = useMemo(() => {
    const out = { others: [], lines: [], points: [], pills: [], hover: null }
    for (const g of olds) {
      const two = g.rules.length > 1
      for (const x of g.legs) {
        if (!x.path) continue
        out.others.push({ path: x.path })
        if (x.same) continue // both ways at one speed: one tag
        out.pills.push({ id: `o-${x.id}-${x.d}`, at: pointAlong(x.path, two ? 0.25 : 0.5), text: `${two ? `To ${towards(x.p, x.q)} · ` : ''}${x.kmh} km/h`, color: OLD_COLOR, muted: true })
      }
    }
    for (const l of [...lines].sort((x, y) => (x.key === sel) - (y.key === sel))) {
      const on = l.key === sel
      const info = infos[l.key]
      // the line whose end is being moved is drawn as a dashed line from its other end to the pointer
      if (grabbed?.key === l.key) {
        const fixed = grabbed.end === 'a' ? l.b : l.a
        if (hover) out.lines.push({ path: [fixed, hover.at], color: l.color, preview: true })
        out.points.push(grabbed.end === 'a' ? { kind: 'end', at: l.b, color: l.color, sel: true } : { kind: 'start', at: l.a })
        continue
      }
      for (const x of info.legs) if (x.r) out.lines.push({ path: x.r.path, color: l.color, sel: on })
      if (l.b == null && placing?.key === l.key && hover) out.lines.push({ path: [l.a, hover.at], color: l.color, preview: true })
      out.points.push({ kind: 'start', at: l.a })
      if (l.b) out.points.push({ kind: 'end', at: l.b, color: l.color, sel: on })
      const two = l.dir === 'both' && l.kmh !== l.kmhBack
      for (const x of info.legs) {
        if (!x.r) continue
        if (x.d === 'ba' && l.dir === 'both' && !two) continue
        const speed = x.d === 'ba' ? l.kmhBack : l.kmh
        out.pills.push({ id: `${l.key}-${x.d}`, at: pointAlong(x.r.path, two ? 0.25 : 0.5), text: `${two ? `To ${x.d === 'ab' ? towards(l.a, l.b) : towards(l.b, l.a)} · ` : ''}${speed} km/h`, color: l.color })
      }
    }
    if (hover) out.hover = { at: hover.at, color: (placing || grabbedLine)?.color }
    return out
  }, [lines, routes, sel, hover, grabbed, rules]) // eslint-disable-line react-hooks/exhaustive-deps

  // Esc puts back the end being moved
  useEffect(() => {
    if (!grabbed) return
    const onKey = (e) => { if (e.key === 'Escape') { setGrabbed(null); setHover(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [grabbed])

  // Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) on the map tab, unless a field has the focus
  useEffect(() => {
    if (tab !== 'map') return
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.target.closest?.('input, textarea, [contenteditable]')) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const hint = grabbedLine ? [`Click the new ${endName(grabbed.end)} of line ${lines.indexOf(grabbedLine) + 1}`, 'Or drag the point along the road. Press Esc to leave it where it was.']
    : placing ? [`Click where line ${lines.indexOf(placing) + 1} ends`, `On the same ${LANES[placing.lane].toLowerCase()}. Zoom in to place it exactly.`]
    : drawing ? ['Click a road to add another line', 'Click a line to select it, its start or end to move it, or a grey line to change it']
    : olds.length ? ['Click a road to start a line', `Grey lines are the ${olds.length} saved earlier: click one to change it.`]
    : ['Click a road to start a line', 'Main road or service road: zoom in to see service roads. Then click where it ends.']

  // the speed panel for the no-line case (same as the Apply speed limit panel)
  const baseTrucks = matching(baseRule)
  const baseLimitable = baseTrucks.filter((v) => !limitBlocker(v))
  const moving = baseLimitable.filter((v) => v.live?.motion === 'moving')
  const fastest = moving.length ? Math.max(...moving.map((v) => v.live.speed)) : null
  const faster = moving.filter((v) => v.live.speed > kmh)
  const lower = baseLimitable.filter((v) => { const own = effectiveLimit({ ...v, live: { ...v.live, rule: null } }); return own != null && own < kmh })
  const standing = !!(where.road.length || where.gov.length)
  const twin = !onMap && rules.find((r) => r.id !== editId && whereKey(r.where) === whereKey(baseRule))

  return (
    <div className="ssl-page">
      <div className="ssl-top">
        <Button icon={ArrowLeft} onClick={back} disabled={done}>Back</Button>
        <div className="ssl-title">
          <h1>{editing ? 'Change speed limit' : 'Apply speed limit'}</h1>
          <p className="subtle">{onMap ? 'Draw lines on the map to limit sections of roads: main road or service road, one way or both ways.' : 'One speed for the trucks you choose, on whole roads or in governorates.'}</p>
        </div>
        <span className="grow" />
        <Button onClick={back} disabled={done}>Cancel</Button>
        <Button variant="primary" onClick={save} disabled={!canSave}>{saveLabel}</Button>
      </div>

      <div className="ssl-tabs">
        <Tabs value={tab} onChange={(t) => { if (!done) { setTab(t); setHover(null) } }}
          tabs={[{ id: 'area', label: 'Road or governorate', icon: MapPin }, { id: 'map', label: 'Draw on the map', icon: Path }]} />
      </div>

      {!onMap ? (
        // the first tab: who and where on the left as cards, the speed card on the right (same grid as the map tab)
        <div className="ssl-grid ssl-area">
          <div className="ssl-col">
            <section className="ssl-c">
              <div className="ssl-c-h"><Truck size={15} />Which trucks</div>
              <div className="gl-fields ssl-fields">
                <Pick label="Truck type" value={where.type} onChange={(x) => set('type', x)} any="Any type" placeholder="Search truck types" noun="types" disabled={done}
                  options={[...new Set(db.vehicles.map((v) => v.type))].sort().map((t) => [t, `${t} (${db.vehicles.filter((v) => v.type === t).length})`])} />
                <Pick label="Cargo" value={where.cargo} onChange={(x) => set('cargo', x)} any="Any cargo" placeholder="Search cargo" noun="cargos" disabled={done}
                  options={CARGOS.map((c) => [c, `${c} (${db.vehicles.filter((v) => cargoOf(v) === c).length})`])} />
              </div>
              {where.trucks.length > 0 && (
                <div className="gl-chosen">
                  Only {where.trucks.length === 1 ? db.vehicles.find((v) => v.id === where.trucks[0])?.plate : `${where.trucks.length} chosen trucks`}
                  <button type="button" onClick={() => set('trucks', [])} aria-label="Remove the chosen trucks condition"><X size={13} /></button>
                </div>
              )}
            </section>

            <section className="ssl-c">
              <div className="ssl-c-h"><MapPin size={15} />Where</div>
              <div className="gl-fields ssl-fields">
                <Pick label="Governorate" value={where.gov} onChange={(x) => setWhere((w) => ({ ...w, gov: x, road: [] }))} any="Anywhere" placeholder="Search governorates" noun="governorates" disabled={done}
                  options={db.roads.filter((r) => r.level === 'gov').sort((a, b) => a.name.localeCompare(b.name)).map((g) => [g.id, g.name, g.nameAr])} />
                <RoadPick value={where.road} gov={where.gov} onChange={(x) => set('road', x)} vehicles={vehicles} />
              </div>
              <div className="ssl-lc-note"><Info size={14} />{standing ? 'Trucks are held to it only while they are there.' : 'Leave both empty to apply it everywhere.'}</div>
            </section>

            <section className="ssl-c" aria-live="polite">
              <div className="ssl-c-h"><Truck size={15} />Trucks this affects<span className="grow" />{twin && <span className="ssl-tag">Replaces {twin.kmh} km/h rule</span>}</div>
              <div className="ssl-c-title">{ruleLabel({ where: baseRule }, db.roads, db.vehicles)}</div>
              <div className="ssl-stats">
                <div><span>{standing ? 'There now' : 'Match'}</span><b className="tnum">{baseLimitable.length}</b><small>{baseTrucks.length - baseLimitable.length ? `${baseTrucks.length - baseLimitable.length} cannot be limited` : 'all can be limited'}</small></div>
                <div><span>Moving now</span><b className="tnum">{moving.length}</b><small>{fastest != null ? `fastest ${fastest} km/h` : 'none moving'}</small></div>
                <div><span>Above {kmh} km/h</span><b className={`tnum${faster.length ? ' warn' : ''}`}>{faster.length}</b><small>{faster.length ? 'will slow down gradually' : 'none right now'}</small></div>
              </div>
              {baseTrucks.length > 0 && <div className="gl-plates">{baseTrucks.slice(0, 16).map((v) => <span key={v.id} className={limitBlocker(v) ? 'off' : ''} title={limitBlocker(v) || undefined}>{v.plate}</span>)}{baseTrucks.length > 16 && <span>+{baseTrucks.length - 16}</span>}</div>}
              <div className="ssl-lc-note">
                <Info size={14} />
                {same ? 'Nothing changed yet.'
                  : baseTrucks.length === 0 ? (standing ? 'No matching trucks are there right now. The rule waits for them.' : 'No trucks match yet.')
                  : lower.length ? `${lower.length === 1 ? `${lower[0].plate} has` : `${lower.length} trucks have`} a lower limit of ${lower.length === 1 ? 'its' : 'their'} own and ${lower.length === 1 ? 'keeps it' : 'keep it'}.`
                  : standing ? 'Trucks that leave go back to their own limit.'
                  : 'Trucks that match later are held to it too.'}
              </div>
            </section>
          </div>

          <section className="ssl-c ssl-speedc">
            <div className="ssl-c-h">Speed limit<span className="grow" /><span className="ssl-tag" style={{ color: ink(kmh) }}>{mood(kmh)}</span></div>
            <div className={`sl-stage ${done ? 'done' : ''}`}>
              <Dial kmh={kmh} onChange={(k) => !done && setKmh(k)} now={fastest} />
              <div className="sl-readout">
                <NumEdit value={kmh} onCommit={setKmh} disabled={done} />
                <span className="sl-unit">km/h max</span>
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
            <div className="ssl-lc-foot">
              <span>Or type a speed</span>
              <SpeedInput value={kmh} onChange={(k) => !done && setKmh(k)} disabled={done} />
            </div>
          </section>
        </div>
      ) : (
        // the second tab: lines on the map, each with its own speed
        <div className="ssl-maptab">
          {/* who and where, in one bar above the map */}
          <section className="ssl-c ssl-bar">
            <div className="ssl-bar-g">
              <div className="gl-fields ssl-fields">
                <Pick label="Truck type" value={where.type} onChange={(x) => set('type', x)} any="Any type" placeholder="Search truck types" noun="types" disabled={done}
                  options={[...new Set(db.vehicles.map((v) => v.type))].sort().map((t) => [t, `${t} (${db.vehicles.filter((v) => v.type === t).length})`])} />
                <Pick label="Cargo" value={where.cargo} onChange={(x) => set('cargo', x)} any="Any cargo" placeholder="Search cargo" noun="cargos" disabled={done}
                  options={CARGOS.map((c) => [c, `${c} (${db.vehicles.filter((v) => cargoOf(v) === c).length})`])} />
              </div>
            </div>
            <div className="ssl-bar-g">
              <div className="gl-fields ssl-fields">
                <Pick single label="Governorate" value={focusGov ? [focusGov] : []} onChange={(x) => { setFocusGov(x[0] || ''); setFocusRoad('') }} any="All governorates" placeholder="Search governorates" noun="governorates" disabled={done}
                  options={db.roads.filter((r) => r.level === 'gov' && GOV_AREA[r.name]).sort((a, b) => a.name.localeCompare(b.name)).map((g) => [g.id, g.name, g.nameAr])} />
                <Pick single label="Road" value={focusRoad ? [focusRoad] : []} onChange={(x) => setFocusRoad(x[0] || '')} any="All roads" placeholder="Search roads or towns" noun="roads" disabled={done}
                  options={ROAD_KEYS.filter((k) => !govBox || ROADS[k].some(([lng, lat]) => lng >= govBox[0] && lng <= govBox[2] && lat >= govBox[1] && lat <= govBox[3]))
                    .sort((x, y) => ROAD_TITLE[x].localeCompare(ROAD_TITLE[y])).map((k) => [k, ROAD_TITLE[k], roadEnds(k).join(' ')])} />
              </div>
            </div>
            {where.trucks.length > 0 && (
              <div className="gl-chosen">
                Only {where.trucks.length === 1 ? db.vehicles.find((v) => v.id === where.trucks[0])?.plate : `${where.trucks.length} chosen trucks`}
                <button type="button" onClick={() => set('trucks', [])} aria-label="Remove the chosen trucks condition"><X size={13} /></button>
              </div>
            )}
          </section>

          <div className="ssl-grid">
          <div className="ssl-panel">
            {drawing ? <>
              <div className="ssl-c-h ssl-lines-h"><Path size={15} />Lines on the map<span className="grow" /><span className="ssl-tag">{lines.length} of {MAX_LINES}</span></div>
              <div className="ssl-lines">
                {lines.map((l, i) => (
                  <LineCard key={l.key} line={l} info={infos[l.key]} n={i + 1} selected={sel === l.key} disabled={done}
                    onSelect={() => setSel(l.key)} onPatch={(p) => patch(l.key, p)} onRemove={() => removeLine(l.key)} onLength={(km) => setLength(l, km)} />
                ))}
              </div>
              {!placing && lines.length < MAX_LINES && <div className="ssl-more subtle"><CursorClick size={14} />Click another road on the map to add a line.</div>}
            </> : (
              <div className="ssl-c ssl-empty">
                <span className="ssl-hint-ic"><Path size={18} /></span>
                <b>No lines yet</b>
                <span className="subtle">Click a main road or a service road where the section starts, then where it ends. Then pick its direction and speed.</span>
              </div>
            )}
          </div>

          <div className="ssl-map">
            <RoadMap fit={mapFit} lane={placing?.lane || grabbedLine?.lane || 'any'} drawing={!done} onPick={onPick}
              handles={placing ? [] : lines.filter(lineDone).flatMap((l) => [{ id: `${l.key}:a`, at: l.a }, { id: `${l.key}:b`, at: l.b }])}
              onGrab={(id) => { const [k, end] = id.split(':'); setGrabbed({ key: +k, end }); setSel(+k); setHover(null) }}
              onDrop={(id, hit) => { if (!id) { setGrabbed(null); setHover(null); return } moveEnd(hit) }} onHover={(h) => !done && setHover(h)} data={mapData}
              tools={<>
                <button className="map-ctrl-gap" onClick={undo} disabled={!hist.past.length || done} aria-label="Undo" title="Undo (Ctrl+Z)"><ArrowCounterClockwise size={14} /></button>
                <button onClick={redo} disabled={!hist.future.length || done} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><ArrowClockwise size={14} /></button>
              </>} />
            {!done && (
              <div className="ssl-float">
                <div className="ssl-hint"><span className="ssl-hint-ic"><CursorClick size={16} /></span><span><b>{hint[0]}</b><span>{hint[1]}</span></span></div>
              </div>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  )
}

// One line drawn on the map, as a card: its name and length, main road or service road, which way it holds trucks,
// both ends (latitude, longitude) and its speed – one speed for each direction when it covers both ways.
function LineCard({ line: l, info, n, selected, disabled, onSelect, onPatch, onRemove, onLength }) {
  const done = lineDone(l)
  const toB = done ? towards(l.a, l.b) : '', toA = done ? towards(l.b, l.a) : ''
  const km = info.km
  const dirs = [['ab', ArrowRight, toB], ['ba', ArrowRight, toA], ['both', ArrowsLeftRight, 'Both ways']]
  return (
    <div className={`ssl-line${selected ? ' sel' : ''}`} style={{ '--lc': l.color }} onClick={onSelect} onFocus={onSelect}>
      <div className="ssl-lc-top">
        <span className="ssl-sw" aria-hidden="true" />
        <b>Line {n}</b>
        <span className="ssl-tag">{LANES[l.lane]}</span>
        <span className="grow" />
        <Button size="sm" variant="ghost" icon={X} onClick={(e) => { e.stopPropagation(); onRemove() }} disabled={disabled} aria-label={`Remove line ${n}`} title={`Remove line ${n}`} />
      </div>
      <div className="ssl-lc-title">{info.name || (done ? (info.loading ? 'Finding the road…' : 'Unnamed road') : 'New line')}</div>
      <div className="ssl-lc-box">
        <CoordPoint label="Start" at={l.a} onSet={(at) => onPatch({ a: at })} disabled={disabled} />
        <CoordPoint label="End" end at={l.b} onSet={(at) => onPatch({ b: at })} disabled={disabled} />
      </div>
      {done && (
        <div className="ssl-lc-foot">
          <span>Length <span className="subtle">from the start</span></span>
          <LengthInput value={km} loading={info.loading} onChange={onLength} disabled={disabled || info.rough} />
        </div>
      )}
      {done && (
        <div className="ssl-dir">
          <span className="ssl-dir-l">Direction</span>
          <div className="ssl-seg" role="radiogroup" aria-label={`Direction of line ${n}`}>
            {dirs.map(([d, Ic, label]) => (
              <button key={d} type="button" role="radio" aria-checked={l.dir === d} disabled={disabled} onClick={() => onPatch({ dir: d })} title={d === 'both' ? 'Both directions' : `Towards ${label}`}>
                <Ic size={13} style={d === 'ba' ? { transform: 'scaleX(-1)' } : undefined} /><span>{d === 'both' ? label : `To ${label}`}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className={`ssl-lc-note${(done && !info.loading && km < MIN_KM) || info.rough ? ' bad' : ''}`}>
        {!done ? <><CursorClick size={14} />Click where this line ends on the map.</>
          : info.loading ? <><Path size={14} />Following the road…</>
          : km < MIN_KM ? <><Info size={14} />Make the line at least 200 m long.</>
          : info.rough ? <><Warning size={14} />Could not follow the road here, so it is a straight line. Move the points onto the road.</>
          : l.dir === 'both' ? <><ArrowsLeftRight size={14} />Both carriageways, between {toA} and {toB}.</>
          : <><ArrowRight size={14} />Only trucks heading to {l.dir === 'ab' ? toB : toA}. The other way is not limited.</>}
      </div>
      {done && l.dir === 'both' ? (
        <div className="ssl-two">
          <div className="ssl-lc-foot"><span><ArrowRight size={13} />To {toB}</span><SpeedInput value={l.kmh} onChange={(k) => onPatch({ kmh: k })} disabled={disabled} /></div>
          <div className="ssl-lc-foot"><span><ArrowRight size={13} style={{ transform: 'scaleX(-1)' }} />To {toA}</span><SpeedInput value={l.kmhBack} onChange={(k) => onPatch({ kmhBack: k })} disabled={disabled} /></div>
        </div>
      ) : (
        <div className="ssl-lc-foot">
          <span>Speed limit</span>
          <SpeedInput value={l.dir === 'ba' ? l.kmhBack : l.kmh} onChange={(k) => onPatch(l.dir === 'ba' ? { kmhBack: k, kmh: k } : { kmh: k, kmhBack: k })} disabled={disabled} />
        </div>
      )}
    </div>
  )
}

// The length of a line in km, measured along the road. A typed length moves the end along the road.
// Arrow up / down change it by 0.1 km, Shift + arrow up / down by 1 km; the end moves once the keys stop.
function LengthInput({ value, loading, onChange, disabled }) {
  const [draft, setDraft] = useState(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const shown = draft ?? (loading ? '' : value.toFixed(2))
  const commit = (txt = draft) => {
    clearTimeout(timer.current)
    if (txt == null) return
    const km = Number(txt)
    setDraft(null)
    if (txt !== '' && Number.isFinite(km) && Math.abs(km - value) >= 0.005) onChange(Math.min(200, Math.max(MIN_KM, +km.toFixed(2))))
  }
  const step = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); return }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const now = Number(draft ?? value.toFixed(2)) || value
    const next = Math.max(MIN_KM, now + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : 0.1))
    const txt = next.toFixed(2)
    setDraft(txt)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => commit(txt), 600)
  }
  return (
    <div className="ssl-kmh ssl-len" title="Arrow up or down: 0.1 km. Shift + arrow up or down: 1 km.">
      <input className="input tnum" inputMode="decimal" dir="ltr" value={shown} placeholder={loading ? '…' : ''} disabled={disabled} aria-label="Length in km, measured along the road from the start. Arrow keys change it by 0.1 km, Shift and arrow keys by 1 km."
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, '').slice(0, 6))}
        onKeyDown={step} onBlur={() => commit()} />
      <span>km</span>
    </div>
  )
}

// A speed in km/h, typed. Out-of-range values are brought into SPEED_MIN–SPEED_MAX when the field is left.
function SpeedInput({ value, onChange, disabled }) {
  const [draft, setDraft] = useState(null)
  const commit = () => {
    if (draft == null) return
    const k = Number(draft)
    if (draft !== '' && Number.isInteger(k)) onChange(clampKmh(k))
    setDraft(null)
  }
  return (
    <div className="ssl-kmh">
      <input className="input tnum" inputMode="numeric" maxLength={3} dir="ltr" value={draft ?? String(value)} disabled={disabled} aria-label={`Speed in km/h, ${SPEED_MIN} to ${SPEED_MAX}`}
        onFocus={() => setDraft(String(value))}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } }} onBlur={commit} />
      <span>km/h</span>
    </div>
  )
}

// One end of a line as latitude and longitude. A typed point moves the end there; the road is followed from it.
function CoordPoint({ label, end, at, onSet, disabled }) {
  const [txt, setTxt] = useState(null) // { lat, lng } strings while the operator is typing
  const [err, setErr] = useState('')
  const shown = txt || { lat: at ? at[1].toFixed(5) : '', lng: at ? at[0].toFixed(5) : '' }
  const edit = (k, v) => { setErr(''); setTxt({ ...shown, [k]: v }) }
  const commit = () => {
    if (!txt) return
    if (txt.lat.trim() === '' && txt.lng.trim() === '') { setTxt(null); return }
    const lat = Number(txt.lat), lng = Number(txt.lng)
    if (txt.lat.trim() === '' || txt.lng.trim() === '' || Number.isNaN(lat) || Number.isNaN(lng)) { setErr('Enter both latitude and longitude as numbers, for example 30.04440, 31.23570.'); return }
    if (lat < 22 || lat > 31.8 || lng < 24.5 || lng > 37) { setErr('That point is outside Egypt. Check the latitude and longitude.'); return }
    setTxt(null); setErr(''); onSet([+lng.toFixed(6), +lat.toFixed(6)])
  }
  const onBlur = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) commit() }
  const onKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } }
  return (
    <div className={`ssl-pt${err ? ' bad' : ''}`} onBlur={onBlur}>
      <span className="ssl-pt-h"><i className={end ? 'end' : ''} />{label}</span>
      <label className="ssl-cin"><span>Lat</span><input className="tnum" type="text" inputMode="decimal" dir="ltr" disabled={disabled} value={shown.lat} placeholder={end && !at ? '—' : ''} onChange={(e) => edit('lat', e.target.value)} onKeyDown={onKey} aria-invalid={!!err} aria-label={`${label} latitude`} /></label>
      <label className="ssl-cin"><span>Lng</span><input className="tnum" type="text" inputMode="decimal" dir="ltr" disabled={disabled} value={shown.lng} placeholder={end && !at ? '—' : ''} onChange={(e) => edit('lng', e.target.value)} onKeyDown={onKey} aria-invalid={!!err} aria-label={`${label} longitude`} /></label>
      {err && <span className="gl-note" role="alert"><Info size={14} />{err}</span>}
    </div>
  )
}
