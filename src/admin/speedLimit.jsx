import { useState } from 'react'
import { Speedometer, CircleNotch, X, ArrowClockwise, PencilSimple } from '@phosphor-icons/react'
import { useFleet, effectiveLimit, SPEED_MIN, SPEED_MAX } from '../data/store.jsx'
import { Badge, Button, Callout, Card, Empty, Field, Modal, Seg, useToast } from '../ds/index.jsx'
import { ago, fmtDateTime } from '../data/format.js'
import { AdminName } from './shared.jsx'

const PRESETS = [60, 70, 80, 90]

// Why a truck cannot be limited, or null when it can.
export function limitBlocker(v) {
  if (!v.device) return 'No black box is installed in this truck.'
  if (!v.device.speedLimiter) return `${v.device.label} is not connected to the engine, so it cannot limit speed. A BX-500 or BX-700 is needed.`
  return null
}

// Compact state for tables and headers.
export function SpeedLimitBadge({ v, none = <span className="subtle">No limit</span> }) {
  const s = v.speedLimit
  if (!v.device?.speedLimiter) return <span className="subtle">Not supported</span>
  if (s?.status === 'pending') return <Badge tone="info" icon={CircleNotch}>{s.kmh ? `Sending ${s.kmh} km/h` : 'Removing limit'}</Badge>
  const lim = effectiveLimit(v)
  return lim ? <Badge tone="serious" icon={Speedometer}>{lim} km/h</Badge> : none
}

export function SpeedLimitModal({ v, open, onClose }) {
  const { actions } = useFleet()
  const toast = useToast()
  const current = effectiveLimit(v)
  const start = current ?? 80
  const [mode, setMode] = useState(current == null ? '80' : PRESETS.includes(current) ? String(current) : 'custom')
  const [custom, setCustom] = useState(String(start))
  const [note, setNote] = useState('')
  const kmh = mode === 'none' ? null : mode === 'custom' ? Number(custom) : Number(mode)
  const bad = kmh != null && (!Number.isInteger(kmh) || kmh < SPEED_MIN || kmh > SPEED_MAX)
  const same = kmh === current
  const speed = v.live?.speed
  const slows = kmh != null && speed != null && speed > kmh
  const close = () => { setNote(''); onClose() }
  const submit = () => {
    actions.setSpeedLimit(v.id, kmh, note.trim())
    toast(kmh ? `Speed limit sent to ${v.plate}` : `Removing the speed limit on ${v.plate}`, v.device.online ? 'The black box will confirm in a few seconds.' : 'The box is offline. It will apply the change when it reconnects.', 'info')
    close()
  }
  return (
    <Modal open={open} onClose={close} icon={Speedometer} title={`Speed limit for ${v.plate}`}
      description={current ? `The truck is held to ${current} km/h now.` : 'The truck has no speed limit now.'}
      footer={<>
        <Button onClick={close}>Cancel</Button>
        <Button variant={kmh ? 'primary' : 'danger'} disabled={bad || same} onClick={submit}>{kmh ? `Limit to ${bad ? '…' : kmh} km/h` : 'Remove speed limit'}</Button>
      </>}>
      <div className="col" style={{ gap: 14 }}>
        <Field label="Maximum speed">
          <Seg value={mode} onChange={setMode} options={[...PRESETS.map((p) => ({ value: String(p), label: `${p}` })), { value: 'custom', label: 'Custom' }, ...(current != null ? [{ value: 'none', label: 'No limit' }] : [])]} />
        </Field>
        {mode === 'custom' && (
          <Field label="Custom limit" error={bad ? `Enter a whole number from ${SPEED_MIN} to ${SPEED_MAX}.` : null} hint={`${SPEED_MIN}–${SPEED_MAX} km/h`}>
            <div className="row" style={{ gap: 8 }}><input className="input tnum" type="number" min={SPEED_MIN} max={SPEED_MAX} value={custom} onChange={(e) => setCustom(e.target.value)} style={{ width: 96 }} aria-label="Custom speed limit in km/h" data-autofocus /> km/h</div>
          </Field>
        )}
        <Field label="Note" hint="Optional. Saved in the audit trail.">
          <input className="input" value={note} maxLength={160} onChange={(e) => setNote(e.target.value)} placeholder="For example: heavy load, bad weather, client policy" />
        </Field>
        {same && <Callout tone="neutral">This is already the truck’s limit.</Callout>}
        {!same && !bad && kmh != null && (
          <Callout tone={slows ? 'warning' : 'info'} title={slows ? `The truck is at ${speed} km/h.` : 'How it works.'}>
            {slows ? `It will slow down gradually to ${kmh} km/h. ` : ''}The black box caps the engine, so the truck cannot go faster than {kmh} km/h. It never brakes by itself.{v.driverId ? ' The driver gets a notification in the app.' : ''}
          </Callout>
        )}
        {!same && kmh == null && <Callout tone="warning" title="The truck will have no limit.">Only the overspeeding alert will remain.</Callout>}
        {!v.device.online && <Callout tone="critical" title="Black box offline.">The change is saved and sent when the box reconnects. Until then, {current ? `the ${current} km/h limit stays` : 'the truck stays unlimited'}.</Callout>}
      </div>
    </Modal>
  )
}

