import { Route, Routes } from 'react-router-dom'
import GuestRoute from '@/components/auth/GuestRoute'
import OwnerRoute from '@/components/auth/OwnerRoute'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import Analisis from '@/pages/Analisis'
import AkunPage from '@/pages/Akun'
import Catatan from '@/pages/Catatan'
import Dashboard from '@/pages/Dashboard'
import Login from '@/pages/Login'
import MenuPage from '@/pages/Menu'
import NotFound from '@/pages/NotFound'
import PanduanPage from '@/pages/Panduan'
import Riwayat from '@/pages/Riwayat'
import Ulasan from '@/pages/Ulasan'

function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/analisis" element={<Analisis />} />
        <Route path="/catat" element={<Catatan />} />
        <Route path="/riwayat" element={<Riwayat />} />
        <Route path="/ulasan" element={<Ulasan />} />
        <Route path="/panduan" element={<PanduanPage />} />

        <Route element={<OwnerRoute />}>
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/akun" element={<AkunPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default App
