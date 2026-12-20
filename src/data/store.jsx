import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildSeed, ROUTES, ADMINS, FLEET } from './seed.js'
import { along, CITIES, slicePath } from './geo.js'

const KEY = 'bbx-state-v3'
const Ctx = createContext(null)

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return buildSeed(Date.now())
}

const ROUTE_FROM_CITY = { obour: 'obour-ismailia', ramadan: 'obour-ismailia', sokhna: 'sokhna-cairo', alex: 'alex-cairo', cairo: 'cairo-alex', suez: 'suez-sokhna', ismailia: 'ismailia-portsaid', portsaid: 'portsaid-ismailia', tanta: 'tanta-alex' }

export function FleetProvider({ children }) {
  const [db, setDb] = useState(load)
  const [me] = useState(ADMINS[0])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* ignore */ }
  }, [db])

  const mutate = useCallback((fn) => setDb((prev) => {
    const next = structuredClone(prev)
    fn(next)
    return next
  }), [])

  const logAudit = (d, who, action, target, kind, reason) => {
    d.audit.unshift({ id: `AUD-${Math.floor(Math.random() * 9000 + 10000)}`, who, action, target, kind, reason, at: Date.now(), ip: '10.20.4.12' })
  }

  const actions = useMemo(() => ({
    reset() { localStorage.removeItem(KEY); setDb(buildSeed(Date.now())) },

    startTrip(driverId, vehicleId) {
      let tripId = null
      mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        const drv = d.drivers.find((x) => x.id === driverId)
        const routeKey = ROUTE_FROM_CITY[v.parkedAt?.city] || 'cairo-obour'
        const route = ROUTES[routeKey]
        tripId = `TRP-26${1200 + d.trips.filter((t) => t.startedFrom === 'driver_app').length}`
        d.trips.unshift({
          id: tripId, driverId, vehicleId, routeKey, from: route.from, to: route.to, destinationDefined: false,
          start: Date.now(), end: null, plannedMs: 25 * 60 * 1000, status: 'active', km: null, plannedKm: route.km,
          stops: 0, idleMin: 0, events: [], startedFrom: 'driver_app', live: true,
          validation: { qr: true, proximityM: 6, device: 'online' },
        })
        v.status = 'on_trip'; v.driverId = driverId; v.tripId = tripId; v.parkedAt = null
        drv.activeTripId = tripId; drv.currentVehicleId = vehicleId; drv.status = 'active'
      })
      return tripId
    },

    endTrip(tripId, by = 'Driver', reason) {
      mutate((d) => {
        const t = d.trips.find((x) => x.id === tripId)
        if (!t || t.status !== 'active') return
        const now = Date.now()
        const p = tripProgress(t, now)
        const route = ROUTES[t.routeKey]
        const pos = along(route.path, p).at
        t.end = now
        t.status = by === 'Driver' ? 'completed' : 'interrupted'
        t.endedBy = by
        t.km = Math.max(1, Math.round(route.km * p))
        t.endCity = p > 0.95 ? t.to : nearestCity(pos).key
        const v = d.vehicles.find((x) => x.id === t.vehicleId)
        const drv = d.drivers.find((x) => x.id === t.driverId)
        const city = nearestCity(pos)
        v.status = 'available'; v.driverId = null; v.tripId = null
        v.parkedAt = { city: city.key, label: p > 0.95 ? CITIES[city.key].name : `Near ${CITIES[city.key].name}`, at: pos }
        drv.activeTripId = null; drv.currentVehicleId = null
        if (by !== 'Driver') logAudit(d, by.id || 'ADM-01', 'override_end_trip', tripId, 'Trip', reason || 'Ended by administrator')
        d.notifications.unshift({ id: `N${now}`, driverId: t.driverId, kind: 'info', title: `Trip ${tripId} saved`, titleAr: `تم حفظ الرحلة ${tripId}`, body: 'Your trip summary is ready.', bodyAr: 'ملخص رحلتك جاهز.', at: now, read: false })
      })
    },

    reportIncident(tripId, kind, note) {
      mutate((d) => {
        const t = d.trips.find((x) => x.id === tripId)
        const id = `INC-${3109 + d.incidents.filter((i) => i.fromDriver).length}`
        const now = Date.now()
        const labels = { breakdown: 'Vehicle breakdown', accident: 'Road accident', security: 'Security threat', health: 'Driver health', other: 'Reported by driver' }
        d.incidents.unshift({
          id, type: kind === 'security' ? 'sos' : 'manual', label: labels[kind] || 'Reported by driver', severity: kind === 'accident' || kind === 'security' ? 'critical' : 'high',
          vehicleId: t.vehicleId, driverId: t.driverId, tripId, at: now, status: 'new', assignee: null, fromDriver: true,
          summary: note || `${labels[kind]} reported from the driver app.`, location: 'Reported from driver phone', speedAtEvent: 0, sensor: null, notes: [], resolution: null,
          timeline: [{ at: now, kind: 'driver', text: `Driver reported: ${labels[kind]}` }, { at: now + 1000, kind: 'system', text: 'Alert routed to the safety on-call group' }],
        })
      })
    },

    setAlertStatus(id, status) {
      mutate((d) => { const a = d.alerts.find((x) => x.id === id); a.status = status; if (!a.assignee) a.assignee = me.id })
    },
    assignAlert(id, adminId) { mutate((d) => { d.alerts.find((x) => x.id === id).assignee = adminId }) },

    setIncidentStatus(id, status, resolution) {
      mutate((d) => {
        const i = d.incidents.find((x) => x.id === id)
        i.status = status
        if (!i.assignee) i.assignee = me.id
        if (resolution) i.resolution = resolution
        const words = { acknowledged: 'Acknowledged the incident', investigating: 'Started investigation', resolved: 'Marked as resolved', closed: 'Closed the incident' }
        i.timeline.push({ at: Date.now(), kind: 'admin', who: me.id, text: words[status] })
      })
    },
    addIncidentNote(id, text) {
      mutate((d) => { const i = d.incidents.find((x) => x.id === id); i.notes.push({ by: me.id, at: Date.now(), text }); i.timeline.push({ at: Date.now(), kind: 'admin', who: me.id, text: 'Added a note' }) })
    },
    assignIncident(id, adminId) { mutate((d) => { const i = d.incidents.find((x) => x.id === id); i.assignee = adminId; i.timeline.push({ at: Date.now(), kind: 'admin', who: me.id, text: `Assigned to ${ADMINS.find((a) => a.id === adminId).name}` }) }) },

    recordingAction(recId, action, reason) {
      mutate((d) => {
        logAudit(d, me.id, action, recId, 'Audio recording', reason)
        if (action === 'requested') { const r = d.recordings.find((x) => x.id === recId); r.status = 'requested' }
      })
    },

    verifyDriver(id, which, decision, reason) {
      mutate((d) => {
        const drv = d.drivers.find((x) => x.id === id)
        if (which === 'identity') drv.identity = decision
        else drv.license = decision
        if (decision === 'rejected') drv.rejectionReason = reason
        if (drv.identity === 'verified' && ['valid'].includes(drv.license) && ['pending_verification', 'profile_incomplete'].includes(drv.status)) drv.status = 'verified'
        if (decision === 'rejected' || decision === 'expired') drv.status = 'pending_verification'
        logAudit(d, me.id, `${decision}_${which}`, id, 'Driver', reason || '—')
      })
    },
    setDriverStatus(id, status, reason) {
      mutate((d) => { d.drivers.find((x) => x.id === id).status = status; logAudit(d, me.id, status === 'suspended' ? 'suspended' : 'reactivated', id, 'Driver', reason || '—') })
    },
    inviteDriver(name, phone) {
      let id
      mutate((d) => {
        id = `DRV-${2055 + d.drivers.length - 14}`
        d.drivers.unshift({ id, name, nameAr: name, phone, username: phone.replace(/\s/g, ''), nationalId: null, identity: 'incomplete', license: 'incomplete', status: 'invited', licenseNumber: null, licenseClass: 'Heavy transport – Grade 1', licenseExpiry: null, safetyScore: null, city: 'Cairo', invitedAt: Date.now(), lastSeen: null, rejectionReason: null, docs: {}, activeTripId: null, currentVehicleId: null })
        logAudit(d, me.id, 'invited', id, 'Driver', 'New driver invitation sent by SMS')
      })
      return id
    },
    addVehicle(data) {
      mutate((d) => {
        const n = d.vehicles.length + 101
        d.vehicles.push({ ...structuredClone(d.vehicles[6]), ...data, id: `V-${n}`, status: 'available', driverId: null, tripId: null, safetyScore: null, qr: { code: `BBX-QR-${n}-NEW`, status: 'active', issued: Date.now() }, parkedAt: { city: 'cairo', label: 'Cairo depot – Katameya', at: CITIES.cairo.at } })
      })
    },
    setQrStatus(vehicleId, status) {
      mutate((d) => { d.vehicles.find((v) => v.id === vehicleId).qr.status = status; logAudit(d, me.id, status === 'active' ? 'activated_qr' : 'deactivated_qr', vehicleId, 'Vehicle QR', '—') })
    },
    patchDriver(id, patch) { mutate((d) => Object.assign(d.drivers.find((x) => x.id === id), patch)) },
    markNotificationsRead(driverId) { mutate((d) => d.notifications.forEach((n) => { if (n.driverId === driverId) n.read = true })) },
  }), [mutate, me])

  const value = useMemo(() => ({ db, actions, me, fleet: FLEET }), [db, actions, me])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useFleet = () => useContext(Ctx)

