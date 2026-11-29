import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './context/useAuth.js'
import { LockScreen } from './features/auth/LockScreen.jsx'
import { LoginPage } from './features/auth/LoginPage.jsx'
import { ProtectedRoute } from './features/auth/ProtectedRoute.jsx'
import './App.css'

const OwnerHome = lazy(() => import('./features/owner/OwnerHome.jsx').then((module) => ({ default: module.OwnerHome })))
const CashierPOS = lazy(() => import('./features/cashier/CashierPOS.jsx').then((module) => ({ default: module.CashierPOS })))
const KitchenDisplay = lazy(() => import('./features/kitchen/KitchenDisplay.jsx').then((module) => ({ default: module.KitchenDisplay })))

// Staff workspaces. Admins may open every station; floor staff only their own.
const WORKSPACES = {
  '/owner': { roles: ['admin'], name: 'Owner', Component: OwnerHome },
  '/cashier': { roles: ['admin', 'cashier'], name: 'Cashier', Component: CashierPOS },
  '/kitchen': { roles: ['admin', 'kitchen'], name: 'Kitchen', Component: KitchenDisplay },
}

const HOME_BY_ROLE = { admin: '/owner', cashier: '/cashier', kitchen: '/kitchen' }

function homePathForRole(role) {
  return HOME_BY_ROLE[role] || '/owner'
}

function getPath() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return WORKSPACES[path] ? path : '/login'
}

function AppContent() {
  const [path, setPath] = useState(getPath)
  const { isLocked, staff, session, shiftRemainingFormatted, unlockScreen, logout } = useAuth()

  // Sync browser back/forward navigation
  useEffect(() => {
    function handlePopState() {
      setPath(getPath())
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function navigate(nextPath, replace = false) {
    const method = replace ? 'replaceState' : 'pushState'
    window.history[method](null, '', nextPath)
    setPath(nextPath)
  }

  // If locked (idle timeout or returning to terminal), present the PIN Lock Screen
  if (isLocked) {
    return (
      <LockScreen
        staff={staff}
        shiftRemainingFormatted={shiftRemainingFormatted}
        onUnlock={unlockScreen}
        onSignOut={() => {
          logout()
          navigate('/login', true)
        }}
      />
    )
  }

  if (path === '/login') {
    return <LoginPage onOpenOwner={(role) => navigate(homePathForRole(role || session?.staff?.role))} />
  }

  const workspace = WORKSPACES[path]
  const { Component } = workspace

  return (
    <ProtectedRoute
      allowedRoles={workspace.roles}
      workspaceName={workspace.name}
      onGoToLogin={() => navigate('/login', true)}
    >
      <Suspense fallback={<main className="app-loading" aria-live="polite">Loading workspace…</main>}>
        <Component />
      </Suspense>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
