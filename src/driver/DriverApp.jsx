import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { WifiHigh, BatteryFull, CellSignalFull, ArrowSquareOut, Truck } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { CITIES } from '../data/geo.js'
import { EVENT_LABEL } from '../data/format.js'
import { Toggle, Seg, Avatar, Badge } from '../ds/index.jsx'
import { makeT, localNum } from './i18n.js'
import * as S from './screens.jsx'

const PERSONAS = [
  { id: 'DRV-2041', note: 'Verified · ready to drive' },
  { id: 'DRV-2053', note: 'New invite · onboarding' },
  { id: 'DRV-2050', note: 'Documents under review' },
  { id: 'DRV-2051', note: 'ID rejected' },
  { id: 'DRV-2049', note: 'License expired' },
  { id: 'DRV-2054', note: 'Account suspended' },
]
const OBOUR = CITIES.obour.at
const kmBetween = (a, b) => Math.hypot((a[0] - b[0]) * 96.5, (a[1] - b[1]) * 111)
const AR_EVENT = { overspeed: 'تجاوز السرعة', harsh_brake: 'فرملة قوية', rapid_accel: 'تسارع مفاجئ', sharp_turn: 'انعطاف حاد', idle: 'توقف طويل والمحرك يعمل' }

function routeFor(d) {
  if (d.status === 'suspended') return ['blocked', { kind: 'suspended' }]
  if (d.status === 'invited' || d.status === 'profile_incomplete' || d.identity === 'incomplete') return ['onboarding', { step: 1 }]
  if (d.identity === 'rejected' || d.license === 'rejected' || d.license === 'expired') return ['rejected']
  if (d.identity === 'pending' || d.license === 'pending') return ['pending']
  if (d.activeTripId) return ['active']
  return ['home']
}

