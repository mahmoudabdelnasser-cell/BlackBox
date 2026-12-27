// Schematic geography for the Greater Cairo – Canal – Alexandria freight corridor.
// Coordinates are [lng, lat]. The map projects them onto a 1000 x 704 viewBox.

export const BBOX = { minLng: 29.6, maxLng: 32.9, minLat: 29.45, maxLat: 31.45 }
export const MAP_W = 1000
export const MAP_H = 704

export function project([lng, lat]) {
  const x = ((lng - BBOX.minLng) / (BBOX.maxLng - BBOX.minLng)) * MAP_W
  const y = ((BBOX.maxLat - lat) / (BBOX.maxLat - BBOX.minLat)) * MAP_H
  return [x, y]
}

export const CITIES = {
  cairo: { name: 'Cairo', ar: 'القاهرة', at: [31.24, 30.04] },
  alex: { name: 'Alexandria Port', ar: 'ميناء الإسكندرية', at: [29.92, 31.2] },
  sadat: { name: 'Sadat City', ar: 'مدينة السادات', at: [30.55, 30.37] },
  suez: { name: 'Suez', ar: 'السويس', at: [32.55, 29.97] },
  sokhna: { name: 'Ain Sokhna Port', ar: 'ميناء العين السخنة', at: [32.35, 29.6] },
  ramadan: { name: '10th of Ramadan', ar: 'العاشر من رمضان', at: [31.75, 30.3] },
  ismailia: { name: 'Ismailia', ar: 'الإسماعيلية', at: [32.27, 30.6] },
  portsaid: { name: 'Port Said East', ar: 'شرق بورسعيد', at: [32.3, 31.26] },
  banha: { name: 'Banha', ar: 'بنها', at: [31.18, 30.46] },
  tanta: { name: 'Tanta', ar: 'طنطا', at: [31.0, 30.79] },
  obour: { name: 'Obour Logistics Hub', ar: 'مركز العبور اللوجستي', at: [31.47, 30.2] },
}

// Road polylines used for trip routes and the base map.
export const ROADS = {
  'cairo-alex': [[31.24, 30.04], [31.0, 30.1], [30.75, 30.24], [30.55, 30.37], [30.35, 30.6], [30.2, 30.75], [30.05, 30.98], [29.92, 31.2]],
  'cairo-suez': [[31.24, 30.04], [31.45, 30.06], [31.6, 30.05], [31.85, 30.03], [32.0, 30.0], [32.3, 29.98], [32.55, 29.97]],
  'cairo-sokhna': [[31.24, 30.04], [31.45, 29.98], [31.7, 29.9], [31.9, 29.8], [32.1, 29.7], [32.35, 29.6]],
  'suez-sokhna': [[32.55, 29.97], [32.5, 29.85], [32.45, 29.75], [32.35, 29.6]],
  'obour-ismailia': [[31.47, 30.2], [31.6, 30.25], [31.75, 30.3], [31.9, 30.38], [32.0, 30.45], [32.15, 30.53], [32.27, 30.6]],
  'cairo-obour': [[31.24, 30.04], [31.35, 30.12], [31.47, 30.2]],
  'ismailia-portsaid': [[32.27, 30.6], [32.29, 30.8], [32.3, 30.95], [32.31, 31.1], [32.3, 31.26]],
  'ismailia-suez': [[32.27, 30.6], [32.35, 30.45], [32.45, 30.3], [32.52, 30.12], [32.55, 29.97]],
  'cairo-tanta': [[31.24, 30.04], [31.2, 30.25], [31.18, 30.46], [31.1, 30.62], [31.0, 30.79]],
  'tanta-alex': [[31.0, 30.79], [30.75, 30.9], [30.47, 31.03], [30.2, 31.12], [29.92, 31.2]],
}