export function useNow(ms = 2000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

// ---------- Derived helpers ----------
export function tripProgress(t, now) {
  if (t.status !== 'active') return t.status === 'completed' ? 1 : t.km && t.plannedKm ? t.km / t.plannedKm : 0
  return Math.min(0.97, Math.max(0.02, (now - t.start) / t.plannedMs))
}

export function nearestCity([lng, lat]) {
  let best = null
  for (const [key, c] of Object.entries(CITIES)) {
    const d = Math.hypot(c.at[0] - lng, c.at[1] - lat)
    if (!best || d < best.d) best = { key, d }
  }
  return best
}

export function vehicleLive(v, db, now) {
  if (v.status === 'on_trip' && v.tripId) {
    const t = db.trips.find((x) => x.id === v.tripId)
    const route = ROUTES[t.routeKey]
    const p = tripProgress(t, now)
    const { at, heading } = along(route.path, p)
    const idle = v.id === 'V-106'
    const wobble = Math.sin(now / 9000 + v.id.charCodeAt(4)) * 9
    const speed = idle ? 0 : Math.round(71 + wobble)
    return { at, heading, motion: idle ? 'idle' : 'moving', speed, progress: p, trip: t, route, travelled: slicePath(route.path, p), km: Math.round(route.km * p) }
  }
  if (!v.device.online) return { at: v.parkedAt?.at, heading: 0, motion: 'offline', speed: null }
  return { at: v.parkedAt?.at, heading: 0, motion: 'stopped', speed: 0 }
}

export function placeName(cityKey) { return CITIES[cityKey]?.name ?? cityKey }
