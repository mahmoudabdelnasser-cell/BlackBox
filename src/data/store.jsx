import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildSeed, ROUTES, ADMINS, SUPER_ADMIN, FLEET, DEVICE_MODELS, defaultConfig, ROAD_SPEED, CITY_SPEED } from './seed.js'
import { along, CITIES, slicePath, onRoadAt } from './geo.js'
import { buildRoads } from './roads.js'
import { CARGO_BY_TYPE, ROUTE_ROAD, placeOf, ruleMatches, ruleLabel, isStanding, whereKey, migrateRule } from './speedRules.js'

const KEY = 'bbx-state-v13'
const Ctx = createContext(null)

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = JSON.parse(raw)
      if (!d.roads) d.roads = buildRoads() // saved before the road network existed
      if (!d.speedRules) d.speedRules = buildSeed(Date.now()).speedRules // saved before group speed limits existed
      // road sections saved by an earlier v2 test become speed rules for a drawn stretch
      if (d.sections) {
        let n = Math.max(0, ...d.speedRules.map((r) => Number(String(r.id).slice(3)) || 0))
        for (const x of d.sections) d.speedRules.push({ id: `SR-${++n}`, where: { stretch: { road: x.road, from: x.from, to: x.to } }, kmh: x.kmh, status: 'active', by: x.by, at: x.at, appliedAt: x.at + 4000 })
        delete d.sections
      }
      d.speedRules = d.speedRules.map(migrateRule)
      for (const v of d.vehicles) if (!v.cargo) v.cargo = CARGO_BY_TYPE[v.type] || 'General goods'
      return d
    }
  } catch { /* ignore */ }
  return { ...buildSeed(Date.now()), roads: buildRoads() }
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
    reset() { localStorage.removeItem(KEY); setDb({ ...buildSeed(Date.now()), roads: buildRoads() }) },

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
    // From an Excel sheet: every row in one change, with one audit entry.
    importVehicles(list) {
      mutate((d) => {
        list.forEach((data) => {
          const id = `V-${Math.max(100, ...d.vehicles.map((v) => Number(v.id.slice(2)) || 0)) + 1}`
          d.vehicles.push({ ...structuredClone(d.vehicles[6]), ...data, cargo: data.cargo || CARGO_BY_TYPE[data.type] || 'General goods', id, status: 'available', driverId: null, tripId: null, safetyScore: null, deviceId: null, diag: null, speedLimit: null, speedLog: [], parkedAt: { city: 'cairo', label: 'Cairo depot – Katameya', at: CITIES.cairo.at } })
        })
        logAudit(d, me.id, 'imported_vehicles', `${list.length} vehicles`, 'Vehicle', `Imported from Excel: ${list.map((x) => x.plate).join(', ')}`)
      })
    },
    importDrivers(list) {
      mutate((d) => {
        list.forEach((x) => {
          const id = `DRV-${Math.max(2000, ...d.drivers.map((v) => Number(v.id.slice(4)) || 0)) + 1}`
          d.drivers.unshift({ id, name: x.name, nameAr: x.name, phone: x.phone, username: x.phone.replace(/\s/g, ''), nationalId: x.nationalId || null, identity: 'incomplete', license: 'incomplete', status: 'invited', licenseNumber: x.licenseNumber || null, licenseClass: 'Heavy transport – Grade 1', licenseExpiry: x.licenseExpiry || null, safetyScore: null, city: x.city || 'Cairo', invitedAt: Date.now(), lastSeen: null, rejectionReason: null, docs: {}, activeTripId: null, currentVehicleId: null })
        })
        logAudit(d, me.id, 'imported_drivers', `${list.length} drivers`, 'Driver', `Imported from Excel and invited by SMS: ${list.map((x) => x.name).join(', ')}`)
      })
    },
    addVehicle(data, deviceId) {
      let id
      mutate((d) => {
        const n = d.vehicles.length + 101
        id = `V-${n}`
        d.vehicles.push({ ...structuredClone(d.vehicles[6]), ...data, cargo: data.cargo || CARGO_BY_TYPE[data.type] || 'General goods', id, status: 'available', driverId: null, tripId: null, safetyScore: null, deviceId: null, diag: null, speedLimit: null, speedLog: [], parkedAt: { city: 'cairo', label: 'Cairo depot – Katameya', at: CITIES.cairo.at } })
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
    // setting = { mode: 'fixed', kmh } or { mode: 'road' } (follow each road's posted limit). Once set, a truck always has a limit.
    setSpeedLimit(vehicleId, setting) {
      const at = Date.now()
      const { mode, kmh = null } = setting
      mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        v.speedLimit = { mode, kmh, status: 'pending', by: me.id, at, appliedAt: null, prev: limitSetting(v) }
        v.speedLog = [{ at, mode, kmh, by: me.id, event: 'sent' }, ...(v.speedLog || [])]
        logAudit(d, me.id, 'speed_limit_set', vehicleId, 'Vehicle', `${v.plate}: ${limitText({ mode, kmh })}`)
      })
      // An online box confirms within seconds. An offline box keeps the old limit until it reconnects.
      setTimeout(() => mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        const dev = d.devices.find((x) => x.id === v.deviceId)
        if (!dev?.online || v.speedLimit?.status !== 'pending' || v.speedLimit.at !== at) return
        v.speedLimit.status = 'applied'; v.speedLimit.appliedAt = Date.now()
        v.speedLog.unshift({ at: Date.now(), mode, kmh, by: null, event: 'applied' })
        if (v.driverId) {
          const ar = kmh && kmh.toLocaleString('ar-EG')
          d.notifications.unshift(mode === 'road'
            ? { id: `N${Date.now()}`, driverId: v.driverId, kind: 'warning', title: 'Speed limit: road speed', titleAr: 'حد السرعة: سرعة الطريق', body: `${v.plate} now follows the speed limit of each road. The truck will not go faster.`, bodyAr: `الشاحنة ${v.plate} تلتزم الآن بالسرعة المحددة لكل طريق. لن تتجاوزها.`, at: Date.now(), read: false }
            : { id: `N${Date.now()}`, driverId: v.driverId, kind: 'warning', title: `Speed limit: ${kmh} km/h`, titleAr: `حد السرعة: ${ar} كم/س`, body: `Your company limited ${v.plate} to ${kmh} km/h. The truck will not go faster.`, bodyAr: `حددت شركتك سرعة الشاحنة ${v.plate} بـ ${ar} كم/س. لن تتجاوز الشاحنة هذه السرعة.`, at: Date.now(), read: false })
        }
      }), 2500)
    },
    cancelSpeedLimit(vehicleId) {
      mutate((d) => {
        const v = d.vehicles.find((x) => x.id === vehicleId)
        if (v.speedLimit?.status !== 'pending') return
        const { prev, mode, kmh } = v.speedLimit
        v.speedLog.unshift({ at: Date.now(), mode, kmh, by: me.id, event: 'cancelled' })
        v.speedLimit = prev ? { ...prev, status: 'applied', by: null, at: Date.now(), appliedAt: Date.now(), prev: null } : null
        logAudit(d, me.id, 'speed_limit_cancelled', vehicleId, 'Vehicle', `${v.plate}: cancelled ${limitText({ mode, kmh })} before the box applied it`)
      })
    },
    // Same limit on several trucks at once (each keeps its own limit afterwards).
    bulkSetSpeedLimit(ids, setting) { ids.forEach((id) => this.setSpeedLimit(id, setting)) },

    // ---------- Group limits (rules): one limit for every truck of a type, a cargo, a road or a governorate ----------
    // A rule never loosens a truck: each truck keeps the strictest of its own limit and every rule that matches it.
    // where = { type: [], cargo: [], gov: [], road: [], trucks: [] } (all optional). id = the rule being changed, if any.
    saveSpeedRule({ id: editId, where, kmh }) {
      const at = Date.now()
      const clean = Object.fromEntries(Object.entries(where || {}).filter(([, val]) => Array.isArray(val) ? val.length : val))
      let id
      mutate((d) => {
        const old = (editId && d.speedRules.find((r) => r.id === editId)) || d.speedRules.find((r) => whereKey(r.where) === whereKey(clean))
        // Saving conditions another rule already has replaces that rule, so there is never two of the same.
        const twin = old && d.speedRules.find((r) => r.id !== old.id && whereKey(r.where) === whereKey(clean))
        if (twin) d.speedRules = d.speedRules.filter((r) => r.id !== twin.id)
        id = old?.id || `SR-${Math.max(0, ...d.speedRules.map((r) => Number(r.id.slice(3)) || 0)) + 1}`
        const rule = { id, where: clean, kmh, status: 'pending', by: me.id, at, appliedAt: null, prevKmh: old ? old.kmh : null }
        if (old) Object.assign(old, rule); else d.speedRules.unshift(rule)
        logAudit(d, me.id, old ? 'speed_rule_changed' : 'speed_rule_added', id, 'Speed rule', `${ruleLabel(rule, d.roads, d.vehicles)}: ${old ? `${old.kmh} → ` : ''}${kmh} km/h`)
      })
      // The boxes confirm within seconds. Drivers of trucks it holds right now get a notice.
      setTimeout(() => mutate((d) => {
        const rule = d.speedRules.find((r) => r.id === id)
        if (!rule || rule.status !== 'pending' || rule.at !== at) return
        rule.status = 'active'; rule.appliedAt = Date.now()
        const label = ruleLabel(rule, d.roads, d.vehicles)
        const ar = kmh.toLocaleString('ar-EG')
        for (const v of d.vehicles) {
          if (!v.driverId) continue
          const t = v.tripId && d.trips.find((x) => x.id === v.tripId)
          const place = placeOf(t ? ROUTE_ROAD[t.routeKey] : null, t ? null : v.parkedAt?.city, d.roads)
          if (!ruleMatches(rule, v, place)) continue
          d.notifications.unshift({ id: `N${Date.now()}${v.id}`, driverId: v.driverId, kind: 'warning', title: `Speed limit: ${kmh} km/h`, titleAr: `حد السرعة: ${ar} كم/س`, body: `Your company limited ${label} to ${kmh} km/h. ${v.plate} will not go faster${isStanding(rule) ? ' there' : ''}.`, bodyAr: `حددت شركتك السرعة القصوى بـ ${ar} كم/س. لن تتجاوزها الشاحنة ${v.plate}.`, at: Date.now(), read: false })
        }
      }), 2500)
      return id
    },
    removeSpeedRule(id) {
      mutate((d) => {
        const rule = d.speedRules.find((r) => r.id === id)
        if (!rule) return
        d.speedRules = d.speedRules.filter((r) => r.id !== id)
        logAudit(d, me.id, 'speed_rule_removed', id, 'Speed rule', `${ruleLabel(rule, d.roads, d.vehicles)}: ${rule.kmh} km/h removed`)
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
    // ---------- Road network (Config): Country → Governorates → Streets → Branch streets ----------
    addRoad(parent, level, data) {
      let id
      mutate((d) => {
        const siblings = d.roads.filter((r) => r.parent === parent)
        const tag = { gov: '', street: 'S', branch: 'B' }[level]
        let n = siblings.length + 1
        const mk = (k) => level === 'gov' ? `${parent}-${String(k).padStart(2, '0')}` : `${parent}-${tag}${k}`
        while (d.roads.some((r) => r.id === mk(n))) n++
        id = mk(n)
        d.roads.push({ id, parent, level, ...data })
        const where = d.roads.find((r) => r.id === parent)?.name
        logAudit(d, me.id, 'road_added', id, 'Road', `${data.name}${where ? ` in ${where}` : ''}${data.limit ? ` · ${data.limit} km/h` : ''}`)
      })
      return id
    },
    updateRoad(id, patch) {
      mutate((d) => {
        const r = d.roads.find((x) => x.id === id)
        const was = r.limit
        Object.assign(r, patch)
        if ('limit' in patch && patch.limit !== was) logAudit(d, me.id, 'road_limit_changed', id, 'Road', `${r.name}: ${was} → ${patch.limit} km/h`)
        else logAudit(d, me.id, 'road_edited', id, 'Road', `Updated ${Object.keys(patch).join(', ')} of ${r.name}`)
      })
    },
    removeRoad(id) {
      mutate((d) => {
        const gone = new Set([id])
        let grew = true
        while (grew) { grew = false; for (const r of d.roads) if (gone.has(r.parent) && !gone.has(r.id)) { gone.add(r.id); grew = true } }
        const r = d.roads.find((x) => x.id === id)
        d.roads = d.roads.filter((x) => !gone.has(x.id))
        logAudit(d, me.id, 'road_removed', id, 'Road', `${r.name}${gone.size > 1 ? ` and ${gone.size - 1} under it` : ''}`)
      })
    },
    saveSettings(section) { mutate((d) => logAudit(d, me.id, 'changed_settings', section, 'Settings', `Updated ${section}`)) },
    patchDriver(id, patch) { mutate((d) => Object.assign(d.drivers.find((x) => x.id === id), patch)) },
    markNotificationsRead(driverId) { mutate((d) => d.notifications.forEach((n) => { if (n.driverId === driverId) n.read = true })) },
  }), [mutate, me])

  const value = useMemo(() => ({ db, actions, me, role, setRole, fleet: FLEET }), [db, actions, me, role])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useFleet = () => useContext(Ctx)

