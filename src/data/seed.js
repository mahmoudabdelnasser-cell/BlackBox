// Seed data for one fictional fleet: "Delta Line Haulage" (Cairo).
// Every screen in both experiences reads from this one dataset through the store,
// so a trip started in the driver app shows up in the admin dashboard.

import { ROADS, CITIES, pathKm } from './geo.js'
import { CARGO_BY_TYPE } from './speedRules.js'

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

// Posted truck speed limits (km/h) on each road, used by the "Road speed" limit. City sections at each end are 60.
export const ROAD_SPEED = {
  'cairo-alex': 80, 'alex-cairo': 80, 'cairo-sokhna': 80, 'sokhna-cairo': 80, 'cairo-suez': 80, 'suez-sokhna': 80,
  'obour-ismailia': 80, 'ismailia-portsaid': 70, 'portsaid-ismailia': 70, 'cairo-tanta': 70, 'tanta-alex': 70, 'cairo-obour': 60,
}
export const CITY_SPEED = 60

// Hardware capability profiles. Nothing is assumed to be supported everywhere.
export const DEVICE_MODELS = {
  'BX-700': { label: 'BX-700 Pro', audio: 'continuous', remoteAudio: true, canbus: true, fuel: true, temp: true, collision: true, backupBattery: true, speedLimiter: true },
  'BX-500': { label: 'BX-500', audio: 'event', remoteAudio: false, canbus: true, fuel: false, temp: true, collision: true, backupBattery: true, speedLimiter: true },
  'BX-300': { label: 'BX-300 Lite', audio: 'event', remoteAudio: false, canbus: false, fuel: false, temp: false, collision: false, backupBattery: false, speedLimiter: true },
}

export function defaultConfig(model) {
  const c = DEVICE_MODELS[model]
  return {
    audioMode: c.audio === 'continuous' ? 'continuous' : 'event', segmentMin: 30, preEventS: 30, postEventS: 60,
    liveListening: c.remoteAudio, micGain: 'normal',
    gpsIntervalS: 10, overspeedKmh: 80, harshBrakeG: 0.45, harshAccelG: 0.35, sharpTurnG: 0.4, idleAlertMin: 10,
    collisionG: c.collision ? 2.5 : null, tamperAlerts: true, canbus: c.canbus, uploadOver: 'cellular', sleepAfterMin: 30,
  }
}

const V = [
  // id, plate, make, model, type, year, device model, status, route (if on trip)
  ['V-101', 'QSN 4821', 'Mercedes-Benz', 'Actros 3344', 'Tractor unit', 2022, 'BX-700', 'on_trip', 'cairo-alex'],
  ['V-102', 'RMB 1907', 'Volvo', 'FH16 750', 'Tractor unit', 2023, 'BX-700', 'on_trip', 'sokhna-cairo'],
  ['V-103', 'TQD 5530', 'MAN', 'TGX 26.510', 'Tanker', 2021, 'BX-500', 'on_trip', 'cairo-suez'],
  ['V-104', 'BHS 2214', 'Scania', 'R500', 'Flatbed', 2020, 'BX-500', 'on_trip', 'obour-ismailia'],
  ['V-105', 'NKF 7781', 'DAF', 'XF 480', 'Refrigerated', 2022, 'BX-700', 'on_trip', 'portsaid-ismailia'],
  ['V-106', 'JLA 3306', 'Mercedes-Benz', 'Axor 2540', 'Box truck', 2018, 'BX-300', 'on_trip', 'cairo-tanta'],
  ['V-107', 'WDR 6142', 'Iveco', 'S-Way 480', 'Tractor unit', 2024, 'BX-700', 'on_trip', 'cairo-obour'],
  ['V-108', 'HMT 8820', 'Volvo', 'FMX 460', 'Tipper', 2021, 'BX-500', 'available', null],
  ['V-109', 'ZQR 1153', 'MAN', 'TGS 33.400', 'Tipper', 2019, 'BX-300', 'available', null],
  ['V-110', 'KBL 9047', 'Scania', 'G410', 'Tanker', 2020, 'BX-500', 'out_of_service', null],
  ['V-111', 'PSL 4415', 'Mercedes-Benz', 'Actros 1845', 'Refrigerated', 2023, 'BX-700', 'on_trip', 'alex-cairo'],
  ['V-112', 'GNE 2671', 'DAF', 'CF 450', 'Flatbed', 2019, 'BX-300', 'inactive', null],
  ['V-113', 'AYM 3398', 'Volvo', 'FH 500', 'Tractor unit', 2022, 'BX-700', 'available', null],
  ['V-114', 'DFC 7702', 'Iveco', 'Trakker 410', 'Tipper', 2018, 'BX-500', 'on_trip', 'suez-sokhna'],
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
  ['DRV-2055', 'Khaled Mounir Saleh', 'خالد منير صالح', '+20 106 214 7783', 'verified', 'valid', 'active', 33],
  ['DRV-2056', 'Basem Adel Gaber', 'باسم عادل جابر', '+20 112 905 3361', 'verified', 'valid', 'active', 41],
  ['DRV-2057', 'Fady Nabil Habib', 'فادي نبيل حبيب', '+20 101 338 6604', 'verified', 'valid', 'active', 27],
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
  { id: 'ADM-00', name: 'Tarek Zaher', role: 'Config', initials: 'TZ' },
]
export const SUPER_ADMIN = ADMINS.find((a) => a.id === 'ADM-00')

