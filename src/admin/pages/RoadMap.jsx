// The map for drawing speed-limit lines on real roads: OpenMapTiles vector tiles drawn with MapLibre.
// Clicks and the pointer snap to the nearest road (main road or service road).
// What is drawn comes in as `data` and is kept in one GeoJSON source; speed tags are small HTML markers.
import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Plus, Minus } from '@phosphor-icons/react'
import { MAP_STYLE, MAIN_CLASSES, SERVICE_CLASSES, bearing } from '../../data/roadRoute.js'

const EMPTY = { type: 'FeatureCollection', features: [] }
const SIDE = 3.5 // a direction is drawn this many pixels to the right of the road (traffic keeps right)

// [[w, s], [e, n]] around any list of [lng, lat] points
export const boundsOf = (pts) => pts.reduce(([[w, s], [e, n]], [x, y]) => [[Math.min(w, x), Math.min(s, y)], [Math.max(e, x), Math.max(n, y)]], [[180, 90], [-180, -90]])

// handles: the ends of lines that can be dragged, [{ id, at }]; onGrab(id) when a drag starts, onDrop(id, hit) when it ends
export default function RoadMap({ fit, lane, drawing, onPick, onHover, data, tools, handles, onGrab, onDrop }) {
  const box = useRef(null)
  const map = useRef(null)
  const marks = useRef(new Map())
  const [ready, setReady] = useState(false)
  const cb = useRef({})
  cb.current = { onPick, onHover, lane, drawing, handles, onGrab, onDrop }

  useEffect(() => {
    const m = new maplibregl.Map({
      container: box.current, style: MAP_STYLE, bounds: fit, fitBoundsOptions: { padding: 56 },
      attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxPitch: 0,
      // a click that moves the mouse a few pixels is still a click, and a double click must not start a line
      clickTolerance: 6, doubleClickZoom: false,
    })
    m.touchZoomRotate.disableRotation()
    m.on('load', () => { english(m); addArrow(m); addLayers(m); setReady(true) })
    // dragging the end of a line: the map does not pan, the end follows the road under the pointer
    let drag = null, skipClick = false
    const handleAt = (pt) => (cb.current.handles || [])
      .map((h) => { const p = m.project(h.at); return { ...h, d: Math.hypot(p.x - pt.x, p.y - pt.y) } })
      .filter((h) => h.d < 12).sort((x, y) => x.d - y.d)[0]
    m.on('mousedown', (e) => {
      if (!cb.current.drawing || e.originalEvent.button !== 0) return
      const h = handleAt(e.point)
      if (!h) return
      e.preventDefault() // keeps the map from panning
      drag = { id: h.id, x: e.point.x, y: e.point.y, moved: false }
    })
    m.on('mouseup', (e) => {
      const d = drag
      drag = null
      if (!d?.moved) return
      skipClick = true
      m.getCanvas().style.cursor = ''
      cb.current.onDrop?.(d.id, snapAt(m, e.point, cb.current.lane, true))
    })
    const endDrag = () => { if (drag?.moved) { drag = null; cb.current.onDrop?.(null, null) } else drag = null }
    window.addEventListener('mouseup', endDrag)
    m.on('click', (e) => {
      if (skipClick) { skipClick = false; return }
      const c = cb.current
      if (c.drawing) c.onPick?.(snapAt(m, e.point, c.lane, true))
    })
    let raf = 0
    m.on('mousemove', (e) => {
      if (drag && !drag.moved && Math.hypot(e.point.x - drag.x, e.point.y - drag.y) > 4) { drag.moved = true; cb.current.onGrab?.(drag.id) }
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const c = cb.current
        if (!c.drawing) { c.onHover?.(null); return }
        const grab = !drag && handleAt(e.point)
        const hit = grab ? null : snapAt(m, e.point, c.lane)
        m.getCanvas().style.cursor = drag?.moved ? 'grabbing' : grab ? 'grab' : hit ? 'pointer' : ''
        c.onHover?.(hit)
      })
    })
    m.getCanvas().addEventListener('mouseleave', () => cb.current.onHover?.(null))
    map.current = m
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mouseup', endDrag); m.remove(); map.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // zoom to the road, governorate or lines asked for
  const fitKey = JSON.stringify(fit)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    map.current?.fitBounds(fit, { padding: 56, duration: 600, maxZoom: 15 })
  }, [fitKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // what is drawn
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    m.getSource('ssl')?.setData(toGeoJSON(data))
    // speed tags
    const seen = new Set()
    for (const p of data.pills || []) {
      seen.add(p.id)
      let mk = marks.current.get(p.id)
      if (!mk) {
        const el = document.createElement('div')
        el.className = 'rm-pill'
        mk = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(p.at).addTo(m)
        marks.current.set(p.id, mk)
      }
      mk.setLngLat(p.at)
      const el = mk.getElement()
      el.classList.toggle('muted', !!p.muted)
      el.innerHTML = `${p.color ? `<i style="background:${p.color}"></i>` : ''}<span>${p.text}</span>`
    }
    for (const [id, mk] of marks.current) if (!seen.has(id)) { mk.remove(); marks.current.delete(id) }
    declutter()
  }, [ready, data])

  // speed tags that would cover one another are hidden until the map is zoomed in far enough; the lines being drawn
  // keep theirs first, then the lines saved earlier
  const declutter = () => {
    const m = map.current
    if (!m) return
    const shown = []
    const order = [...marks.current.values()].sort((x, y) => x.getElement().classList.contains('muted') - y.getElement().classList.contains('muted'))
    for (const mk of order) {
      const el = mk.getElement(), p = m.project(mk.getLngLat())
      const w = el.offsetWidth || 70, h = el.offsetHeight || 24
      const box = [p.x - w / 2 - 2, p.y - h / 2 - 2, p.x + w / 2 + 2, p.y + h / 2 + 2]
      const hit = shown.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])
      el.style.visibility = hit ? 'hidden' : ''
      if (!hit) shown.push(box)
    }
  }
  useEffect(() => {
    const m = map.current
    if (!m) return
    m.on('zoomend', declutter)
    return () => m.off('zoomend', declutter)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const zoom = (d) => map.current?.easeTo({ zoom: map.current.getZoom() + d, duration: 250 })
  return (
    <div className="rm">
      <div ref={box} className="rm-canvas" />
      <div className="map-ctrl">
        <button onClick={() => zoom(1)} aria-label="Zoom in" title="Zoom in"><Plus size={14} /></button>
        <button onClick={() => zoom(-1)} aria-label="Zoom out" title="Zoom out"><Minus size={14} /></button>
        {tools}
      </div>
    </div>
  )
}

function toGeoJSON(d) {
  const f = []
  const line = (path, props) => path?.length > 1 && f.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: path } })
  const point = (at, props) => at && f.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: at } })
  for (const o of d.others || []) line(o.path, { kind: 'other' })
  for (const l of d.lines || []) line(l.path, { kind: l.preview ? 'preview' : 'line', color: l.color, sel: l.sel ? 1 : 0 })
  for (const p of d.points || []) point(p.at, { kind: p.kind, color: p.color || '#18181b', sel: p.sel ? 1 : 0 })
  if (d.hover) point(d.hover.at, { kind: 'hover', color: d.hover.color || '#18181b' })
  return { type: 'FeatureCollection', features: f }
}

