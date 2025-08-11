import { useEffect, lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Spin } from 'antd'
import { useAuthStore } from '@/stores/authStore'
import { isAuthEnabled } from '@/config'
import { ProtectedRoute, ErrorBoundary, AppLayout } from '@/components'
import { Login, Dashboard, Unauthorized } from '@/pages'

// Lazy load des pages principales pour optimiser le bundle
const CIList = lazy(() => import('@/pages/CI').then((m) => ({ default: m.CIList })))
const CIDetail = lazy(() => import('@/pages/CI').then((m) => ({ default: m.CIDetail })))
const CICreate = lazy(() => import('@/pages/CI').then((m) => ({ default: m.CICreate })))
const CIEdit = lazy(() => import('@/pages/CI').then((m) => ({ default: m.CIEdit })))

// Lazy load des pages Classes
const ClassList = lazy(() => import('@/pages/Classes').then((m) => ({ default: m.ClassList })))
const ClassHierarchy = lazy(() =>
  import('@/pages/Classes').then((m) => ({ default: m.ClassHierarchy }))
)
const ClassDetail = lazy(() => import('@/pages/Classes').then((m) => ({ default: m.ClassDetail })))
const ClassForm = lazy(() => import('@/pages/Classes').then((m) => ({ default: m.ClassForm })))
const ClassSchemaDesigner = lazy(() =>
  import('@/pages/Classes').then((m) => ({ default: m.ClassSchemaDesigner }))
)

// Lazy load des pages Relations
const RelationList = lazy(() =>
  import('@/pages/Relations').then((m) => ({ default: m.RelationList }))
)
const RelationCreate = lazy(() =>
  import('@/pages/Relations').then((m) => ({ default: m.RelationCreate }))
)
const RelationDetail = lazy(() =>
  import('@/pages/Relations').then((m) => ({ default: m.RelationDetail }))
)

// Lazy load des pages Types de Relations
const RelationTypeList = lazy(() =>
  import('@/pages/RelationTypes').then((m) => ({ default: m.RelationTypeList }))
)
const RelationTypeCreate = lazy(() =>
  import('@/pages/RelationTypes').then((m) => ({ default: m.RelationTypeCreate }))
)
const RelationTypeEdit = lazy(() =>
  import('@/pages/RelationTypes').then((m) => ({ default: m.RelationTypeEdit }))
)

// Lazy load des autres pages
const Audit = lazy(() => import('@/pages/Audit').then((m) => ({ default: m.Audit })))


// Composant de chargement
const PageLoader = () => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '400px',
    }}
  >
    <Spin size="large" tip="Chargement..." />
  </div>
)

// Wrapper pour lazy loading
const LazyPageWrapper = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<PageLoader />}>{children}</Suspense>
)

function App() {
  const { checkAuth } = useAuthStore()

  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  return (
    <ErrorBoundary>
      <Router>
            <Routes>
              {/* Route de login */}
              {isAuthEnabled() && <Route path="/login" element={<Login />} />}

              {/* Route d'erreur d'autorisation */}
              <Route path="/unauthorized" element={<Unauthorized />} />

              {/* Routes protégées */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <AppLayout>
                      <Dashboard />
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Routes CI avec lazy loading */}
              <Route
                path="/ci"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <CIList />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/ci/:id"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <CIDetail />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/ci/create"
                element={
                  <ProtectedRoute requiredPermissions={['ci:create']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <CICreate />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/ci/:id/edit"
                element={
                  <ProtectedRoute requiredPermissions={['ci:update']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <CIEdit />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Routes Classes avec lazy loading */}
              <Route
                path="/classes"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassList />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/classes/hierarchy"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassHierarchy />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/classes/designer"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassSchemaDesigner />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/classes/create"
                element={
                  <ProtectedRoute requiredPermissions={['ci:admin']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassForm />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/classes/:id"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassDetail />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/classes/:id/edit"
                element={
                  <ProtectedRoute requiredPermissions={['ci:admin']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <ClassForm />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Routes Relations avec lazy loading */}
              <Route
                path="/relations"
                element={
                  <ProtectedRoute requiredPermissions={['relation:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationList />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/relations/create"
                element={
                  <ProtectedRoute requiredPermissions={['relation:create']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationCreate />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/relations/:id"
                element={
                  <ProtectedRoute requiredPermissions={['relation:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationDetail />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Routes Types de Relations avec lazy loading */}
              <Route
                path="/relation-types"
                element={
                  <ProtectedRoute requiredPermissions={['relation:manage']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationTypeList />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/relation-types/create"
                element={
                  <ProtectedRoute requiredPermissions={['relation:manage']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationTypeCreate />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/relation-types/:id/edit"
                element={
                  <ProtectedRoute requiredPermissions={['relation:manage']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <RelationTypeEdit />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Route Audit avec lazy loading */}
              <Route
                path="/audit"
                element={
                  <ProtectedRoute requiredPermissions={['ci:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <Audit />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/audit"
                element={
                  <ProtectedRoute requiredPermissions={['admin:read']}>
                    <AppLayout>
                      <LazyPageWrapper>
                        <Audit />
                      </LazyPageWrapper>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute requiredPermissions={['ci:admin']}>
                    <AppLayout>
                      <div>Administration - En développement</div>
                    </AppLayout>
                  </ProtectedRoute>
                }
              />

              {/* Route par défaut */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />

              {/* Route 404 */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
      </Router>
    </ErrorBoundary>
  )
}

export { App }