// Console roles. Config configures the system; the operator roles run day-to-day tracking.
export const ROLES = {
  super_admin: { label: 'Config', area: 'Configuration console' },
  fleet_manager: { label: 'Fleet Manager', area: 'Operator dashboard' },
  safety_officer: { label: 'Safety Officer', area: 'Operator dashboard' },
  ops_supervisor: { label: 'Operations Supervisor', area: 'Operator dashboard' },
  compliance: { label: 'Compliance Lead', area: 'Operator dashboard' },
}

export function buildSeed(now = Date.now()) {
  seed = 42
  const vehicles = []
  const drivers = []
  const trips = []
  const alerts = []
  const recordings = []
  const audit = []
  const notifications = []
  const devices = []
  const users = [
    { id: 'ADM-00', name: 'Tarek Zaher', email: 't.zaher@deltaline.example', role: 'super_admin', status: 'active', lastLogin: now - 12 * MIN, mfa: true },
    { id: 'ADM-01', name: 'Nour El-Din Fahmy', email: 'n.fahmy@deltaline.example', role: 'fleet_manager', status: 'active', lastLogin: now - 4 * MIN, mfa: true },
    { id: 'ADM-02', name: 'Rania Mostafa', email: 'r.mostafa@deltaline.example', role: 'safety_officer', status: 'active', lastLogin: now - 2 * HOUR, mfa: true },
    { id: 'ADM-03', name: 'Hany Shokry', email: 'h.shokry@deltaline.example', role: 'ops_supervisor', status: 'active', lastLogin: now - 26 * HOUR, mfa: false },
    { id: 'ADM-04', name: 'Dina Abdelrahman', email: 'd.abdelrahman@deltaline.example', role: 'compliance', status: 'active', lastLogin: now - 3 * DAY, mfa: true },
    { id: 'ADM-05', name: 'Sara Helmy', email: 's.helmy@deltaline.example', role: 'ops_supervisor', status: 'invited', lastLogin: null, mfa: false },
  ]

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
  const activeDrivers = ['DRV-2047', 'DRV-2042', 'DRV-2043', 'DRV-2044', 'DRV-2045', 'DRV-2046', 'DRV-2055', 'DRV-2057', 'DRV-2056']
  V.forEach(([id, plate, make, model, type, year, devModel, status, route], i) => {
    const caps = DEVICE_MODELS[devModel]
    const serial = `BBX-${devModel.slice(3)}-${(24017 + i * 113).toString()}`
    const parked = parkedAt[id]
    const deviceOnline = !['V-112', 'V-109'].includes(id)
    vehicles.push({
      id, plate, make, model, type, year, cargo: CARGO_BY_TYPE[type] || 'General goods',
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
      deviceId: serial,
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
      speedLimit: null,
      speedLog: [],
    })
    devices.push({
      id: serial, serial, model: devModel, ...caps,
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
      vehicleId: id, status: 'installed',
      qr: { code: `BBX-QR-${serial.slice(-5)}-${(7340 + i * 37).toString(16).toUpperCase()}`, status: id === 'V-112' ? 'deactivated' : 'active', issued: now - between(60, 400) * DAY },
      sim: { iccid: `8920${(2011450000 + i * 7919).toString()}`, carrier: pick(['Vodafone EG', 'Orange EG', 'Etisalat by e&']), dataMb: Math.round(between(180, 2400)) },
      config: defaultConfig(devModel),
      configState: { status: 'applied', version: 3, at: now - between(5, 60) * DAY, by: 'ADM-03' },
      history: [],
    })
    const dv = devices[devices.length - 1]
    dv.history.push({ at: dv.installedAt, action: 'installed', vehicleId: id, by: 'ADM-03', note: `Installed by ${dv.installedBy}` })
  })

  // Speed limits forced by operators. Every black box can cap the engine, so every truck can have one.
  // A limit is a fixed speed or 'road' (follow each road's posted limit).
  const limits = [['V-101', 'fixed', 80, 'ADM-01', 40 * MIN], ['V-103', 'road', null, 'ADM-02', 2 * DAY], ['V-105', 'fixed', 70, 'ADM-02', 3 * HOUR], ['V-110', 'fixed', 60, 'ADM-03', 6 * DAY], ['V-113', 'road', null, 'ADM-01', 12 * DAY]]
  limits.forEach(([vid, mode, kmh, by, ageMs]) => {
    const v = vehicles.find((x) => x.id === vid)
    v.speedLimit = { mode, kmh, status: 'applied', by, at: now - ageMs, appliedAt: now - ageMs + 4000, prev: null }
    v.speedLog = [{ at: now - ageMs + 4000, mode, kmh, by: null, event: 'applied' }, { at: now - ageMs, mode, kmh, by, event: 'sent' }]
  })
  // Group limits: every petrol truck is held to 70, and every truck on the Port Said–Ismailia Road to 60.
  const speedRules = [
    { id: 'SR-1', where: { cargo: ['Petroleum'] }, kmh: 70, status: 'active', by: 'ADM-02', at: now - 5 * DAY, appliedAt: now - 5 * DAY + 4000 },
    { id: 'SR-2', where: { road: ['EG-12-S1'] }, kmh: 60, status: 'active', by: 'ADM-01', at: now - 30 * HOUR, appliedAt: now - 30 * HOUR + 4000 },
    // drawn on the map (Operator v2): one road, different speeds along it
    { id: 'SR-3', where: { stretch: { road: 'cairo-alex', from: 0.3, to: 0.45 } }, kmh: 50, status: 'active', by: 'ADM-01', at: now - 3 * DAY, appliedAt: now - 3 * DAY + 4000 },
    { id: 'SR-4', where: { stretch: { road: 'cairo-suez', from: 0.42, to: 0.58 } }, kmh: 40, status: 'active', by: 'ADM-02', at: now - 20 * HOUR, appliedAt: now - 20 * HOUR + 4000 },
  ]
  // V-110 was first held at 70, then tightened to 60.
  vehicles.find((x) => x.id === 'V-110').speedLog.push({ at: now - 20 * DAY + 3000, mode: 'fixed', kmh: 70, by: null, event: 'applied' }, { at: now - 20 * DAY, mode: 'fixed', kmh: 70, by: 'ADM-03', event: 'sent' })

  // A box that moved trucks, a pending config change, spare stock and a returned unit.
  devices.find((d) => d.vehicleId === 'V-108').history.unshift({ at: now - 420 * DAY, action: 'installed', vehicleId: 'V-114', by: 'ADM-03', note: 'First installation' }, { at: now - 300 * DAY, action: 'removed', vehicleId: 'V-114', by: 'ADM-03', note: 'Moved to HMT 8820 after its unit failed' })
  const v109 = devices.find((d) => d.vehicleId === 'V-109')
  v109.config.gpsIntervalS = 5
  v109.configState = { status: 'pending', version: 4, at: now - 3 * HOUR, by: 'ADM-01' }
  const spare = [
    ['BBX-700-25101', 'BX-700', 'in_stock', 'Delivered by TechServ Egypt'],
    ['BBX-700-25102', 'BX-700', 'in_stock', 'Delivered by TechServ Egypt'],
    ['BBX-500-25140', 'BX-500', 'in_stock', 'Returned from repair, tested OK'],
    ['BBX-500-23911', 'BX-500', 'faulty', 'GPS antenna fault – removed from HMT 8820'],
  ]
  spare.forEach(([serial, model, status, note], j) => {
    const caps = DEVICE_MODELS[model]
    devices.push({
      id: serial, serial, model, ...caps, firmware: model === 'BX-700' ? '4.2.1' : '3.8.4', online: false, lastComm: now - (12 + j * 9) * DAY,
      installedAt: null, installedBy: null, power: 'unknown', mainVoltage: null, backupBattery: caps.backupBattery ? 100 : null, signal: 'none', gpsFix: false, tamper: null,
      vehicleId: null, status,
      qr: { code: `BBX-QR-${serial.slice(-5)}-${(9100 + j * 53).toString(16).toUpperCase()}`, status: 'active', issued: now - (30 + j * 20) * DAY },
      sim: { iccid: `8920${(2011990000 + j * 7919).toString()}`, carrier: 'Vodafone EG', dataMb: 0 },
      config: defaultConfig(model), configState: { status: 'applied', version: 1, at: now - 30 * DAY, by: 'ADM-03' },
      history: status === 'faulty'
        ? [{ at: now - 300 * DAY, action: 'removed', vehicleId: 'V-108', by: 'ADM-03', note }, { at: now - 299 * DAY, action: 'marked_faulty', by: 'ADM-03', note }]
        : [{ at: now - (30 + j * 20) * DAY, action: 'received', by: 'ADM-03', note }],
    })
  })

  // ---------- Active trips ----------
  vehicles.filter((v) => v.status === 'on_trip').forEach((v, i) => {
    const routeKey = V.find((r) => r[0] === v.id)[8]
    const route = ROUTES[routeKey]
    const driverId = activeDrivers[i]
    const planned = (route.km / 62) * HOUR
    const elapsedFrac = [0.42, 0.63, 0.28, 0.51, 0.74, 0.18, 0.36, 0.57, 0.22][i]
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

  // ---------- Audio recordings ----------
  const recTrips = trips.filter((t) => t.status !== 'cancelled')
  recTrips.forEach((t, i) => {
    const v = vehicles.find((x) => x.id === t.vehicleId)
    const dev = devices.find((x) => x.id === v.deviceId)
    if (dev.audio === 'none') return
    const isEvent = dev.audio === 'event' || i % 3 === 0
    const trigger = isEvent ? pick(['Harsh braking', 'SOS button', 'Overspeeding', 'Collision sensor', 'Manual request']) : 'Continuous segment'
    const st = i === 2 ? 'processing' : i === 5 ? 'requested' : i === 9 ? 'failed' : i === 13 ? 'expired' : 'available'
    recordings.push({
      id: `REC-${(55120 - i).toString()}`,
      vehicleId: v.id, driverId: t.driverId, tripId: t.id,
      at: t.start + between(0.1, 0.8) * ((t.end ?? now) - t.start),
      durationS: isEvent ? Math.round(between(30, 120)) : Math.round(between(900, 1800)),
      trigger, kind: isEvent ? 'event' : 'continuous',
      status: dev.online || st !== 'available' ? st : 'pending_upload',
      sizeMb: +(between(0.4, 14)).toFixed(1),
      retentionDays: 90,
    })
  })
  // event-triggered recordings around the SOS and harsh-braking events
  const r0 = recordings.find((r) => r.vehicleId === 'V-105')
  if (r0) { r0.trigger = 'SOS button'; r0.kind = 'event'; r0.durationS = 120; r0.status = 'available' }
  const r1 = recordings.find((r) => r.vehicleId === 'V-103')
  if (r1) { r1.trigger = 'Harsh braking'; r1.kind = 'event'; r1.durationS = 90; r1.status = 'available' }

  // ---------- The rest of the fleet: generated, so screens are tested at real scale ----------
  // About 1,000 trucks in all. Every one has a black box (only vehicles with a box are added).
  addGeneratedFleet({ now, vehicles, devices, drivers, trips, target: FLEET_SIZE })

  // ---------- Audit trail ----------
  const AUD = [
    ['ADM-02', 'played', 'REC-55120', 'Audio recording', 'SOS button review on V-105', 31],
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
  // Speed limits and group rules set above are in the log too.
  limits.forEach(([vid, mode, kmh, by, ageMs], i) => {
    const v = vehicles.find((x) => x.id === vid)
    audit.push({ id: `AUD-SL${i}`, who: by, action: 'speed_limit_set', target: vid, kind: 'Vehicle', reason: `${v.plate}: ${mode === 'road' ? 'Road speed' : `${kmh} km/h`}`, at: now - ageMs, ip: `10.20.4.${60 + i}` })
  })
  speedRules.forEach((r, i) => audit.push({ id: `AUD-SR${i}`, who: r.by, action: 'speed_rule_added', target: r.id, kind: 'Speed rule', reason: `${r.where.cargo ? 'Petroleum cargo' : 'All trucks on Port Said–Ismailia Road'} at ${r.kmh} km/h`, at: r.at, ip: `10.20.4.${70 + i}` }))
  audit.sort((a, b) => b.at - a.at)

  // ---------- Driver notifications (for DRV-2041) ----------
  notifications.push(
    { id: 'N1', driverId: 'DRV-2041', kind: 'info', title: 'Trip TRP-261179 saved', titleAr: 'تم حفظ الرحلة TRP-261179', body: 'Your last trip summary is ready.', bodyAr: 'ملخص رحلتك الأخيرة جاهز.', at: now - 9 * HOUR, read: false },
    { id: 'N2', driverId: 'DRV-2041', kind: 'warning', title: 'Slow down on the desert road', titleAr: 'خفّف السرعة على الطريق الصحراوي', body: 'You went over 90 km/h twice yesterday.', bodyAr: 'تجاوزت ٩٠ كم/س مرتين أمس.', at: now - 26 * HOUR, read: false },
    { id: 'N3', driverId: 'DRV-2041', kind: 'success', title: 'Driving license approved', titleAr: 'تم قبول رخصة القيادة', body: 'You can start trips.', bodyAr: 'يمكنك بدء الرحلات.', at: now - 40 * DAY, read: true },
  )

  return { vehicles, drivers, trips, alerts, recordings, audit, devices, users, notifications, speedRules, generatedAt: now }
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

// ---------- Generated fleet ----------
export const FLEET_SIZE = 1000
const G_MAKES = [
  ['Mercedes-Benz', ['Actros 1845', 'Actros 3344', 'Axor 2540', 'Arocs 3345']], ['Volvo', ['FH 500', 'FH16 750', 'FMX 460', 'FM 420']],
  ['MAN', ['TGX 26.510', 'TGS 33.400', 'TGM 18.290']], ['Scania', ['R500', 'G410', 'P360', 'S540']], ['DAF', ['XF 480', 'CF 450', 'LF 290']],
  ['Iveco', ['S-Way 480', 'Trakker 410', 'Eurocargo 180']], ['Isuzu', ['FVZ 1400', 'GIGA 460']], ['Mitsubishi Fuso', ['Canter 7.5', 'Super Great']],
]
const G_TYPES = ['Tractor unit', 'Tractor unit', 'Tanker', 'Refrigerated', 'Tipper', 'Flatbed', 'Box truck', 'Box truck']
const G_FIRST = [['Ahmed', 'أحمد'], ['Mohamed', 'محمد'], ['Mahmoud', 'محمود'], ['Mostafa', 'مصطفى'], ['Hassan', 'حسن'], ['Hussein', 'حسين'], ['Ali', 'علي'], ['Omar', 'عمر'], ['Khaled', 'خالد'], ['Tarek', 'طارق'], ['Youssef', 'يوسف'], ['Ibrahim', 'إبراهيم'], ['Sayed', 'سيد'], ['Walid', 'وليد'], ['Hany', 'هاني'], ['Ashraf', 'أشرف'], ['Sameh', 'سامح'], ['Karim', 'كريم'], ['Amr', 'عمرو'], ['Ramy', 'رامي'], ['Islam', 'إسلام'], ['Emad', 'عماد'], ['Magdy', 'مجدي'], ['Nader', 'نادر']]
const G_LAST = [['Abdelaziz', 'عبدالعزيز'], ['El-Masry', 'المصري'], ['Farouk', 'فاروق'], ['Gaber', 'جابر'], ['Hamed', 'حامد'], ['Ismail', 'إسماعيل'], ['Kamal', 'كمال'], ['Lotfy', 'لطفي'], ['Mansour', 'منصور'], ['Nasr', 'نصر'], ['Osman', 'عثمان'], ['Ragab', 'رجب'], ['Saleh', 'صالح'], ['Shawky', 'شوقي'], ['Taha', 'طه'], ['Zaki', 'زكي'], ['Abdallah', 'عبدالله'], ['El-Sayed', 'السيد'], ['Fawzy', 'فوزي'], ['Helmy', 'حلمي']]
const G_LETTERS = 'ABDGHJKLMNPRSTWYZ'
const G_YARDS = { cairo: ['Katameya depot', 'Abu Rawash yard', 'Mostorod depot'], alex: ['Port gate 27', 'Amreya yard'], sadat: ['Industrial zone 4'], suez: ['Ataka industrial area'], sokhna: ['DP World yard', 'Port gate 3'], ramadan: ['Industrial zone B3', 'Zone A1 yard'], ismailia: ['Ring road depot'], portsaid: ['East port yard'], banha: ['Freight terminal'], tanta: ['Ring road depot'], obour: ['Logistics hub bay 4', 'Logistics hub bay 9'] }

function addGeneratedFleet({ now, vehicles, devices, drivers, trips, target }) {
  const plates = new Set(vehicles.map((v) => v.plate))
  const routeKeys = Object.keys(ROUTES)
  const cityKeys = Object.keys(CITIES)
  const plate = () => {
    for (;;) {
      const p = `${pick([...G_LETTERS])}${pick([...G_LETTERS])}${pick([...G_LETTERS])} ${1000 + Math.floor(rnd() * 9000)}`
      if (!plates.has(p)) { plates.add(p); return p }
    }
  }
  const need = target - vehicles.length
  for (let i = 0; i < need; i++) {
    const n = 1001 + i
    const id = `V-${n}`
    const [make, models] = pick(G_MAKES)
    const type = pick(G_TYPES)
    const devModel = rnd() < 0.45 ? 'BX-700' : rnd() < 0.7 ? 'BX-500' : 'BX-300'
    const caps = DEVICE_MODELS[devModel]
    const r = rnd()
    const status = r < 0.55 ? 'on_trip' : r < 0.9 ? 'available' : r < 0.96 ? 'out_of_service' : 'inactive'
    const online = status === 'inactive' ? rnd() < 0.3 : rnd() > 0.035
    const city = pick(cityKeys)
    const jitter = () => (rnd() - 0.5) * 0.14
    const serial = `BBX-${devModel.slice(3)}-${30000 + i * 7}`
    const v = {
      id, plate: plate(), make, model: pick(models), type, year: 2014 + Math.floor(rnd() * 12), cargo: CARGO_BY_TYPE[type] || 'General goods',
      vin: `WDB${(9700000 + n * 31).toString()}L${(450000 + n * 13).toString()}`.slice(0, 17),
      registrationExpiry: now + between(20, 700) * DAY, registrationNo: `REG-${pick(['CAI', 'GIZ', 'ALX', 'SUZ', 'ISM'])}-${70000 + n}`,
      color: pick(['White', 'White', 'Silver', 'Blue', 'Red', 'Green']),
      payloadT: type === 'Tractor unit' ? 40 : type === 'Tanker' ? 32 : type === 'Tipper' ? 30 : 24,
      status,
      parkedAt: status === 'on_trip' ? null : { city, label: `${CITIES[city].name} – ${pick(G_YARDS[city])}`, at: [CITIES[city].at[0] + jitter(), CITIES[city].at[1] + jitter()] },
      odometer: Math.round(between(20000, 900000)), engineHours: Math.round(between(1500, 30000)), safetyScore: Math.round(between(60, 98)),
      deviceId: serial,
      diag: caps.canbus ? { engine: status === 'out_of_service' && rnd() < 0.5 ? 'fault' : 'ok', battery: +between(24, 27.8).toFixed(1), fuel: caps.fuel ? Math.round(between(10, 95)) : null, coolant: caps.temp ? Math.round(between(76, 98)) : null, adblue: caps.fuel ? Math.round(between(20, 95)) : null, faults: [] } : null,
      driverId: null, tripId: null, speedLimit: null, speedLog: [],
    }
    // about a quarter of the fleet already has its own limit
    if (rnd() < 0.24) {
      const road = rnd() < 0.4
      const kmh = road ? null : pick([60, 70, 70, 80, 80, 90])
      const at = now - between(1, 60 * 24 * 20) * MIN
      v.speedLimit = { mode: road ? 'road' : 'fixed', kmh, status: 'applied', by: pick(['ADM-01', 'ADM-02', 'ADM-03']), at, appliedAt: at + 4000, prev: null }
      v.speedLog = [{ at: at + 4000, mode: v.speedLimit.mode, kmh, by: null, event: 'applied' }, { at, mode: v.speedLimit.mode, kmh, by: v.speedLimit.by, event: 'sent' }]
    }
    vehicles.push(v)
    const installedAt = now - between(30, 900) * DAY
    devices.push({
      id: serial, serial, model: devModel, ...caps,
      firmware: devModel === 'BX-700' ? '4.2.1' : devModel === 'BX-500' ? '3.8.4' : '2.6.0',
      online, lastComm: online ? now - between(2, 60) * 1000 : now - between(1, 240) * HOUR,
      installedAt, installedBy: pick(['TechServ Egypt – Eng. Samy', 'In-house – Workshop A', 'TechServ Egypt – Eng. Adel', 'In-house – Workshop B']),
      power: !online ? 'unknown' : rnd() < 0.02 ? 'backup' : 'main',
      mainVoltage: online ? +between(23.8, 28).toFixed(1) : null,
      backupBattery: caps.backupBattery ? Math.round(between(40, 100)) : null,
      signal: online ? pick(['strong', 'strong', 'good', 'good', 'weak']) : 'none', gpsFix: online,
      tamper: online && rnd() < 0.008 ? 'Casing opened recently' : null,
      vehicleId: id, status: 'installed',
      qr: { code: `BBX-QR-${serial.slice(-5)}-${(9000 + i).toString(16).toUpperCase()}`, status: status === 'inactive' ? 'deactivated' : 'active', issued: installedAt },
      sim: { iccid: `8920${(2012000000 + i * 7919).toString()}`, carrier: pick(['Vodafone EG', 'Orange EG', 'Etisalat by e&', 'WE']), dataMb: Math.round(between(100, 3000)) },
      config: defaultConfig(devModel),
      configState: rnd() < 0.01 ? { status: 'pending', version: 4, at: now - between(10, 300) * MIN, by: 'ADM-03' } : { status: 'applied', version: 3, at: now - between(5, 90) * DAY, by: 'ADM-03' },
      history: [{ at: installedAt, action: 'installed', vehicleId: id, by: 'ADM-03', note: 'Installed' }],
    })
  }

  // drivers: one for each truck on a trip, plus a pool of off-duty and onboarding drivers
  const onTrip = vehicles.filter((v) => v.status === 'on_trip' && !v.tripId)
  const extra = Math.round(onTrip.length * 0.35)
  for (let i = 0; i < onTrip.length + extra; i++) {
    const n = 3001 + i
    const [f, fa] = pick(G_FIRST), [m, ma] = pick(G_FIRST), [l, la] = pick(G_LAST)
    const busy = i < onTrip.length
    const s = busy ? 'active' : pick(['active', 'active', 'active', 'verified', 'pending_verification', 'invited', 'suspended'])
    const verified = !['pending_verification', 'invited'].includes(s)
    const phone = `+20 1${pick(['00', '01', '06', '09', '11', '12', '14', '15', '20', '27', '28'])} ${100 + Math.floor(rnd() * 900)} ${1000 + Math.floor(rnd() * 9000)}`
    drivers.push({
      id: `DRV-${n}`, name: `${f} ${m} ${l}`, nameAr: `${fa} ${ma} ${la}`, phone, username: phone.replace(/\s/g, ''),
      nationalId: `2${80 + (n % 20)}${(n * 7919).toString().padStart(11, '0')}`.slice(0, 14),
      identity: verified ? 'verified' : s === 'invited' ? 'incomplete' : 'pending',
      license: verified ? (rnd() < 0.03 ? 'expired' : 'valid') : s === 'invited' ? 'incomplete' : 'pending',
      status: s,
      licenseNumber: s === 'invited' ? null : `HV-${(600000 + n * 7311) % 999999}`, licenseClass: 'Heavy transport – Grade 1',
      licenseExpiry: s === 'invited' ? null : now + between(-20, 900) * DAY,
      safetyScore: s === 'invited' ? null : Math.round(between(58, 98)),
      city: pick(['Cairo', 'Giza', 'Qalyubia', 'Sharqia', 'Suez', 'Alexandria', 'Ismailia', 'Gharbia', 'Monufia']),
      invitedAt: now - between(10, 900) * DAY, lastSeen: s === 'invited' ? null : now - between(1, 3000) * MIN,
      rejectionReason: null, docs: s === 'invited' ? {} : { idFront: true, idBack: true, license: true },
      activeTripId: null, currentVehicleId: null,
    })
    if (!busy) continue
    const v = onTrip[i]
    const d = drivers[drivers.length - 1]
    const routeKey = pick(routeKeys)
    const route = ROUTES[routeKey]
    const planned = (route.km / 62) * HOUR
    const trip = {
      id: `TRP-3${(10000 + i).toString()}`, driverId: d.id, vehicleId: v.id, routeKey, from: route.from, to: route.to, destinationDefined: rnd() > 0.15,
      start: now - between(0.02, 0.95) * planned, end: null, plannedMs: planned, status: 'active', km: null, plannedKm: route.km,
      stops: Math.floor(between(0, 3)), idleMin: Math.round(between(2, 30)), events: [], startedFrom: 'driver_app',
      validation: { qr: true, proximityM: Math.round(between(2, 30)), device: 'online' },
    }
    trips.push(trip)
    v.driverId = d.id; v.tripId = trip.id
    d.activeTripId = trip.id; d.currentVehicleId = v.id
  }
}
