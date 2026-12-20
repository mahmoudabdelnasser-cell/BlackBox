import { useState } from 'react'
import { Speedometer, CircleNotch, X, ArrowClockwise, PencilSimple, Path } from '@phosphor-icons/react'
import { useFleet, limitSetting, limitText, effectiveLimit, SPEED_MIN, SPEED_MAX } from '../data/store.jsx'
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

// "Road speed · 80 km/h now" while the truck is on a road, "Road speed" when parked.
export function limitLabel(v, st = limitSetting(v)) {
  if (st?.mode === 'road') return v.live?.roadLimit ? `Road · ${v.live.roadLimit} km/h` : 'Road speed'
  return limitText(st)
}

// Compact state for tables and headers.
export function SpeedLimitBadge({ v, none = <span className="subtle">No limit</span> }) {
  const s = v.speedLimit
  if (!v.device?.speedLimiter) return <span className="subtle">Not supported</span>
  if (s?.status === 'pending') return <Badge tone="info" icon={CircleNotch}>Sending {limitText(s)}</Badge>
  const st = limitSetting(v)
  if (!st) return none
  return <Badge tone="serious" icon={st.mode === 'road' ? Path : Speedometer}>{limitLabel(v, st)}</Badge>
}

export function SpeedLimitModal({ v, open, onClose }) {
  const { actions } = useFleet()
  const toast = useToast()
  const current = limitSetting(v)
  const [mode, setMode] = useState(!current ? '80' : current.mode === 'road' ? 'road' : PRESETS.includes(current.kmh) ? String(current.kmh) : 'custom')
  const [custom, setCustom] = useState(String(current?.kmh ?? 80))
  const setting = mode === 'road' ? { mode: 'road', kmh: null } : { mode: 'fixed', kmh: mode === 'custom' ? Number(custom) : Number(mode) }
  const bad = setting.mode === 'fixed' && (!Number.isInteger(setting.kmh) || setting.kmh < SPEED_MIN || setting.kmh > SPEED_MAX)
  const same = current && current.mode === setting.mode && (setting.mode === 'road' || current.kmh === setting.kmh)
  const speed = v.live?.speed
  const target = setting.mode === 'road' ? v.live?.roadLimit : setting.kmh
  const slows = !bad && target != null && speed != null && speed > target
  const submit = () => {
    actions.setSpeedLimit(v.id, setting)
    toast(`Speed limit sent to ${v.plate}`, v.device.online ? 'The black box will confirm in a few seconds.' : 'The box is offline. It will apply the change when it reconnects.', 'info')
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} icon={Speedometer} title={`Speed limit for ${v.plate}`}
      description={current ? `Current limit: ${limitLabel(v, current)}.` : 'The truck has no speed limit now.'}
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={bad || same} onClick={submit}>{setting.mode === 'road' ? 'Use road speed' : `Limit to ${bad ? '…' : setting.kmh} km/h`}</Button>
      </>}>
      <div className="col" style={{ gap: 14 }}>
        <Field label="Maximum speed">
          <Seg value={mode} onChange={setMode} options={[{ value: 'road', label: 'Road speed' }, ...PRESETS.map((p) => ({ value: String(p), label: `${p}` })), { value: 'custom', label: 'Custom' }]} />
        </Field>
        {mode === 'custom' && (
          <Field label="Custom limit" error={bad ? `Enter a whole number from ${SPEED_MIN} to ${SPEED_MAX}.` : null} hint={`${SPEED_MIN}–${SPEED_MAX} km/h`}>
            <div className="row" style={{ gap: 8 }}><input className="input tnum" type="number" min={SPEED_MIN} max={SPEED_MAX} value={custom} onChange={(e) => setCustom(e.target.value)} style={{ width: 96 }} aria-label="Custom speed limit in km/h" data-autofocus /> km/h</div>
          </Field>
        )}
        {same && <Callout tone="neutral">This is already the truck’s limit.</Callout>}
        {!same && !bad && (
          <Callout tone={slows ? 'warning' : 'info'} title={slows ? `The truck is at ${speed} km/h.` : 'How it works.'}>
            {slows ? `It will slow down gradually to ${target} km/h. ` : ''}
            {setting.mode === 'road'
              ? <>The black box follows the posted truck limit of each road from the map, so the limit changes as the truck moves{v.live?.roadLimit ? ` (${v.live.roadLimit} km/h on the current road)` : ''}. </>
              : <>The black box caps the engine, so the truck cannot go faster than {setting.kmh} km/h. </>}
            It never brakes by itself.{v.driverId ? ' The driver gets a notification in the app.' : ''}
          </Callout>
        )}
        {!v.device.online && <Callout tone="critical" title="Black box offline.">The change is saved and sent when the box reconnects. Until then, {current ? `${limitText(current)} stays` : 'the truck stays unlimited'}.</Callout>}
      </div>
    </Modal>
  )
}

