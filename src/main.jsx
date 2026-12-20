import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './atelier/atelier.css'
import './atelier/modules.css'
import './atelier/compact.css'
import './atelier/workflow.css'
import './atelier/cancellations.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
