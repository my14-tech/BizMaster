import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute() {
  const { accessToken, isInitializing } = useAuth()
  if (isInitializing) {
    return (
      <main
        className="flex min-h-screen items-center justify-center text-sm text-slate-500"
        role="status"
      >
        Restoring your session…
      </main>
    )
  }
  return accessToken ? <Outlet /> : <Navigate to="/login" replace />
}
