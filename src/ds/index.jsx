import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CaretUp, CaretDown, CaretUpDown, CaretLeft, CaretRight, MagnifyingGlass, X, CheckCircle, WarningCircle, Info, Warning,
  XCircle, Tray,
} from '@phosphor-icons/react'
import { initials as toInitials } from '../data/format.js'

export function Button({ variant = 'secondary', size, icon: Icon, iconRight: IconR, children, className = '', ...rest }) {
  const cls = ['btn', `btn-${variant}`, size && `btn-${size}`, !children && 'btn-icon', className].filter(Boolean).join(' ')
  const s = size === 'sm' ? 14 : size === 'lg' ? 18 : 16
  return (
    <button type="button" className={cls} {...rest}>
      {Icon && <Icon size={s} />}
      {children}
      {IconR && <IconR size={s} />}
    </button>
  )
}

const TONE_ICON = { good: CheckCircle, warning: Warning, serious: WarningCircle, critical: XCircle, info: Info, neutral: null }

export function Badge({ tone = 'neutral', children, dot = true, icon }) {
  const Icon = icon === true ? TONE_ICON[tone] : icon
  return (
    <span className={`badge tone-${tone}`}>
      {Icon ? <Icon size={13} /> : dot ? <span className="dot" /> : null}
      {children}
    </span>
  )
}

export function Status({ map, value, icon }) {
  const s = map[value] || { label: value, tone: 'neutral' }
  return <Badge tone={s.tone} icon={icon}>{s.label}</Badge>
}

// Marks a hardware- or vehicle-dependent capability.
export function Cond({ children = 'If supported', title }) {
  return <span className="cond" title={title || 'Depends on the installed black box model and vehicle compatibility'}>{children}</span>
}

export function Unsupported({ text = 'Not supported by this device' }) {
  return <span className="subtle" style={{ fontStyle: 'italic', fontSize: 12 }}>{text}</span>
}

export function Card({ title, sub, actions, children, footer, pad = true, className = '', style, icon: Icon }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || actions) && (
        <header className="card-h">
          <div className="col" style={{ gap: 2 }}>
            <h3>{Icon && <Icon size={16} color="var(--text-3)" />}{title}</h3>
            {sub && <span className="sub">{sub}</span>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </header>
      )}
      {pad ? <div className="card-b">{children}</div> : children}
      {footer && <footer className="card-f">{footer}</footer>}
    </section>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" className="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.icon && <t.icon size={15} />}
          {t.label}
          {t.count != null && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Seg({ options, value, onChange }) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Avatar({ name, size, square }) {
  return <span className={`avatar ${size || ''} ${square ? 'sq' : ''}`} aria-hidden>{name ? toInitials(name) : '?'}</span>
}

export function Search({ value, onChange, placeholder = 'Search', width = 260 }) {
  return (
    <div className="search" style={{ width }}>
      <MagnifyingGlass size={15} />
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  )
}

export function Select({ value, onChange, options, label, width, ...rest }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} style={{ width }} {...rest}>
      {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

export function Field({ label, hint, error, children, required }) {
  return (
    <div className="field">
      {label && <label>{label}{required && <span style={{ color: 'var(--critical)' }}> *</span>}</label>}
      {children}
      {error ? <span className="error-text"><WarningCircle size={14} />{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  )
}

export function Toggle({ checked, onChange, label }) {
  return <button type="button" role="switch" className="toggle" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />
}

export function Callout({ tone = 'info', title, children, icon, action }) {
  const Icon = icon || TONE_ICON[tone] || Info
  return (
    <div className={`callout tone-${tone}`} role={tone === 'critical' ? 'alert' : 'status'}>
      <Icon size={18} />
      <div className="grow">{title && <b>{title} </b>}<span>{children}</span></div>
      {action}
    </div>
  )
}

export function Empty({ icon: Icon = Tray, title, children, action }) {
  return (
    <div className="empty">
      <div className="e-icon"><Icon size={24} /></div>
      <h4>{title}</h4>
      {children && <p style={{ maxWidth: 360 }}>{children}</p>}
      {action}
    </div>
  )
}

export function Skeleton({ w = '100%', h = 12, style }) { return <div className="skel" style={{ width: w, height: h, ...style }} /> }

export function KV({ items, compact }) {
  return (
    <dl className={`kv ${compact ? 'compact' : ''}`}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v ?? '—'}</dd></div>
      ))}
    </dl>
  )
}