// Vehicle profile card: what the truck is held to, who set it and a way to change it.
export function SpeedLimitCard({ v }) {
  const { actions } = useFleet()
  const [open, setOpen] = useState(false)
  const s = v.speedLimit
  const st = limitSetting(v)
  const lim = effectiveLimit(v)
  const block = limitBlocker(v)
  const editable = !block && v.status !== 'inactive'
  return (
    <Card title="Speed limit" icon={Speedometer} actions={!block && <Button size="sm" icon={PencilSimple} onClick={() => setOpen(true)} disabled={!editable}>{st || s?.status === 'pending' ? 'Change' : 'Set limit'}</Button>}>
      {block ? <Empty icon={Speedometer} title="Speed limiting not available">{block}</Empty> : (
        <div className="col" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 14, alignItems: 'center' }}>
            <div className="sl-dial" data-on={st ? 'yes' : 'no'}>
              {st?.mode === 'road' && !lim ? <><Path size={26} weight="bold" /><small>Road speed</small></> : <><span className="tnum">{lim ?? '—'}</span><small>{st?.mode === 'road' ? 'road limit' : st ? 'km/h max' : 'No limit'}</small></>}
            </div>
            <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
              {s?.status === 'pending' ? (
                <>
                  <Badge tone="info" icon={CircleNotch}>Sending {limitText(s)}</Badge>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{v.device.online ? 'Waiting for the black box to confirm.' : `Box offline since ${ago(v.device.lastComm)}. Sent when it reconnects.`}</span>
                </>
              ) : st?.mode === 'road' ? (
                <>
                  <b style={{ fontWeight: 600 }}>Follows road speed</b>
                  <span className="subtle" style={{ fontSize: 12.5 }}>{lim ? `Held to ${lim} km/h on the current road. ` : 'Uses the posted truck limit of each road once the truck moves. '}Active since {fmtDateTime(s.appliedAt || s.at)}</span>
                </>
              ) : st ? (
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
          {s?.by && (s.status === 'pending' || st) && <div className="sl-meta"><span className="row" style={{ gap: 6 }}>Set by <AdminName id={s.by} /></span></div>}
          {s?.status === 'pending' && (
            <div className="row" style={{ gap: 8 }}>
              <Button size="sm" icon={X} onClick={() => actions.cancelSpeedLimit(v.id)}>Cancel change</Button>
              {!v.device.online && <span className="subtle" style={{ fontSize: 12 }}>{s.prev ? `${limitText(s.prev)} stays until then` : 'No limit until then'}</span>}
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
            <b style={{ fontWeight: 600, fontSize: 12.5 }}>{limitText(e)} · <span className="muted" style={{ fontWeight: 500 }}>{EV[e.event]}</span></b>
            {e.by && <span className="cell-sub"><AdminName id={e.by} /></span>}
          </div>
          <span className="subtle" style={{ fontSize: 11.5 }}>{ago(e.at)}</span>
        </div>
      ))}
    </Card>
  )
}
