import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom'
import {
  SquaresFour, MapTrifold, Truck, IdentificationCard, Path, Waveform, Siren, Gauge, Wrench, BellRinging, ChartBar, GearSix,
  MagnifyingGlass, List, Buildings, CaretUpDown, ShieldCheck, SignOut,
} from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { Avatar, Dot } from '../ds/index.jsx'

export const NAV = [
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
    { to: '/admin/incidents', label: 'Incidents', icon: Siren, count: 'incidents' },
    { to: '/admin/behavior', label: 'Driving Behavior', icon: Gauge },
  ] },
  { group: 'Operations', items: [
    { to: '/admin/maintenance', label: 'Maintenance & Diagnostics', icon: Wrench },
    { to: '/admin/alerts', label: 'Alerts & Notifications', icon: BellRinging, count: 'alerts' },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: ChartBar },
  ] },
]

function GlobalSearch() {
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
    return {
      Vehicles: db.vehicles.filter((v) => `${v.plate} ${v.id} ${v.make} ${v.model}`.toLowerCase().includes(s)).slice(0, 4).map((v) => ({ to: `/admin/vehicles/${v.id}`, title: v.plate, sub: `${v.make} ${v.model}`, icon: Truck })),
      Drivers: db.drivers.filter((d) => `${d.name} ${d.id} ${d.phone}`.toLowerCase().includes(s)).slice(0, 4).map((d) => ({ to: `/admin/drivers/${d.id}`, title: d.name, sub: d.id, icon: IdentificationCard })),
      Trips: db.trips.filter((t) => t.id.toLowerCase().includes(s)).slice(0, 3).map((t) => ({ to: `/admin/trips/${t.id}`, title: t.id, sub: t.status, icon: Path })),
      Incidents: db.incidents.filter((i) => `${i.id} ${i.label}`.toLowerCase().includes(s)).slice(0, 3).map((i) => ({ to: `/admin/incidents/${i.id}`, title: i.id, sub: i.label, icon: Siren })),
    }
  }, [q, db])
  const any = res && Object.values(res).some((a) => a.length)
  return (
    <div className="gsearch search" ref={ref} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <MagnifyingGlass size={15} />
      <input className="input" placeholder="Search plates, drivers, trips, incidents…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} aria-label="Global search" style={{ height: 36, background: 'var(--n-50)' }} />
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

export default function AdminLayout() {
  const { db, me, fleet } = useFleet()
  const [navOpen, setNavOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => { setNavOpen(false); window.scrollTo(0, 0) }, [loc.pathname])

  const counts = {
    alerts: db.alerts.filter((a) => a.status === 'new').length,
    incidents: db.incidents.filter((i) => ['new', 'acknowledged', 'investigating'].includes(i.status)).length,
    drivers: db.drivers.filter((d) => d.identity === 'pending' || d.license === 'pending' || d.license === 'expired').length,
    trips: db.trips.filter((t) => t.status === 'active').length,
  }
  const online = db.vehicles.filter((v) => v.device.online).length

  return (
    <div className={`shell ${navOpen ? 'nav-open' : ''}`} onClick={(e) => navOpen && e.target === e.currentTarget && setNavOpen(false)}>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <div className="sb-logo"><ShieldCheck size={18} weight="fill" /></div>
          <div><div className="sb-name">BlackBox</div><div className="sb-sub">Heavy Vehicle Intelligence</div></div>
        </div>
        <div className="sb-fleet"><Buildings size={16} /> <span className="grow">{fleet.name}</span><CaretUpDown size={14} /></div>
        <nav>
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="sb-group">{g.group}</div>
              {g.items.map((it) => (
                <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}>
                  {({ isActive }) => (<>
                    <it.icon size={18} weight={isActive ? 'fill' : 'regular'} />
                    {it.label}
                    {it.count && counts[it.count] > 0 && <span className={`sb-count ${it.count === 'trips' || it.count === 'drivers' ? 'muted' : ''}`}>{counts[it.count]}</span>}
                  </>)}
                </NavLink>
              ))}
            </div>
          ))}
          <div className="sb-group">System</div>
          <NavLink to="/admin/settings" className={({ isActive }) => `sb-link ${isActive ? 'active' : ''}`}><GearSix size={18} /> Settings</NavLink>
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
          <GlobalSearch />
          <span className="grow" />
          <span className="live-pill hide-sm"><Dot tone="good" pulse /> {online}/{db.vehicles.length} devices online</span>
          <Link to="/admin/alerts" className="icon-btn" aria-label={`${counts.alerts} new alerts`}>
            <BellRinging size={19} />
            {counts.alerts > 0 && <span className="pip">{counts.alerts}</span>}
          </Link>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
