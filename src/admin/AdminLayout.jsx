import { Assistant } from './assistant/Assistant.jsx'
import { TopActions } from './topbar.jsx'
import { useExp } from './experience.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom'
import {
  SquaresFour, MapTrifold, Truck, Cpu, IdentificationCard, Path, Waveform, Gauge, BellRinging, ChartBar, GearSix,
  MagnifyingGlass, List, Buildings, CaretUpDown, ShieldCheck, SignOut, UsersThree, ClipboardText, Faders, Wrench, ShieldStar, Signpost,
} from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../ds/icons.jsx'
import { useFleet } from '../data/store.jsx'
import { Avatar, Dot } from '../ds/index.jsx'

// Operator: day-to-day tracking. Config: system configuration only.
export const NAV = {
  operator: [
    { group: null, items: [
      { to: '/admin', label: 'Overview', icon: SquaresFour, end: true },
    ] },
    { group: 'Control', items: [
      { to: '/admin/speed-limits', label: 'Speed limits', icon: Speedometer, count: 'pendingLimits' },
      { to: '/admin/live', label: 'Live tracking', icon: MapTrifold, count: 'onTrip' },
      { to: '/admin/audio', label: 'Recordings', icon: Waveform },
      { to: '/admin/trips', label: 'Trips & routes', icon: Path, count: 'trips' },
    ] },
    { group: 'Insights', items: [
      { to: '/admin/behavior', label: 'Driver behavior', icon: Gauge },
      { to: '/admin/logs', label: 'Activity logs', icon: ClipboardText },
    ] },
  ],
  super: [
    { group: 'Console', items: [
      { to: '/config', label: 'System overview', icon: SquaresFour, end: true },
    ] },
    { group: 'Fleet setup', items: [
      { to: '/config/vehicles', label: 'Vehicle registry', icon: Truck, count: 'noBox' },
      { to: '/config/drivers', label: 'Drivers', icon: IdentificationCard, count: 'drivers' },
      { to: '/config/devices', label: 'Black boxes', icon: Cpu, count: 'devices' },
    ] },
    { group: 'Roads', items: [
      { to: '/config/roads', label: 'Road network', icon: Signpost },
    ] },
    { group: 'Access', items: [
      { to: '/config/users', label: 'Users & roles', icon: UsersThree, count: 'invited' },
      { to: '/config/audit', label: 'Audit log', icon: ClipboardText },
    ] },
    { group: 'System', items: [
      { to: '/config/settings', label: 'System settings', icon: Faders },
    ] },
  ],
}

function GlobalSearch({ area }) {
  const { db } = useFleet()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const ref = useRef(null)
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); ref.current?.querySelector('input')?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const res = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return null
    const base = area === 'super' ? '/config' : '/admin'
    if (area === 'super') return {
      Vehicles: db.vehicles.filter((v) => `${v.plate} ${v.id} ${v.vin}`.toLowerCase().includes(s)).slice(0, 4).map((v) => ({ to: `/config/vehicles/${v.id}`, title: v.plate, sub: `${v.make} ${v.model}`, icon: Truck })),
      'Black boxes': db.devices.filter((d) => `${d.serial} ${d.qr.code}`.toLowerCase().includes(s)).slice(0, 4).map((d) => ({ to: `/config/devices/${d.id}`, title: d.serial, sub: d.label, icon: Cpu })),
      Drivers: db.drivers.filter((d) => `${d.name} ${d.id} ${d.phone}`.toLowerCase().includes(s)).slice(0, 4).map((d) => ({ to: `/config/drivers/${d.id}`, title: d.name, sub: d.id, icon: IdentificationCard })),
      Users: db.users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(s)).slice(0, 3).map((u) => ({ to: '/config/users', title: u.name, sub: u.email, icon: UsersThree })),
    }
    const driverOf = (v) => db.drivers.find((d) => d.id === v.driverId)?.name || ''
    return {
      Trucks: db.vehicles.filter((v) => `${v.plate} ${v.id} ${v.make} ${v.model} ${driverOf(v)}`.toLowerCase().includes(s)).slice(0, 5).map((v) => ({ to: `/admin/live/${v.id}`, title: v.plate, sub: driverOf(v) ? `${driverOf(v)} · ${v.make} ${v.model}` : `${v.make} ${v.model}`, icon: Truck })),
      Trips: db.trips.filter((t) => t.id.toLowerCase().includes(s)).slice(0, 3).map((t) => ({ to: `/admin/trips/${t.id}`, title: t.id, sub: t.status, icon: Path })),
    }
  }, [q, db, area]) // eslint-disable-line
  const any = res && Object.values(res).some((a) => a.length)
  return (
    <div className="gsearch search" ref={ref} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <MagnifyingGlass size={15} />
      <input className="input" placeholder={area === 'super' ? 'Search plates, black boxes, users…' : 'Search plates, drivers, trips…'} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} aria-label="Global search" style={{ height: 36, background: 'var(--n-50)' }} />
      <span className="kbd hide-sm" style={{ position: 'absolute', insetInlineEnd: 10, top: 9 }}>Ctrl K</span>
      {open && res && (
        <div className="gsearch-results">
          {!any && <div className="subtle" style={{ padding: 10 }}>No matches for “{q}”</div>}
          {Object.entries(res).map(([g, items]) => items.length ? (
            <div key={g}>
              <div className="grp">{g}</div>
              {items.map((it) => (
                <a key={it.to} href={it.to} onClick={(e) => { e.preventDefault(); nav(it.to); setOpen(false); setQ('') }}>
                  <span className="ic-box" style={{ background: 'var(--n-100)', width: 28, height: 28 }}><it.icon size={15} /></span>
                  <span className="cell-stack"><span className="cell-main">{it.title}</span><span className="cell-sub">{it.sub}</span></span>
                </a>
              ))}
            </div>
          ) : null)}
        </div>
      )}
    </div>
  )
}

