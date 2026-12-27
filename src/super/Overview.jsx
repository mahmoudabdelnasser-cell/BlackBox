import { Link, useNavigate } from 'react-router-dom'
import { Truck, Cpu, UsersThree, Faders, Warning, ArrowRight, ClipboardText, WifiSlash, Package } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { PageHeader, Card, KPI, Badge, Empty } from '../ds/index.jsx'
import { AUDIT_LABEL, ago } from '../data/format.js'
import { AdminName } from '../admin/shared.jsx'

const CONFIG_KINDS = ['Black box', 'Black box QR', 'Vehicle', 'User', 'Settings']

// Config home: what needs setting up. No tracking data here: that lives in the operator dashboard.
export default function Overview() {
  const { db } = useFleet()
  const nav = useNavigate()
  const noBox = db.vehicles.filter((v) => !v.deviceId)
  const pending = db.devices.filter((d) => d.configState.status === 'pending')
  const offline = db.devices.filter((d) => d.status === 'installed' && !d.online)
  const faulty = db.devices.filter((d) => d.status === 'faulty')
  const stock = db.devices.filter((d) => d.status === 'in_stock')
  const expiring = db.vehicles.filter((v) => v.registrationExpiry - Date.now() < 60 * 86400000)
  const invited = db.users.filter((u) => u.status === 'invited')
  const noMfa = db.users.filter((u) => u.status === 'active' && !u.mfa)

  const todo = [
    ...noBox.map((v) => ({ key: `nb-${v.id}`, tone: 'serious', icon: Truck, title: `${v.plate} has no black box`, sub: 'Drivers cannot start trips with it.', to: `/config/vehicles/${v.id}`, cta: 'Install box' })),
    ...pending.map((d) => ({ key: `pc-${d.id}`, tone: 'warning', icon: Faders, title: `${d.serial}: configuration v${d.configState.version} not confirmed`, sub: d.online ? 'Sent, waiting for the box.' : 'The box is offline. It applies the settings when it reconnects.', to: `/config/devices/${d.id}?tab=config`, cta: 'Open' })),
    ...faulty.map((d) => ({ key: `f-${d.id}`, tone: 'critical', icon: Cpu, title: `${d.serial} is marked faulty`, sub: 'Send it for repair or retire it.', to: `/config/devices/${d.id}`, cta: 'Open' })),
    ...expiring.map((v) => ({ key: `re-${v.id}`, tone: 'warning', icon: Warning, title: `${v.plate} registration expires ${ago(v.registrationExpiry)}`, sub: 'Update the record after renewal.', to: `/config/vehicles/${v.id}`, cta: 'Update' })),
    ...noMfa.map((u) => ({ key: `m-${u.id}`, tone: 'warning', icon: UsersThree, title: `${u.name} has two-step sign-in off`, sub: 'Ask them to turn it on.', to: '/config/users', cta: 'Users' })),
  ]
  const recent = db.audit.filter((a) => CONFIG_KINDS.includes(a.kind)).slice(0, 7)

  return (
    <>
      <PageHeader title="System overview" sub="Setup of trucks, black boxes, users and settings. Tracking happens in the operator dashboard." />
      <div className="kpis">
        <KPI label="Trucks registered" value={db.vehicles.length} icon={Truck} tone="info" sub={`${noBox.length} without a black box`} onClick={() => nav('/config/vehicles')} />
        <KPI label="Black boxes" value={db.devices.length} icon={Cpu} tone="info" sub={`${db.devices.filter((d) => d.status === 'installed').length} installed · ${stock.length} in stock`} onClick={() => nav('/config/devices')} />
        <KPI label="Config waiting" value={pending.length} icon={Faders} tone="warning" sub="Sent, not confirmed by the box" onClick={() => nav('/config/devices')} />
        <KPI label="Console users" value={db.users.filter((u) => u.status !== 'disabled').length} icon={UsersThree} tone="info" sub={`${invited.length} invitation pending`} onClick={() => nav('/config/users')} />
      </div>
      <div className="g-side">
        <Card title="Needs setup" sub={todo.length > 6 ? `First 6 of ${todo.length} items` : `${todo.length} items`} pad={false}>
          {todo.length === 0 ? <Empty title="Everything is set up" /> : todo.slice(0, 6).map((t) => (
            <Link key={t.key} to={t.to} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className={`ic-box tone-${t.tone}`}><t.icon size={16} /></span>
              <span className="cell-stack grow"><span className="cell-main">{t.title}</span><span className="cell-sub">{t.sub}</span></span>
              <span className="row subtle" style={{ gap: 4, fontSize: 12.5 }}>{t.cta} <ArrowRight size={13} /></span>
            </Link>
          ))}
        </Card>
        <div className="col" style={{ gap: 16 }}>
          <Card title="Black box fleet" icon={Cpu}>
            {[[Cpu, 'Installed and online', db.devices.filter((d) => d.status === 'installed' && d.online).length, 'good'],
              [WifiSlash, 'Installed, offline', offline.length, 'warning'],
              [Package, 'In stock', stock.length, 'neutral'],
              [Warning, 'Faulty', faulty.length, 'critical']].map(([I, l, n, tone]) => (
              <div key={l} className="row between" style={{ padding: '7px 0' }}>
                <span className="row" style={{ gap: 8 }}><I size={16} className="subtle" /> {l}</span><Badge tone={tone}>{n}</Badge>
              </div>
            ))}
          </Card>
          <Card title="Recent configuration changes" icon={ClipboardText} actions={<Link to="/config/audit" style={{ fontSize: 12.5 }}>Audit log</Link>} pad={false}>
            {recent.length === 0 ? <Empty title="No changes yet" /> : recent.map((a) => (
              <div key={a.id + a.at} className="list-row">
                <span className="cell-stack grow"><span className="cell-main">{AUDIT_LABEL[a.action] || a.action} <span className="mono subtle">{a.target}</span></span><span className="cell-sub"><AdminName id={a.who} /> · {ago(a.at)}</span></span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  )
}
