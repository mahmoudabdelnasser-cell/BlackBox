// Group speed limits ("rules"): one limit for every truck that matches a set of conditions.
//   where = { type: [], cargo: [], gov: [], road: [], trucks: [], stretch: {road, from, to} } – every part is optional.
//   stretch: a stretch of one road drawn on the map (Operator v2), from/to as fractions along that road.
//     ways: 'fwd' | 'back' | 'both' (which direction of the road), lane: 'main' | 'service' (main road or service road).
//     Drawn on real roads it also keeps a, b ([lng, lat] as clicked), draw ('ab' | 'ba' | 'both'), name, toward and geo paths.
//   A truck matches when it matches one value of every list that is set (any of the values, all of the lists).
//   e.g. { type: ['Tanker'], road: ['EG-14-S1'] } → tankers while they drive on the Cairo–Suez Road.
//   An empty `where` is the whole fleet.
// A truck always keeps the strictest of its own limit and every rule that matches it,
// so a rule can tighten but never loosen a truck. Road and governorate conditions follow the truck as it moves.

import { stretchLabel } from './geo.js'
// What each truck type usually carries. Tankers carry fuel, so "petrol trucks" are the Petroleum cargo group.
export const CARGO_BY_TYPE = {
  Tanker: 'Petroleum', Refrigerated: 'Chilled food', Tipper: 'Construction materials',
  'Tractor unit': 'Containers', Flatbed: 'General goods', 'Box truck': 'General goods',
}
export const CARGOS = ['Petroleum', 'Chilled food', 'Construction materials', 'Containers', 'General goods']

// Trip routes → the street of the road network they run on (ids from roads.js).
export const ROUTE_ROAD = {
  'cairo-alex': 'EG-02-S1', 'alex-cairo': 'EG-02-S1',
  'cairo-sokhna': 'EG-14-S1-B1', 'sokhna-cairo': 'EG-14-S1-B1', 'suez-sokhna': 'EG-14-S1-B1',
  'cairo-suez': 'EG-14-S1',
  'obour-ismailia': 'EG-13-S1',
  'ismailia-portsaid': 'EG-12-S1', 'portsaid-ismailia': 'EG-12-S1',
  'cairo-tanta': 'EG-07-S1', 'tanta-alex': 'EG-07-S1',
  'cairo-obour': 'EG-01-S1',
}

// Places the trucks stop at → their governorate.
export const CITY_GOV = {
  cairo: 'EG-01', alex: 'EG-03', sadat: 'EG-08', suez: 'EG-14', sokhna: 'EG-14', ramadan: 'EG-05',
  ismailia: 'EG-13', portsaid: 'EG-12', banha: 'EG-04', tanta: 'EG-07', obour: 'EG-04',
}

// Where a truck is, in road-network terms: { roads: [street id, its parent street id…], gov }
export function placeOf(roadId, cityKey, roads) {
  const byId = Object.fromEntries((roads || []).map((r) => [r.id, r]))
  const chain = []
  let gov = CITY_GOV[cityKey] ?? null
  for (let r = byId[roadId]; r && r.level !== 'country'; r = byId[r.parent]) {
    if (r.level === 'gov') { gov = gov ?? r.id; break }
    chain.push(r.id)
  }
  return { roads: chain, gov }
}

export const cargoOf = (v) => v.cargo || CARGO_BY_TYPE[v.type] || 'General goods'

const list = (x) => Array.isArray(x) ? x.filter(Boolean) : x ? [x] : []

export function ruleMatches(rule, v, place) {
  const w = rule.where || {}
  const type = list(w.type), cargo = list(w.cargo), road = list(w.road), gov = list(w.gov), trucks = list(w.trucks)
  if (type.length && !type.includes(v.type)) return false
  if (cargo.length && !cargo.includes(cargoOf(v))) return false
  if (road.length && !road.some((r) => place?.roads?.includes(r))) return false
  if (gov.length && !gov.includes(place?.gov)) return false
  if (trucks.length && !trucks.includes(v.id)) return false
  // a stretch drawn on the map: only while the truck is between its two points
  const st = w.stretch
  if (st) {
    const o = place?.onRoad
    if (!(o?.road === st.road && o.t >= st.from && o.t <= st.to)) return false
    // one direction only: 'fwd' runs the road's own way, 'back' the other way
    if ((st.ways === 'fwd' && o.back) || (st.ways === 'back' && !o.back)) return false
    // a service-road limit: the simulated trucks all drive the main road (a real box knows from its GPS)
    if (st.lane === 'service') return false
  }
  return true
}

// Road and governorate rules only hold a truck while it is there.
export const isStanding = (rule) => !!(list(rule.where?.road).length || list(rule.where?.gov).length || rule.where?.stretch)

// "A", "A or B", "3 roads"
const some = (names, noun) => names.length <= 2 ? names.join(' or ') : `${names.length} ${noun}`

// "Tanker trucks on Cairo–Suez Road" – a short name for the rule.
export function ruleLabel(rule, roads, vehicles) {
  const w = rule.where || {}
  const name = (id) => (roads || []).find((r) => r.id === id)?.name ?? 'a removed road'
  const trucks = list(w.trucks), type = list(w.type), cargo = list(w.cargo), road = list(w.road), gov = list(w.gov)
  const who = []
  if (trucks.length) who.push(trucks.length === 1 ? ((vehicles || []).find((v) => v.id === trucks[0])?.plate ?? '1 truck') : `${trucks.length} chosen trucks`)
  if (type.length) who.push(`${some(type, 'truck types')}${type.length <= 2 ? ' trucks' : ''}`)
  if (cargo.length) who.push(`${some(cargo, 'cargos')}${cargo.length <= 2 ? ' cargo' : ''}`)
  const where = []
  if (w.stretch) where.push(`on ${stretchLabel(w.stretch)}`)
  if (road.length) where.push(`on ${some(road.map(name), 'roads')}`)
  if (gov.length) where.push(`in ${some(gov.map(name), 'governorates')}`)
  const head = who.length ? who.join(' · ') : 'All trucks'
  return where.length ? `${head} ${where.join(' ')}` : head
}

// The same conditions make the same rule: saving again changes its speed instead of adding a second one.
export const whereKey = (w = {}) => JSON.stringify([...['type', 'cargo', 'road', 'gov', 'trucks'].map((k) => [...list(w[k])].sort()),
  w.stretch ? [w.stretch.road, +w.stretch.from.toFixed(4), +w.stretch.to.toFixed(4), w.stretch.ways || 'both', w.stretch.lane || 'main'] : null])

// Rules saved earlier had one scope and target, or single values instead of lists.
export function migrateRule(r) {
  let where = r.where
  if (!where) where = r.scope === 'fleet' ? {} : { [r.scope]: r.target }
  where = Object.fromEntries(Object.entries(where).map(([k, x]) => [k, k === 'stretch' ? x : list(x)]).filter(([, x]) => x && (!Array.isArray(x) || x.length)))
  const { scope, target, ...rest } = r // eslint-disable-line no-unused-vars
  return { ...rest, where }
}
