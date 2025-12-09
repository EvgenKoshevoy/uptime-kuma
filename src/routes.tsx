import { Routes, Route, Navigate } from 'react-router-dom'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Setup } from './pages/Setup'
import { Details } from './pages/Details'
import { EditMonitor } from './pages/EditMonitor'
import { Settings } from './pages/Settings'
import { StatusPage } from './pages/StatusPage'
import { NotFound } from './pages/NotFound'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/login" element={<Login />} />
      <Route path="/setup" element={<Setup />} />
      <Route path="/dashboard/:id" element={<Details />} />
      <Route path="/edit/:id" element={<EditMonitor />} />
      <Route path="/add" element={<EditMonitor />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/status/:slug" element={<StatusPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
