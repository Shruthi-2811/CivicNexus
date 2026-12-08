import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { Role } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';

const portalPath: Record<Role, string> = {
  citizen: '/citizen',
  panchayat_official: '/panchayat',
  ngo: '/ngo',
  admin: '/admin',
};

export default function PublicNavbar() {
  const { session, profile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="absolute inset-x-0 top-0 z-40">
      <div className="relative mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" onClick={closeMenu} className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-civic-700 text-white">
            <Landmark aria-hidden="true" className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-civic-800">CivicNexus</span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <Link to="/" className="text-sm font-semibold text-civic-800 hover:text-civic-600">Home</Link>
          <a href="#services" className="text-sm font-semibold text-civic-800 hover:text-civic-600">Services</a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <div className="hidden items-center gap-3 md:flex">
          {session && profile ? (
            <Link to={portalPath[profile.role]} className="rounded-lg bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-civic-600">
              My Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-4 py-2.5 text-sm font-semibold text-civic-800 hover:bg-civic-50">
                Login
              </Link>
              <Link to="/register" className="rounded-lg bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-civic-600">
                Get Started
              </Link>
            </>
          )}
          </div>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-civic-200 bg-white text-civic-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-civic-200 md:hidden"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-home-menu"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
        </button>

        {mobileMenuOpen && (
          <nav id="mobile-home-menu" className="absolute inset-x-4 top-full rounded-2xl border border-slate-200 bg-white p-3 shadow-xl md:hidden">
            <div className="grid gap-1">
              <Link to="/" onClick={closeMenu} className="rounded-lg px-4 py-3 font-semibold text-civic-800 hover:bg-civic-50">Home</Link>
              <a href="#services" onClick={closeMenu} className="rounded-lg px-4 py-3 font-semibold text-civic-800 hover:bg-civic-50">Services</a>
              {session && profile ? (
                <Link to={portalPath[profile.role]} onClick={closeMenu} className="mt-1 rounded-lg bg-civic-700 px-4 py-3 text-center font-bold text-white">
                  My Dashboard
                </Link>
              ) : (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <Link to="/login" onClick={closeMenu} className="rounded-lg border border-civic-200 px-4 py-3 text-center font-bold text-civic-800">Login</Link>
                  <Link to="/register" onClick={closeMenu} className="rounded-lg bg-civic-700 px-4 py-3 text-center font-bold text-white">Get Started</Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
