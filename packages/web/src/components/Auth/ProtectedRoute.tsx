import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { isAuthEnabled } from '@/config/auth.config'
import { Loading } from '@/components/Loading/Loading'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredPermissions?: string[]
}

export function ProtectedRoute({ children, requiredPermissions = [] }: ProtectedRouteProps) {
  const location = useLocation()
  const { isAuthenticated, user, checkAuth, isLoading } = useAuthStore()

  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  // Si l'authentification est désactivée, autoriser l'accès
  if (!isAuthEnabled()) {
    return <>{children}</>
  }

  // Afficher le loading pendant la vérification
  if (isLoading) {
    return <Loading />
  }

  // Rediriger vers login si non authentifié
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Vérifier les permissions si spécifiées
  if (requiredPermissions.length > 0 && user) {
    const hasPermission = requiredPermissions.some((permission) =>
      user.permissions?.includes(permission)
    )

    if (!hasPermission) {
      return <Navigate to="/unauthorized" replace />
    }
  }

  return <>{children}</>
}