export default function DriverApp() {
  const { db, actions } = useFleet()
  const [persona, setPersona] = useState('DRV-2041')
  const [lang, setLang] = useState('ar')
  const [authed, setAuthed] = useState(() => { try { return JSON.parse(localStorage.getItem('bbx-driver-auth') || '{}') } catch { return {} } })
  const [nav, setNav] = useState({ screen: 'login', params: {}, key: 0 })
  const [hist, setHist] = useState([])
  const [sheetName, setSheet] = useState(null)
  const [sim, setSimState] = useState({ online: true, gps: true, moving: false, failNext: false })
  const [splash, setSplash] = useState(false)

  const driver = db.drivers.find((d) => d.id === persona)
  const t = useMemo(() => makeT(lang), [lang])
  const setSim = (p) => setSimState((s) => ({ ...s, ...p }))

  useEffect(() => { localStorage.setItem('bbx-driver-auth', JSON.stringify(authed)) }, [authed])

  const go = (screen, params = {}) => { setHist((h) => [...h.slice(-10), nav]); setSheet(null); setNav((n) => ({ screen, params, key: n.key + 1 })) }
  const home = () => { const [s, p] = routeFor(driver); go(s, p) }
  const back = () => { const prev = hist[hist.length - 1]; if (prev) { setHist((h) => h.slice(0, -1)); setNav((n) => ({ ...prev, key: n.key + 1 })) } else home() }

  // initial screen per persona
  useEffect(() => {
    if (authed[persona]) { const [s, p] = routeFor(driver); setNav((n) => ({ screen: s, params: p || {}, key: n.key + 1 })) }
    else setNav((n) => ({ screen: 'login', params: {}, key: n.key + 1 }))
    setSheet(null); setHist([])
  }, [persona]) // eslint-disable-line

  // follow admin changes (e.g. verification approved, account suspended) while on a waiting screen
  useEffect(() => {
    if (!authed[persona]) return
    if (driver.status === 'suspended' && nav.screen !== 'blocked') { const [s, p] = routeFor(driver); go(s, p) }
  }, [driver.status]) // eslint-disable-line

  const myTrips = db.trips.filter((x) => x.driverId === persona).sort((a, b) => b.start - a.start)
  const myNotifs = db.notifications.filter((n) => n.driverId === persona).sort((a, b) => b.at - a.at)

  const phoneAt = () => {
    const last = myTrips.find((x) => x.end)
    if (last) { const v = db.vehicles.find((x) => x.id === last.vehicleId); if (v.parkedAt && v.status === 'available') return v.parkedAt.at }
    return OBOUR
  }

  // The QR code is printed on the black box. The app finds the box, then the truck it is installed in.
  const boxIn = (vid) => db.devices.find((d) => d.vehicleId === vid)
  const spare = db.devices.find((d) => d.status === 'in_stock' && d.qr.status === 'active')
  const scanOptions = [
    ['V-107', 'here'], ['V-101', 'on trip'], ['V-109', 'box offline'], ['V-113', 'in Sokhna'], ['V-112', 'old QR'], ['V-110', 'out of service'],
  ].map(([id, hint]) => { const v = db.vehicles.find((x) => x.id === id); const d = boxIn(id); return d && { key: id, code: d.qr.code, label: `${v.plate} · ${hint}` } }).filter(Boolean)
    .concat(spare ? [{ key: 'spare', code: spare.qr.code, label: `${spare.serial} · ${t('boxInStock')}` }] : [])
    .concat([{ key: 'unreadable', label: t('unreadable'), code: 'BBX-QR-??' }, { key: 'foreign', label: t('foreign') }])

  const onScanned = (opt) => {
    if (opt.key === 'unreadable') return go('scanError')
    const box = opt.key === 'foreign' ? null : db.devices.find((d) => d.qr.code === opt.code)
    const v = box && db.vehicles.find((x) => x.id === box.vehicleId)
    let failAt = null, fail = null
    const dist = v?.parkedAt ? kmBetween(phoneAt(), v.parkedAt.at) : 999
    if (!box) { failAt = 0; fail = ['failure', { kind: 'invalid' }] }
    else if (box.qr.status !== 'active') { failAt = 0; fail = ['failure', { kind: 'deactivated', plate: v?.plate }] }
    else if (!v) { failAt = 1; fail = ['failure', { kind: 'notInstalled' }] }
    else if (v.status === 'on_trip') { failAt = 2; fail = ['failure', { kind: 'unavailable', plate: v.plate }] }
    else if (v.status !== 'available') { failAt = 2; fail = ['failure', { kind: 'outOfService', plate: v.plate }] }
    else if (!box.online) { failAt = 3; fail = ['failure', { kind: 'deviceOffline', plate: v.plate }] }
    else if (!sim.gps) { failAt = 4; fail = ['failure', { kind: 'gps' }] }
    else if (dist > 0.15) { failAt = 4; fail = ['failure', { kind: 'tooFar', plate: v.plate, km: dist < 10 ? dist.toFixed(1) : Math.round(dist) }] }
    else if (driver.activeTripId) { failAt = 5; fail = ['failure', { kind: 'busy' }] }
    const meters = Math.max(3, Math.round(dist * 1000))
    go('validating', { failAt, plate: v?.plate, onDone: () => (fail ? go(fail[0], fail[1]) : go('confirm', { vehicleId: v.id, meters })) })
  }

  const ctx = {
    t, lang, setLang, db, driver, sim, setSim, screen: nav.screen, params: nav.params, go, home, back, myTrips, myNotifs, scanOptions, onScanned,
    sheetName, sheet: setSheet,
    evLabel: (k) => (lang === 'ar' ? AR_EVENT[k] : EVENT_LABEL[k]),
    login: () => { setAuthed((a) => ({ ...a, [persona]: true })); const [s, p] = routeFor(driver); go(s, p) },
    logout: () => { setAuthed((a) => ({ ...a, [persona]: false })); go('login') },
    refreshRoute: () => home(),
    submitProfile: (f) => {
      actions.patchDriver(persona, {
        name: f.name, nationalId: f.nid, licenseNumber: f.lic || driver.licenseNumber, licenseExpiry: f.exp ? new Date(f.exp).getTime() : driver.licenseExpiry,
        identity: driver.identity === 'verified' ? 'verified' : 'pending', license: driver.license === 'valid' ? 'valid' : 'pending', status: 'pending_verification',
        docs: { idFront: true, idBack: true, license: true }, rejectionReason: null, lastSeen: Date.now(),
      })
      go('pending')
    },
    startTrip: () => {
      if (driver.activeTripId) return go('failure', { kind: 'busy' })
      if (!sim.online) return go('noInternet')
      go('scanner')
    },
    confirmStart: (vehicleId) => {
      if (!sim.online) return go('noInternet')
      if (sim.failNext) { setSim({ failNext: false }); return go('failure', { kind: 'startFail', vehicleId }) }
      actions.startTrip(persona, vehicleId)
      go('started')
    },
    requestEnd: () => setSheet(sim.moving ? 'moving' : 'end'),
    confirmEnd: () => {
      if (sim.failNext || !sim.online) { setSim({ failNext: false }); return setSheet('endFail') }
      const tr = myTrips.find((x) => x.status === 'active')
      actions.endTrip(tr.id)
      go('completed', { tripId: tr.id })
    },
    markRead: () => actions.markNotificationsRead(persona),
    retryNet: () => { if (sim.online) home() },
  }

  const jump = (k) => {
    const ensureTrip = () => { if (!driver.activeTripId) actions.startTrip(persona, 'V-107') }
    const lastDone = myTrips.find((x) => x.status === 'completed')
    if (persona !== 'DRV-2041' && !['login', 'forgot', 'onboarding1', 'onboarding2', 'pending', 'rejected', 'blocked', 'expired', 'noInternet'].includes(k)) setPersona('DRV-2041')
    setTimeout(() => {
      const m = {
        login: ['login'], forgot: ['forgot'], onboarding1: ['onboarding', { step: 1 }], onboarding2: ['onboarding', { step: 2 }],
        home: ['home'], scanner: ['scanner'], scanError: ['scanError'],
        validating: ['validating', { plate: 'WDR 6142', failAt: null, onDone: () => go('confirm', { vehicleId: 'V-107', meters: 6 }) }],
        confirm: ['confirm', { vehicleId: 'V-107', meters: 6 }],
        unavailable: ['failure', { kind: 'unavailable', plate: 'QSN 4821' }], deviceOffline: ['failure', { kind: 'deviceOffline', plate: 'ZQR 1153' }],
        tooFar: ['failure', { kind: 'tooFar', plate: 'AYM 3398', km: 112 }], gps: ['failure', { kind: 'gps' }], invalid: ['failure', { kind: 'invalid' }],
        deactivated: ['failure', { kind: 'deactivated' }], notInstalled: ['failure', { kind: 'notInstalled' }], outOfService: ['failure', { kind: 'outOfService', plate: 'KBL 9047' }], busy: ['failure', { kind: 'busy' }], startFail: ['failure', { kind: 'startFail', vehicleId: 'V-107' }],
        started: ['started'], active: ['active'], completed: ['completed', { tripId: lastDone?.id }], summary: ['summary', { tripId: lastDone?.id }],
        trips: ['trips'], tripDetail: ['tripDetail', { tripId: lastDone?.id }], notifications: ['notifications'], me: ['me'], help: ['help'], noInternet: ['noInternet'],
        blocked: ['blocked', { kind: 'suspended' }], expired: ['blocked', { kind: 'expired' }], pending: ['pending'], rejected: ['rejected'],
      }
      if (['started', 'active', 'endConfirm', 'moving', 'endFail', 'reopen'].includes(k)) ensureTrip()
      if (k === 'pending') setPersona('DRV-2050')
      if (k === 'rejected') setPersona('DRV-2051')
      if (k === 'blocked') setPersona('DRV-2054')
      setAuthed((a) => ({ ...a, [k === 'pending' ? 'DRV-2050' : k === 'rejected' ? 'DRV-2051' : k === 'blocked' ? 'DRV-2054' : persona]: !['login', 'forgot'].includes(k) }))
      setTimeout(() => {
        if (k === 'endConfirm' || k === 'moving' || k === 'endFail') { go('active'); setTimeout(() => setSheet(k === 'endConfirm' ? 'end' : k), 30); return }
        if (k === 'reopen') { setSplash(true); setTimeout(() => { setSplash(false); go('active', { reopened: true }) }, 1100); return }
        const [s, p] = m[k]; go(s, p)
      }, 40)
    }, 0)
  }

  const Screen = {
    login: S.Login, forgot: S.Forgot, onboarding: S.Onboarding, pending: S.Pending, rejected: S.Rejected, home: S.Home, scanner: S.Scanner, scanError: S.ScanError,
    validating: S.Validating, confirm: S.Confirm, failure: S.Failure, started: S.Started, active: S.Active, completed: S.Completed,
    trips: S.Trips, notifications: S.Notifications, me: S.Me, help: S.Help, noInternet: S.NoInternet, blocked: S.Blocked,
  }[nav.screen]
  const withNav = ['home', 'active', 'trips', 'tripDetail', 'notifications', 'me'].includes(nav.screen)
  const now = new Date()

  const JUMPS = [
    ['Onboarding', [['login', 'Login'], ['forgot', 'Forgot password'], ['onboarding1', 'Profile completion'], ['onboarding2', 'Identity document upload'], ['pending', 'Verification pending'], ['rejected', 'Verification rejected']]],
    ['Start a trip', [['home', 'Home — no active trip'], ['scanner', 'QR scanner'], ['scanError', 'QR scan error'], ['validating', 'Vehicle validation'], ['confirm', 'Confirm vehicle'], ['unavailable', 'Vehicle unavailable'], ['deviceOffline', 'Device offline / validation failed'], ['started', 'Trip started success']]],
    ['During & after', [['active', 'Active trip'], ['endConfirm', 'End trip confirmation'], ['completed', 'Trip completed'], ['summary', 'Trip summary'], ['trips', 'My trips'], ['tripDetail', 'Trip details'], ['notifications', 'Notifications'], ['me', 'My profile'], ['help', 'Support / help'], ['noInternet', 'No internet connection'], ['blocked', 'Account suspended'], ['expired', 'Session expired']]],
    ['Edge cases', [['tooFar', 'Phone too far from truck'], ['gps', 'Phone GPS unavailable'], ['invalid', 'QR code invalid'], ['deactivated', 'QR code deactivated'], ['notInstalled', 'Black box not in a truck'], ['outOfService', 'Truck out of service'], ['busy', 'Driver already on a trip'], ['startFail', 'Trip start request fails'], ['endFail', 'Trip end request fails'], ['moving', 'End while moving'], ['reopen', 'App closed during trip']]],
  ]
  let n = 0

  return (
    <div className="dstage">
      <aside className="dpanel" aria-label="Prototype controls">
        <div>
          <h4>Driver persona</h4>
          {PERSONAS.map((p) => {
            const d = db.drivers.find((x) => x.id === p.id)
            return (
              <button key={p.id} className="persona" aria-pressed={persona === p.id} onClick={() => setPersona(p.id)}>
                <Avatar name={d.name} />
                <span className="cell-stack grow"><b style={{ fontSize: 12.5 }}>{d.name}</b><span className="cell-sub">{p.note}</span></span>
              </button>
            )
          })}
        </div>
        <div>
          <h4>Language</h4>
          <Seg value={lang} onChange={setLang} options={[{ value: 'ar', label: 'العربية · RTL' }, { value: 'en', label: 'English · LTR' }]} />
        </div>
        <div>
          <h4>Simulate conditions</h4>
          <div className="sim"><span>Internet connection</span><Toggle checked={sim.online} onChange={(v) => setSim({ online: v })} label="Internet" /></div>
          <div className="sim"><span>Phone location (GPS)</span><Toggle checked={sim.gps} onChange={(v) => setSim({ gps: v })} label="GPS" /></div>
          <div className="sim"><span>Truck is moving</span><Toggle checked={sim.moving} onChange={(v) => setSim({ moving: v })} label="Moving" /></div>
          <div className="sim"><span>Next server request fails</span><Toggle checked={sim.failNext} onChange={(v) => setSim({ failNext: v })} label="Fail next" /></div>
          <div className="sim"><span>Signed in</span>{authed[persona] ? <Badge tone="good">Session kept</Badge> : <Badge tone="neutral">Signed out</Badge>}</div>
        </div>
        <div>
          <h4>Jump to screen</h4>
          {JUMPS.map(([g, items]) => (
            <div key={g} style={{ marginBottom: 10 }}>
              <div className="subtle" style={{ fontSize: 11, fontWeight: 650, margin: '4px 8px' }}>{g}</div>
              {items.map(([k, l]) => { n += 1; return <button key={k} className="jump" onClick={() => jump(k)}><span className="n">{n}</span>{l}</button> })}
            </div>
          ))}
        </div>
        <Link to="/admin/trips" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}><ArrowSquareOut size={14} /> See trips in admin dashboard</Link>
      </aside>

      <div className="dcenter">
        <div>
          <div className="phone">
            <div className="screen">
              <div className="dapp" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
                {nav.screen !== 'scanner' && (
                  <div className="d-status"><span>{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span><span className="icons"><CellSignalFull size={16} weight="fill" />{sim.online ? <WifiHigh size={16} weight="bold" /> : <span style={{ fontSize: 11 }}>No net</span>}<BatteryFull size={20} weight="fill" /></span></div>
                )}
                {nav.screen === 'summary' ? S.Summary(ctx, false) : nav.screen === 'tripDetail' ? S.Summary(ctx, true) : Screen ? <Screen key={nav.key} {...ctx} /> : null}
                {withNav && <S.BottomNav {...ctx} />}
                <S.Sheets {...ctx} />
                {splash && <div className="splash"><div style={{ textAlign: 'center' }}><Truck size={56} weight="fill" /><div style={{ fontWeight: 750, fontSize: 20, marginTop: 8 }}>{t('appName')}</div></div></div>}
              </div>
            </div>
          </div>
          <div className="dcaption">{driver.name} · {lang === 'ar' ? 'Arabic (RTL)' : 'English (LTR)'} · {localNum('en', myTrips.length)} trips in shared data</div>
        </div>
      </div>
    </div>
  )
}
