import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { UserRole } from '../types/models';

export const Navbar: React.FC = () => {
  const { firebaseUser, isEmailVerified, role } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const portalPath =
    role === UserRole.ADMIN
      ? '/admin'
      : role === UserRole.TECHNICIAN
        ? '/technician'
        : '/customer';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
      isActive
        ? 'text-[#0B1D39] border-[#0891B2]'
        : 'text-slate-600 border-transparent hover:text-[#0B1D39] hover:border-slate-300'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0B1D39] whitespace-nowrap shrink-0"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#0B1D39" />
            <path d="M7 15.5L12 7L17 15.5" stroke="#22D3EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="14.5" r="1.5" fill="#FFFFFF" />
          </svg>
          <span className="font-display">Anam Networks</span>
        </Link>

        {/* Zone 2: 5 concise single-line text links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          <NavLink to="/internet" className={navLinkClass}>
            Internet
          </NavLink>
          <NavLink to="/cctv" className={navLinkClass}>
            CCTV
          </NavLink>
          <NavLink to="/shop" className={navLinkClass}>
            Shop
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            About
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
        </nav>

        {/* Zone 3: Cart trigger + 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open shopping cart with ${itemCount} items`}
            className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 hover:text-[#0B1D39] transition-colors"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {itemCount > 0 && (
              <span className="ml-1.5 text-xs font-mono font-semibold tabular-nums text-[#0891B2]">
                {itemCount}
              </span>
            )}
          </button>

          {firebaseUser && isEmailVerified ? (
            <Link
              to={portalPath}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142F59] transition-colors whitespace-nowrap shrink-0"
            >
              My Portal
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142F59] transition-colors whitespace-nowrap shrink-0"
            >
              Portal Login
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {[
              { to: '/internet', label: 'Internet Services' },
              { to: '/cctv', label: 'CCTV Services' },
              { to: '/shop', label: 'Hardware Shop' },
              { to: '/about', label: 'About Us' },
              { to: '/contact', label: 'Contact & Coverage' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0B1D39]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="pt-2 border-t border-slate-200 flex gap-2">
            {firebaseUser && isEmailVerified ? (
              <Link
                to={portalPath}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-lg bg-[#0B1D39] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Open My Portal
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg bg-[#0B1D39] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
