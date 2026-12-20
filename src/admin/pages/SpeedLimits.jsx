import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Speedometer, CircleNotch, Truck, Prohibit, X, FunnelSimple, PencilSimple, Path } from '@phosphor-icons/react'
import { limitSetting } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Empty, KPI, Callout } from '../../ds/index.jsx'
import { fmtDateTime } from '../../data/format.js'
import { useLiveVehicles, VehicleCell, AdminName } from '../shared.jsx'
import { SpeedLimitBadge, SpeedLimitModal, limitBlocker } from '../speedLimit.jsx'

// One row per truck. The operator forces a maximum speed and changes it at any time.
export default function SpeedLimits() {
  const vehicles = useLiveVehicles()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')
  const [editId, setEditId] = useState(null)
  const editing = vehicles.find((v) => v.id === editId)

  const state = (v) => limitBlocker(v) ? 'unsupported' : v.speedLimit?.status === 'pending' ? 'pending' : !limitSetting(v) ? 'none' : limitSetting(v).mode === 'road' ? 'road' : 'limited'
  const count = (k) => vehicles.filter((v) => state(v) === k).length
  const rows = useMemo(() => vehicles.filter((v) => (show === 'all' || state(v) === show) && `${v.plate} ${v.make} ${v.model}`.toLowerCase().includes(q.toLowerCase())), [vehicles, show, q]) // eslint-disable-line

  const cols = [
    { key: 'plate', header: 'Vehicle', sort: (v) => v.plate, render: (v) => <VehicleCell v={v} /> },
    { key: 'limit', header: 'Speed limit', sort: (v) => !limitSetting(v) ? 999 : limitSetting(v).mode === 'road' ? 0 : limitSetting(v).kmh, render: (v) => limitBlocker(v) ? <span className="subtle">{v.device ? 'Not supported' : 'No black box'}</span> : <SpeedLimitBadge v={v} /> },
    { key: 'speed', header: 'Current speed', num: true, sort: (v) => v.live.speed ?? -1, render: (v) => v.live.speed == null ? <span className="subtle">Offline</span> : v.live.motion === 'moving' ? <span className="tnum">{v.live.speed} km/h</span> : <span className="subtle">{v.live.motion === 'idle' ? 'Idle' : 'Parked'}</span> },
    { key: 'by', header: 'Set by', render: (v) => v.speedLimit?.by ? <AdminName id={v.speedLimit.by} /> : <span className="subtle">—</span> },
    { key: 'at', header: 'Changed', sort: (v) => -(v.speedLimit?.at || 0), render: (v) => v.speedLimit ? <span className="muted tnum">{fmtDateTime(v.speedLimit.at)}</span> : <span className="subtle">—</span> },
    { key: 'act', header: '', render: (v) => !limitBlocker(v) && v.status !== 'inactive' && <Button size="sm" icon={PencilSimple} onClick={(e) => { e.stopPropagation(); setEditId(v.id) }}>{limitSetting(v) || v.speedLimit?.status === 'pending' ? 'Change' : 'Set limit'}</Button> },
  ]

  return (
    <>
      <PageHeader title="Speed Limits" sub="Force a maximum speed on any truck, or make it follow each road’s speed limit, and change it at any time. The black box caps the engine, so the truck slows gradually and never brakes by itself." />
      <div className="kpis">
        <KPI label="Fixed limit" value={count('limited')} icon={Speedometer} tone="serious" sub="Held to a set speed" onClick={() => setShow('limited')} />
        <KPI label="Road speed" value={count('road')} icon={Path} tone="serious" sub="Follow each road’s limit" onClick={() => setShow('road')} />
        <KPI label="Waiting for the box" value={count('pending')} icon={CircleNotch} tone="info" sub="Change sent, not yet applied" onClick={() => setShow('pending')} />
        <KPI label="No limit" value={count('none')} icon={Truck} tone="neutral" sub="Can be limited" onClick={() => setShow('none')} />
        <KPI label="Cannot be limited" value={count('unsupported')} icon={Prohibit} tone="warning" sub="No box, or BX-300 Lite" onClick={() => setShow('unsupported')} />
      </div>
      {count('unsupported') > 0 && show === 'unsupported' && <div style={{ marginBottom: 16 }}><Callout tone="info" title="Why some trucks cannot be limited.">Speed limiting needs a black box connected to the engine (BX-500 or BX-700). Ask the Config team to install or upgrade the box.</Callout></div>}
      <Card pad={false}>
        <DataTable rows={rows} columns={cols} onRowClick={(v) => nav(`/admin/vehicles/${v.id}?tab=speed`)} pageSize={10} initialSort={{ key: 'plate', dir: 'asc' }}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search plate or model" width={260} />
              <FunnelSimple size={16} className="subtle" />
              <Select value={show} onChange={setShow} label="Limit state" width={190} options={[{ value: 'all', label: 'All trucks' }, { value: 'limited', label: 'Fixed limit' }, { value: 'road', label: 'Road speed' }, { value: 'pending', label: 'Waiting for the box' }, { value: 'none', label: 'No limit' }, { value: 'unsupported', label: 'Cannot be limited' }]} />
              {(q || show !== 'all') && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setShow('all') }}>Clear</Button>}
              <span className="grow" />
              <span className="subtle tnum">{rows.length} trucks</span>
            </div>
          }
          empty={<Empty icon={Speedometer} title="No trucks match these filters" action={<Button onClick={() => { setQ(''); setShow('all') }}>Clear filters</Button>} />} />
      </Card>
      {editing && <SpeedLimitModal key={editing.id} v={editing} open onClose={() => setEditId(null)} />}
    </>
  )
}