// Vehicle profile card: what the truck is held to, who set it and a way to change it.
export function SpeedLimitCard({ v }) {
  const { actions } = useFleet()
  const [open, setOpen] = useState(false)
  const s = v.speedLimit
  const lim = effectiveLimit(v)
  const block = limitBlocker(v)
  const editable = !block && v.status !== 'inactive'
  return (
    <Card title="Speed limit" icon={Speedometer} actions={!block && <Button size="sm" icon={PencilSimple} onClick={() => setOpen(true)} disabled={!editable}>{lim || s?.status === 'pending' ? 'Change' : 'Set limit'}</Button>}>
      {block ? <Empty icon={Speedometer} title="Speed limiting not available">{block}</Empty> : (
        <div className="col" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 14, alignItems: 'center' }}>
            <div className="sl-dial" data-on={lim ? 'yes' : 'no'}>
              <span className="tnum">{lim ?? '—'}</span><small>{lim ? 'km/h max' : 'No limit'}</small>
            </div>
            <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
              {s?.status === 'pending' ? (
                <>
                  <Badge tone="info" icon={CircleNotch}>{s.kmh ? `Sending ${s.kmh} km/h` : 'Removing the limit'}</Badge>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{v.device.online ? 'Waiting for the black box to confirm.' : `Box offline since ${ago(v.device.lastComm)}. Sent when it reconnects.`}</span>
                </>
              ) : lim ? (
                <>
                  <b style={{ fontWeight: 600 }}>Forced by the operator</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>Active since {fmtDateTime(s.appliedAt || s.at)}</span>
                </>
              ) : (
                <>
                  <b style={{ fontWeight: 600 }}>Not limited</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>The truck can go at any speed. Overspeeding still raises alerts.</span>
                </>
              )}
            </div>
          </div>
          {s && s.by && (s.status === 'pending' || lim) && (
            <div className="sl-meta">
              <span className="row" style={{ gap: 6 }}>Set by <AdminName id={s.by} /></span>
              {s.reason && <span className="cell-sub">“{s.reason}”</span>}
            </div>
          )}
          {s?.status === 'pending' && (
            <div className="row" style={{ gap: 8 }}>
              <Button size="sm" icon={X} onClick={() => actions.cancelSpeedLimit(v.id)}>Cancel change</Button>
              {!v.device.online && <span className="subtle" style={{ fontSize: 12 }}>{s.prev ? `${s.prev} km/h stays until then` : 'No limit until then'}</span>}
            </div>
          )}
          {v.status === 'inactive' && <Callout tone="neutral">This truck is inactive. Reactivate it to change its limit.</Callout>}
        </div>
      )}
      {!block && <SpeedLimitModal key={open ? 'o' : 'c'} v={v} open={open} onClose={() => setOpen(false)} />}
    </Card>
  )
}

const EV = { sent: 'Sent', applied: 'Applied by the black box', cancelled: 'Cancelled before applying' }

export function SpeedLog({ v }) {
  const log = v.speedLog || []
  return (
    <Card title="Speed limit history" icon={ArrowClockwise} pad={false}>
      {log.length === 0 ? <Empty title="No limit has been set on this truck" /> : log.slice(0, 8).map((e, i) => (
        <div key={i} className="list-row" style={{ alignItems: 'flex-start' }}>
          <div className="cell-stack grow">
            <b style={{ fontWeight: 600, fontSize: 12.5 }}>{e.kmh ? `${e.kmh} km/h` : 'No limit'} · <span className="muted" style={{ fontWeight: 500 }}>{EV[e.event]}</span></b>
            {e.by && <span className="cell-sub"><AdminName id={e.by} /></span>}
            {e.reason && <span className="cell-sub">“{e.reason}”</span>}
          </div>
          <span className="subtle" style={{ fontSize: 11.5 }}>{ago(e.at)}</span>
        </div>
      ))}
    </Card>
  )
}