export function Meter({ value, tone, max = 100 }) {
  const color = tone ? `var(--${tone})` : 'var(--brand-500)'
  return <div className="meter" role="meter" aria-valuenow={value} aria-valuemax={max}><i style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} /></div>
}

// ---------- Modal ----------
export function Modal({ open, onClose, title, description, icon: Icon, tone = 'info', children, footer, width, closable = true }) {
  const ref = useRef(null)
  // the latest onClose, so a parent that re-renders (live data) doesn't reset focus every time
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector('button, input, select, textarea')
      el?.focus()
    }, 30)
    const onKey = (e) => {
      if (e.key === 'Escape') close.current?.()
      if (e.key === 'Tab' && ref.current) {
        const f = [...ref.current.querySelectorAll('button:not(:disabled), input, select, textarea, a[href]')]
        if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [open])
  if (!open) return null
  // drawn on <body>, so sticky or clipped parents can't put the page bars above it
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={{ width: width ? `min(${width}px, 100%)` : undefined }}>
        <div className="modal-h">
          {Icon && <div className={`modal-icon tone-${tone}`}><Icon size={20} /></div>}
          <div className="grow"><h2>{title}</h2>{description && <p>{description}</p>}</div>
          {closable && <Button variant="ghost" size="sm" icon={X} onClick={onClose} aria-label="Close" />}
        </div>
        {children && <div className="modal-b">{children}</div>}
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({ open, onClose, children, title }) {
  if (!open) return null
  return (
    <>
      <div className="overlay" style={{ background: 'rgba(11,16,32,.2)' }} onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={title}>{children}</aside>
    </>
  )
}

// ---------- Toasts ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [list, setList] = useState([])
  const push = useCallback((title, body, tone = 'good') => {
    const id = Math.random()
    setList((l) => [...l, { id, title, body, tone }])
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4200)
  }, [])
  const color = { good: 'var(--good)', critical: 'var(--critical)', warning: 'var(--warning)', info: 'var(--brand-400)' }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {list.map((t) => {
          const Icon = TONE_ICON[t.tone] || Info
          return (
            <div className="toast" key={t.id}>
              <Icon size={18} color={color[t.tone]} style={{ flex: 'none', marginTop: 1 }} />
              <div><div className="t-title">{t.title}</div>{t.body && <div className="t-body">{t.body}</div>}</div>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}

// ---------- Pagination ----------
// Always the first and last page and the ones around the current page, in at most seven places, so the bar keeps its
// width while paging: 1 2 3 4 5 … 58, 1 … 11 12 13 … 58. In a narrow table the numbers give way to "Page 12 of 58".
function pageSlots(page, pages) {
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
  if (pages <= 7) return range(0, pages - 1)
  if (page <= 3) return [...range(0, 4), 'end', pages - 1]
  if (page >= pages - 4) return [0, 'start', ...range(pages - 5, pages - 1)]
  return [0, 'start', page - 1, page, page + 1, 'end', pages - 1]
}
function Pager({ page, pages, pageSize, total, onPage }) {
  const n = (x) => x.toLocaleString('en-US')
  return (
    <div className="pager-box">
      <nav className="pager" aria-label="Table pages">
        <span className="pager-info tnum">Showing {n(page * pageSize + 1)}–{n(Math.min(total, (page + 1) * pageSize))} of {n(total)}</span>
        <div className="pages">
          <button type="button" className="pg" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page"><CaretLeft size={14} /></button>
          {pageSlots(page, pages).map((s) => typeof s === 'string'
            ? <span key={s} className="pg-gap" aria-hidden="true">…</span>
            : <button key={s} type="button" className="pg pg-n tnum" aria-label={`Page ${s + 1}`} aria-current={s === page ? 'page' : undefined} onClick={() => onPage(s)}>{n(s + 1)}</button>)}
          <span className="pg-of tnum">Page {n(page + 1)} of {n(pages)}</span>
          <button type="button" className="pg" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Next page"><CaretRight size={14} /></button>
        </div>
      </nav>
    </div>
  )
}

// ---------- Data table ----------
// columns: { key, header, render(row), sort(row) -> comparable, num, width, hideBelow }
export function DataTable({ columns, rows, onRowClick, selectable, bulkActions, pageSize = 10, empty, initialSort, rowKey = (r) => r.id, toolbar, dense }) {
  const [sort, setSort] = useState(initialSort || null)
  const [page, setPage] = useState(0)
  const [sel, setSel] = useState(() => new Set())

  useEffect(() => { setPage(0) }, [rows.length])

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col?.sort) return rows
    const out = [...rows].sort((a, b) => {
      const va = col.sort(a), vb = col.sort(b)
      if (va == null) return 1
      if (vb == null) return -1
      return va > vb ? 1 : va < vb ? -1 : 0
    })
    return sort.dir === 'desc' ? out.reverse() : out
  }, [rows, sort, columns])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const view = sorted.slice(page * pageSize, page * pageSize + pageSize)
  const allOnPage = view.length > 0 && view.every((r) => sel.has(rowKey(r)))

  const toggleSort = (key) => setSort((s) => (!s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))

  return (
    <div>
      {toolbar}
      {selectable && sel.size > 0 && (
        <div className="bulkbar">
          {sel.size} selected
          <span className="grow" />
          {bulkActions?.([...sel], () => setSel(new Set()))}
          <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Clear</Button>
        </div>
      )}
      <div className="table-wrap">
        <table className="table stack" style={dense ? { fontSize: 12.5 } : undefined}>
          <thead>
            <tr>
              {selectable && (
                <th className="sel"><label className="check"><input type="checkbox" checked={allOnPage} aria-label="Select all on this page"
                  onChange={() => setSel((s) => { const n = new Set(s); view.forEach((r) => (allOnPage ? n.delete(rowKey(r)) : n.add(rowKey(r)))); return n })} /></label></th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={`${c.sort ? 'sortable' : ''} ${c.num ? 'num' : ''}`} style={{ width: c.width }} onClick={() => c.sort && toggleSort(c.key)}
                  aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {c.header}
                  {c.sort && <span className="sort">{sort?.key === c.key ? (sort.dir === 'asc' ? <CaretUp size={11} /> : <CaretDown size={11} />) : <CaretUpDown size={11} />}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const k = rowKey(r)
              return (
                <tr key={k} className={`${onRowClick ? 'clickable' : ''} ${sel.has(k) ? 'selected' : ''}`} onClick={() => onRowClick?.(r)}>
                  {selectable && (
                    <td className="sel" data-label="" onClick={(e) => e.stopPropagation()}>
                      <label className="check"><input type="checkbox" checked={sel.has(k)} aria-label={`Select ${k}`}
                        onChange={() => setSel((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })} /></label>
                    </td>
                  )}
                  {columns.map((c) => <td key={c.key} className={c.num ? 'num' : ''} data-label={typeof c.header === 'string' ? c.header : ''}>{c.render ? c.render(r) : r[c.key]}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && (empty || <Empty title="No results" >Try a different search or clear the filters.</Empty>)}
      </div>
      {rows.length > pageSize && (
        <Pager page={page} pages={pages} pageSize={pageSize} total={sorted.length} onPage={setPage} />
      )}
    </div>
  )
}

export function PageHeader({ title, sub, actions, crumbs, children }) {
  return (
    <div className="page-h">
      {crumbs && <div className="crumbs">{crumbs}</div>}
      <div className="page-h-row">
        <div className="col" style={{ gap: 4, minWidth: 0 }}>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
        </div>
        {actions && <div className="row wrap">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function KPI({ label, value, icon: Icon, tone = 'info', delta, sub, onClick }) {
  return (
    <button className="kpi" onClick={onClick} type="button" disabled={!onClick}>
      <div className="row between">
        <span className="kpi-label">{label}</span>
        {Icon && <span className={`kpi-icon tone-${tone}`}><Icon size={16} /></span>}
      </div>
      <div className="kpi-value tnum">{value}</div>
      <div className="kpi-sub">{delta && <span className={`kpi-delta ${delta.tone}`}>{delta.text}</span>}{sub}</div>
    </button>
  )
}

export function Dot({ tone, pulse }) { return <span className={`status-dot dot-${tone} ${pulse ? 'pulse' : ''}`} /> }
