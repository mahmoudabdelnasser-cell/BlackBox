// Real roads for lines drawn on the map (Operator v2 · Apply speed limit).
// The base map is OpenMapTiles vector tiles (OpenFreeMap, or MapTiler when VITE_MAPTILER_KEY is set in .env).
// A line is drawn between two clicks on a road. For each direction it covers, the stretch is followed along the road
// with the public OSRM router: the travel bearing picks the carriageway that runs that way, so on a divided road
// "towards Alexandria" and "towards Cairo" are two separate stretches with their own limits.
// Points are [lng, lat] throughout.
import { CITIES, ROADS, ROAD_TITLE, project, nearestOnPath, along, pathKm } from './geo.js'

const KEY = import.meta.env.VITE_MAPTILER_KEY
export const MAP_STYLE = KEY ? `https://api.maptiler.com/maps/dataviz/style.json?key=${KEY}` : 'https://tiles.openfreemap.org/styles/positron'
const OSRM = 'https://router.project-osrm.org/route/v1/driving'

// OpenMapTiles road classes: the main carriageway, and the roads that run beside it (service roads)
export const MAIN_CLASSES = ['motorway', 'trunk', 'primary', 'secondary']
export const SERVICE_CLASSES = ['tertiary', 'minor', 'service']
export const LANES = { main: 'Main road', service: 'Service road' }

const R = Math.PI / 180
export function bearing(p, q) {
  const y = Math.sin((q[0] - p[0]) * R) * Math.cos(q[1] * R)
  const x = Math.cos(p[1] * R) * Math.sin(q[1] * R) - Math.sin(p[1] * R) * Math.cos(q[1] * R) * Math.cos((q[0] - p[0]) * R)
  return (Math.atan2(y, x) / R + 360) % 360
}
export function kmBetween(p, q) {
  const dLat = (q[1] - p[1]) * R, dLng = (q[0] - p[0]) * R
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(p[1] * R) * Math.cos(q[1] * R) * Math.sin(dLng / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export const lengthKm = (path) => path.reduce((km, p, i) => (i ? km + kmBetween(path[i - 1], p) : 0), 0)

const cache = new Map()
// the way the road runs at each clicked point (from the map tiles), so the router starts along the road there
const headings = new Map()
export const noteHeading = (at, heading) => { if (at && heading != null) headings.set(String(at), heading) }

const turn = (x, y) => Math.abs(((x - y + 540) % 360) - 180) // the angle between two bearings, 0-180
// the road's own heading at a point, turned to face the way the line goes there (or null when it is not known)
const along1 = (at, toward) => {
  const h = headings.get(String(at))
  if (h == null) return null
  return turn(h, toward) <= 90 ? h : (h + 180) % 360
}

// one request to the router; network trouble (offline, busy, rate limited) is tried again a little later
const ask = async (url, tries = 3) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url)
      if (r.status === 429 || r.status >= 500) throw new Error('busy')
      return await r.json()
    } catch (e) {
      if (i >= tries - 1) throw e
      await new Promise((ok) => setTimeout(ok, 700 * (i + 1)))
    }
  }
}

// The road from p to q, driven in that direction: { path, km, name, exact }.
// exact is false when the router could not follow the road (the stretch is then a straight line).
// The router is asked a few ways, strictest first: along the road's own heading at both clicks, then along the
// straight line between them (a curve can make the two differ), then with no heading at all. The first route
// that does not go round a U-turn is taken.
export function routeOneWay(p, q) {
  const id = `${p}|${q}`
  if (cache.has(id)) return cache.get(id)
  const chord = Math.round(bearing(p, q)) % 360
  const hp = along1(p, chord), hq = along1(q, chord)
  const url = (bs, radius) => `${OSRM}/${p};${q}?overview=full&geometries=geojson&steps=true&radiuses=${radius};${radius}${bs ? `&bearings=${bs}` : ''}`
  const tries = [
    hp != null && hq != null && url(`${Math.round(hp) % 360},45;${Math.round(hq) % 360},45`, 40),
    url(`${chord},80;${chord},80`, 60),
    url(`${chord},80;${chord},80`, 150),
    url('', 30),
  ].filter(Boolean)
  const job = (async () => {
    // a route far longer than the straight distance went round a U-turn: the click was not on a road running this way
    const fits = (r) => r && r.distance / 1000 <= kmBetween(p, q) * 2.2 + 1.5
    for (const u of tries) {
      const j = await ask(u)
      const r = j.code === 'Ok' && j.routes[0]
      if (!fits(r)) continue
      // an English name when the road has one, else its number ("Road 27"); names only in Arabic are left out
      const steps = r.legs[0].steps
      const en = steps.map((x) => x.name).find((n) => n && /^[\x20-\x7E\u2013\u2014]+$/.test(n))
      const ref = steps.map((x) => x.ref).find((n) => n && /^[\x20-\x7E]+$/.test(n))
      return { path: r.geometry.coordinates, km: r.distance / 1000, name: en || (ref ? `Road ${ref.split(';')[0]}` : ''), exact: true }
    }
    throw new Error('no route')
  })().catch(() => ({ path: [p, q], km: kmBetween(p, q), name: '', exact: false }))
  cache.set(id, job)
  job.then((x) => { if (!x.exact) cache.delete(id) }) // try again next time
  return job
}

