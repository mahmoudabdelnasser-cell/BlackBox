// Formatting helpers and the single source of truth for status labels + tones.
// Tones map to the reserved status palette: good / warning / serious / critical / info / neutral.

export const fmtTime = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtDateShort = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const fmtDateTime = (ts) => `${fmtDateShort(ts)}, ${fmtTime(ts)}`

export function fmtDur(ms) {
  if (ms == null) return '—'
  const m = Math.max(0, Math.round(ms / 60000))
  const h = Math.floor(m / 60)
  return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`
}
export function fmtSec(s) { const m = Math.floor(s / 60); return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}` }

export function ago(ts, now = Date.now()) {
  if (!ts) return 'Never'
  const s = Math.round((now - ts) / 1000)
  if (s < 0) { const d = Math.round(-s / 86400); return d <= 0 ? 'today' : `in ${d} d` }
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}

export const num = (n) => (n == null ? '—' : n.toLocaleString('en-US'))

export const VEHICLE_STATUS = {
  on_trip: { label: 'On trip', tone: 'info' },
  available: { label: 'Available', tone: 'good' },
  maintenance: { label: 'In maintenance', tone: 'warning' },
  inactive: { label: 'Inactive', tone: 'neutral' },
}
export const MOTION = {
  moving: { label: 'Moving', tone: 'good' },
  idle: { label: 'Idle', tone: 'warning' },
  stopped: { label: 'Stopped', tone: 'neutral' },
  offline: { label: 'Offline', tone: 'critical' },
}
export const DRIVER_STATUS = {
  invited: { label: 'Invited', tone: 'neutral' },
  profile_incomplete: { label: 'Profile incomplete', tone: 'warning' },
  pending_verification: { label: 'Pending verification', tone: 'serious' },
  verified: { label: 'Verified', tone: 'info' },
  active: { label: 'Active', tone: 'good' },
  suspended: { label: 'Suspended', tone: 'critical' },
}
export const IDENTITY = {
  incomplete: { label: 'Incomplete', tone: 'neutral' },
  pending: { label: 'Pending review', tone: 'serious' },
  verified: { label: 'Verified', tone: 'good' },
  rejected: { label: 'Rejected', tone: 'critical' },
}
export const LICENSE = {
  incomplete: { label: 'Incomplete', tone: 'neutral' },
  pending: { label: 'Pending review', tone: 'serious' },
  valid: { label: 'Valid', tone: 'good' },
  expired: { label: 'Expired', tone: 'critical' },
  rejected: { label: 'Rejected', tone: 'critical' },
}
export const TRIP_STATUS = {
  active: { label: 'Active', tone: 'info' },
  completed: { label: 'Completed', tone: 'good' },
  interrupted: { label: 'Interrupted', tone: 'serious' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}
export const SEVERITY = {
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'warning' },
  high: { label: 'High', tone: 'serious' },
  critical: { label: 'Critical', tone: 'critical' },
}
export const INCIDENT_STATUS = {
  new: { label: 'New', tone: 'critical' },
  acknowledged: { label: 'Acknowledged', tone: 'serious' },
  investigating: { label: 'Under investigation', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'good' },
  closed: { label: 'Closed', tone: 'neutral' },
}
export const ALERT_STATUS = {
  new: { label: 'New', tone: 'critical' },
  acknowledged: { label: 'Acknowledged', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'good' },
}
export const REC_STATUS = {
  available: { label: 'Available', tone: 'good' },
  processing: { label: 'Processing', tone: 'info' },
  pending_upload: { label: 'Waiting for upload', tone: 'warning' },
  requested: { label: 'Requested from device', tone: 'info' },
  failed: { label: 'Upload failed', tone: 'critical' },
  expired: { label: 'Expired (retention)', tone: 'neutral' },
}
export const EVENT_LABEL = {
  overspeed: 'Overspeeding',
  harsh_brake: 'Harsh braking',
  rapid_accel: 'Rapid acceleration',
  sharp_turn: 'Sharp turn',
  idle: 'Excessive idling',
}
export const AUDIT_LABEL = {
  played: 'Played recording', downloaded: 'Downloaded recording', requested: 'Requested recording from device',
  override_end_trip: 'Ended trip (admin override)', verified_identity: 'Verified identity', rejected_identity: 'Rejected identity',
  valid_license: 'Approved driving license', rejected_license: 'Rejected driving license', expired_license: 'Marked license expired',
  suspended: 'Suspended driver', reactivated: 'Reactivated driver', deactivated_qr: 'Deactivated vehicle QR', activated_qr: 'Activated vehicle QR', invited: 'Invited driver',
}

export function scoreTone(s) {
  if (s == null) return 'neutral'
  if (s >= 85) return 'good'
  if (s >= 75) return 'warning'
  if (s >= 65) return 'serious'
  return 'critical'
}
export function riskLabel(s) {
  if (s == null) return 'Not rated'
  if (s >= 85) return 'Low risk'
  if (s >= 75) return 'Moderate risk'
  if (s >= 65) return 'High risk'
  return 'Severe risk'
}
export const initials = (name) => name.split(' ').slice(0, 2).map((p) => p[0]).join('')
