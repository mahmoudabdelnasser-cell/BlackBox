import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import '@fontsource/cairo/400.css'
import '@fontsource/cairo/600.css'
import '@fontsource/cairo/700.css'
import './styles/ds.css'
import './styles/admin.css'
import './styles/driver.css'
import App from './App.jsx'
import { FleetProvider } from './data/store.jsx'
import { ToastProvider } from './ds/index.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <FleetProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </FleetProvider>
    </BrowserRouter>
  </StrictMode>,
)
