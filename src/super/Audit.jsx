import { useMemo, useState } from 'react'
import { FunnelSimple, X, DownloadSimple } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { ADMINS } from '../data/seed.js'
import { PageHeader, Card, DataTable, Search, Select, Button, Empty, useToast } from '../ds/index.jsx'
import { AUDIT_LABEL, fmtDateTime } from '../data/format.js'
import { AdminName } from '../admin/shared.jsx'

const AREAS = {
  config: ['Black box', 'Black box QR', 'Vehicle', 'User', 'Settings', 'Road'],
  tracking: ['Audio recording', 'Live audio', 'Trip', 'Driver', 'Speed rule'],
}

export default function Audit({ operator = false }) {
  const { db } = useFleet()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [who, setWho] = useState('all')
  const [area, setArea] = useState('all')
  const rows = useMemo(() => db.audit.filter((a) => (!operator || AREAS.tracking.includes(a.kind) || a.action.startsWith('speed_')) &&
    (who === 'all' || a.who === who) && (area === 'all' || AREAS[area].includes(a.kind)) &&
    `${a.target} ${a.reason} ${AUDIT_LABEL[a.action] || a.action}`.toLowerCase().includes(q.toLowerCase())), [db.audit, who, area, q, operator])
  const filtered = q || who !== 'all' || area !== 'all'
  return (
    <>
      <PageHeader title={operator ? "Activity logs" : "Audit log"} sub={operator ? "Who did what, and when: speed limits, recordings listened to, trips and drivers. Entries cannot be edited or deleted." : "Every sensitive action in both consoles: who did it, when and why. Entries cannot be edited or deleted."}
        actions={<Button icon={DownloadSimple} onClick={() => toast('Export started', (operator ? 'operator-log.csv' : 'audit-log.csv') + ' will download when ready.', 'info')}>Export</Button>} />
      <Card pad={false}>
        <DataTable rows={rows} pageSize={15} initialSort={{ key: 'at', dir: 'desc' }} rowKey={(a) => a.id + a.at}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Search target, action or reason" width={280} />
              <FunnelSimple size={16} className="subtle" />
              <Select value={who} onChange={setWho} label="User" width={190} options={[{ value: 'all', label: 'All users' }, ...ADMINS.map((a) => ({ value: a.id, label: a.name }))]} />
              {!operator && <Select value={area} onChange={setArea} label="Area" width={170} options={[{ value: 'all', label: 'All areas' }, { value: 'config', label: 'Configuration' }, { value: 'tracking', label: 'Tracking and audio' }]} />}
              {filtered && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setWho('all'); setArea('all') }}>Clear</Button>}
              <span className="grow" /><span className="subtle tnum">{rows.length} entries</span>
            </div>
          }
          columns={[
            { key: 'at', header: 'When', sort: (a) => a.at, render: (a) => <span className="tnum">{fmtDateTime(a.at)}</span> },
            { key: 'who', header: 'User', sort: (a) => a.who, render: (a) => <AdminName id={a.who} /> },
            { key: 'action', header: 'Action', sort: (a) => a.action, render: (a) => <b style={{ fontWeight: 600 }}>{AUDIT_LABEL[a.action] || a.action}</b> },
            { key: 'target', header: 'Target', render: (a) => <div className="cell-stack"><span className="mono">{a.target}</span><span className="cell-sub">{a.kind}</span></div> },
            { key: 'reason', header: 'Reason or detail', render: (a) => a.reason ? <span className="muted" style={{ whiteSpace: 'normal' }}>{a.reason}</span> : <span className="subtle">—</span> },
            { key: 'ip', header: 'IP address', render: (a) => <span className="mono subtle" style={{ fontSize: 12 }}>{a.ip}</span> },
          ]}
          empty={<Empty title="No entries match" />} />
      </Card>
    </>
  )
}
