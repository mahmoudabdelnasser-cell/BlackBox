import { useState } from 'react'
import { Plus, Check, Minus, UsersThree, ShieldStar, Prohibit, ArrowCounterClockwise } from '@phosphor-icons/react'
import { useFleet } from '../data/store.jsx'
import { ROLES } from '../data/seed.js'
import { PageHeader, Card, DataTable, Button, Badge, Modal, Field, Select, Avatar, Callout, useToast } from '../ds/index.jsx'
import { ago } from '../data/format.js'

const USER_STATUS = { active: ['good', 'Active'], invited: ['info', 'Invitation sent'], disabled: ['neutral', 'Disabled'] }

// What each role can do. Configuration belongs to the Super Admin; tracking belongs to the operator roles.
const PERMS = [
  ['Tracking (operator dashboard)', null],
  ['View dashboard and live tracking', [0, 1, 1, 1, 1]],
  ['Listen live to cabin audio', [0, 1, 1, 0, 0]],
  ['Play and download recordings', [0, 1, 1, 0, 0]],
  ['Invite, verify and suspend drivers', [0, 1, 0, 0, 1]],
  ['End trips (override)', [0, 1, 0, 1, 0]],
  ['Handle alerts', [0, 1, 1, 1, 0]],
  ['Configuration (Super Admin console)', null],
  ['Register vehicles and set their status', [1, 0, 0, 0, 0]],
  ['Install, move and remove black boxes', [1, 0, 0, 0, 0]],
  ['Configure black boxes and QR codes', [1, 0, 0, 0, 0]],
  ['Manage console users and roles', [1, 0, 0, 0, 0]],
  ['Change system settings', [1, 0, 0, 0, 0]],
  ['View the audit log', [1, 0, 0, 0, 1]],
]
const ROLE_KEYS = ['super_admin', 'fleet_manager', 'safety_officer', 'ops_supervisor', 'compliance']