// place and road names in English where the map has them (Arabic otherwise)
function english(m) {
  for (const l of m.getStyle().layers) {
    if (l.type === 'symbol' && JSON.stringify(m.getLayoutProperty(l.id, 'text-field') || '').includes('name')) {
      m.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']])
    }
    // main roads a little stronger than the pale base style, so they are easy to find and click
    if (l.type === 'line' && l['source-layer'] === 'transportation' && /casing/.test(l.id)) m.setPaintProperty(l.id, 'line-color', '#c3c9d2')
    if (l.type === 'line' && l['source-layer'] === 'transportation' && /subtle/.test(l.id)) m.setPaintProperty(l.id, 'line-color', '#d3d8df')
  }
}

function addLayers(m) {
  m.addSource('ssl', { type: 'geojson', data: EMPTY })
  const is = (k) => ['==', ['get', 'kind'], k]
  const sel = (a, b) => ['case', ['==', ['get', 'sel'], 1], a, b]
  // lines saved earlier: one grey, solid, with the same white edge and arrows as the lines being drawn
  m.addLayer({ id: 'ssl-other-case', type: 'line', source: 'ssl', filter: is('other'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#fff', 'line-width': 7, 'line-offset': SIDE } })
  m.addLayer({ id: 'ssl-other', type: 'line', source: 'ssl', filter: is('other'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#52525b', 'line-width': 3.5, 'line-offset': SIDE } })
  m.addLayer({ id: 'ssl-case', type: 'line', source: 'ssl', filter: is('line'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#fff', 'line-width': sel(10, 8), 'line-offset': SIDE } })
  m.addLayer({ id: 'ssl-line', type: 'line', source: 'ssl', filter: is('line'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': sel(5, 4), 'line-offset': SIDE } })
  m.addLayer({ id: 'ssl-preview', type: 'line', source: 'ssl', filter: is('preview'), layout: { 'line-cap': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': 3.5, 'line-dasharray': [1.4, 1.4] } })
  // arrows along each line, pointing the way it is driven
  m.addLayer({ id: 'ssl-arrow', type: 'symbol', source: 'ssl', filter: ['any', is('line'), is('other')],
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 70, 'icon-image': 'ssl-arrow', 'icon-size': 0.5, 'icon-offset': [0, SIDE * 2], 'icon-allow-overlap': true, 'icon-rotation-alignment': 'map' },
    paint: { 'icon-color': '#fff' } })
  m.addLayer({ id: 'ssl-end-halo', type: 'circle', source: 'ssl', filter: ['all', is('end'), ['==', ['get', 'sel'], 1]],
    paint: { 'circle-radius': 17, 'circle-color': ['get', 'color'], 'circle-opacity': 0.14 } })
  m.addLayer({ id: 'ssl-end', type: 'circle', source: 'ssl', filter: is('end'),
    paint: { 'circle-radius': 6, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } })
  m.addLayer({ id: 'ssl-start', type: 'circle', source: 'ssl', filter: is('start'),
    paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': '#18181b', 'circle-stroke-width': 2.75 } })
  m.addLayer({ id: 'ssl-hover', type: 'circle', source: 'ssl', filter: is('hover'),
    paint: { 'circle-radius': 5.5, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } })
}

// a chevron pointing right (east), tinted by icon-color
function addArrow(m) {
  const n = 32, c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')
  g.strokeStyle = '#000'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(11, 8); g.lineTo(20, 16); g.lineTo(11, 24); g.stroke()
  m.addImage('ssl-arrow', g.getImageData(0, 0, n, n), { sdf: true })
}

const roadLayers = (m) => m.getStyle().layers.filter((l) => l.type === 'line' && l['source-layer'] === 'transportation').map((l) => l.id)
const latin = (s) => (s && /^[\x20-\x7E\u2013\u2014]+$/.test(s) ? s : '')

// The nearest road of this kind to a screen point: { at: [lng, lat], cls, name }, or null when none is near.
function snapAt(m, pt, lane, withName) {
  // while the end of a line is placed, the same kind of road as its start is preferred (so the end does not jump
  // from a service road to the main road beside it); a road whose kind changes along the way is still accepted
  if (lane === 'main' || lane === 'service') return snapIn(m, pt, lane === 'service' ? SERVICE_CLASSES : MAIN_CLASSES, withName) || snapIn(m, pt, ALL, withName)
  return snapIn(m, pt, ALL, withName)
}
const ALL = [...MAIN_CLASSES, ...SERVICE_CLASSES]

function snapIn(m, pt, classes, withName) {
  const r = 16
  const feats = m.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers: roadLayers(m) })
  let best = null
  for (const f of feats) {
    const cls = String(f.properties.class || '').replace('_construction', '')
    if (!classes.includes(cls)) continue
    if (['driveway', 'parking_aisle', 'drive-through'].includes(f.properties.service)) continue // not a road trucks drive along
    const g = f.geometry
    const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []
    for (const ln of parts) {
      for (let i = 1; i < ln.length; i++) {
        const a = m.project(ln[i - 1]), b = m.project(ln[i])
        const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy
        const t = len ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len)) : 0
        const x = a.x + t * dx, y = a.y + t * dy, d = Math.hypot(pt.x - x, pt.y - y)
        if (!best || d < best.d) best = { d, x, y, cls, heading: bearing(ln[i - 1], ln[i]) }
      }
    }
  }
  if (!best || best.d > r) return null
  const ll = m.unproject([best.x, best.y])
  // heading: the way the road runs where it was clicked (0-360, either way along it);
  // pxKm: how many km one screen pixel covers here, so nearness can be judged on screen
  const pxKm = (40075 * Math.cos(ll.lat * Math.PI / 180)) / (512 * 2 ** m.getZoom())
  const hit = { at: [+ll.lng.toFixed(6), +ll.lat.toFixed(6)], cls: best.cls, name: '', heading: Math.round(best.heading), pxKm }
  if (withName) {
    // the name of the road clicked; a service road with no name of its own is named after the main road beside it
    const names = m.queryRenderedFeatures([[pt.x - 120, pt.y - 120], [pt.x + 120, pt.y + 120]])
      .filter((f) => f.sourceLayer === 'transportation_name')
      .map((f) => ({ cls: f.properties.class, name: latin(f.properties['name:en']) || latin(f.properties.name_en) || latin(f.properties['name:latin']), ref: latin(f.properties.ref) }))
      .filter((x) => x.name || x.ref)
    const service = SERVICE_CLASSES.includes(best.cls)
    // a road number alone ("27") is kept apart, so a better name can come first (see SetSpeedLimit)
    const own = names.filter((x) => (service ? SERVICE_CLASSES : MAIN_CLASSES).includes(x.cls))
    const main = service && names.find((x) => MAIN_CLASSES.includes(x.cls) && x.name)
    hit.name = own.find((x) => x.name)?.name || (main ? `Beside ${main.name}` : '')
    hit.ref = own.find((x) => x.ref)?.ref || ''
  }
  return hit
}
