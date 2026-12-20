import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildSeed, ROUTES, ADMINS, SUPER_ADMIN, FLEET, DEVICE_MODELS, defaultConfig } from './seed.js'
import { along, CITIES, slicePath } from './geo.js'

const KEY = 'bbx-state-v7'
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
  const [raw, setDb] = useState(load)
  // The console in use decides who is signed in: the Config or an operator (fleet manager).
  const [role, setRole] = useState('operator')
  const me = role === 'super' ? SUPER_ADMIN : ADMINS[0]

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(raw)) } catch { /* ignore */ }
  }, [raw])

  // Each truck reads its black box from the device registry, so moving a box moves its QR code and data with it.
  const db = useMemo(() => {
    const byId = Object.fromEntries(raw.devices.map((d) => [d.id, d]))
    return { ...raw, vehicles: raw.vehicles.map((v) => ({ ...v, device: byId[v.deviceId] || null })) }
  }, [raw])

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

    setAlertStatus(id, status) {
      mutate((d) => { const a = d.alerts.find((x) => x.id === id); a.status = status; if (!a.assignee) a.assignee = me.id })
    },
    assignAlert(id, adminId) { mutate((d) => { d.alerts.find((x) => x.id === id).assignee = adminId }) },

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
    addVehicle(data, deviceId) {
      let id
      mutate((d) => {
        const n = d.vehicles.length + 101
        id = `V-${n}`
        d.vehicles.push({ ...structuredClone(d.vehicles[6]), ...data, id, status: 'available', driverId: null, tripId: null, safetyScore: null, deviceId: null, diag: null, speedLimit: null, speedLog: [], parkedAt: { city: 'cairo', label: 'Cairo depot – Katameya', at: CITIES.cairo.at } })
        logAudit(d, me.id, 'added_vehicle', id, 'Vehicle', data.plate)
        if (deviceId) installBox(d, deviceId, id, 'Installed when the truck was added', me.id)
      })
      return id
    },

    // ---------- Black boxes ----------
    addDevice(serial, model, note) {
      mutate((d) => {
        const caps = DEVICE_MODELS[model]
        d.devices.push({
          id: serial, serial, model, ...caps, firmware: model === 'BX-700' ? '4.2.1' : model === 'BX-500' ? '3.8.4' : '2.6.0', online: false, lastComm: null,
          installedAt: null, installedBy: null, power: 'unknown', mainVoltage: null, backupBattery: caps.backupBattery ? 100 : null, signal: 'none', gpsFix: false, tamper: null,
          vehicleId: null, status: 'in_stock', qr: { code: newQr(serial), status: 'active', issued: Date.now() },
          sim: { iccid: '—', carrier: 'Not activated', dataMb: 0 }, config: defaultConfig(model), configState: { status: 'applied', version: 1, at: Date.now(), by: me.id },
          history: [{ at: Date.now(), action: 'received', by: me.id, note: note || 'Added to stock' }],
        })
        logAudit(d, me.id, 'added_device', serial, 'Black box', note || 'Added to stock')
      })
    },
    assignDevice(deviceId, vehicleId, note) {
      mutate((d) => { installBox(d, deviceId, vehicleId, note, me.id); logAudit(d, me.id, 'assigned_device', deviceId, 'Black box', `Installed in ${d.vehicles.find((v) => v.id === vehicleId).plate}${note ? ` – ${note}` : ''}`) })
    },
    removeDevice(deviceId, status, note) {
      mutate((d) => {
        const dev = d.devices.find((x) => x.id === deviceId)
        const v = d.vehicles.find((x) => x.id === dev.vehicleId)
        if (v) v.deviceId = null
        dev.history.unshift({ at: Date.now(), action: 'removed', vehicleId: dev.vehicleId, by: me.id, note })
        if (status === 'faulty') dev.history.unshift({ at: Date.now(), action: 'marked_faulty', by: me.id, note })
        dev.vehicleId = null; dev.status = status; dev.online = false; dev.signal = 'none'; dev.gpsFix = false; dev.power = 'unknown'
        logAudit(d, me.id, 'removed_device', deviceId, 'Black box', `${v ? `Removed from ${v.plate}` : 'Removed'}${note ? ` – ${note}` : ''}`)
      })
    },
    setDeviceStatus(deviceId, status, note) {
      mutate((d) => { const dev = d.devices.find((x) => x.id === deviceId); dev.status = status; dev.history.unshift({ at: Date.now(), action: status === 'faulty' ? 'marked_faulty' : status === 'retired' ? 'retired' : 'returned_to_stock', by: me.id, note }); logAudit(d, me.id, 'device_status', deviceId, 'Black box', note || status) })
    },
    saveDeviceConfig(deviceId, config) {
      mutate((d) => {
        const dev = d.devices.find((x) => x.id === deviceId)
        dev.config = config
        dev.configState = { status: 'pending', version: dev.configState.version + 1, at: Date.now(), by: me.id }
        dev.history.unshift({ at: Date.now(), action: 'config_sent', by: me.id, note: `Configuration v${dev.configState.version} sent` })
        logAudit(d, me.id, 'config_changed', deviceId, 'Black box', `Configuration v${dev.configState.version}`)
      })
      // An online box confirms within a few seconds; an offline one keeps the change pending until it reconnects.
      setTimeout(() => mutate((d) => {
        const dev = d.devices.find((x) => x.id === deviceId)
        if (dev.online && dev.configState.status === 'pending') { dev.configState.status = 'applied'; dev.configState.at = Date.now(); dev.history.unshift({ at: Date.now(), action: 'config_applied', by: null, note: `Device confirmed configuration v${dev.configState.version}` }) }
      }), 2500)
    },
    setQrStatus(deviceId, status) {
      mutate((d) => { const dev = d.devices.find((x) => x.id === deviceId); dev.qr.status = status; dev.history.unshift({ at: Date.now(), action: status === 'active' ? 'qr_activated' : 'qr_deactivated', by: me.id }); logAudit(d, me.id, status === 'active' ? 'activated_qr' : 'deactivated_qr', deviceId, 'Black box QR', '—') })
    },
    reissueQr(deviceId) {
      mutate((d) => { const dev = d.devices.find((x) => x.id === deviceId); const old = dev.qr.code; dev.qr = { code: newQr(deviceId), status: 'active', issued: Date.now() }; dev.history.unshift({ at: Date.now(), action: 'qr_reissued', by: me.id, note: `Old code ${old} no longer works` }); logAudit(d, me.id, 'reissued_qr', deviceId, 'Black box QR', `Replaced ${old}`) })
    },
    // Speed limiting: the box caps engine speed through the CAN bus. The truck slows gradually and never brakes by itself.
    setSpeedLimit(vehicleId, kmh, reason) {
      const at = Date.now()
      mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        const prev = effectiveLimit(v)
        v.speedLimit = { kmh, status: 'pending', by: me.id, at, appliedAt: null, reason: reason || '', prev }
        v.speedLog = [{ at, kmh, by: me.id, reason: reason || '', event: 'sent' }, ...(v.speedLog || [])]
        logAudit(d, me.id, kmh ? 'speed_limit_set' : 'speed_limit_removed', vehicleId, 'Vehicle', `${v.plate}: ${kmh ? `${kmh} km/h` : 'no limit'}${reason ? ` – ${reason}` : ''}`)
      })
      // An online box confirms within seconds. An offline box keeps the old limit until it reconnects.
      setTimeout(() => mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        const dev = d.devices.find((x) => x.id === v.deviceId)
        if (!dev?.online || v.speedLimit?.status !== 'pending' || v.speedLimit.at !== at) return
        v.speedLimit.status = 'applied'; v.speedLimit.appliedAt = Date.now()
        v.speedLog.unshift({ at: Date.now(), kmh: v.speedLimit.kmh, by: null, event: 'applied' })
        if (v.driverId) {
          const k = v.speedLimit.kmh
          const ar = k && k.toLocaleString('ar-EG')
          d.notifications.unshift({ id: `N${Date.now()}`, driverId: v.driverId, kind: 'warning', title: k ? `Speed limit: ${k} km/h` : 'Speed limit removed', titleAr: k ? `حد السرعة: ${ar} كم/س` : 'تم إلغاء حد السرعة', body: k ? `Your company limited ${v.plate} to ${k} km/h. The truck will not go faster.` : `Your company removed the speed limit on ${v.plate}.`, bodyAr: k ? `حددت شركتك سرعة الشاحنة ${v.plate} بـ ${ar} كم/س. لن تتجاوز الشاحنة هذه السرعة.` : `ألغت شركتك حد السرعة على الشاحنة ${v.plate}.`, at: Date.now(), read: false })
        }
      }), 2500)
    },
    cancelSpeedLimit(vehicleId) {
      mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        if (v.speedLimit?.status !== 'pending') return
        const { prev, kmh } = v.speedLimit
        v.speedLog.unshift({ at: Date.now(), kmh, by: me.id, event: 'cancelled' })
        v.speedLimit = prev ? { kmh: prev, status: 'applied', by: null, at: Date.now(), appliedAt: Date.now(), reason: '', prev: null } : null
        logAudit(d, me.id, 'speed_limit_cancelled', vehicleId, 'Vehicle', `${v.plate}: cancelled ${kmh ? `${kmh} km/h` : 'removal'} before the box applied it`)
      })
    },
    listenLive(vehicleId, reason) { mutate((d) => logAudit(d, me.id, 'listened_live', vehicleId, 'Live audio', reason)) },
    setVehicleStatus(vehicleId, status, reason) {
      mutate((d) => { const v = d.vehicles.find((x) => x.id === vehicleId); v.status = status; logAudit(d, me.id, 'vehicle_status', vehicleId, 'Vehicle', `${v.plate} set to ${status.replace(/_/g, ' ')}${reason ? ` – ${reason}` : ''}`) })
    },
    patchVehicle(vehicleId, patch) {
      mutate((d) => { const v = d.vehicles.find((x) => x.id === vehicleId); Object.assign(v, patch); logAudit(d, me.id, 'edited_vehicle', vehicleId, 'Vehicle', `Updated ${Object.keys(patch).join(', ')}`) })
    },
    inviteUser(name, email, role) {
      mutate((d) => { const id = `ADM-${(d.users.length + 1).toString().padStart(2, '0')}`; d.users.push({ id, name, email, role, status: 'invited', lastLogin: null, mfa: false }); logAudit(d, me.id, 'invited_user', id, 'User', `${name} as ${role.replace(/_/g, ' ')}`) })
    },
    setUserRole(id, role) { mutate((d) => { const u = d.users.find((x) => x.id === id); u.role = role; logAudit(d, me.id, 'changed_role', id, 'User', `${u.name} is now ${role.replace(/_/g, ' ')}`) }) },
    setUserStatus(id, status) { mutate((d) => { const u = d.users.find((x) => x.id === id); u.status = status; logAudit(d, me.id, status === 'disabled' ? 'disabled_user' : 'enabled_user', id, 'User', u.name) }) },
    saveSettings(section) { mutate((d) => logAudit(d, me.id, 'changed_settings', section, 'Settings', `Updated ${section}`)) },
    patchDriver(id, patch) { mutate((d) => Object.assign(d.drivers.find((x) => x.id === id), patch)) },
    markNotificationsRead(driverId) { mutate((d) => d.notifications.forEach((n) => { if (n.driverId === driverId) n.read = true })) },
  }), [mutate, me])

  const value = useMemo(() => ({ db, actions, me, role, setRole, fleet: FLEET }), [db, actions, me, role])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useFleet = () => useContext(Ctx)

