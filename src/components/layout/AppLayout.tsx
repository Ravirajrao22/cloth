import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  ShoppingBag,
  Shirt,
  PackagePlus,
  Truck,
  BarChart3,
  Search,
  MoreHorizontal,
  X,
  RotateCcw,
  UserCircle2,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const navItems = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutGrid, end: true },
  { to: '/sale', label: 'Sale', shortLabel: 'Sale', icon: ShoppingBag, end: false },
  { to: '/products', label: 'Products', shortLabel: 'Products', icon: Shirt, end: false },
  { to: '/stock-in', label: 'Stock in', shortLabel: 'Stock in', icon: PackagePlus, end: false },
  { to: '/suppliers', label: 'Suppliers', shortLabel: 'Suppliers', icon: Truck, end: false },
  { to: '/reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3, end: false },
];

const mobilePrimaryNav = navItems.slice(0, 4);

export const AppLayout: React.FC = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const { db, activeUser, setActiveUserId, resetDemoData } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Keyboard shortcut Cmd/Ctrl+K focuses global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep global search clean when leaving products
  useEffect(() => {
    if (!location.pathname.startsWith('/products')) {
      setGlobalQuery('');
    }
  }, [location.pathname]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const handleReset = () => {
    resetDemoData();
    toast.success('Sample boutique data has been restored.');
  };

  const isMoreActive =
    location.pathname.startsWith('/suppliers') || location.pathname.startsWith('/reports');

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex">
      {/* Slim Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[228px] shrink-0 sticky top-0 h-screen bg-white border-r border-[#EAE3DA] no-print">
        {/* Brand */}
        <div className="px-5 h-[72px] flex items-center gap-3 shrink-0">
          <div className="h-10 w-10 rounded-2xl bg-[#A94F32] text-white flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(169,79,50,0.25)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-[16px] font-bold tracking-tight text-[#221F1D]">
              Vastra
            </div>
            <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#6F6862]">
              Boutique Studio
            </div>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3.5 py-3 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-full px-3.5 min-h-[44px] text-[15px] font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#F1E9DF] text-[#A94F32] font-semibold'
                      : 'text-[#6F6862] hover:bg-[#FAF8F5] hover:text-[#221F1D]'
                  }`
                }
              >
                <Icon className="h-[19px] w-[19px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom staff switcher & reset */}
        <div className="p-3.5 border-t border-[#EAE3DA] space-y-2.5 bg-[#FAF8F5]/60">
          <div className="bg-white border border-[#EAE3DA] rounded-2xl p-2.5">
            <label
              htmlFor="active-staff-select"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6F6862] mb-1 px-1"
            >
              <UserCircle2 className="h-3.5 w-3.5 text-[#5F7A61]" />
              Staff on duty
            </label>
            <select
              id="active-staff-select"
              value={activeUser.id}
              onChange={(e) => {
                setActiveUserId(e.target.value);
                const u = db.staff.find((s) => s.id === e.target.value);
                if (u) toast.info(`Switched to ${u.name} (${u.role})`);
              }}
              className="w-full min-h-[34px] rounded-xl border border-transparent bg-[#FAF8F5] px-2 text-sm font-medium text-[#221F1D] focus:border-[#A94F32]"
            >
              {db.staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-full border border-[#E6DBD0] bg-white px-3 min-h-[36px] text-xs font-medium text-[#6F6862] hover:text-[#221F1D] hover:bg-[#F1E9DF]/60 cursor-pointer transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample data
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Top Header with Search */}
        <header className="sticky top-0 z-30 h-[68px] bg-[#FAF8F5]/95 backdrop-blur-[2px] border-b border-[#EAE3DA]/80 px-4 sm:px-6 lg:px-8 flex items-center gap-3 no-print">
          {/* Mobile Brand mark */}
          <div className="lg:hidden flex items-center gap-2 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-[#A94F32] text-white flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>

          {/* Global search bar */}
          <form onSubmit={handleGlobalSearch} className="flex-1 max-w-lg relative">
            <label htmlFor="global-search" className="sr-only">
              Search catalog, SKU, brand or fabric
            </label>
            <Search className="h-4 w-4 text-[#8C837B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              id="global-search"
              type="search"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search dresses, kurtas, sarees or SKU..."
              className="w-full min-h-[42px] rounded-full border border-[#E6DBD0] bg-white pl-10.5 pr-16 text-[14.5px] text-[#221F1D] placeholder:text-[#988F87] shadow-[0_1px_6px_rgba(34,31,29,0.03)] hover:border-[#D4C6B8] focus:border-[#A94F32] transition-colors"
            />
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#F1E9DF] text-[11px] font-medium text-[#6F6862] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              Ctrl K
            </span>
          </form>

          {/* Right compact user pill */}
          <div className="hidden sm:flex items-center gap-2.5 ml-auto shrink-0">
            <div className="flex items-center gap-2.5 rounded-full bg-white border border-[#EAE3DA] pl-1.5 pr-3.5 py-1 shadow-soft">
              <div className="h-7 w-7 rounded-full bg-[#5F7A61] text-white text-xs font-semibold flex items-center justify-center">
                {activeUser.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="text-xs leading-tight">
                <div className="font-semibold text-[#221F1D]">{activeUser.name}</div>
                <div className="text-[#6F6862]">{activeUser.role}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[68px] bg-white border-t border-[#EAE3DA] px-2 flex items-center justify-around shadow-[0_-4px_18px_rgba(34,31,29,0.05)] no-print"
        aria-label="Mobile navigation"
      >
        {mobilePrimaryNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-w-[60px] py-1.5 px-2.5 rounded-2xl text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#A94F32] bg-[#F7ECE7]' : 'text-[#6F6862]'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[60px] py-1.5 px-2.5 rounded-2xl text-[11px] font-medium cursor-pointer transition-colors ${
            isMoreActive ? 'text-[#A94F32] bg-[#F7ECE7]' : 'text-[#6F6862]'
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end no-print"
          role="dialog"
          aria-modal="true"
          aria-label="More options"
        >
          <div
            className="fixed inset-0 bg-[#221F1D]/35"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl border-t border-[#EAE3DA] p-5 space-y-4 z-10 animate-toast">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#221F1D]">More menu</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-full text-[#6F6862] hover:bg-[#F1E9DF]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NavLink
                to="/suppliers"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-[#EAE3DA] bg-[#FAF8F5] px-4 py-3.5 text-sm font-medium text-[#221F1D]"
              >
                <Truck className="h-5 w-5 text-[#A94F32]" />
                Suppliers
              </NavLink>
              <NavLink
                to="/reports"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-[#EAE3DA] bg-[#FAF8F5] px-4 py-3.5 text-sm font-medium text-[#221F1D]"
              >
                <BarChart3 className="h-5 w-5 text-[#5F7A61]" />
                Reports
              </NavLink>
            </div>

            <div className="pt-2 border-t border-[#EAE3DA] space-y-2.5">
              <label
                htmlFor="mobile-staff-select"
                className="block text-xs font-semibold uppercase tracking-wide text-[#6F6862]"
              >
                Staff on duty
              </label>
              <select
                id="mobile-staff-select"
                value={activeUser.id}
                onChange={(e) => {
                  setActiveUserId(e.target.value);
                  const u = db.staff.find((s) => s.id === e.target.value);
                  if (u) toast.info(`Switched to ${u.name}`);
                }}
                className="w-full min-h-[42px] rounded-xl border border-[#E6DBD0] bg-white px-3 text-sm text-[#221F1D]"
              >
                {db.staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setConfirmResetOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 rounded-full border border-[#E6DBD0] bg-[#FAF8F5] py-2.5 text-sm font-medium text-[#6F6862]"
              >
                <RotateCcw className="h-4 w-4" />
                Reset sample data
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleReset}
        title="Reset sample data?"
        message="This will clear any changes made in this browser and restore the default 30 products, 6 suppliers, and 2 months of boutique history."
        confirmLabel="Reset data"
        tone="danger"
      />
    </div>
  );
};
