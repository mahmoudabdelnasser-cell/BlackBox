import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserPlus, DownloadSimple, X, IdentificationCard, PaperPlaneTilt, ChatText } from '@phosphor-icons/react'
import { useFleet } from '../../data/store.jsx'
import { PageHeader, Card, DataTable, Search, Select, Button, Badge, Status, Modal, Field, useToast, Empty, Tabs, Callout } from '../../ds/index.jsx'
import { DRIVER_STATUS, IDENTITY, LICENSE, ago, scoreTone } from '../../data/format.js'
import { useLookups, VehicleCell, DriverCell, TripLink } from '../shared.jsx'

export default function Drivers() {
  const { db, actions } = useFleet()
  const { V } = useLookups()
  const nav = useNavigate()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [view, setView] = useState('all')
  const [status, setStatus] = useState('all')
  const [inviting, setInviting] = useState(false)

  const queue = db.drivers.filter((d) => d.identity === 'pending' || d.license === 'pending' || d.license === 'expired' || d.identity === 'rejected')
  const rows = useMemo(() => (view === 'review' ? queue : db.drivers).filter((d) =>
    (status === 'all' || d.status === status) && `${d.name} ${d.id} ${d.phone}`.toLowerCase().includes(q.toLowerCase())), [db.drivers, q, status, view, queue])

  const cols = [
    { key: 'name', header: 'Driver', sort: (d) => d.name, render: (d) => <DriverCell d={d} plain /> },
    { key: 'phone', header: 'Phone', render: (d) => <span className="ltr tnum">{d.phone}</span> },
    { key: 'identity', header: 'Identity', sort: (d) => d.identity, render: (d) => <Status map={IDENTITY} value={d.identity} /> },
    { key: 'license', header: 'Driving license', sort: (d) => d.license, render: (d) => <Status map={LICENSE} value={d.license} /> },
    { key: 'vehicle', header: 'Current vehicle', render: (d) => d.currentVehicleId ? <VehicleCell v={V[d.currentVehicleId]} sub={V[d.currentVehicleId].type} /> : <span className="subtle">—</span> },
    { key: 'trip', header: 'Current trip', render: (d) => <TripLink id={d.activeTripId} /> },
    { key: 'score', header: 'Safety', num: true, sort: (d) => d.safetyScore ?? -1, render: (d) => d.safetyScore != null ? <Badge tone={scoreTone(d.safetyScore)}>{d.safetyScore}</Badge> : <span className="subtle">—</span> },
    { key: 'status', header: 'Status', sort: (d) => d.status, render: (d) => <Status map={DRIVER_STATUS} value={d.status} /> },
    { key: 'seen', header: 'Last seen', sort: (d) => -(d.lastSeen || 0), render: (d) => <span className="muted tnum">{d.lastSeen ? ago(d.lastSeen) : 'Never signed in'}</span> },
  ]

  return (
    <>
      <PageHeader title="Drivers" sub="Drivers sign in to the mobile app with the account you create, then complete their profile for verification."
        actions={<><Button icon={DownloadSimple}>Export</Button><Button variant="primary" icon={UserPlus} onClick={() => setInviting(true)}>Invite driver</Button></>} />
      <Card pad={false}>
        <div style={{ padding: '0 12px' }}>
          <Tabs value={view} onChange={setView} tabs={[{ id: 'all', label: 'All drivers', count: db.drivers.length }, { id: 'review', label: 'Needs review', count: queue.length }]} />
        </div>
        <DataTable rows={rows} columns={cols} onRowClick={(d) => nav(`/config/drivers/${d.id}${view === 'review' ? '?tab=verification' : ''}`)} selectable pageSize={10}
          toolbar={
            <div className="table-toolbar">
              <Search value={q} onChange={setQ} placeholder="Name, driver ID or phone" width={280} />
              <Select value={status} onChange={setStatus} label="Driver status" width={190} options={[{ value: 'all', label: 'All statuses' }, ...Object.entries(DRIVER_STATUS).map(([k, s]) => ({ value: k, label: s.label }))]} />
              {(q || status !== 'all') && <Button size="sm" variant="ghost" icon={X} onClick={() => { setQ(''); setStatus('all') }}>Clear</Button>}
              <span className="grow" /><span className="subtle tnum">{rows.length} drivers</span>
            </div>
          }
          bulkActions={(ids, clear) => <Button size="sm" icon={ChatText} onClick={() => { toast(`Reminder sent to ${ids.length} drivers`, 'They will get an SMS with a link to the app.', 'info'); clear() }}>Send reminder</Button>}
          empty={<Empty icon={IdentificationCard} title={view === 'review' ? 'Nothing to review' : 'No drivers found'}>{view === 'review' ? 'All submitted documents have been checked.' : 'Try another search.'}</Empty>}
        />
      </Card>
      <InviteDriver open={inviting} onClose={() => setInviting(false)} onSend={(name, phone) => { const id = actions.inviteDriver(name, phone); setInviting(false); toast('Invitation sent', `${name} will get an SMS with their username and a temporary password.`); setTimeout(() => nav(`/config/drivers/${id}`), 50) }} />
    </>
  )
}

function InviteDriver({ open, onClose, onSend }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('+20 1')
  const [touched, setTouched] = useState(false)
  const errs = { name: name.trim().split(' ').length < 2 && 'Enter first and last name', phone: !/^\+20 1[0-25]\d \d{3} \d{4}$/.test(phone.trim()) && 'Use an Egyptian mobile number, e.g. +20 100 123 4567' }
  const ok = !errs.name && !errs.phone
  return (
    <Modal open={open} onClose={onClose} icon={UserPlus} title="Invite a driver" description="We create the driver account and send the login details by SMS. The driver completes their profile in the app." width={500}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={PaperPlaneTilt} onClick={() => { setTouched(true); if (ok) { onSend(name.trim(), phone.trim()); setName(''); setPhone('+20 1'); setTouched(false) } }}>Send invitation</Button></>}>
      <Field label="Full name" required error={touched && errs.name}><input className={`input ${touched && errs.name ? 'err' : ''}`} data-autofocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Khaled Mohamed Salem" /></Field>
      <Field label="Mobile number" required error={touched && errs.phone} hint="This becomes the driver’s username."><input className={`input ltr ${touched && errs.phone ? 'err' : ''}`} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <Callout tone="info">The driver cannot start trips until their national ID <b>and</b> heavy-vehicle license are both approved.</Callout>
    </Modal>
  )
}
