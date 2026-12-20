import { useState } from 'react'
import { Truck, Plus, DownloadSimple, Trash, MagnifyingGlass, Warning, Tray, WifiSlash, QrCode, CheckCircle, House, ListBullets, Bell, User, Siren, SquaresFour, Path } from '@phosphor-icons/react'
import { Button, Badge, Status, Card, Tabs, Seg, Search, Select, Field, Toggle, Callout, Empty, Skeleton, Modal, useToast, DataTable, KPI, Avatar, Cond, Unsupported, Meter } from './ds/index.jsx'
import { BarChart, LineChart, Donut, SERIES } from './ds/charts.jsx'
import { VEHICLE_STATUS, DRIVER_STATUS, TRIP_STATUS, INCIDENT_STATUS, SEVERITY, IDENTITY, LICENSE } from './data/format.js'

const Sw = ({ name, v, ink }) => (
  <div className="col" style={{ gap: 6 }}>
    <div style={{ height: 52, borderRadius: 10, background: `var(${v})`, border: '1px solid var(--border)' }} />
    <div style={{ fontSize: 12 }}><b>{name}</b><div className="subtle mono" style={{ fontSize: 11 }}>{v}</div></div>
  </div>
)

function Section({ title, sub, children }) {
  return (
    <section className="col" style={{ gap: 12 }}>
      <div><h2 style={{ fontSize: 18, fontWeight: 700 }}>{title}</h2>{sub && <p className="muted">{sub}</p>}</div>
      {children}
    </section>
  )
}

