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
