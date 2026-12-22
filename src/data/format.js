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
  out_of_service: { label: 'Out of service', tone: 'warning' },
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
  road_added: 'Added road', road_edited: 'Edited road', road_limit_changed: 'Changed road speed limit', road_removed: 'Removed road',
  speed_rule_added: 'Added group speed limit', speed_rule_changed: 'Changed group speed limit', speed_rule_removed: 'Removed group speed limit',
  speed_limit_set: 'Set speed limit', speed_limit_removed: 'Removed speed limit', speed_limit_cancelled: 'Cancelled speed limit change',
  played: 'Played recording', downloaded: 'Downloaded recording', requested: 'Requested recording from device',
  override_end_trip: 'Ended trip (admin override)', verified_identity: 'Verified identity', rejected_identity: 'Rejected identity',
  valid_license: 'Approved driving license', rejected_license: 'Rejected driving license', expired_license: 'Marked license expired',
  suspended: 'Suspended driver', reactivated: 'Reactivated driver', deactivated_qr: 'Deactivated black box QR', activated_qr: 'Activated black box QR', reissued_qr: 'Reissued black box QR', invited: 'Invited driver',
  listened_live: 'Listened to live cabin audio', assigned_device: 'Installed black box', removed_device: 'Removed black box', added_device: 'Added black box to stock',
  device_status: 'Changed black box status', config_changed: 'Changed black box configuration', added_vehicle: 'Added vehicle',
  vehicle_status: 'Changed vehicle status', edited_vehicle: 'Edited vehicle', invited_user: 'Invited console user', changed_role: 'Changed user role',
  disabled_user: 'Disabled console user', enabled_user: 'Enabled console user', changed_settings: 'Changed system settings',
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

export const DEVICE_STATUS = {
  installed: { label: 'Installed', tone: 'good' },
  in_stock: { label: 'In stock', tone: 'info' },
  faulty: { label: 'Faulty', tone: 'critical' },
  retired: { label: 'Retired', tone: 'neutral' },
}
export const CONFIG_STATE = {
  applied: { label: 'Applied', tone: 'good' },
  pending: { label: 'Waiting for device', tone: 'warning' },
}
export const DEVICE_EVENT = {
  installed: 'Installed in', removed: 'Removed from', received: 'Received into stock', marked_faulty: 'Marked faulty', retired: 'Retired',
  returned_to_stock: 'Returned to stock', config_sent: 'Configuration sent', config_applied: 'Configuration applied',
  qr_activated: 'QR code activated', qr_deactivated: 'QR code deactivated', qr_reissued: 'New QR code issued',
}
