import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Translate, Moon, Sun, Bell, GearSix, Check, WifiSlash, BatteryHigh, Warning, CircleNotch, Monitor, ArrowRight, Checks } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { ago } from '../data/format.js'

// ---------- theme: light, dark or follow the computer; kept between visits ----------
const THEME_KEY = 'bbx-theme'
const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches
export function useTheme() {
  const [pref, setPref] = useState(() => localStorage.getItem(THEME_KEY) || 'light')
  const [sys, setSys] = useState(systemDark)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const on = () => setSys(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const theme = pref === 'system' ? (sys ? 'dark' : 'light') : pref
  // only the consoles go dark; the driver app and design system keep their own look
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    return () => { delete document.documentElement.dataset.theme }
  }, [theme])
  const set = (p) => { localStorage.setItem(THEME_KEY, p); setPref(p) }
  return { theme, pref, set }
}

// A small panel under a top bar button. Closes on outside click and Escape.
function Pop({ open, onClose, label, className = '', children }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const down = (e) => { if (!ref.current?.parentElement?.contains(e.target)) onClose() }
    const key = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open, onClose])
  if (!open) return null
  return <div ref={ref} className={`tb-pop ${className}`} role="dialog" aria-label={label}>{children}</div>
}

function useToggle() {
  const [open, setOpen] = useState(false)
  return { open, toggle: () => setOpen((o) => !o), close: () => setOpen(false) }
}

// ---------- notifications from the fleet: black box problems and limits on their way ----------
const READ_KEY = 'bbx-notif-read'
function useNotifications(area) {
  const { db } = useFleet()
  const items = useMemo(() => {
    const out = []
    const base = area === 'super' ? '/config/vehicles' : '/admin/live'
    db.vehicles.forEach((v) => {
      const d = v.device
      if (!d) return
      const to = area === 'super' ? `${base}/${v.id}` : `${base}/${v.id}?tab=device`
      if (!d.online) out.push({ id: `off-${v.id}`, tone: 'critical', icon: WifiSlash, title: `No signal from ${v.plate}`, sub: `Black box ${d.serial} stopped reporting`, at: d.lastComm, to })
      else if (d.tamper) out.push({ id: `tmp-${v.id}`, tone: 'warning', icon: Warning, title: `${v.plate}: ${d.tamper}`, sub: `Black box ${d.serial}`, at: d.lastComm, to })
      else if (d.power === 'backup') out.push({ id: `bat-${v.id}`, tone: 'warning', icon: BatteryHigh, title: `${v.plate} is on backup battery`, sub: 'Main power is disconnected', at: d.lastComm, to })
      if (v.speedLimit?.status === 'pending') out.push({ id: `lim-${v.id}`, tone: 'info', icon: CircleNotch, title: `Speed limit on its way to ${v.plate}`, sub: 'Waiting for the black box to confirm', at: v.speedLimit.at, to: '/admin/speed-limits' })
    })
    return out.sort((a, b) => (b.at || 0) - (a.at || 0))
  }, [db, area])
  const [readAt, setReadAt] = useState(() => Number(localStorage.getItem(READ_KEY)) || 0)
  const unread = items.filter((i) => (i.at || 0) > readAt).length
  const markRead = () => { const t = Date.now(); localStorage.setItem(READ_KEY, String(t)); setReadAt(t) }
  return { items, unread, readAt, markRead }
}

// ---------- the buttons on the right of the nav bar ----------
export function TopActions({ area }) {
  const { theme, pref, set } = useTheme()
  const lang = useToggle()
  const bell = useToggle()
  const gear = useToggle()
  const n = useNotifications(area)
  const dark = theme === 'dark'

  return (
    <div className="tb-actions">
      <div className="tb-anchor">
        <button type="button" className={`tb-btn${lang.open ? ' on' : ''}`} onClick={lang.toggle} aria-expanded={lang.open} aria-label="Language" title="Language"><Translate size={18} /></button>
        <Pop open={lang.open} onClose={lang.close} label="Language" className="tb-pop-sm">
          <div className="tb-pop-h">Language</div>
          <button type="button" className="tb-opt on" onClick={lang.close}><span>English</span><Check size={16} /></button>
          <button type="button" className="tb-opt" disabled lang="ar"><span>العربية</span><span className="tb-soon">Soon</span></button>
        </Pop>
      </div>

      <button type="button" className="tb-btn" onClick={() => set(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <div className="tb-anchor">
        <button type="button" className={`tb-btn${bell.open ? ' on' : ''}`} onClick={bell.toggle} aria-expanded={bell.open} aria-label={`Notifications${n.unread ? `, ${n.unread} new` : ''}`} title="Notifications">
          <Bell size={18} />{n.unread > 0 && <span className="tb-pip tnum">{n.unread > 9 ? '9+' : n.unread}</span>}
        </button>
        <Pop open={bell.open} onClose={bell.close} label="Notifications" className="tb-pop-notif">
          <div className="tb-pop-h row between">
            <span>Notifications</span>
            {n.unread > 0 && <button type="button" className="tb-link" onClick={n.markRead}><Checks size={14} />Mark all as read</button>}
          </div>
          {n.items.length === 0 ? <div className="tb-empty">You’re all caught up.</div> : (
            <ul className="tb-notifs">
              {n.items.map((it) => (
                <li key={it.id} className={(it.at || 0) > n.readAt ? 'new' : ''}>
                  <Link to={it.to} onClick={bell.close}>
                    <span className={`tb-n-ic tone-${it.tone}`}><it.icon size={16} /></span>
                    <span className="tb-n-t"><b>{it.title}</b><span>{it.sub}</span></span>
                    <span className="tb-n-at">{it.at ? ago(it.at) : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Pop>
      </div>

      <div className="tb-anchor">
        <button type="button" className={`tb-btn${gear.open ? ' on' : ''}`} onClick={gear.toggle} aria-expanded={gear.open} aria-label="Settings" title="Settings"><GearSix size={18} /></button>
        <Pop open={gear.open} onClose={gear.close} label="Settings" className="tb-pop-set">
          <div className="tb-pop-h">Appearance</div>
          <div className="tb-seg" role="radiogroup" aria-label="Theme">
            {[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]].map(([k, l, I]) => (
              <button key={k} type="button" role="radio" aria-checked={pref === k} className={pref === k ? 'on' : ''} onClick={() => set(k)}><I size={15} />{l}</button>
            ))}
          </div>
          <div className="tb-pop-h">Language</div>
          <div className="tb-seg">
            <button type="button" className="on">English</button>
            <button type="button" disabled lang="ar">العربية <span className="tb-soon">Soon</span></button>
          </div>
          {area === 'super' && (
            <Link to="/config/settings" className="tb-opt tb-more" onClick={gear.close}><span>System settings</span><ArrowRight size={15} /></Link>
          )}
        </Pop>
      </div>
    </div>
  )
}