export default function DesignSystem() {
  const toast = useToast()
  const [tab, setTab] = useState('a')
  const [seg, setSeg] = useState('day')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState('all')
  const [on, setOn] = useState(true)
  const [modal, setModal] = useState(false)
  return (
    <div className="content" style={{ maxWidth: 1180, gap: 36, paddingBottom: 80 }}>
      <div className="page-h"><h1>BlackBox design system</h1><p className="muted">One visual language for the admin dashboard and the driver app. The driver app uses the same tokens with larger type and touch targets.</p></div>

      <Section title="Color" sub="Neutrals carry the interface. Brand blue marks primary actions. Status colors are reserved and always come with an icon or label.">
        <div className="g-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px,1fr))' }}>
          {['--n-900', '--n-700', '--n-500', '--n-300', '--n-150', '--n-50'].map((v) => <Sw key={v} name={v.replace('--n-', 'Slate ')} v={v} />)}
          {['--brand-700', '--brand-500', '--brand-200', '--brand-50'].map((v) => <Sw key={v} name={v.replace('--brand-', 'Brand ')} v={v} />)}
        </div>
        <div className="g-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px,1fr))' }}>
          {[['Good', '--good'], ['Warning', '--warning'], ['Serious', '--serious'], ['Critical', '--critical'], ['Info', '--info'], ['Neutral', '--neutral']].map(([n, v]) => <Sw key={v} name={n} v={v} />)}
        </div>
        <div className="row wrap" style={{ gap: 6 }}>{SERIES.map((c, i) => <span key={c} className="chip" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: c }} />Series {i + 1}</span>)}<span className="subtle" style={{ fontSize: 12 }}>Chart categories, used in this fixed order. Validated for color-blind separation.</span></div>
      </Section>

      <Section title="Typography" sub="Inter for Latin, Cairo for Arabic. Tabular numbers in tables and metrics.">
        <Card>
          <div className="col" style={{ gap: 10 }}>
            {[['Page title', 24, 700], ['Section', 16, 650], ['Body', 13, 450], ['Small / table meta', 12, 450], ['Driver app title', 30, 750], ['Driver app body', 17, 450]].map(([l, s, w]) => (
              <div key={l} className="row" style={{ gap: 16, alignItems: 'baseline' }}><span className="subtle" style={{ width: 160, fontSize: 12 }}>{l} · {s}px</span><span style={{ fontSize: s, fontWeight: w }}>Fleet safety, in real time</span></div>
            ))}
            <div className="row" style={{ gap: 16, alignItems: 'baseline' }} lang="ar" dir="rtl"><span className="subtle" style={{ width: 160, fontSize: 12 }}>عربي · ١٧px</span><span style={{ fontSize: 17, fontFamily: 'var(--font-ar)' }}>ابدأ الرحلة بمسح رمز الشاحنة</span></div>
          </div>
        </Card>
      </Section>

      <Section title="Spacing, radius, elevation" sub="4 px grid. Radius 6 / 8 / 12 / 16; driver app uses 18–28.">
        <div className="row wrap" style={{ gap: 16, alignItems: 'flex-end' }}>
          {[4, 8, 12, 16, 24, 32, 40].map((s) => <div key={s} className="col" style={{ alignItems: 'center', gap: 4 }}><div style={{ width: s, height: s, background: 'var(--brand-200)', borderRadius: 2 }} /><span className="subtle" style={{ fontSize: 11 }}>{s}</span></div>)}
          <span style={{ width: 24 }} />
          {[['sm', 6], ['md', 8], ['lg', 12], ['xl', 16]].map(([n, r]) => <div key={n} style={{ width: 56, height: 56, borderRadius: r, border: '2px solid var(--n-300)', display: 'grid', placeItems: 'center', fontSize: 11 }}>{n}</div>)}
          {['--sh-1', '--sh-2', '--sh-3'].map((s) => <div key={s} style={{ width: 80, height: 56, borderRadius: 10, background: '#fff', boxShadow: `var(${s})`, display: 'grid', placeItems: 'center', fontSize: 11 }}>{s}</div>)}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="row wrap">
          <Button variant="primary" icon={Plus}>Primary</Button><Button>Secondary</Button><Button variant="ghost">Ghost</Button>
          <Button variant="danger" icon={Trash}>Destructive</Button><Button variant="danger-soft">Destructive soft</Button><Button variant="primary" disabled>Disabled</Button>
          <Button size="sm" icon={DownloadSimple}>Small</Button><Button size="lg" variant="primary">Large</Button><Button icon={MagnifyingGlass} aria-label="Icon only" />
        </div>
      </Section>

      <Section title="Inputs, dropdowns, toggles">
        <Card>
          <div className="g-3">
            <Field label="Text input" hint="Helper text goes here"><input className="input" placeholder="Plate number" /></Field>
            <Field label="With error" error="Use 3 letters, a space, then 4 digits"><input className="input err" defaultValue="QSN-48" /></Field>
            <Field label="Dropdown"><Select value={sel} onChange={setSel} options={[{ value: 'all', label: 'All vehicles' }, { value: 'a', label: 'Tractor units' }]} /></Field>
            <Field label="Search"><Search value={q} onChange={setQ} placeholder="Search drivers" width="100%" /></Field>
            <Field label="Toggle"><div className="row"><Toggle checked={on} onChange={setOn} label="Example" /> <span>{on ? 'On' : 'Off'}</span></div></Field>
            <Field label="Checkbox"><label className="check"><input type="checkbox" defaultChecked /> Select row</label></Field>
          </div>
        </Card>
      </Section>

      <Section title="Tabs & segmented control">
        <Card pad={false}><div style={{ padding: '0 12px' }}><Tabs value={tab} onChange={setTab} tabs={[{ id: 'a', label: 'Overview' }, { id: 'b', label: 'Trips', count: 12 }, { id: 'c', label: 'Audio' }]} /></div><div className="card-b"><Seg value={seg} onChange={setSeg} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} /></div></Card>
      </Section>

      <Section title="Badges & status indicators" sub="Every status has one label and one tone, shared by both apps.">
        <Card>
          <div className="col" style={{ gap: 12 }}>
            {[['Vehicle', VEHICLE_STATUS], ['Driver', DRIVER_STATUS], ['Identity', IDENTITY], ['License', LICENSE], ['Trip', TRIP_STATUS], ['Incident', INCIDENT_STATUS], ['Severity', SEVERITY]].map(([n, m]) => (
              <div key={n} className="row wrap" style={{ gap: 6 }}><span className="subtle" style={{ width: 80, fontSize: 12 }}>{n}</span>{Object.keys(m).map((k) => <Status key={k} map={m} value={k} />)}</div>
            ))}
            <div className="row wrap" style={{ gap: 6 }}><span className="subtle" style={{ width: 80, fontSize: 12 }}>Hardware</span><Cond /><Cond>Device dependent</Cond><Unsupported /></div>
          </div>
        </Card>
      </Section>

      <Section title="Cards & KPIs">
        <div className="kpis"><KPI label="Total vehicles" value={14} icon={Truck} tone="neutral" sub="1 in maintenance" /><KPI label="Active incidents" value={4} icon={Siren} tone="critical" delta={{ text: '2 critical', tone: 'down' }} /><KPI label="Active trips" value={6} icon={Path} tone="info" sub="43% utilization" /><KPI label="Online devices" value={12} icon={CheckCircle} tone="good" sub="86% of black boxes" /></div>
      </Section>

      <Section title="Feedback: modals, toasts, callouts">
        <div className="row wrap">
          <Button onClick={() => setModal(true)}>Open modal</Button>
          <Button onClick={() => toast('Vehicle added', 'WDR 6142 is ready for trips.')}>Success toast</Button>
          <Button onClick={() => toast('Export started', 'You will get a link when it is ready.', 'info')}>Info toast</Button>
          <Button onClick={() => toast('Could not save', 'Check your connection and try again.', 'critical')}>Error toast</Button>
        </div>
        <div className="col"><Callout tone="info" title="Info.">Neutral explanation.</Callout><Callout tone="warning" title="Warning.">Something needs attention.</Callout><Callout tone="critical" title="Blocked.">This driver cannot start trips.</Callout><Callout tone="good" title="Done.">Identity verified.</Callout></div>
        <Modal open={modal} onClose={() => setModal(false)} icon={Warning} tone="critical" title="Deactivate QR code?" description="Drivers will not be able to start trips with this truck." footer={<><Button onClick={() => setModal(false)}>Cancel</Button><Button variant="danger" onClick={() => setModal(false)}>Deactivate</Button></>} />
      </Section>

      <Section title="Empty, error and loading states">
        <div className="g-3">
          <Card><Empty icon={Tray} title="No trips yet">Trips appear after a driver scans a truck QR code.</Empty></Card>
          <Card><Empty icon={WifiSlash} title="Could not load vehicles" action={<Button size="sm">Try again</Button>}>Check your connection.</Empty></Card>
          <Card><div className="col" style={{ gap: 10 }}><Skeleton h={14} w="60%" /><Skeleton h={10} /><Skeleton h={10} w="80%" /><Skeleton h={34} style={{ marginTop: 8 }} /><div className="row"><span className="spinner" style={{ color: 'var(--brand-500)' }} /> <span className="muted">Loading…</span></div></div></Card>
        </div>
      </Section>

      <Section title="Data table" sub="Sortable headers, row selection with bulk bar, pagination, and stacked rows below 720 px.">
        <Card pad={false}>
          <DataTable selectable pageSize={3} rows={[{ id: 'V-107', plate: 'WDR 6142', type: 'Tractor unit', s: 'available' }, { id: 'V-101', plate: 'QSN 4821', type: 'Tractor unit', s: 'on_trip' }, { id: 'V-110', plate: 'KBL 9047', type: 'Tanker', s: 'maintenance' }, { id: 'V-112', plate: 'GNE 2671', type: 'Flatbed', s: 'inactive' }]}
            bulkActions={() => <Button size="sm">Export</Button>}
            columns={[{ key: 'plate', header: 'Vehicle', sort: (r) => r.plate, render: (r) => <span className="cell-person"><span className="avatar sq"><Truck size={15} /></span><b>{r.plate}</b></span> }, { key: 'type', header: 'Type', sort: (r) => r.type }, { key: 's', header: 'Status', render: (r) => <Status map={VEHICLE_STATUS} value={r.s} /> }, { key: 'm', header: 'Progress', render: () => <div style={{ width: 120 }}><Meter value={62} /></div> }]} />
        </Card>
      </Section>

      <Section title="Charts" sub="One y-axis, thin marks, hover tooltips, legends for two or more series, and a table view on every chart.">
        <div className="g-3">
          <Card title="Bar"><BarChart labels={['Mon', 'Tue', 'Wed', 'Thu', 'Fri']} series={[{ name: 'Trips', data: [12, 15, 9, 17, 14] }]} height={160} /></Card>
          <Card title="Line"><LineChart labels={['W1', 'W2', 'W3', 'W4', 'W5']} series={[{ name: 'Driver', data: [72, 78, 75, 82, 85] }, { name: 'Fleet', data: [79, 80, 80, 81, 83] }]} min={60} max={100} height={160} /></Card>
          <Card title="Donut"><Donut size={110} data={[{ label: 'Online', value: 12, color: 'var(--good)' }, { label: 'Offline', value: 2, color: 'var(--critical)' }]} /></Card>
        </div>
      </Section>

      <Section title="Navigation" sub="Admin: grouped sidebar + top bar. Driver: four-tab bottom bar.">
        <div className="g-2">
          <div style={{ background: 'var(--n-900)', borderRadius: 12, padding: 10, color: 'var(--n-300)' }}>
            <div className="sb-group" style={{ paddingTop: 4 }}>Overview</div>
            <a className="sb-link active"><SquaresFour size={18} weight="fill" /> Dashboard</a>
            <a className="sb-link"><Path size={18} /> Trips & Routes <span className="sb-count muted">6</span></a>
            <a className="sb-link"><Siren size={18} /> Incidents <span className="sb-count">4</span></a>
          </div>
          <div className="dapp" style={{ height: 'auto', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div style={{ padding: 16, background: 'var(--d-bg)' }} className="col">
              <button className="dbtn primary xl"><QrCode size={28} weight="bold" /> Start trip</button>
              <button className="dbtn danger">End trip</button>
              <button className="dbtn secondary">Scan again</button>
            </div>
            <nav className="dnav" style={{ paddingBottom: 8 }}>
              {[[House, 'Home', true], [ListBullets, 'My trips'], [Bell, 'Alerts'], [User, 'Profile']].map(([I, l, a]) => <button key={l} aria-current={a ? 'page' : undefined}><I size={26} weight={a ? 'fill' : 'regular'} />{l}</button>)}
            </nav>
          </div>
        </div>
      </Section>
      <Section title="Avatars"><div className="row"><Avatar name="Karim Adel" /><Avatar name="Rania Mostafa" /><Avatar name="Nour Fahmy" size="lg" /><span className="avatar sq"><Truck size={15} /></span></div></Section>
    </div>
  )
}
