import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CaretLeft, Cpu, Info, Gear, QrCode, ClockCounterClockwise, Truck, ArrowsLeftRight, SignOut, ShieldWarning, ArrowClockwise, Package, Wrench } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { Card, Tabs, Badge, Status, Button, KV, Empty, Callout, Unsupported, Modal, Field, useToast } from '../../ds/index.jsx'
import { QrArt } from '../../ds/QrArt.jsx'
import { DEVICE_STATUS, CONFIG_STATE, VEHICLE_STATUS, DEVICE_EVENT, ago, fmtDate, fmtDateTime } from '../../data/format.js'
import { CapList, AdminName } from '../shared.jsx'
import { Connection, AssignModal, RemoveModal, QrPanel, ConfigForm } from '../devices.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info }, { id: 'config', label: 'Configuration', icon: Gear },
  { id: 'qr', label: 'Trip QR code', icon: QrCode }, { id: 'history', label: 'Assignment history', icon: ClockCounterClockwise },
]

export default function DeviceProfile() {
  const { id } = useParams()
  const { db } = useFleet()
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') || 'overview'
  const [modal, setModal] = useState(null)
  const d = db.devices.find((x) => x.id === id)
  if (!d) return <Empty icon={Cpu} title="Black box not found" action={<Link to="/config/devices">Back to black boxes</Link>} />
  const v = db.vehicles.find((x) => x.id === d.vehicleId)
  const installed = d.status === 'installed'

  return (
    <>
      <div className="crumbs"><Link to="/config/devices"><CaretLeft size={12} /> Black boxes</Link> / <span className="mono">{d.serial}</span></div>
      <Card pad={false}>
        <div className="profile-h">
          <div className="ph-icon"><Cpu size={28} weight="duotone" /></div>
          <div className="grow col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1 className="mono">{d.serial}</h1><Status map={DEVICE_STATUS} value={d.status} />{installed && (d.online ? <Badge tone="good">Online</Badge> : <Badge tone="critical">Offline</Badge>)}</div>
            <span className="muted">{d.label} · firmware {d.firmware} · {v ? <>installed in <Link to={`/config/vehicles/${v.id}`}>{v.plate}</Link></> : 'not installed in a truck'}</span>
          </div>
          <div className="row wrap">
            {installed ? <>
              <Button icon={ArrowsLeftRight} onClick={() => setModal('assign')}>Move to another truck</Button>
              <Button variant="danger-soft" icon={SignOut} onClick={() => setModal('remove')}>Remove from truck</Button>
            </> : d.status === 'in_stock' ? <Button variant="primary" icon={Truck} onClick={() => setModal('assign')}>Install in a truck</Button>
              : <Button icon={Package} onClick={() => setModal('stock')}>Return to stock</Button>}
          </div>
        </div>
        <div className="profile-stats">
          <div><span className="ps-l">Truck</span><span className="ps-v">{v ? <Link to={`/config/vehicles/${v.id}`}>{v.plate}</Link> : 'None'}</span></div>
          <div><span className="ps-l">Connection</span><span className="ps-v"><Connection d={d} /></span></div>
          <div><span className="ps-l">Trip QR code</span><span className="ps-v">{d.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated</Badge>}</span></div>
          <div><span className="ps-l">Configuration</span><span className="ps-v"><Status map={CONFIG_STATE} value={d.configState.status} /></span></div>
          <div><span className="ps-l">Last signal</span><span className="ps-v">{ago(d.lastComm)}</span></div>
        </div>
        <div style={{ padding: '0 12px' }}><Tabs value={tab} onChange={(t) => setSp({ tab: t })} tabs={TABS.map((t) => ({ ...t, count: t.id === 'history' ? d.history.length : undefined }))} /></div>
      </Card>

      {tab === 'overview' && <Overview d={d} v={v} onAssign={() => setModal('assign')} />}
      {tab === 'config' && <ConfigForm device={d} />}
      {tab === 'qr' && (
        <div className="g-side">
          <Card title="Trip QR code" icon={QrCode}><QrPanel device={d} /></Card>
          <Card title="How drivers use it" icon={Info}>
            <ol className="muted" style={{ margin: 0, paddingInlineStart: 18, fontSize: 13, display: 'grid', gap: 8 }}>
              <li>The QR label is stuck on the black box, visible from the driver’s seat.</li>
              <li>The driver scans it in the app. The app finds the box, then the truck the box is installed in.</li>
              <li>The app checks the box is online, the truck is free and the phone is next to the box.</li>
              <li>If the box moves to another truck, the same code now starts trips with that truck.</li>
            </ol>
          </Card>
        </div>
      )}
      {tab === 'history' && <History d={d} />}

      <AssignModal open={modal === 'assign'} onClose={() => setModal(null)} device={d} />
      {installed && <RemoveModal open={modal === 'remove'} onClose={() => setModal(null)} device={d} />}
      <StockModal open={modal === 'stock'} onClose={() => setModal(null)} d={d} />
    </>
  )
}