export const COAST = [[29.6, 30.98], [29.9, 31.18], [30.1, 31.3], [30.35, 31.46], [30.7, 31.47], [31.0, 31.55], [31.5, 31.55], [31.82, 31.52], [32.1, 31.35], [32.3, 31.27], [32.55, 31.1], [32.9, 31.12]]
export const NILE_MAIN = [[31.25, 29.45], [31.22, 29.75], [31.24, 30.04], [31.2, 30.18]]
export const NILE_ROSETTA = [[31.2, 30.18], [31.0, 30.4], [30.85, 30.65], [30.6, 31.0], [30.42, 31.46]]
export const NILE_DAMIETTA = [[31.2, 30.18], [31.2, 30.5], [31.35, 30.8], [31.6, 31.1], [31.82, 31.52]]
export const CANAL = [[32.3, 31.26], [32.31, 31.0], [32.3, 30.75], [32.27, 30.6], [32.35, 30.45], [32.45, 30.3], [32.52, 30.12], [32.55, 29.97]]
export const GULF = [[32.55, 29.93], [32.5, 29.75], [32.4, 29.6], [32.3, 29.45], [32.9, 29.45], [32.9, 29.9], [32.7, 29.95]]
export const DELTA = [[31.2, 30.18], [30.6, 30.6], [30.2, 31.05], [30.35, 31.45], [31.82, 31.52], [32.1, 31.35], [31.7, 30.75], [31.35, 30.35]]

// Point at fraction t (0..1) along a polyline, plus heading in degrees.
export function along(path, t) {
  const pts = path.map(project)
  const segs = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    segs.push(d)
    total += d
  }
  let target = Math.max(0, Math.min(1, t)) * total
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] === 0 ? 0 : Math.min(1, target / segs[i])
      const a = path[i], b = path[i + 1]
      const lng = a[0] + (b[0] - a[0]) * f
      const lat = a[1] + (b[1] - a[1]) * f
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1]
      const heading = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
      return { at: [lng, lat], heading, segment: i }
    }
    target -= segs[i]
  }
  return { at: path[path.length - 1], heading: 0, segment: segs.length - 1 }
}

export function pathKm(path) {
  let km = 0
  for (let i = 1; i < path.length; i++) {
    const [lng1, lat1] = path[i - 1], [lng2, lat2] = path[i]
    const dx = (lng2 - lng1) * 96.5, dy = (lat2 - lat1) * 111
    km += Math.hypot(dx, dy)
  }
  return Math.round(km * 1.08)
}

export function slicePath(path, t) {
  const { at, segment } = along(path, t)
  return [...path.slice(0, segment + 1), at]
}

// ---------- Road sections: positions along a road as a fraction t (0 = road start, 1 = road end) ----------
// Measured in map distance, the same way `along` places trucks, so a section and a truck always agree.
function measure(path) {
  const pts = path.map(project)
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, cum, total: cum[cum.length - 1] || 1 }
}

// The point on a road closest to a map point [x, y] (map units): where along the road (t) and how far away.
export function nearestOnPath(path, [x, y]) {
  const { pts, cum, total } = measure(path)
  let best = { t: 0, dist: Infinity, xy: pts[0] }
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
    const dx = bx - ax, dy = by - ay
    const len2 = dx * dx + dy * dy || 1
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
    const px = ax + u * dx, py = ay + u * dy
    const dist = Math.hypot(x - px, y - py)
    if (dist < best.dist) best = { t: (cum[i - 1] + u * Math.sqrt(len2)) / total, dist, xy: [px, py] }
  }
  return best
}

// The stretch of a road between t0 and t1, as a [lng, lat] polyline that follows the road's bends.
export function subPath(path, t0, t1) {
  const a = Math.max(0, Math.min(t0, t1)), b = Math.min(1, Math.max(t0, t1))
  const { cum, total } = measure(path)
  const mid = path.filter((_, i) => cum[i] / total > a && cum[i] / total < b)
  return [along(path, a).at, ...mid, along(path, b).at]
}

