import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './site.css'

// Old links used /#/path (for example /#/admin or a QR code /#/portal?id=…): send them to /path.
if (window.location.hash.startsWith('#/')) {
  window.history.replaceState(null, '', window.location.hash.slice(1))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
