import { Navigate, Route, Routes, useLocation, useNavigate, NavLink } from 'react-router-dom'
import { Cube, ArrowCounterClockwise, Swatches } from '@phosphor-icons/react'
import AdminLayout from './admin/AdminLayout.jsx'
import Dashboard from './admin/pages/Dashboard.jsx'
import LiveTracking from './admin/pages/LiveTracking.jsx'
import Devices from './admin/pages/Devices.jsx'
import DeviceProfile from './admin/pages/DeviceProfile.jsx'
import VehicleProfile from './admin/pages/VehicleProfile.jsx'
import Drivers from './admin/pages/Drivers.jsx'
import DriverProfile from './admin/pages/DriverProfile.jsx'
import Trips from './admin/pages/Trips.jsx'
import TripProfile from './admin/pages/TripProfile.jsx'
import Audio from './admin/pages/Audio.jsx'
import Behavior from './admin/pages/Behavior.jsx'
import SpeedLimits from './admin/pages/SpeedLimits.jsx'
import Settings from './admin/pages/Settings.jsx'
import Overview from './super/Overview.jsx'
import { Registry, VehicleSetup } from './super/Registry.jsx'
import Users from './super/Users.jsx'
import Audit from './super/Audit.jsx'
import Roads from './super/Roads.jsx'
import DriverApp from './driver/DriverApp.jsx'
import DesignSystem from './DesignSystem.jsx'
import SetSpeedLimit from './admin/pages/SetSpeedLimit.jsx'
import { useExp, setExp, SITE } from './admin/experience.js'
import { useFleet } from './data/store.jsx'
import { useToast } from './ds/index.jsx'

function ReviewBar() {
  const loc = useLocation()
  const nav = useNavigate()
  const { actions } = useFleet()
  const toast = useToast()
  const v2 = useExp() === 'v2'
  const exp = loc.pathname.startsWith('/driver') ? 'driver' : loc.pathname.startsWith('/config') ? 'super' : loc.pathname.startsWith('/design-system') ? 'ds' : 'admin'
  return (
    <div className="review-bar">
      <span className="rb-brand"><Cube size={18} /> BlackBox</span>
      <span className="rb-tag hide-sm">DESIGN REVIEW</span>
      <label className="row" style={{ gap: 8 }}>
        <span className="hide-sm">Experience</span>
        <select value={exp === 'ds' ? (v2 ? 'admin2' : 'admin') : exp === 'admin' && v2 ? 'admin2' : exp} onChange={(e) => { const x = e.target.value; setExp(x === 'admin2' ? 'v2' : 'v1'); nav({ admin: '/admin', admin2: '/admin', super: '/config', driver: '/driver' }[x]) }} aria-label="Switch experience">
          {!SITE && <option value="admin">Operator Dashboard</option>}
          <option value="admin2">Operator Dashboard v2</option>
          <option value="super">Config Console</option>
          <option value="driver">Driver Mobile App</option>
        </select>
      </label>
      <span className="grow" />
      {!SITE && <NavLink to="/design-system" className={exp === 'ds' ? 'active' : ''}><Swatches size={15} /> <span className="hide-sm">Design system</span></NavLink>}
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
        <Route path="/admin" element={<AdminLayout key="operator" area="operator" />}>
          <Route index element={<Dashboard />} />
          <Route path="live" element={<LiveTracking />} />
          <Route path="live/:id" element={<VehicleProfile />} />
          <Route path="trips" element={<Trips />} />
          <Route path="trips/:id" element={<TripProfile />} />
          <Route path="audio" element={<Audio />} />
          <Route path="speed-limits" element={<SpeedLimits />} />
          <Route path="speed-limits/new" element={<V2Only><SetSpeedLimit /></V2Only>} />
          <Route path="speed-limits/:id" element={<V2Only><SetSpeedLimit /></V2Only>} />
          <Route path="behavior" element={<Behavior />} />
          <Route path="logs" element={<Audit operator />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="/config" element={<AdminLayout key="super" area="super" />}>
          <Route index element={<Overview />} />
          <Route path="vehicles" element={<Registry />} />
          <Route path="vehicles/:id" element={<VehicleSetup />} />
          <Route path="drivers" element={<Drivers />} />
          <Route path="drivers/:id" element={<DriverProfile />} />
          <Route path="devices" element={<Devices />} />
          <Route path="devices/:id" element={<DeviceProfile />} />
          <Route path="roads" element={<Roads />} />
          <Route path="users" element={<Users />} />
          <Route path="audit" element={<Audit />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/config" replace />} />
        </Route>
        <Route path="/driver" element={<DriverApp />} />
        {!SITE && <Route path="/design-system" element={<DesignSystem />} />}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  )
}

// Pages that only exist in Operator Dashboard v2; in v1 their links go back to the overview.
function V2Only({ children }) {
  return useExp() === 'v2' ? children : <Navigate to="/admin" replace />
}