// ---------- Stretches of a road (drawn on the map in Operator v2) ----------
// A position along a road is a fraction t: 0 = its first point, 1 = its last. km = t × road length.
export const ROAD_TITLE = {
  'cairo-alex': 'Cairo–Alexandria Desert Road', 'cairo-suez': 'Cairo–Suez Road', 'cairo-sokhna': 'Cairo–Ain Sokhna Road',
  'suez-sokhna': 'Suez–Ain Sokhna Road', 'obour-ismailia': 'Obour–Ismailia Desert Road', 'cairo-obour': 'Cairo–Obour Road',
  'ismailia-portsaid': 'Ismailia–Port Said Road', 'ismailia-suez': 'Ismailia–Suez Road', 'cairo-tanta': 'Cairo–Tanta Agricultural Road',
  'tanta-alex': 'Tanta–Alexandria Agricultural Road',
}
// each trip route runs along one road, forwards or backwards
export const ROUTE_BASE = {
  'cairo-alex': ['cairo-alex', false], 'alex-cairo': ['cairo-alex', true], 'cairo-sokhna': ['cairo-sokhna', false], 'sokhna-cairo': ['cairo-sokhna', true],
  'cairo-suez': ['cairo-suez', false], 'obour-ismailia': ['obour-ismailia', false], 'ismailia-portsaid': ['ismailia-portsaid', false],
  'portsaid-ismailia': ['ismailia-portsaid', true], 'suez-sokhna': ['suez-sokhna', false], 'cairo-tanta': ['cairo-tanta', false],
  'tanta-alex': ['tanta-alex', false], 'cairo-obour': ['cairo-obour', false],
}
export const roadKm = (key) => pathKm(ROADS[key])
export const kmAt = (key, t) => Math.round(t * roadKm(key))
export const roadEnds = (key) => key.split('-').map((c) => CITIES[c]?.name || c)
// where a truck on this trip route is along its road: { road, t }
export function onRoadAt(routeKey, p) {
  const base = ROUTE_BASE[routeKey]
  return base ? { road: base[0], t: base[1] ? 1 - p : p, back: base[1] } : null
}
// ---------- Coordinates of points along a road (latitude, longitude) ----------
// The point at fraction t along a road, as { lat, lng } rounded to 5 decimals (about 1 m).
export function coordAt(key, t) {
  const [lng, lat] = along(ROADS[key], t).at
  return { lat: +lat.toFixed(5), lng: +lng.toFixed(5) }
}
export const fmtCoord = ({ lat, lng }, d = 5) => `${lat.toFixed(d)}, ${lng.toFixed(d)}`
// Where a typed coordinate falls on a road: t along it, and how far (km) the coordinate is from the road.
export function tAtCoord(key, lat, lng) {
  const hit = nearestOnPath(ROADS[key], project([lng, lat]))
  const on = along(ROADS[key], hit.t).at
  return { t: hit.t, offKm: pathKm([[lng, lat], on]) }
}
export const stretchLabel = (s) => s.a
  // drawn on real roads: its road, which carriageway and which direction
  ? `${s.name || ROAD_TITLE[s.road] || 'a road'} (${s.lane === 'service' ? 'service road' : 'main road'}, ${s.ways === 'both' ? 'both ways' : `towards ${s.toward}`})`
  : `${ROAD_TITLE[s.road] || 'a road'} from ${fmtCoord(coordAt(s.road, s.from), 4)} to ${fmtCoord(coordAt(s.road, s.to), 4)}`

// ---------- Governorates on the map ----------
// Approximate extent of each governorate the map shows, [minLng, minLat, maxLng, maxLat], used to zoom the map to one.
export const GOV_AREA = {
  Cairo: [31.15, 29.85, 31.75, 30.25], Giza: [30.6, 29.6, 31.3, 30.15], Alexandria: [29.6, 30.85, 30.1, 31.35],
  Qalyubia: [31.0, 30.15, 31.45, 30.55], Sharqia: [31.3, 30.3, 32.1, 31.0], Dakahlia: [31.1, 30.75, 31.95, 31.45],
  Gharbia: [30.75, 30.6, 31.25, 31.1], Monufia: [30.7, 30.25, 31.25, 30.7], Beheira: [29.8, 30.25, 30.9, 31.35],
  'Kafr El Sheikh': [30.4, 30.95, 31.3, 31.45], Damietta: [31.6, 31.1, 32.1, 31.45], 'Port Said': [32.05, 30.95, 32.4, 31.3],
  Ismailia: [31.85, 30.35, 32.65, 30.95], Suez: [32.1, 29.6, 32.7, 30.2],
}
export const govFit = (name) => { const b = GOV_AREA[name]; return b ? [[b[0], b[1]], [b[2], b[3]]] : null }