// One shared clock per interval: every component that asks for the time every 2 s is updated in the
// same moment, so the page redraws once per tick instead of once per component.
const clocks = new Map() // ms -> { subs: Set, timer }
export function useNow(ms = 2000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    let c = clocks.get(ms)
    if (!c) {
      c = { subs: new Set(), timer: null }
      const fire = () => { const t = Date.now(); c.subs.forEach((f) => f(t)) }
      // line the ticks up with whole intervals, so shared work (like live positions) is cached per tick
      c.timer = setTimeout(function first() { fire(); c.timer = setInterval(fire, ms) }, ms - (Date.now() % ms))
      clocks.set(ms, c)
    }
    c.subs.add(setNow)
    return () => {
      c.subs.delete(setNow)
      if (!c.subs.size) { clearTimeout(c.timer); clearInterval(c.timer); clocks.delete(ms) }
    }
  }, [ms])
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
// The setting the truck is held to now ({ mode, kmh } or null). While a change is pending, the previous one still applies.
export function limitSetting(v) {
  const s = v?.speedLimit
  if (!s) return null
  return s.status === 'applied' ? { mode: s.mode, kmh: s.kmh } : s.prev
}
export function limitText(st) { return !st ? 'No limit' : st.mode === 'road' ? 'Road speed' : `${st.kmh} km/h` }
// Posted limit where the truck is: city sections at both ends of a route, the road's limit in between.
export function roadLimitAt(routeKey, p) { return p < 0.06 || p > 0.94 ? CITY_SPEED : ROAD_SPEED[routeKey] ?? CITY_SPEED }
// The speed in km/h the truck cannot exceed right now. A road-speed truck that is parked has no number yet.
export function effectiveLimit(v) {
  const st = limitSetting(v)
  const own = !st ? null : st.mode === 'road' ? v.live?.roadLimit ?? null : st.kmh
  const group = v.live?.rule?.kmh ?? null
  return own == null ? group : group == null ? own : Math.min(own, group)
}
// True when a group limit, not the truck's own setting, decides its speed right now.
export function heldByRule(v) {
  const r = v.live?.rule
  if (!r) return false
  const st = limitSetting(v)
  const own = !st ? null : st.mode === 'road' ? v.live?.roadLimit ?? null : st.kmh
  return own == null || r.kmh < own
}
// The strictest active group limit for a truck at a place. Only boxes wired to the engine can be held.
export function ruleFor(v, db, place) {
  if (!v.device?.speedLimiter && !(db.devices || []).find((d) => d.id === v.deviceId)?.speedLimiter) return null
  let best = null
  for (const r of db.speedRules || []) if (r.status === 'active' && ruleMatches(r, v, place) && (!best || r.kmh < best.kmh)) best = r
  return best && { id: best.id, kmh: best.kmh, standing: isStanding(best), label: ruleLabel(best, db.roads, db.vehicles) }
}
export const SPEED_MIN = 30
export const SPEED_MAX = 120
export function tripProgress(t, now) {
  if (t.status !== 'active') return t.status === 'completed' ? 1 : t.km && t.plannedKm ? t.km / t.plannedKm : 0
  // demo: each active trip drives its route in a few minutes and then starts over, so trucks visibly move
  const f = (((now - t.start) / DEMO_LOOP_MS) % 1 + 1) % 1
  return 0.03 + 0.94 * f
}
const DEMO_LOOP_MS = 3 * 60 * 1000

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
    const roadLimit = roadLimitAt(t.routeKey, p)
    // onRoad: where the truck is along its road, so a limit drawn on a stretch of road holds it only there
    const place = { ...placeOf(ROUTE_ROAD[t.routeKey], nearestCity(at)?.key, db.roads), onRoad: onRoadAt(t.routeKey, p) }
    const rule = ruleFor(v, db, place)
    const st = limitSetting(v)
    const own = !st ? null : st.mode === 'road' ? roadLimit : st.kmh
    const lim = own == null ? rule?.kmh ?? null : rule ? Math.min(own, rule.kmh) : own
    // each driver has a habit: some keep under the posted limit, a few run over it
    const habit = ((v.id.charCodeAt(4) * 7 + v.id.charCodeAt(3)) % 22) - 9
    // now and then a driver pushes harder for a minute or two, so different trucks go over the limit over time
    const burst = Math.max(0, Math.sin(now / 45000 + v.id.charCodeAt(4) * 1.7) - 0.45) * 28
    // demo: drivers with no limit mostly run a little over the road's limit, so Speeding now always has trucks to show
    const raw = Math.max(20, Math.round(roadLimit + 3 + Math.max(habit, 0) * 0.6 + wobble * 0.4 + burst))
    // a limited truck stays just under its limit
    const speed = idle ? 0 : lim ? Math.min(raw, lim - 1 + Math.round(Math.sin(now / 5000))) : raw
    return { at, heading, motion: idle ? 'idle' : 'moving', speed, roadLimit, rule, place, progress: p, trip: t, route, travelled: slicePath(route.path, p), km: Math.round(route.km * p) }
  }
  const place = placeOf(null, v.parkedAt?.city, db.roads)
  const rule = ruleFor(v, db, place)
  if (!v.device?.online) return { at: v.parkedAt?.at, heading: 0, motion: 'offline', speed: null, rule, place }
  return { at: v.parkedAt?.at, heading: 0, motion: 'stopped', speed: 0, rule, place }
}

export function placeName(cityKey) { return CITIES[cityKey]?.name ?? cityKey }
