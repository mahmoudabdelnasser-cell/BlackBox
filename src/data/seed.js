// Seed data for one fictional fleet: "Delta Line Haulage" (Cairo).
// Every screen in both experiences reads from this one dataset through the store,
// so a trip started in the driver app shows up in the admin dashboard.

import { ROADS, CITIES, pathKm } from './geo.js'

const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

let seed = 42
const rnd = () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const between = (a, b) => a + rnd() * (b - a)

export const FLEET = { name: 'Delta Line Haulage', city: 'Cairo', tz: 'Cairo time' }

export const ROUTES = {
  'cairo-alex': { from: 'cairo', to: 'alex', path: ROADS['cairo-alex'] },
  'alex-cairo': { from: 'alex', to: 'cairo', path: [...ROADS['cairo-alex']].reverse() },
  'cairo-sokhna': { from: 'cairo', to: 'sokhna', path: ROADS['cairo-sokhna'] },
  'sokhna-cairo': { from: 'sokhna', to: 'cairo', path: [...ROADS['cairo-sokhna']].reverse() },
  'cairo-suez': { from: 'cairo', to: 'suez', path: ROADS['cairo-suez'] },
  'obour-ismailia': { from: 'obour', to: 'ismailia', path: ROADS['obour-ismailia'] },
  'ismailia-portsaid': { from: 'ismailia', to: 'portsaid', path: ROADS['ismailia-portsaid'] },
  'portsaid-ismailia': { from: 'portsaid', to: 'ismailia', path: [...ROADS['ismailia-portsaid']].reverse() },
  'suez-sokhna': { from: 'suez', to: 'sokhna', path: ROADS['suez-sokhna'] },
  'cairo-tanta': { from: 'cairo', to: 'tanta', path: ROADS['cairo-tanta'] },
  'tanta-alex': { from: 'tanta', to: 'alex', path: ROADS['tanta-alex'] },
  'cairo-obour': { from: 'cairo', to: 'obour', path: ROADS['cairo-obour'] },
}
for (const r of Object.values(ROUTES)) r.km = pathKm(r.path)

// Hardware capability profiles. Nothing is assumed to be supported everywhere.
export const DEVICE_MODELS = {
  'BX-700': { label: 'BX-700 Pro', audio: 'continuous', remoteAudio: true, canbus: true, fuel: true, temp: true, collision: true, backupBattery: true },
  'BX-500': { label: 'BX-500', audio: 'event', remoteAudio: false, canbus: true, fuel: false, temp: true, collision: true, backupBattery: true },
  'BX-300': { label: 'BX-300 Lite', audio: 'event', remoteAudio: false, canbus: false, fuel: false, temp: false, collision: false, backupBattery: false },
}

const V = [
  // id, plate, make, model, type, year, device model, status, route (if on trip)
  ['V-101', 'QSN 4821', 'Mercedes-Benz', 'Actros 3344', 'Tractor unit', 2022, 'BX-700', 'on_trip', 'cairo-alex'],
  ['V-102', 'RMB 1907', 'Volvo', 'FH16 750', 'Tractor unit', 2023, 'BX-700', 'on_trip', 'sokhna-cairo'],
  ['V-103', 'TQD 5530', 'MAN', 'TGX 26.510', 'Tanker', 2021, 'BX-500', 'on_trip', 'cairo-suez'],
  ['V-104', 'BHS 2214', 'Scania', 'R500', 'Flatbed', 2020, 'BX-500', 'on_trip', 'obour-ismailia'],
  ['V-105', 'NKF 7781', 'DAF', 'XF 480', 'Refrigerated', 2022, 'BX-700', 'on_trip', 'portsaid-ismailia'],
  ['V-106', 'JLA 3306', 'Mercedes-Benz', 'Axor 2540', 'Box truck', 2018, 'BX-300', 'on_trip', 'cairo-tanta'],
  ['V-107', 'WDR 6142', 'Iveco', 'S-Way 480', 'Tractor unit', 2024, 'BX-700', 'available', null],
  ['V-108', 'HMT 8820', 'Volvo', 'FMX 460', 'Tipper', 2021, 'BX-500', 'available', null],
  ['V-109', 'ZQR 1153', 'MAN', 'TGS 33.400', 'Tipper', 2019, 'BX-300', 'available', null],
  ['V-110', 'KBL 9047', 'Scania', 'G410', 'Tanker', 2020, 'BX-500', 'maintenance', null],
  ['V-111', 'PSL 4415', 'Mercedes-Benz', 'Actros 1845', 'Refrigerated', 2023, 'BX-700', 'available', null],
  ['V-112', 'GNE 2671', 'DAF', 'CF 450', 'Flatbed', 2019, 'BX-300', 'inactive', null],
  ['V-113', 'AYM 3398', 'Volvo', 'FH 500', 'Tractor unit', 2022, 'BX-700', 'available', null],
  ['V-114', 'DFC 7702', 'Iveco', 'Trakker 410', 'Tipper', 2018, 'BX-500', 'available', null],
]

