import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom'
import {
  SquaresFour, MapTrifold, Truck, Cpu, IdentificationCard, Path, Waveform, Gauge, BellRinging, ChartBar, GearSix,
  Speedometer, MagnifyingGlass, List, Buildings, CaretUpDown, ShieldCheck, SignOut, UsersThree, ClipboardText, Faders, Wrench, ShieldStar, Signpost,
} from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { Avatar, Dot } from '../ds/index.jsx'

// Operator: day-to-day tracking. Config: system configuration only.
export const NAV = {
  operator: [
    { group: 'Overview', items: [
      { to: '/admin', label: 'Dashboard', icon: SquaresFour, end: true },
      { to: '/admin/live', label: 'Live Tracking', icon: MapTrifold },
    ] },
    { group: 'Fleet', items: [
      { to: '/admin/vehicles', label: 'Vehicles', icon: Truck },
      { to: '/admin/drivers', label: 'Drivers', icon: IdentificationCard, count: 'drivers' },
      { to: '/admin/trips', label: 'Trips & Routes', icon: Path, count: 'trips' },
    ] },
    { group: 'Safety', items: [
      { to: '/admin/audio', label: 'Audio Recordings', icon: Waveform },
      { to: '/admin/speed-limits', label: 'Speed Limits', icon: Speedometer },
      { to: '/admin/behavior', label: 'Driving Behavior', icon: Gauge },
    ] },
    { group: 'Operations', items: [
      { to: '/admin/alerts', label: 'Alerts & Notifications', icon: BellRinging, count: 'alerts' },
      { to: '/admin/reports', label: 'Reports & Analytics', icon: ChartBar },
    ] },
  ],
  super: [
    { group: 'Console', items: [
      { to: '/config', label: 'System overview', icon: SquaresFour, end: true },
    ] },
    { group: 'Fleet setup', items: [
      { to: '/config/vehicles', label: 'Vehicle registry', icon: Truck, count: 'noBox' },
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
      Users: db.users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(s)).slice(0, 3).map((u) => ({ to: '/config/users', title: u.name, sub: u.email, icon: UsersThree })),
    }
    return {
      Vehicles: db.vehicles.filter((v) => `${v.plate} ${v.id} ${v.make} ${v.model}`.toLowerCase().includes(s)).slice(0, 4).map((v) => ({ to: `/admin/vehicles/${v.id}`, title: v.plate, sub: `${v.make} ${v.model}`, icon: Truck })),
      Drivers: db.drivers.filter((d) => `${d.name} ${d.id} ${d.phone}`.toLowerCase().includes(s)).slice(0, 4).map((d) => ({ to: `/admin/drivers/${d.id}`, title: d.name, sub: d.id, icon: IdentificationCard })),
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
  const [navOpen, setNavOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => { setNavOpen(false); window.scrollTo(0, 0) }, [loc.pathname])

  const counts = {
    alerts: db.alerts.filter((a) => a.status === 'new').length,
    drivers: db.drivers.filter((d) => d.identity === 'pending' || d.license === 'pending' || d.license === 'expired').length,
    trips: db.trips.filter((t) => t.status === 'active').length,
    devices: db.devices.filter((d) => d.configState.status === 'pending').length,
    noBox: db.vehicles.filter((v) => !v.deviceId).length,
    invited: db.users.filter((u) => u.status === 'invited').length,
  }
  const online = db.vehicles.filter((v) => v.device?.online).length

  return (
    <div className={`shell ${isSuper ? 'shell-super' : ''} ${navOpen ? 'nav-open' : ''}`} onClick={(e) => navOpen && e.target === e.currentTarget && setNavOpen(false)}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <div className="sb-logo">{isSuper ? <ShieldStar size={18} weight="fill" /> : <ShieldCheck size={18} weight="fill" />}</div>
          <div><div className="sb-name">BlackBox</div><div className="sb-sub">{isSuper ? 'Config console' : 'Operator dashboard'}</div></div>
        </div>
        <div className="sb-fleet"><Buildings size={16} /> <span className="grow">{fleet.name}</span><CaretUpDown size={14} /></div>
        <nav>
          {NAV[area].map((g) => (
            <div key={g.group}>
              <div className="sb-group">{g.group}</div>
              {g.items.map((it) => (
                <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}>
                  {({ isActive }) => (<>
                    <it.icon size={18} weight={isActive ? 'fill' : 'regular'} />
                    {it.label}
                    {it.count && counts[it.count] > 0 && <span className={`sb-count ${['trips', 'drivers', 'invited'].includes(it.count) ? 'muted' : ''}`}>{counts[it.count]}</span>}
                  </>)}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sb-foot">
          <div className="sb-user">
            <Avatar name={me.name} />
            <div className="grow" style={{ minWidth: 0 }}><div style={{ color: '#fff', fontWeight: 600, fontSize: 12.5 }}>{me.name}</div><div style={{ fontSize: 11 }}>{me.role}</div></div>
            <button className="icon-btn" aria-label="Sign out" style={{ color: 'var(--n-400)' }}><SignOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setNavOpen(true)} aria-label="Open navigation"><List size={20} /></button>
          <GlobalSearch area={area} />
          <span className="grow" />
          {isSuper ? <span className="role-pill hide-sm"><ShieldStar size={14} weight="fill" /> Config console</span> : <>
          <span className="live-pill hide-sm"><Dot tone="good" pulse /> {online}/{db.vehicles.length} devices online</span>
          <Link to="/admin/alerts" className="icon-btn" aria-label={`${counts.alerts} new alerts`}>
            <BellRinging size={19} />
            {counts.alerts > 0 && <span className="pip">{counts.alerts}</span>}
          </Link></>}
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
