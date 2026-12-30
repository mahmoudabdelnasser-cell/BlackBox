import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { IconContext } from '@phosphor-icons/react'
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
    {/* Every icon is a Phosphor outline icon */}
    <IconContext.Provider value={{ weight: "regular" }}>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <FleetProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </FleetProvider>
    </BrowserRouter>
    </IconContext.Provider>
  </StrictMode>,
)