const parkedAt = {
  'V-107': ['obour', 'Obour Logistics Hub – Bay 4'],
  'V-108': ['ramadan', '10th of Ramadan – Industrial Zone B3'],
  'V-109': ['cairo', 'Cairo depot – Katameya'],
  'V-110': ['cairo', 'Service center – Abu Rawash'],
  'V-111': ['alex', 'Alexandria Port – Gate 27'],
  'V-112': ['cairo', 'Cairo depot – Katameya'],
  'V-113': ['sokhna', 'Ain Sokhna Port – DP World yard'],
  'V-114': ['suez', 'Suez – Ataka industrial area'],
}

const DRIVERS_RAW = [
  // id, name, nameAr, phone, identity, license, status, licenseExpiryOffsetDays, vehicle on trip
  ['DRV-2041', 'Karim Adel Mansour', 'كريم عادل منصور', '+20 100 482 1937', 'verified', 'valid', 'active', 412],
  ['DRV-2042', 'Mahmoud Fathy Ibrahim', 'محمود فتحي إبراهيم', '+20 101 776 2450', 'verified', 'valid', 'active', 220],
  ['DRV-2043', 'Hassan Saeed El-Sayed', 'حسن سعيد السيد', '+20 112 340 8812', 'verified', 'valid', 'active', 540],
  ['DRV-2044', 'Tamer Nabil Youssef', 'تامر نبيل يوسف', '+20 106 553 9021', 'verified', 'valid', 'active', 96],
  ['DRV-2045', 'Ahmed Ragab Khalil', 'أحمد رجب خليل', '+20 122 901 4476', 'verified', 'valid', 'active', 301],
  ['DRV-2046', 'Mostafa Galal Hamed', 'مصطفى جلال حامد', '+20 109 214 6603', 'verified', 'valid', 'active', 188],
  ['DRV-2047', 'Sherif Ashraf Lotfy', 'شريف أشرف لطفي', '+20 115 678 3390', 'verified', 'valid', 'active', 640],
  ['DRV-2048', 'Walid Samir Abdallah', 'وليد سمير عبدالله', '+20 127 330 1185', 'verified', 'valid', 'verified', 29],
  ['DRV-2049', 'Islam Magdy Farouk', 'إسلام مجدي فاروق', '+20 100 917 5524', 'verified', 'expired', 'pending_verification', -14],
  ['DRV-2050', 'Ayman Reda Shawky', 'أيمن رضا شوقي', '+20 111 205 7736', 'pending', 'pending', 'pending_verification', 380],
  ['DRV-2051', 'Omar Hesham Zaki', 'عمر هشام زكي', '+20 128 446 0091', 'rejected', 'pending', 'pending_verification', 250],
  ['DRV-2052', 'Yasser Kamal Abdelaziz', 'ياسر كمال عبدالعزيز', '+20 102 559 8147', 'incomplete', 'incomplete', 'profile_incomplete', null],
  ['DRV-2053', 'Ehab Fawzy Nasr', 'إيهاب فوزي نصر', '+20 114 802 6630', 'incomplete', 'incomplete', 'invited', null],
  ['DRV-2054', 'Sameh Tarek Hafez', 'سامح طارق حافظ', '+20 120 671 2298', 'verified', 'valid', 'suspended', 155],
]