export function useNow(ms = 2000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

// ---------- Black box helpers ----------
function newQr(serial) { return `BBX-QR-${serial.slice(-5)}-${Math.floor(Math.random() * 0xfff + 0x1000).toString(16).toUpperCase()}` }

function installBox(d, deviceId, vehicleId, note, by = 'ADM-00') {
  const dev = d.devices.find((x) => x.id === deviceId)
  const v = d.vehicles.find((x) => x.id === vehicleId)
  const now = Date.now()
  // the truck's current box goes back to stock
  const old = d.devices.find((x) => x.id === v.deviceId)
  if (old && old.id !== dev.id) { old.vehicleId = null; old.status = 'in_stock'; old.online = false; old.signal = 'none'; old.gpsFix = false; old.history.unshift({ at: now, action: 'removed', vehicleId: v.id, by, note: `Replaced by ${dev.serial}` }) }
  // the box leaves its previous truck
  const prev = d.vehicles.find((x) => x.id === dev.vehicleId)
  if (prev && prev.id !== v.id) { prev.deviceId = null; dev.history.unshift({ at: now, action: 'removed', vehicleId: prev.id, by, note: `Moved to ${v.plate}` }) }
  v.deviceId = dev.id
  Object.assign(dev, { vehicleId: v.id, status: 'installed', installedAt: now, installedBy: 'In-house – Workshop A', online: true, lastComm: now, signal: 'good', gpsFix: true, power: 'main', mainVoltage: 26.2 })
  dev.history.unshift({ at: now, action: 'installed', vehicleId: v.id, by, note: note || '' })
}

// ---------- Derived helpers ----------
// The limit the truck is held to right now. While a change is pending, the previous limit still applies.
export function effectiveLimit(v) {
  const s = v?.speedLimit
  if (!s) return null
  return s.status === 'applied' ? s.kmh : s.prev
}
export const SPEED_MIN = 30
export const SPEED_MAX = 120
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
    const lim = effectiveLimit(v)
    const raw = Math.round(71 + wobble)
    // a limited truck stays just under its limit
    const speed = idle ? 0 : lim ? Math.min(raw, lim - 1 + Math.round(Math.sin(now / 5000))) : raw
    return { at, heading, motion: idle ? 'idle' : 'moving', speed, progress: p, trip: t, route, travelled: slicePath(route.path, p), km: Math.round(route.km * p) }
  }
  if (!v.device?.online) return { at: v.parkedAt?.at, heading: 0, motion: 'offline', speed: null }
  return { at: v.parkedAt?.at, heading: 0, motion: 'stopped', speed: 0 }
}

export function placeName(cityKey) { return CITIES[cityKey]?.name ?? cityKey }
