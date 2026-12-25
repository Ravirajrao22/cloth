import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ShoppingBag,
  Search,
  Home,
  Store,
  PackageSearch,
  User,
  ArrowRightLeft,
} from 'lucide-react';
import { useCustomer } from '../../context/CustomerContext';

export const StorefrontLayout: React.FC = () => {
  const { cartCount, customer } = useCustomer();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#221F1D] flex flex-col">
      {/* Slim Demo Switcher Ribbon */}
      <div className="bg-[#221F1D] text-[#FAF8F5] text-xs px-4 py-2 no-print">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-2">
          <span className="truncate opacity-85">
            Demo mode · Free home delivery over ₹1,999
          </span>
          <div className="inline-flex items-center rounded-full bg-white/10 p-0.5 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] text-[#221F1D] font-semibold px-2.5 py-0.5">
              Customer view
            </span>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1 rounded-full text-white/85 hover:text-white font-medium px-2.5 py-0.5 cursor-pointer transition-colors"
            >
              <ArrowRightLeft className="h-3 w-3" />
              Staff view
            </button>
          </div>
        </div>
      </div>

      {/* Main Storefront Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-[2px] border-b border-[#EAE3DA] no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-2xl bg-[#A94F32] text-white flex items-center justify-center shadow-[0_2px_8px_rgba(169,79,50,0.22)]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="text-[17px] font-bold tracking-tight text-[#221F1D]">
                Vastra
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6F6862]">
                Boutique
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Store navigation">
            {[
              { to: '/', label: 'Home', end: true },
              { to: '/shop', label: 'Shop', end: false },
              { to: '/track', label: 'Track order', end: false },
              { to: '/my-orders', label: 'My orders', end: false },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-4 py-2 rounded-full text-[15px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#F1E9DF] text-[#A94F32] font-semibold'
                      : 'text-[#6F6862] hover:text-[#221F1D] hover:bg-[#F1E9DF]/50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/shop?focus=search"
              className="h-10 w-10 rounded-full bg-white border border-[#EAE3DA] flex items-center justify-center text-[#221F1D] hover:bg-[#F1E9DF]/60 transition-colors"
              aria-label="Search store"
            >
              <Search className="h-4.5 w-4.5" />
            </Link>

            <Link
              to="/my-orders"
              className="hidden sm:inline-flex h-10 px-3.5 rounded-full bg-white border border-[#EAE3DA] items-center gap-2 text-sm font-medium text-[#221F1D] hover:bg-[#F1E9DF]/60 transition-colors"
              aria-label="My orders"
            >
              <User className="h-4 w-4 text-[#5F7A61]" />
              <span>{customer ? customer.name.split(' ')[0] : 'Sign in'}</span>
            </Link>

            <Link
              to="/cart"
              className="relative inline-flex h-10 px-3.5 rounded-full bg-[#A94F32] hover:bg-[#8F4128] text-white items-center gap-2 text-sm font-semibold transition-colors shadow-[0_2px_8px_rgba(169,79,50,0.22)]"
              aria-label={`Shopping bag with ${cartCount} items`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-white text-[#A94F32] text-[11px] font-bold tabular-nums">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Page Content */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:py-8">
        <Outlet />
      </main>

      {/* Clean Boutique Footer */}
      <footer className="bg-white border-t border-[#EAE3DA] py-10 px-4 sm:px-6 lg:px-8 mb-16 md:mb-0 no-print">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="flex items-center gap-2 font-bold text-[#221F1D] text-base mb-2">
              <Sparkles className="h-4 w-4 text-[#A94F32]" />
              Vastra Boutique
            </div>
            <p className="text-[#6F6862] leading-relaxed max-w-xs">
              Thoughtfully curated everyday cottons, handloom kurtas, silk sarees and kids wear
              from our neighbourhood shop.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#221F1D] mb-2.5">Visit & contact</div>
            <p className="text-[#6F6862]">MG Road, Main Market</p>
            <p className="text-[#6F6862]">Open daily · 10:30 AM – 8:30 PM</p>
            <p className="text-[#6F6862] tabular-nums mt-1">+91 98200 12345</p>
          </div>
          <div>
            <div className="font-semibold text-[#221F1D] mb-2.5">Customer care</div>
            <div className="flex flex-col gap-1.5 text-[#6F6862]">
              <Link to="/track" className="hover:text-[#A94F32] w-fit">
                Track your order
              </Link>
              <Link to="/my-orders" className="hover:text-[#A94F32] w-fit">
                My orders
              </Link>
              <Link to="/shop" className="hover:text-[#A94F32] w-fit">
                Browse all styles
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[66px] bg-white border-t border-[#EAE3DA] px-2 flex items-center justify-around shadow-[0_-4px_18px_rgba(34,31,29,0.05)] no-print"
        aria-label="Mobile store navigation"
      >
        {[
          { to: '/', label: 'Home', icon: Home, end: true },
          { to: '/shop', label: 'Shop', icon: Store, end: false },
          { to: '/track', label: 'Track', icon: PackageSearch, end: false },
          { to: '/cart', label: 'Bag', icon: ShoppingBag, end: false, badge: cartCount },
          { to: '/my-orders', label: 'Orders', icon: User, end: false },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 min-w-[58px] py-1.5 px-2 rounded-2xl text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#A94F32] bg-[#F7ECE7]' : 'text-[#6F6862]'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#A94F32] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