function Overview({ d, v, onAssign }) {
  const toast = useToast()
  return (
    <div className="g-side">
      <div className="col" style={{ gap: 16 }}>
        {d.tamper && <Callout tone="critical" icon={ShieldWarning} title="Tampering alert.">{d.tamper}. Inspect the unit before the next trip.</Callout>}
        {d.status === 'faulty' && <Callout tone="critical" icon={Wrench} title="Faulty.">{d.history.find((h) => h.action === 'marked_faulty')?.note}. This box cannot be installed until it is repaired and returned to stock.</Callout>}
        <Card title="Device" icon={Cpu} actions={d.status === 'installed' && <Button size="sm" icon={ArrowClockwise} onClick={() => toast('Ping sent', `${d.serial} will respond within 30 seconds if reachable.`, 'info')}>Ping device</Button>}>
          <div className="g-2" style={{ gap: 24 }}>
            <KV items={[['Serial number', <span className="mono">{d.serial}</span>], ['Model', d.label], ['Firmware', <span>{d.firmware} <Badge tone="good">Latest for model</Badge></span>], ['Status', <Status map={DEVICE_STATUS} value={d.status} />], ['Installed', d.installedAt ? fmtDate(d.installedAt) : '—'], ['Installed by', d.installedBy || '—']]} />
            <KV items={[['SIM operator', d.sim.carrier], ['SIM ICCID', <span className="mono">{d.sim.iccid}</span>], ['Data this month', `${d.sim.dataMb} MB`], ['Configuration', <span><Status map={CONFIG_STATE} value={d.configState.status} /> <span className="subtle">v{d.configState.version}</span></span>], ['Changed by', d.configState.by ? <AdminName id={d.configState.by} /> : '—']]} />
          </div>
        </Card>
        <Card title="Health" icon={ArrowClockwise}>
          {d.status !== 'installed' ? <span className="subtle">Health is reported once the box is installed and powered.</span> : (
            <div className="g-2" style={{ gap: 24 }}>
              <KV items={[['Connection', <Connection d={d} />], ['Mobile signal', d.signal], ['GPS', d.gpsFix ? 'Fix acquired' : 'No fix']]} />
              <KV items={[['Power source', d.power === 'main' ? 'Vehicle power' : d.power === 'backup' ? <Badge tone="warning">Backup battery</Badge> : 'Unknown'], ['Main voltage', d.mainVoltage ? `${d.mainVoltage} V` : '—'], ['Backup battery', d.backupBattery != null ? `${d.backupBattery}%` : <Unsupported text="No backup battery" />], ['Tamper sensor', d.tamper ? <Badge tone="critical">Triggered</Badge> : <Badge tone="good">Sealed</Badge>]]} />
            </div>
          )}
        </Card>
        <Card title="Capabilities" sub="Fixed by the hardware model"><CapList d={d} /></Card>
      </div>
      <div className="col" style={{ gap: 16 }}>
        <Card title="Installed in" icon={Truck}>
          {v ? (
            <div className="col" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 10 }}><span className="avatar sq" style={{ width: 40, height: 40 }}><Truck size={20} /></span><div className="cell-stack"><Link to={`/config/vehicles/${v.id}`} style={{ fontWeight: 650, fontSize: 15 }}>{v.plate}</Link><span className="cell-sub">{v.make} {v.model} · {v.type}</span></div></div>
              <KV compact items={[['Truck status', <Status map={VEHICLE_STATUS} value={v.status} />], ['Since', fmtDate(d.installedAt)]]} />
            </div>
          ) : <Empty icon={Truck} title="Not installed" action={d.status === 'in_stock' && <Button size="sm" variant="primary" onClick={onAssign}>Install in a truck</Button>}>{d.status === 'in_stock' ? 'This box is in stock and ready to install.' : 'Return it to stock before installing.'}</Empty>}
        </Card>
        <Card title="Trip QR code" icon={QrCode} actions={<Link to="?tab=qr">Manage</Link>}>
          <div className="row" style={{ gap: 14 }}>
            <QrArt code={d.qr.code} size={72} />
            <div className="col" style={{ gap: 4 }}>
              <span className="mono" style={{ fontSize: 12 }}>{d.qr.code}</span>
              {d.qr.status === 'active' ? <Badge tone="good">Active</Badge> : <Badge tone="critical">Deactivated</Badge>}
              <span className="subtle" style={{ fontSize: 12 }}>Issued {fmtDate(d.qr.issued)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

function History({ d }) {
  const { db } = useFleet()
  const V = Object.fromEntries(db.vehicles.map((v) => [v.id, v]))
  if (!d.history.length) return <Card><Empty icon={ClockCounterClockwise} title="No history yet" /></Card>
  return (
    <Card pad={false} title="Assignment and configuration history" sub="Newest first">
      {[...d.history].sort((a, b) => b.at - a.at).map((h, i) => (
        <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
          <span className={`ic-box tone-${h.action === 'installed' ? 'good' : h.action === 'removed' || h.action === 'marked_faulty' || h.action === 'qr_deactivated' ? 'critical' : 'info'}`}>
            {h.action === 'installed' || h.action === 'removed' ? <Truck size={16} /> : h.action.startsWith('qr') ? <QrCode size={16} /> : h.action.startsWith('config') ? <Gear size={16} /> : <Package size={16} />}
          </span>
          <div className="cell-stack grow">
            <b style={{ fontWeight: 600 }}>{DEVICE_EVENT[h.action] || h.action} {h.vehicleId && (V[h.vehicleId] ? <Link to={`/config/vehicles/${h.vehicleId}`}>{V[h.vehicleId].plate}</Link> : h.vehicleId)}</b>
            {h.note && <span className="cell-sub">{h.note}</span>}
            <span className="cell-sub">{h.by ? <AdminName id={h.by} /> : 'Reported by the device'}</span>
          </div>
          <span className="subtle tnum" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{fmtDateTime(h.at)}</span>
        </div>
      ))}
    </Card>
  )
}

function StockModal({ open, onClose, d }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [note, setNote] = useState('')
  return (
    <Modal open={open} onClose={onClose} icon={Package} title={`Return ${d.serial} to stock?`} description="Only do this after the box was repaired and tested."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={note.trim().length < 3} onClick={() => { actions.setDeviceStatus(d.id, 'in_stock', note.trim()); toast(`${d.serial} is back in stock`, 'It can be installed in a truck now.'); onClose(); setNote('') }}>Return to stock</Button></>}>
      <Field label="Repair note" required><input className="input" data-autofocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Antenna replaced, tested OK" /></Field>
    </Modal>
  )
}
