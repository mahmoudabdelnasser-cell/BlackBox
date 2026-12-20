import { useMemo, useState } from 'react'
import { Waveform, X, ClockCounterClockwise, CloudArrowDown, Lock, Info } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Status, Tabs, Empty, Callout, Badge, KV, Modal, Field, useToast, Drawer } from '../../ds/index.jsx'
import { REC_STATUS, AUDIT_LABEL, ago, fmtDateTime, fmtSec } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, TripLink, AudioPlayer, AdminName, PERIODS } from '../shared.jsx'
import { DEVICE_MODELS } from '../../data/seed.js'

export default function Audio() {
  const { db, actions } = useFleet()
  const { V, D } = useLookups()
  const toast = useToast()
  const [view, setView] = useState('archive')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [period, setPeriod] = useState('30')
  const [open, setOpen] = useState(null)
  const [req, setReq] = useState(null)
  const [reason, setReason] = useState('')

  const rows = useMemo(() => db.recordings.filter((r) => (status === 'all' || r.status === status) && (kind === 'all' || r.kind === kind) && r.at > Date.now() - +period * 86400000 &&
    `${r.id} ${V[r.vehicleId]?.plate} ${D[r.driverId]?.name} ${r.trigger} ${r.tripId}`.toLowerCase().includes(q.toLowerCase())), [db.recordings, status, kind, period, q, V, D])
  const audioAudit = db.audit.filter((a) => a.kind === 'Audio recording')
  const rec = db.recordings.find((r) => r.id === open)

  return (
    <>
      <PageHeader title="Audio recordings" sub="Cabin audio captured by the black box. Recording modes depend on the installed device model."
        actions={<Badge tone="warning" icon={Lock}>Restricted · every access is logged</Badge>} />
      <div className="g-3">
        {Object.entries(DEVICE_MODELS).map(([k, m]) => {
          const n = db.vehicles.filter((v) => v.device?.model === k).length
          return (
            <Card key={k} title={m.label} sub={`${n} vehicles`}>
              <KV compact items={[['Recording mode', m.audio === 'continuous' ? 'Continuous + event-tagged' : 'Event-triggered only'], ['Remote request', m.remoteAudio ? <Badge tone="good">Supported</Badge> : <Badge tone="neutral">Not supported</Badge>], ['Retention', '90 days, then deleted']]} />
            </Card>
          )
        })}
      </div>
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}><Tabs value={view} onChange={setView} tabs={[{ id: 'archive', label: 'Recording archive', icon: Waveform, count: db.recordings.length }, { id: 'audit', label: 'Access audit trail', icon: ClockCounterClockwise, count: audioAudit.length }]} /></div>
        {view === 'archive' ? (
          <DataTable rows={rows} onRowClick={(r) => setOpen(r.id)} pageSize={12} initialSort={{ key: 'at', dir: 'desc' }}
            toolbar={
              <div className="table-toolbar">
                <Search value={q} onChange={setQ} placeholder="Recording, plate, driver, trip" width={260} />
                <Select value={period} onChange={setPeriod} options={PERIODS} label="Period" width={150} />
                <Select value={kind} onChange={setKind} label="Recording type" width={160} options={[{ value: 'all', label: 'All types' }, { value: 'event', label: 'Event-triggered' }, { value: 'continuous', label: 'Continuous segment' }]} />
                <Select value={status} onChange={setStatus} label="Status" width={180} options={[{ value: 'all', label: 'Any status' }, ...Object.entries(REC_STATUS).map(([k, s]) => ({ value: k, label: s.label }))]} />
                {(q || status !== 'all' || kind !== 'all') && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setStatus('all'); setKind('all') }}>Clear</Button>}
              </div>
            }
            columns={[
              { key: 'id', header: 'Recording', render: (r) => <span className="mono" style={{ fontWeight: 600 }}>{r.id}</span> },
              { key: 'v', header: 'Vehicle', sort: (r) => V[r.vehicleId]?.plate, render: (r) => <VehicleCell v={V[r.vehicleId]} sub={V[r.vehicleId]?.device?.label} /> },
              { key: 'd', header: 'Driver', render: (r) => <DriverCell d={D[r.driverId]} /> },
              { key: 'trip', header: 'Trip', render: (r) => <TripLink id={r.tripId} /> },
              { key: 'at', header: 'Date & time', sort: (r) => r.at, render: (r) => <span className="tnum">{fmtDateTime(r.at)}</span> },
              { key: 'dur', header: 'Duration', num: true, sort: (r) => r.durationS, render: (r) => fmtSec(r.durationS) },
              { key: 'trigger', header: 'Type / trigger', render: (r) => <div className="cell-stack"><span>{r.trigger}</span><span className="cell-sub">{r.kind === 'event' ? 'Event-triggered' : 'Continuous'}</span></div> },
              { key: 'status', header: 'Status', sort: (r) => r.status, render: (r) => <Status map={REC_STATUS} value={r.status} /> },
            ]}
            empty={<Empty icon={Waveform} title="No recordings match">Recordings older than 90 days are deleted automatically.</Empty>}
          />
        ) : (
          <DataTable rows={audioAudit} initialSort={{ key: 'at', dir: 'desc' }} columns={[
            { key: 'at', header: 'When', sort: (a) => a.at, render: (a) => <span className="tnum">{fmtDateTime(a.at)}</span> },
            { key: 'who', header: 'Administrator', render: (a) => <AdminName id={a.who} /> },
            { key: 'action', header: 'Action', render: (a) => <b style={{ fontWeight: 600 }}>{AUDIT_LABEL[a.action]}</b> },
            { key: 'target', header: 'Recording', render: (a) => <span className="mono">{a.target}</span> },
            { key: 'reason', header: 'Reason given', render: (a) => a.reason ? <span style={{ whiteSpace: 'normal' }}>{a.reason}</span> : <span className="subtle">Not required</span> },
            { key: 'ip', header: 'IP', render: (a) => <span className="mono subtle">{a.ip}</span> },
          ]} empty={<Empty icon={ClockCounterClockwise} title="No access recorded yet" />} />
        )}
      </Card>

      <Drawer open={!!rec} onClose={() => setOpen(null)} title={rec?.id}>
        {rec && (
          <>
            <div className="card-h"><div className="col" style={{ gap: 2 }}><h3 className="mono">{rec.id}</h3><span className="sub">{rec.trigger} · {fmtDateTime(rec.at)}</span></div><Button size="sm" variant="ghost" icon={X} onClick={() => setOpen(null)} aria-label="Close" /></div>
            <div className="col" style={{ padding: 16, gap: 16, overflowY: 'auto' }}>
              <Status map={REC_STATUS} value={rec.status} />
              {rec.status === 'available' && <AudioPlayer rec={rec} />}
              {rec.status === 'pending_upload' && <Callout tone="warning">The recording is stored on the black box. It uploads when the device reconnects.</Callout>}
              {rec.status === 'processing' && <Callout tone="info">Upload finished. The file is being processed and will be ready in a few minutes.</Callout>}
              {rec.status === 'requested' && <Callout tone="info">Requested from the device. It will upload when the truck has a signal.</Callout>}
              {rec.status === 'expired' && <Callout tone="neutral">Deleted after the 90-day retention period.</Callout>}
              {rec.status === 'failed' && (
                <Callout tone="critical" action={V[rec.vehicleId].device?.remoteAudio ? <Button size="sm" icon={CloudArrowDown} onClick={() => setReq(rec)}>Request again</Button> : null}>
                  Upload from the device failed. {V[rec.vehicleId].device?.remoteAudio ? 'You can request it again.' : 'This device model does not support remote requests.'}
                </Callout>
              )}
              <KV items={[['Vehicle', <VehicleCell v={V[rec.vehicleId]} />], ['Driver', <DriverCell d={D[rec.driverId]} />], ['Trip', <TripLink id={rec.tripId} />], ['Duration', fmtSec(rec.durationS)], ['Type', rec.kind === 'event' ? 'Event-triggered' : 'Continuous segment'], ['File size', `${rec.sizeMb} MB`], ['Deleted on', fmtDateTime(rec.at + rec.retentionDays * 86400000)]]} />
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Access history</div>
                {db.audit.filter((a) => a.target === rec.id).length === 0 ? <span className="subtle">Nobody has accessed this recording.</span> :
                  db.audit.filter((a) => a.target === rec.id).map((a) => <div key={a.id} className="row between" style={{ padding: '6px 0', fontSize: 12.5 }}><span><AdminName id={a.who} /></span><span className="subtle">{AUDIT_LABEL[a.action]} · {ago(a.at)}</span></div>)}
              </div>
            </div>
          </>
        )}
      </Drawer>
      <Modal open={!!req} onClose={() => setReq(null)} icon={CloudArrowDown} title={`Request ${req?.id} from the device?`} description="The black box uploads the recording the next time it has a signal. The request is logged."
        footer={<><Button onClick={() => setReq(null)}>Cancel</Button><Button variant="primary" disabled={reason.trim().length < 5} onClick={() => { actions.recordingAction(req.id, 'requested', reason); setReq(null); setReason(''); toast('Recording requested', 'You will be notified when it is ready.', 'info') }}>Request recording</Button></>}>
        <Field label="Reason" required><input className="input" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Complaint CMP-2207 review" /></Field>
      </Modal>
    </>
  )
}

export { Info }
