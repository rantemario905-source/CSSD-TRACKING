import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { PetugasProvider } from './context/PetugasContext.jsx'
import './index.css'

// Deploy baru dapat menghapus chunk lama; muat ulang sekali agar HTML/aset
// terbaru dipakai, bukan layar putih.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const kunci = 'cssd_muat_ulang_terakhir'
    const terakhir = Number(sessionStorage.getItem(kunci) || 0)
    if (Date.now() - terakhir > 30000) {
      sessionStorage.setItem(kunci, String(Date.now()))
      event.preventDefault()
      window.location.reload()
    }
  } catch {
    /* abaikan */
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <PetugasProvider>
          <App />
        </PetugasProvider>
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
)