// "Alexandria", "Cairo": the city a direction heads to, for labels such as "Towards Alexandria"
const SHORT = { alex: 'Alexandria', portsaid: 'Port Said', sokhna: 'Ain Sokhna', obour: 'Obour', ramadan: '10th of Ramadan' }
export function towards(p, q) {
  // on one of the corridor roads: the end of that road it heads to
  const on = schematicOf(p, q)
  if (on.offKm < 4) { const [x, y] = on.road.split('-'); const k = on.fwd ? y : x; return SHORT[k] || CITIES[k].name }
  const head = bearing(p, q)
  let best = null
  for (const [k, c] of Object.entries(CITIES)) {
    if (kmBetween(q, c.at) < 3) { best = { k, score: 2 }; break } // the line ends in this city
    const off = Math.abs(((bearing(q, c.at) - head + 540) % 360) - 180) // how far off the heading the city lies
    const score = Math.cos(off * R) - kmBetween(q, c.at) / 400
    if (off < 70 && (!best || score > best.score)) best = { k, score }
  }
  return best ? SHORT[best.k] || CITIES[best.k].name : compass(head)
}
const compass = (h) => ['Northbound', 'Eastbound', 'Southbound', 'Westbound'][Math.round(h / 90) % 4]

// The schematic road (from geo.js) a drawn stretch runs along, so the simulated trucks can be matched to it:
// { road, from, to, fwd } – from/to as fractions along that road; fwd is true when p→q runs the road's own way.
export function schematicOf(p, q) {
  let best = null
  for (const key of Object.keys(ROADS)) {
    const a = nearestOnPath(ROADS[key], project(p)), b = nearestOnPath(ROADS[key], project(q))
    const off = pathKm([p, along(ROADS[key], a.t).at]) + pathKm([q, along(ROADS[key], b.t).at])
    if (!best || off < best.off) best = { road: key, ta: a.t, tb: b.t, off }
  }
  return { road: best.road, from: Math.min(best.ta, best.tb), to: Math.max(best.ta, best.tb), fwd: best.tb >= best.ta, offKm: best.off / 2 }
}
// a name for a road when the tiles have none in English: the schematic road it lies on, if it is close
export function schematicName(p, q) {
  const s = schematicOf(p, q)
  return s.offKm < 4 ? ROAD_TITLE[s.road] : ''
}

// the point km along a path (or its last point when the path is shorter)
export function pointAtKm(path, km) {
  let left = km
  for (let i = 1; i < path.length; i++) {
    const d = kmBetween(path[i - 1], path[i])
    if (left <= d) {
      const t = d ? left / d : 0
      return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t]
    }
    left -= d
  }
  return path[path.length - 1]
}

// For the Length field: where the end of a line goes so that it is km along the road from its start.
// path is the road followed from the start to the present end. A shorter line is cut from it; a longer one carries on
// along the same road past the end (the router is asked for the road a little further on, in the same heading).
export async function endAtKm(path, km) {
  const total = lengthKm(path)
  if (km <= total) return pointAtKm(path, km)
  const a = path[0], b = path[path.length - 1]
  const prev = path.length > 1 ? path[Math.max(0, path.length - 4)] : a
  const h = bearing(prev, b), d = (km - total) * 1.3 + 0.3
  const far = [b[0] + (d * Math.sin(h * R)) / (111.32 * Math.cos(b[1] * R)), b[1] + (d * Math.cos(h * R)) / 110.57]
  const url = `${OSRM}/${a};${b};${far}?overview=full&geometries=geojson&radiuses=40;40;unlimited&bearings=;${Math.round(h) % 360},60;`
  try {
    const j = await ask(url)
    if (j.code === 'Ok') return pointAtKm(j.routes[0].geometry.coordinates, km)
  } catch { /* falls through */ }
  return null
}
