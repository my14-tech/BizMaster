import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bell,
  Boxes,
  Building2,
  ChevronDown,
  CircleDollarSign,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Users,
  WalletCards,
  X,
  UserRound,
  BarChart3,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BusinessCurrencyProvider } from '../context/BusinessCurrencyContext'
import { api } from '../services/api'

const navigation = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Products', to: '/products', icon: Package },
  { name: 'Inventory', to: '/inventory', icon: Boxes },
  { name: 'Customers', to: '/customers', icon: Users },
  { name: 'Suppliers', to: '/suppliers', icon: Building2 },
  { name: 'Invoices', to: '/invoices', icon: ReceiptText },
  { name: 'Receivables', to: '/receivables', icon: ArrowDownLeft },
  { name: 'Payables', to: '/payables', icon: ArrowUpRight },
  { name: 'Transactions', to: '/transactions', icon: CircleDollarSign },
  { name: 'Expenses', to: '/expenses', icon: WalletCards },
  { name: 'Purchases', to: '/purchases', icon: ShoppingCart },
  { name: 'Employees', to: '/employees', icon: UserRound },
  { name: 'Reports', to: '/reports', icon: BarChart3 },
  { name: 'Settings', to: '/settings', icon: Settings },
]

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const { user, activeBusiness, businesses, selectBusiness, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      logout()
      navigate('/login', { replace: true })
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <span className="text-lg font-bold text-slate-900">Business Master</span>
        <button
          type="button"
          className="rounded-md p-1 text-slate-500 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {navigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <item.icon size={18} />
            {item.name}
          </NavLink>
        ))}
      </nav>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200 bg-white lg:block">
        {sidebar}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="relative h-full w-72 border-r border-slate-200 bg-white">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>

            {businesses.length > 1 ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"
                >
                  {activeBusiness?.name ?? 'Select business'}
                  <ChevronDown size={16} />
                </button>
                {profileOpen && (
                  <div className="absolute left-0 top-11 w-64 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                    {businesses.map((business) => (
                      <button
                        type="button"
                        key={business.id}
                        onClick={() => {
                          selectBusiness(business)
                          setProfileOpen(false)
                        }}
                        className="w-full rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
                      >
                        {business.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-800">
                {activeBusiness?.name ?? 'Business Master'}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                aria-label="Search"
                placeholder="Search"
                className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <button type="button" onClick={() => navigate('/dashboard')} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="View payment due reminders" title="View payment due reminders">
              <Bell size={19} />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
                aria-label="Open profile menu"
              >
                {user?.name?.slice(0, 1).toUpperCase() ?? 'U'}
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-11 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-sm font-semibold text-slate-800">{user?.name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <BusinessCurrencyProvider key={activeBusiness?.id ?? 'no-business'}>
            <Outlet />
          </BusinessCurrencyProvider>
        </main>
      </div>
    </div>
  )
}
