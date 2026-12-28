import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AppSettingsProvider } from './context/AppSettingsContext.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import { BusinessProvider } from './context/BusinessProvider.jsx'
import { ProfileProvider } from './context/ProfileProvider.jsx'

const app = (
  <BrowserRouter>
    <AppSettingsProvider>
      <AuthProvider>
        <BusinessProvider>
          <ProfileProvider>
            <App />
          </ProfileProvider>
        </BusinessProvider>
      </AuthProvider>
    </AppSettingsProvider>
  </BrowserRouter>
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {app}
  </StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Service worker registration failed:', error)
    })
  })
}