export const ADMINS = [
  { id: 'ADM-01', name: 'Nour El-Din Fahmy', role: 'Fleet Manager', initials: 'NF' },
  { id: 'ADM-02', name: 'Rania Mostafa', role: 'Safety Officer', initials: 'RM' },
  { id: 'ADM-03', name: 'Hany Shokry', role: 'Operations Supervisor', initials: 'HS' },
  { id: 'ADM-04', name: 'Dina Abdelrahman', role: 'Compliance Lead', initials: 'DA' },
]

export function buildSeed(now = Date.now()) {
  seed = 42
  const vehicles = []
  const drivers = []
  const trips = []
  const alerts = []
  const incidents = []
  const recordings = []
  const maintenance = []
  const audit = []
  const notifications = []

  // ---------- Drivers ----------
  DRIVERS_RAW.forEach(([id, name, nameAr, phone, identity, license, status, expiryDays], i) => {
    const score = status === 'invited' || status === 'profile_incomplete' ? null : Math.round(between(64, 96))
    drivers.push({
      id, name, nameAr, phone,
      username: phone.replace(/\s/g, ''),
      nationalId: `2${(85 + (i % 12)).toString().padStart(2, '0')}0${(3 + i) % 10}1${(10 + i * 7) % 89}0${(1234 + i * 391) % 9999}`.slice(0, 14),
      identity, license, status,
      licenseNumber: identity === 'incomplete' && license === 'incomplete' ? null : `HV-${(540000 + i * 7311) % 999999}`,
      licenseClass: 'Heavy transport – Grade 1',
      licenseExpiry: expiryDays == null ? null : now + expiryDays * DAY,
      safetyScore: score,
      city: pick(['Cairo', 'Giza', 'Qalyubia', 'Sharqia', 'Suez', 'Alexandria']),
      invitedAt: now - between(30, 400) * DAY,
      lastSeen: status === 'invited' ? null : now - between(5, 600) * MIN,
      rejectionReason: identity === 'rejected' ? 'The back of the national ID is blurry. The ID number cannot be read.' : null,
      docs: identity === 'incomplete' ? {} : { idFront: true, idBack: true, license: license !== 'incomplete' },
      activeTripId: null,
      currentVehicleId: null,
    })
  })

  // ---------- Vehicles ----------
  const activeDrivers = ['DRV-2047', 'DRV-2042', 'DRV-2043', 'DRV-2044', 'DRV-2045', 'DRV-2046']
  V.forEach(([id, plate, make, model, type, year, devModel, status, route], i) => {
    const caps = DEVICE_MODELS[devModel]
    const serial = `BBX-${devModel.slice(3)}-${(24017 + i * 113).toString()}`
    const parked = parkedAt[id]
    const deviceOnline = !['V-112', 'V-109'].includes(id)
    vehicles.push({
      id, plate, make, model, type, year,
      vin: `WDB${(9634031 + i * 7717).toString()}L${(447180 + i * 917).toString()}`.slice(0, 17),
      registrationExpiry: now + between(40, 500) * DAY,
      registrationNo: `REG-CAI-${(77012 + i * 431).toString()}`,
      color: pick(['White', 'Silver', 'Blue', 'Red', 'White']),
      payloadT: type === 'Tractor unit' ? 40 : type === 'Tanker' ? 32 : type === 'Tipper' ? 30 : 24,
      status,
      parkedAt: parked ? { city: parked[0], label: parked[1], at: CITIES[parked[0]].at } : null,
      odometer: Math.round(between(84000, 612000)),
      engineHours: Math.round(between(3800, 21000)),
      safetyScore: Math.round(between(68, 95)),
      qr: { code: `BBX-QR-${id.slice(2)}-${(7340 + i * 37).toString(16).toUpperCase()}`, status: id === 'V-112' ? 'deactivated' : 'active', issued: now - between(60, 400) * DAY },
      device: {
        serial, model: devModel, ...caps,
        firmware: devModel === 'BX-700' ? '4.2.1' : devModel === 'BX-500' ? '3.8.4' : '2.6.0',
        online: deviceOnline,
        lastComm: deviceOnline ? now - between(4, 50) * 1000 : now - (id === 'V-112' ? 9 * DAY : 3.4 * HOUR),
        installedAt: now - between(90, 700) * DAY,
        installedBy: pick(['TechServ Egypt – Eng. Samy', 'In-house – Workshop A', 'TechServ Egypt – Eng. Adel']),
        power: !deviceOnline ? 'unknown' : id === 'V-108' ? 'backup' : 'main',
        mainVoltage: deviceOnline ? +between(24.1, 27.9).toFixed(1) : null,
        backupBattery: caps.backupBattery ? Math.round(between(62, 100)) : null,
        signal: deviceOnline ? pick(['strong', 'strong', 'good', 'weak']) : 'none',
        gpsFix: deviceOnline,
        tamper: id === 'V-108' ? 'Casing opened 2 days ago' : null,
      },
      diag: caps.canbus ? {
        engine: id === 'V-110' ? 'fault' : 'ok',
        battery: +between(24.2, 27.6).toFixed(1),
        fuel: caps.fuel ? Math.round(between(18, 92)) : null,
        coolant: caps.temp ? Math.round(between(78, 96)) : null,
        adblue: caps.fuel ? Math.round(between(30, 90)) : null,
        faults: id === 'V-110' ? [
          { code: 'P0087', desc: 'Fuel rail pressure too low', severity: 'critical', since: now - 2 * DAY },
          { code: 'P2463', desc: 'Diesel particulate filter – soot accumulation', severity: 'warning', since: now - 5 * DAY },
        ] : id === 'V-103' ? [{ code: 'P0299', desc: 'Turbocharger underboost', severity: 'warning', since: now - 9 * HOUR }] : [],
      } : null,
      driverId: null,
      tripId: null,
    })
  })

  // ---------- Active trips ----------
  vehicles.filter((v) => v.status === 'on_trip').forEach((v, i) => {
    const routeKey = V.find((r) => r[0] === v.id)[8]
    const route = ROUTES[routeKey]
    const driverId = activeDrivers[i]
    const planned = (route.km / 62) * HOUR
    const elapsedFrac = [0.42, 0.63, 0.28, 0.51, 0.74, 0.18][i]
    const start = now - planned * elapsedFrac
    const trip = {
      id: `TRP-26${(1180 + i).toString()}`,
      driverId, vehicleId: v.id, routeKey,
      from: route.from, to: route.to, destinationDefined: i !== 3,
      start, end: null, plannedMs: planned,
      status: 'active',
      km: null, plannedKm: route.km,
      stops: Math.floor(between(0, 3)), idleMin: Math.round(between(4, 26)),
      events: [],
      startedFrom: 'driver_app',
      validation: { qr: true, proximityM: Math.round(between(3, 28)), device: 'online' },
    }
    trips.push(trip)
    v.driverId = driverId
    v.tripId = trip.id
    const d = drivers.find((x) => x.id === driverId)
    d.activeTripId = trip.id
    d.currentVehicleId = v.id
  })

  // ---------- Trip history ----------
  const histRoutes = Object.keys(ROUTES)
  const histDrivers = ['DRV-2041', 'DRV-2042', 'DRV-2043', 'DRV-2044', 'DRV-2045', 'DRV-2046', 'DRV-2047', 'DRV-2048', 'DRV-2054']
  const histVehicles = vehicles.filter((v) => v.status !== 'inactive').map((v) => v.id)
  for (let k = 0; k < 46; k++) {
    const routeKey = pick(histRoutes)
    const route = ROUTES[routeKey]
    const dur = (route.km / between(52, 70)) * HOUR + between(10, 50) * MIN
    const end = now - (k * 0.62 + between(0.15, 0.5)) * DAY
    const start = end - dur
    let status = 'completed'
    if (k === 7) status = 'interrupted'
    if (k === 19) status = 'cancelled'
    const km = status === 'cancelled' ? 0 : status === 'interrupted' ? Math.round(route.km * 0.46) : Math.round(route.km * between(0.98, 1.05))
    trips.push({
      id: `TRP-26${(1179 - k).toString()}`,
      driverId: k === 0 ? 'DRV-2041' : k === 2 ? 'DRV-2041' : k === 5 ? 'DRV-2041' : pick(histDrivers),
      vehicleId: k === 0 ? 'V-107' : pick(histVehicles),
      routeKey, from: route.from, to: status === 'interrupted' ? route.to : route.to,
      destinationDefined: rnd() > 0.2,
      start, end: status === 'cancelled' ? start + 6 * MIN : status === 'interrupted' ? start + dur * 0.48 : end,
      plannedMs: dur, status, km, plannedKm: route.km,
      stops: Math.floor(between(0, 4)), idleMin: Math.round(between(3, 45)),
      events: [],
      endedBy: status === 'interrupted' ? 'Admin – Hany Shokry (device lost power)' : status === 'cancelled' ? 'Driver – before departure' : 'Driver',
      startedFrom: 'driver_app',
      validation: { qr: true, proximityM: Math.round(between(2, 40)), device: 'online' },
    })
  }

  // ---------- Behaviour events per trip ----------
  const EVT = ['overspeed', 'harsh_brake', 'rapid_accel', 'sharp_turn', 'idle']
  for (const t of trips) {
    if (t.status === 'cancelled') continue
    const n = Math.floor(between(0, t.status === 'active' ? 3 : 5))
    for (let j = 0; j < n; j++) {
      const type = pick(EVT)
      const tEnd = t.end ?? now
      t.events.push({
        type,
        at: t.start + between(0.1, 0.9) * (tEnd - t.start),
        frac: between(0.1, 0.9),
        value: type === 'overspeed' ? `${Math.round(between(92, 118))} km/h in 80 zone` : type === 'harsh_brake' ? `${between(0.42, 0.61).toFixed(2)} g` : type === 'rapid_accel' ? `${between(0.32, 0.45).toFixed(2)} g` : type === 'sharp_turn' ? `${between(0.36, 0.5).toFixed(2)} g lateral` : `${Math.round(between(12, 34))} min engine idle`,
      })
    }
  }

  // ---------- Alerts ----------
  const ALERT_DEFS = [
    ['overspeed', 'Overspeeding', 'high'],
    ['unexpected_stop', 'Unexpected stop', 'medium'],
    ['geofence', 'Geofence violation', 'high'],
    ['device_offline', 'Device offline', 'high'],
    ['power_disconnect', 'Power disconnection', 'critical'],
    ['tamper', 'Tampering', 'critical'],
    ['sos', 'Emergency / SOS', 'critical'],
    ['harsh_brake', 'Harsh braking', 'medium'],
    ['engine_fault', 'Engine fault', 'high'],
    ['low_battery', 'Low backup battery', 'low'],
  ]
  const alertPlan = [
    ['overspeed', 'V-101', 6, 'new'], ['harsh_brake', 'V-103', 14, 'new'], ['engine_fault', 'V-103', 32, 'acknowledged'],
    ['geofence', 'V-104', 41, 'new'], ['tamper', 'V-108', 2 * 24 * 60, 'acknowledged'], ['device_offline', 'V-109', 205, 'new'],
    ['unexpected_stop', 'V-106', 58, 'new'], ['power_disconnect', 'V-108', 2 * 24 * 60 + 12, 'resolved'], ['overspeed', 'V-102', 95, 'resolved'],
    ['sos', 'V-105', 3 * 24 * 60, 'resolved'], ['engine_fault', 'V-110', 2 * 24 * 60, 'acknowledged'], ['device_offline', 'V-112', 9 * 24 * 60, 'acknowledged'],
    ['harsh_brake', 'V-101', 140, 'resolved'], ['overspeed', 'V-105', 190, 'new'], ['low_battery', 'V-114', 300, 'new'],
    ['geofence', 'V-111', 26 * 60, 'resolved'], ['unexpected_stop', 'V-102', 30 * 60, 'resolved'], ['overspeed', 'V-104', 22 * 60, 'resolved'],
    ['harsh_brake', 'V-106', 46 * 60, 'resolved'], ['sos', 'V-104', 4 * 24 * 60, 'resolved'],
  ]
  alertPlan.forEach(([type, vid, minAgo, status], i) => {
    const def = ALERT_DEFS.find((d) => d[0] === type)
    const v = vehicles.find((x) => x.id === vid)
    const trip = trips.find((t) => t.vehicleId === vid && t.start < now - minAgo * MIN && (t.end ?? now) > now - minAgo * MIN)
    alerts.push({
      id: `ALT-${(90412 - i).toString()}`,
      type, label: def[1], severity: def[2],
      vehicleId: vid,
      driverId: trip?.driverId ?? (v.driverId || null),
      tripId: trip?.id ?? null,
      at: now - minAgo * MIN,
      location: locLabel(v, vid),
      status,
      assignee: status === 'new' ? null : pick(ADMINS).id,
      detail: alertDetail(type),
    })
  })

  // ---------- Incidents ----------
  const incPlan = [
    ['INC-3108', 'sos', 'critical', 'V-105', 'DRV-2045', 'acknowledged', 38, 'Emergency button pressed by driver near Ismailia ring road.', 'ADM-02'],
    ['INC-3107', 'harsh_event', 'high', 'V-103', 'DRV-2043', 'investigating', 4 * 60, 'Sequence of 3 harsh-braking events within 6 minutes on Cairo–Suez road.', 'ADM-02'],
    ['INC-3106', 'tamper', 'critical', 'V-108', null, 'investigating', 2 * 24 * 60, 'Black box casing opened while vehicle parked at 10th of Ramadan. Main power cut for 11 minutes.', 'ADM-03'],
    ['INC-3105', 'power', 'high', 'V-109', null, 'new', 205, 'Device stopped reporting at Cairo depot. Last voltage reading 11.2 V.', null],
    ['INC-3104', 'collision', 'critical', 'V-104', 'DRV-2044', 'resolved', 4 * 24 * 60, 'Collision sensor triggered (2.8 g). Minor contact with barrier at Obour toll plaza. No injuries.', 'ADM-01'],
    ['INC-3103', 'movement', 'high', 'V-111', null, 'closed', 6 * 24 * 60, 'Vehicle moved 340 m with no active trip at Alexandria Port Gate 27.', 'ADM-03'],
    ['INC-3102', 'manual', 'medium', 'V-102', 'DRV-2042', 'closed', 9 * 24 * 60, 'Driver reported a flat tyre on Ain Sokhna road.', 'ADM-03'],
    ['INC-3101', 'harsh_event', 'medium', 'V-106', 'DRV-2046', 'closed', 12 * 24 * 60, 'Speed of 112 km/h for 4 minutes in an 80 km/h truck lane.', 'ADM-02'],
  ]
  const INC_LABEL = { sos: 'Emergency / SOS', harsh_event: 'Serious driving event', tamper: 'Vehicle tampering', power: 'Device power disconnection', collision: 'Collision detected', movement: 'Unexpected vehicle movement', manual: 'Reported by driver' }
  for (const [id, type, severity, vid, did, status, minAgo, summary, assignee] of incPlan) {
    const v = vehicles.find((x) => x.id === vid)
    const at = now - minAgo * MIN
    const trip = trips.find((t) => t.vehicleId === vid && t.start <= at && (t.end ?? now) >= at) || (did ? trips.find((t) => t.driverId === did && t.status === 'active') : null)
    const timeline = [
      { at, kind: 'system', text: `${INC_LABEL[type]} detected by black box ${v.device.serial}` },
      { at: at + 40 * 1000, kind: 'system', text: 'Alert routed to the safety on-call group' },
    ]
    if (status !== 'new') timeline.push({ at: at + 4 * MIN, kind: 'admin', who: assignee, text: 'Acknowledged the incident' })
    if (['investigating', 'resolved', 'closed'].includes(status)) timeline.push({ at: at + 22 * MIN, kind: 'admin', who: assignee, text: 'Started investigation. Requested the related audio recording.' })
    if (['resolved', 'closed'].includes(status)) timeline.push({ at: at + 3 * HOUR, kind: 'admin', who: assignee, text: 'Marked as resolved' })
    if (status === 'closed') timeline.push({ at: at + 26 * HOUR, kind: 'admin', who: 'ADM-01', text: 'Closed after review' })
    incidents.push({
      id, type, label: INC_LABEL[type], severity, vehicleId: vid, driverId: did,
      tripId: trip?.id ?? null, at, status, assignee, summary,
      location: locLabel(v, vid),
      at_coords: v.parkedAt?.at ?? null,
      speedAtEvent: ['sos', 'harsh_event', 'collision'].includes(type) ? Math.round(between(18, 74)) : 0,
      sensor: type === 'collision' ? { peakG: 2.8, axis: 'Longitudinal', duration: '140 ms' } : type === 'harsh_event' ? { peakG: 0.58, axis: 'Longitudinal', duration: '1.2 s' } : null,
      notes: status === 'new' ? [] : [{ by: assignee, at: at + 30 * MIN, text: type === 'sos' ? 'Called driver Ahmed. He reports a dispute at a checkpoint and is safe. Monitoring.' : 'Checking the GPS trace against the reported location.' }],
      resolution: ['resolved', 'closed'].includes(status) ? (type === 'collision' ? 'Minor damage to front bumper. Insurance claim CLM-88412 filed. Driver coached on toll-lane approach speed.' : 'Root cause confirmed and documented. No further action required.') : null,
      timeline,
    })
  }

  // ---------- Audio recordings ----------
  const recTrips = trips.filter((t) => t.status !== 'cancelled').slice(0, 26)
  recTrips.forEach((t, i) => {
    const v = vehicles.find((x) => x.id === t.vehicleId)
    if (v.device.audio === 'none') return
    const isEvent = v.device.audio === 'event' || i % 3 === 0
    const trigger = isEvent ? pick(['Harsh braking', 'SOS button', 'Overspeeding', 'Collision sensor', 'Manual request']) : 'Continuous segment'
    const st = i === 2 ? 'processing' : i === 5 ? 'requested' : i === 9 ? 'failed' : i === 13 ? 'expired' : 'available'
    recordings.push({
      id: `REC-${(55120 - i).toString()}`,
      vehicleId: v.id, driverId: t.driverId, tripId: t.id,
      at: t.start + between(0.1, 0.8) * ((t.end ?? now) - t.start),
      durationS: isEvent ? Math.round(between(30, 120)) : Math.round(between(900, 1800)),
      trigger, kind: isEvent ? 'event' : 'continuous',
      status: v.device.online || st !== 'available' ? st : 'pending_upload',
      sizeMb: +(between(0.4, 14)).toFixed(1),
      retentionDays: 90,
      incidentId: null,
    })
  })
  // tie some recordings to incidents
  const r0 = recordings.find((r) => r.vehicleId === 'V-105')
  if (r0) { r0.incidentId = 'INC-3108'; r0.trigger = 'SOS button'; r0.kind = 'event'; r0.durationS = 120; r0.status = 'available' }
  const r1 = recordings.find((r) => r.vehicleId === 'V-103')
  if (r1) { r1.incidentId = 'INC-3107'; r1.trigger = 'Harsh braking'; r1.kind = 'event'; r1.durationS = 90; r1.status = 'available' }

  // ---------- Maintenance ----------
  const MT = ['Oil & filter change', 'Brake pads – axle 2', 'Tyre rotation', 'DPF cleaning', 'Annual inspection', 'Air dryer cartridge', 'Clutch adjustment', 'Coolant flush']
  vehicles.forEach((v, i) => {
    maintenance.push({ id: `MNT-${4400 + i * 3}`, vehicleId: v.id, task: MT[i % MT.length], status: 'done', at: now - between(20, 120) * DAY, odometer: v.odometer - Math.round(between(4000, 22000)), cost: Math.round(between(1800, 14500)), vendor: pick(['MTI Service – Abu Rawash', 'Volvo Trucks Egypt', 'In-house workshop']) })
    const dueIn = [3, -2, 11, 26, 6, 45, 18, 1, 33, -6, 14, 60, 21, 9][i]
    maintenance.push({ id: `MNT-${4401 + i * 3}`, vehicleId: v.id, task: MT[(i + 3) % MT.length], status: dueIn < 0 ? 'overdue' : 'scheduled', at: now + dueIn * DAY, dueKm: v.odometer + Math.round(between(-400, 5000)), vendor: 'In-house workshop' })
  })

  // ---------- Audit trail ----------
  const AUD = [
    ['ADM-02', 'played', 'REC-55120', 'Audio recording', 'Investigation INC-3108', 31],
    ['ADM-02', 'downloaded', 'REC-55117', 'Audio recording', 'Shared with insurance – CLM-88412', 4 * 24 * 60 - 120],
    ['ADM-03', 'requested', 'REC-55115', 'Audio recording', 'Driver complaint follow-up', 26 * 60],
    ['ADM-01', 'override_end_trip', 'TRP-261172', 'Trip', 'Device lost power; driver unreachable', 5 * 24 * 60],
    ['ADM-04', 'verified_identity', 'DRV-2048', 'Driver', 'National ID matched', 8 * 24 * 60],
    ['ADM-04', 'rejected_identity', 'DRV-2051', 'Driver', 'Blurry ID back image', 2 * 24 * 60],
    ['ADM-01', 'suspended', 'DRV-2054', 'Driver', 'Repeated overspeeding – pending HR review', 6 * 24 * 60],
    ['ADM-03', 'deactivated_qr', 'V-112', 'Vehicle QR', 'Vehicle off-road; sticker removed', 9 * 24 * 60],
    ['ADM-02', 'played', 'REC-55118', 'Audio recording', 'Routine safety audit', 3 * 24 * 60],
  ]
  AUD.forEach(([who, action, target, kind, reason, minAgo], i) => audit.push({ id: `AUD-${9800 - i}`, who, action, target, kind, reason, at: now - minAgo * MIN, ip: `10.20.4.${30 + i}` }))

  // ---------- Driver notifications (for DRV-2041) ----------
  notifications.push(
    { id: 'N1', driverId: 'DRV-2041', kind: 'info', title: 'Trip TRP-261179 saved', titleAr: 'تم حفظ الرحلة TRP-261179', body: 'Your last trip summary is ready.', bodyAr: 'ملخص رحلتك الأخيرة جاهز.', at: now - 9 * HOUR, read: false },
    { id: 'N2', driverId: 'DRV-2041', kind: 'warning', title: 'Slow down on the desert road', titleAr: 'خفّف السرعة على الطريق الصحراوي', body: 'You went over 90 km/h twice yesterday.', bodyAr: 'تجاوزت ٩٠ كم/س مرتين أمس.', at: now - 26 * HOUR, read: false },
    { id: 'N3', driverId: 'DRV-2041', kind: 'success', title: 'Driving license approved', titleAr: 'تم قبول رخصة القيادة', body: 'You can start trips.', bodyAr: 'يمكنك بدء الرحلات.', at: now - 40 * DAY, read: true },
  )

  return { vehicles, drivers, trips, alerts, incidents, recordings, maintenance, audit, notifications, generatedAt: now }
}

function locLabel(v, vid) {
  if (v.parkedAt) return v.parkedAt.label
  const m = { 'V-101': 'Cairo–Alex Desert Rd, km 74', 'V-102': 'Ain Sokhna Rd, km 41', 'V-103': 'Cairo–Suez Rd, km 52', 'V-104': 'Ismailia Desert Rd, near Abu Sultan', 'V-105': 'Ismailia ring road', 'V-106': 'Banha – Agricultural Rd' }
  return m[vid] || 'Cairo'
}

function alertDetail(type) {
  return {
    overspeed: '104 km/h in an 80 km/h truck zone for 3 min 10 s',
    harsh_brake: 'Deceleration of 0.52 g at 63 km/h',
    engine_fault: 'Fault code P0299 – turbocharger underboost',
    geofence: 'Left approved corridor "Canal freight route" by 2.4 km',
    tamper: 'Casing open switch triggered',
    device_offline: 'No data received for more than 30 min',
    unexpected_stop: 'Stopped 18 min outside a designated rest area',
    power_disconnect: 'Main power lost; running on backup battery',
    sos: 'Driver pressed the emergency button',
    low_battery: 'Backup battery at 18%',
  }[type]
}
