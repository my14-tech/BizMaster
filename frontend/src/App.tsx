import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { AppLayout } from './layouts/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
)
const ProductsPage = lazy(() =>
  import('./pages/ProductsPage').then((module) => ({ default: module.ProductsPage })),
)
const CustomersPage = lazy(() =>
  import('./pages/CustomersPage').then((module) => ({ default: module.CustomersPage })),
)
const SuppliersPage = lazy(() =>
  import('./pages/SuppliersPage').then((module) => ({ default: module.SuppliersPage })),
)
const InvoicesPage = lazy(() =>
  import('./pages/InvoicesPage').then((module) => ({ default: module.InvoicesPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const EmployeesPage = lazy(() =>
  import('./pages/EmployeesPage').then((module) => ({ default: module.EmployeesPage })),
)
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((module) => ({ default: module.ReportsPage })),
)
const TransactionsPage = lazy(() =>
  import('./pages/TransactionsPage').then((module) => ({ default: module.TransactionsPage })),
)
const ReceivablesPage = lazy(() =>
  import('./pages/ReceivablesPage').then((module) => ({ default: module.ReceivablesPage })),
)
const PayablesPage = lazy(() =>
  import('./pages/PayablesPage').then((module) => ({ default: module.PayablesPage })),
)
const PurchasesPage = lazy(() =>
  import('./pages/PurchasesPage').then((module) => ({ default: module.PurchasesPage })),
)
const SupplierDetailsPage = lazy(() =>
  import('./pages/SupplierDetailsPage').then((module) => ({ default: module.SupplierDetailsPage })),
)

function ModuleLoading() {
  return (
    <div role="status" className="flex min-h-64 items-center justify-center text-sm text-slate-500">
      Loading module…
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Suspense fallback={<ModuleLoading />}><DashboardPage /></Suspense>} />
          <Route path="/products" element={<Suspense fallback={<ModuleLoading />}><ProductsPage /></Suspense>} />
          <Route path="/inventory" element={<Suspense fallback={<ModuleLoading />}><ProductsPage view="inventory" /></Suspense>} />
          <Route path="/customers" element={<Suspense fallback={<ModuleLoading />}><CustomersPage /></Suspense>} />
          <Route path="/suppliers" element={<Suspense fallback={<ModuleLoading />}><SuppliersPage /></Suspense>} />
          <Route path="/suppliers/:supplierId" element={<Suspense fallback={<ModuleLoading />}><SupplierDetailsPage /></Suspense>} />
          <Route path="/invoices" element={<Suspense fallback={<ModuleLoading />}><InvoicesPage /></Suspense>} />
          <Route path="/receivables" element={<Suspense fallback={<ModuleLoading />}><ReceivablesPage /></Suspense>} />
          <Route path="/payables" element={<Suspense fallback={<ModuleLoading />}><PayablesPage /></Suspense>} />
          <Route path="/purchases" element={<Suspense fallback={<ModuleLoading />}><PurchasesPage /></Suspense>} />
          <Route path="/transactions" element={<Suspense fallback={<ModuleLoading />}><TransactionsPage /></Suspense>} />
          <Route path="/expenses" element={<Suspense fallback={<ModuleLoading />}><TransactionsPage fixedType="EXPENSE" /></Suspense>} />
          <Route path="/employees" element={<Suspense fallback={<ModuleLoading />}><EmployeesPage /></Suspense>} />
          <Route path="/reports" element={<Suspense fallback={<ModuleLoading />}><ReportsPage /></Suspense>} />
          <Route path="/settings" element={<Suspense fallback={<ModuleLoading />}><SettingsPage /></Suspense>} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default App
