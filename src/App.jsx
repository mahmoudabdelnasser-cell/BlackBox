import { Navigate, Route, Routes, useLocation, useNavigate, NavLink } from 'react-router-dom'
import { Cube, ArrowCounterClockwise, Swatches } from '@phosphor-icons/react'
import AdminLayout from './admin/AdminLayout.jsx'
import Dashboard from './admin/pages/Dashboard.jsx'
import LiveTracking from './admin/pages/LiveTracking.jsx'
import Vehicles from './admin/pages/Vehicles.jsx'
import VehicleProfile from './admin/pages/VehicleProfile.jsx'
import Drivers from './admin/pages/Drivers.jsx'
import DriverProfile from './admin/pages/DriverProfile.jsx'
import Trips from './admin/pages/Trips.jsx'
import TripProfile from './admin/pages/TripProfile.jsx'
import Audio from './admin/pages/Audio.jsx'
import Incidents from './admin/pages/Incidents.jsx'
import IncidentProfile from './admin/pages/IncidentProfile.jsx'
import Behavior from './admin/pages/Behavior.jsx'
import Maintenance from './admin/pages/Maintenance.jsx'
import Alerts from './admin/pages/Alerts.jsx'
import Reports from './admin/pages/Reports.jsx'
import Settings from './admin/pages/Settings.jsx'
import DriverApp from './driver/DriverApp.jsx'
import DesignSystem from './DesignSystem.jsx'
import { useFleet } from './data/store.jsx'
import { useToast } from './ds/index.jsx'

function ReviewBar() {
  const loc = useLocation()
  const nav = useNavigate()
  const { actions } = useFleet()
  const toast = useToast()
  const exp = loc.pathname.startsWith('/driver') ? 'driver' : loc.pathname.startsWith('/design-system') ? 'ds' : 'admin'
  return (
    <div className="review-bar">
      <span className="rb-brand"><Cube size={18} weight="duotone" /> BlackBox</span>
      <span className="rb-tag hide-sm">DESIGN REVIEW</span>
      <label className="row" style={{ gap: 8 }}>
        <span className="hide-sm">Experience</span>
        <select value={exp === 'driver' ? 'driver' : 'admin'} onChange={(e) => nav(e.target.value === 'driver' ? '/driver' : '/admin')} aria-label="Switch experience">
          <option value="admin">Admin Dashboard</option>
          <option value="driver">Driver Mobile App</option>
        </select>
      </label>
      <span className="grow" />
      <NavLink to="/design-system" className={exp === 'ds' ? 'active' : ''}><Swatches size={15} /> <span className="hide-sm">Design system</span></NavLink>
      <button className="rb-link" onClick={() => { actions.reset(); toast('Demo data reset', 'All trips, alerts and drivers are back to the starting state.', 'info') }}>
        <ArrowCounterClockwise size={15} /> <span className="hide-sm">Reset demo data</span>
      </button>
    </div>
  )
}

export default function App() {
  return (
    <>
      <ReviewBar />
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="live" element={<LiveTracking />} />
          <Route path="vehicles" element={<Vehicles />} />
          <Route path="vehicles/:id" element={<VehicleProfile />} />
          <Route path="drivers" element={<Drivers />} />
          <Route path="drivers/:id" element={<DriverProfile />} />
          <Route path="trips" element={<Trips />} />
          <Route path="trips/:id" element={<TripProfile />} />
          <Route path="audio" element={<Audio />} />
          <Route path="incidents" element={<Incidents />} />
          <Route path="incidents/:id" element={<IncidentProfile />} />
          <Route path="behavior" element={<Behavior />} />
          <Route path="maintenance" element={<Maintenance />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="/driver" element={<DriverApp />} />
        <Route path="/design-system" element={<DesignSystem />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  )
}
