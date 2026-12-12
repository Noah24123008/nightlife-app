import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './routes/ProtectedRoute'
import AdminRoute from './routes/AdminRoute'
import AppLayout from './routes/AppLayout'
import LocalesSectionLayout from './routes/LocalesSectionLayout'
import Register from './pages/Register'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Privacidad from './pages/Privacidad'
import Terminos from './pages/Terminos'
import CuentaEliminada from './pages/CuentaEliminada'
import Inicio from './pages/Inicio'
import FichaLocal from './pages/FichaLocal'
import FichaEvento from './pages/FichaEvento'
import Perfil from './pages/Perfil'
import PerfilPublico from './pages/PerfilPublico'
import ListaSeguimiento from './pages/ListaSeguimiento'
import Buscar from './pages/Buscar'
import Notificaciones from './pages/Notificaciones'
import DondeVaLaGente from './pages/DondeVaLaGente'
import Social from './pages/Social'
import AdminLayout from './pages/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminLocales from './pages/admin/AdminLocales'
import AdminEventos from './pages/admin/AdminEventos'
import AdminUsuarios from './pages/admin/AdminUsuarios'
import AdminFeedback from './pages/admin/AdminFeedback'
import AdminReportes from './pages/admin/AdminReportes'
import AdminBeta from './pages/admin/AdminBeta'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/registro" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/recuperar-password" element={<ForgotPassword />} />
          <Route path="/restablecer-password" element={<ResetPassword />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/terminos" element={<Terminos />} />
          <Route path="/cuenta-eliminada" element={<CuentaEliminada />} />
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Inicio />} />
            <Route element={<LocalesSectionLayout />}>
              <Route path="/locales" element={null} />
              <Route path="/eventos" element={null} />
              <Route path="/mapa" element={null} />
            </Route>
            <Route path="/locales/:id" element={<FichaLocal />} />
            <Route path="/eventos/:id" element={<FichaEvento />} />
            <Route path="/perfil" element={<Perfil />} />
            <Route path="/usuarios/:id" element={<PerfilPublico />} />
            <Route path="/usuarios/:id/:tipo" element={<ListaSeguimiento />} />
            <Route path="/buscar" element={<Buscar />} />
            <Route path="/notificaciones" element={<Notificaciones />} />
            <Route path="/hoy" element={<DondeVaLaGente />} />
            <Route path="/social" element={<Social />} />
          </Route>
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="locales" element={<AdminLocales />} />
            <Route path="eventos" element={<AdminEventos />} />
            <Route path="usuarios" element={<AdminUsuarios />} />
            <Route path="feedback" element={<AdminFeedback />} />
            <Route path="reportes" element={<AdminReportes />} />
            <Route path="beta" element={<AdminBeta />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