export default function Users() {
  const { db, me, actions } = useFleet()
  const toast = useToast()
  const [inviting, setInviting] = useState(false)
  const [confirm, setConfirm] = useState(null) // { user, role } | { user, status }
  const supers = db.users.filter((u) => u.role === 'super_admin' && u.status === 'active').length
  const roleOptions = Object.entries(ROLES).map(([value, r]) => ({ value, label: r.label }))
  return (
    <>
      <PageHeader title="Users & roles" sub="Who can sign in to the console, and what each role can do."
        actions={<Button variant="primary" icon={Plus} onClick={() => setInviting(true)}>Invite user</Button>} />
      <Card pad={false}>
        <DataTable rows={db.users} pageSize={12} initialSort={{ key: 'name', dir: 'asc' }} columns={[
          { key: 'name', header: 'User', sort: (u) => u.name, render: (u) => <span className="cell-person"><Avatar name={u.name} /><span className="cell-stack"><span className="cell-main">{u.name}{u.id === me.id && <span className="subtle"> (you)</span>}</span><span className="cell-sub">{u.email}</span></span></span> },
          { key: 'role', header: 'Role', sort: (u) => u.role, render: (u) => (
            <span onClick={(e) => e.stopPropagation()}>
              <Select value={u.role} label={`Role for ${u.name}`} width={190} disabled={u.id === me.id} options={roleOptions}
                onChange={(role) => setConfirm({ user: u, role })} />
            </span>
          ) },
          { key: 'area', header: 'Console', render: (u) => u.role === 'super_admin' ? <Badge tone="info" icon={ShieldStar}>Configuration</Badge> : <Badge tone="neutral">Tracking</Badge> },
          { key: 'mfa', header: 'Two-step sign-in', render: (u) => u.mfa ? <Badge tone="good">On</Badge> : <Badge tone="warning">Off</Badge> },
          { key: 'last', header: 'Last sign-in', sort: (u) => -(u.lastLogin || 0), render: (u) => <span className="muted">{u.lastLogin ? ago(u.lastLogin) : 'Never'}</span> },
          { key: 'status', header: 'Status', sort: (u) => u.status, render: (u) => <Badge tone={USER_STATUS[u.status][0]}>{USER_STATUS[u.status][1]}</Badge> },
          { key: 'act', header: '', render: (u) => u.id === me.id ? null : u.status === 'disabled'
            ? <Button size="sm" icon={ArrowCounterClockwise} onClick={(e) => { e.stopPropagation(); setConfirm({ user: u, status: 'active' }) }}>Enable</Button>
            : <Button size="sm" variant="ghost" icon={Prohibit} onClick={(e) => { e.stopPropagation(); setConfirm({ user: u, status: 'disabled' }) }}>Disable</Button> },
        ]} />
      </Card>
      {db.users.some((u) => !u.mfa && u.status === 'active') && <Callout tone="warning" title="Two-step sign-in is off for some users.">Ask them to turn it on, especially roles that can listen to audio.</Callout>}

      <Card title="What each role can do" icon={UsersThree} pad={false}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Permission</th>{ROLE_KEYS.map((r) => <th key={r} style={{ textAlign: 'center' }}>{ROLES[r].label}</th>)}</tr></thead>
          <tbody>
            {PERMS.map(([p, r]) => r === null
              ? <tr key={p}><td colSpan={6} className="label" style={{ background: 'var(--n-50)' }}>{p}</td></tr>
              : <tr key={p}><td>{p}</td>{r.map((x, i) => <td key={i} style={{ textAlign: 'center' }}>{x ? <Check size={16} weight="bold" color="var(--good-ink)" aria-label="Allowed" /> : <Minus size={16} color="var(--n-300)" aria-label="Not allowed" />}</td>)}</tr>)}
          </tbody>
        </table></div>
      </Card>

      <Invite open={inviting} onClose={() => setInviting(false)} roleOptions={roleOptions} />
      <Modal open={!!confirm} onClose={() => setConfirm(null)} icon={confirm?.status === 'disabled' ? Prohibit : UsersThree} tone={confirm?.status === 'disabled' ? 'critical' : 'info'}
        title={!confirm ? '' : confirm.role ? `Make ${confirm.user.name} ${ROLES[confirm.role].label}?` : confirm.status === 'disabled' ? `Disable ${confirm.user.name}?` : `Enable ${confirm.user.name}?`}
        description={!confirm ? '' : confirm.role
          ? (confirm.role === 'super_admin' ? 'They will only see the configuration console: vehicles, black boxes, users and settings. They lose access to tracking.' : `They will use the operator dashboard with ${ROLES[confirm.role].label} permissions.${confirm.user.role === 'super_admin' ? ' They lose access to the configuration console.' : ''}`)
          : confirm.status === 'disabled' ? 'They are signed out and cannot sign in until enabled again. Their past actions stay in the audit log.' : 'They can sign in again with their current role.'}
        footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant={confirm?.status === 'disabled' ? 'danger' : 'primary'}
          disabled={confirm && ((confirm.role && confirm.user.role === 'super_admin' && supers < 2) || (confirm.status === 'disabled' && confirm.user.role === 'super_admin' && supers < 2))}
          onClick={() => { if (confirm.role) actions.setUserRole(confirm.user.id, confirm.role); else actions.setUserStatus(confirm.user.id, confirm.status); toast('User updated', 'The change is recorded in the audit log.'); setConfirm(null) }}>Confirm</Button></>}>
        {confirm && confirm.user.role === 'super_admin' && supers < 2 && (confirm.role || confirm.status === 'disabled') && <Callout tone="warning" title="At least one Super Admin is required.">Make someone else Super Admin first.</Callout>}
      </Modal>
    </>
  )
}

function Invite({ open, onClose, roleOptions }) {
  const { actions } = useFleet()
  const toast = useToast()
  const [f, setF] = useState({ name: '', email: '', role: 'ops_supervisor' })
  const [touched, setTouched] = useState(false)
  const errs = { name: f.name.trim().length < 3 && 'Enter the full name', email: !/^\S+@\S+\.\S+$/.test(f.email.trim()) && 'Enter a valid work email' }
  const send = () => {
    setTouched(true)
    if (errs.name || errs.email) return
    actions.inviteUser(f.name.trim(), f.email.trim(), f.role)
    toast('Invitation sent', `${f.name.trim()} gets an email to set up their account.`)
    setF({ name: '', email: '', role: 'ops_supervisor' }); setTouched(false); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} icon={Plus} title="Invite a console user" description="They get an email link to set a password and two-step sign-in."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={send}>Send invitation</Button></>}>
      <div className="col" style={{ gap: 14 }}>
        <Field label="Full name" required error={touched && errs.name}><input className="input" data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Work email" required error={touched && errs.email}><input className="input ltr" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@company.com" /></Field>
        <Field label="Role" required hint={f.role === 'super_admin' ? 'Configuration console only. No access to tracking.' : 'Operator dashboard (tracking).'}>
          <Select value={f.role} onChange={(role) => setF({ ...f, role })} label="Role" options={roleOptions} />
        </Field>
      </div>
    </Modal>
  )
}