export default function AdminLayout({ area = 'operator' }) {
  const { db, me, fleet, setRole } = useFleet()
  useEffect(() => { setRole(area) }, [area, setRole])
  const isSuper = area === 'super'
  const v2 = !isSuper && useExp() === 'v2' // eslint-disable-line react-hooks/rules-of-hooks
  const nav = NAV[area]
  const [navOpen, setNavOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => { setNavOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  // the Apply speed limit page (v2) has no side menu, so its map gets the width
  const focus = !isSuper && /^\/admin\/speed-limits\/[^/]+$/.test(loc.pathname)

  const counts = {
    onTrip: db.vehicles.filter((v) => v.status === 'on_trip').length,
    pendingLimits: db.vehicles.filter((v) => v.speedLimit?.status === 'pending').length + (db.speedRules || []).filter((r) => r.status === 'pending').length,
    drivers: db.drivers.filter((d) => d.identity === 'pending' || d.license === 'pending' || d.license === 'expired').length,
    trips: db.trips.filter((t) => t.status === 'active').length,
    devices: db.devices.filter((d) => d.configState.status === 'pending').length,
    noBox: db.vehicles.filter((v) => !v.deviceId).length,
    invited: db.users.filter((u) => u.status === 'invited').length,
  }

  return (
    <div className={`shell ${isSuper ? 'shell-super' : ''} ${focus ? 'shell-focus' : ''} ${navOpen ? 'nav-open' : ''}`} onClick={(e) => navOpen && e.target === e.currentTarget && setNavOpen(false)}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <div className="sb-logo">{isSuper ? <ShieldStar size={18} /> : <ShieldCheck size={18} />}</div>
          <div><div className="sb-name">BlackBox{v2 && <span className="sb-v2">v2</span>}</div><div className="sb-sub">{isSuper ? 'Config console' : v2 ? 'Operator dashboard v2' : 'Operator dashboard'}</div></div>
        </div>
        <nav>
          {nav.map((g) => (
            <div key={g.group || 'top'}>
              {g.group && <div className="sb-group">{g.group}</div>}
              {g.items.map((it) => (
                <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}>
                  {({ isActive }) => (<>
                    <it.icon size={18} />
                    <span className="sb-label">{it.label}</span>
                    {it.count && counts[it.count] > 0 && <span className={`sb-count ${['trips', 'drivers', 'invited', 'onTrip'].includes(it.count) ? 'muted' : ''}`}>{counts[it.count]}</span>}
                  </>)}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sb-foot">
          <div className="sb-user">
            <Avatar name={me.name} />
            <div className="grow" style={{ minWidth: 0 }}><div className="sb-user-name">{me.name}</div><div className="sb-user-role">{me.role}</div></div>
            <button className="icon-btn" aria-label="Sign out"><SignOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setNavOpen(true)} aria-label="Open navigation"><List size={20} /></button>
          <GlobalSearch area={area} />
          <span className="grow" />
          {isSuper && <span className="role-pill hide-sm"><ShieldStar size={14} /> Config console</span>}
          <TopActions area={area} />
        </header>
        <Assistant key={area} area={area} />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
