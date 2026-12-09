import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLE_NAVIGATION } from '../config/navigation';

export const Navbar = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navItems = user && ROLE_NAVIGATION[user.role] ? ROLE_NAVIGATION[user.role] : [];

  const getRoleBadgeClass = (role) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-slate-900 text-emerald-300 border-slate-800';
      case 'DONOR':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'RECIPIENT':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const userInitial = user?.name?.trim()?.slice(0, 1)?.toUpperCase() || 'E';

  return (
    <header className="sticky top-0 z-50 pt-3 px-4 sm:px-6 lg:px-8 pointer-events-none">
      <div className="max-w-7xl mx-auto pointer-events-auto">
        <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/90 shadow-sm shadow-slate-900/5 px-4 sm:px-5">
          <div className="flex justify-between h-15 items-center gap-4">
            {/* Logo & Brand */}
            <div className="flex items-center shrink-0">
              <Link to="/" className="flex items-center space-x-2.5 group">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-sm shadow-emerald-600/20 group-hover:scale-105 transition-transform duration-200">
                  <svg
                    className="w-5 h-5 fill-current"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5c0 2.2 1.8 4 4 4 1.1 0 2.1-.4 2.8-1.2.7-.8 1.2-1.8 1.2-2.8 0-1.5-1.5-2.5-3-2.5-.5 0-1 .2-1.4.5C6.4 8.7 11 7 17 8z" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="font-display font-bold text-lg tracking-tight text-slate-900 group-hover:text-emerald-700 transition-colors leading-none">
                    Eco<span className="text-emerald-600">Bite</span>
                  </span>
                  <span className="font-mono text-[9px] uppercase font-semibold tracking-widest text-slate-400 mt-0.5">
                    Food Rescue
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation */}
            {isAuthenticated && (
              <nav className="hidden md:flex items-center space-x-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
                {navItems.map((item, idx) => {
                  const isActive = item.path && location.pathname === item.path;

                  if (item.disabled) {
                    return (
                      <span
                        key={idx}
                        className="px-3 py-1.5 text-xs font-medium text-slate-400 cursor-not-allowed flex items-center space-x-1.5 select-none"
                      >
                        <span>{item.label}</span>
                        <span className="font-mono text-[10px] font-semibold bg-white text-slate-400 border border-slate-200 px-1.5 py-0.5 rounded-full">
                          {item.badge || 'Soon'}
                        </span>
                      </span>
                    );
                  }

                  return (
                    <Link
                      key={idx}
                      to={item.path}
                      className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-white text-emerald-700 font-semibold shadow-xs ring-1 ring-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            )}

            {/* User info & Actions */}
            <div className="hidden md:flex items-center space-x-2.5 shrink-0">
              {isAuthenticated ? (
                <div className="flex items-center space-x-2.5">
                  <div className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-xl bg-slate-50/90 border border-slate-200/80">
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                      {userInitial}
                    </div>
                    <div className="text-left leading-tight">
                      <p className="text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                        {user?.name}
                      </p>
                      <span
                        className={`inline-block mt-0.5 font-mono text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded-md border ${getRoleBadgeClass(
                          user?.role
                        )}`}
                      >
                        {user?.role}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-700 hover:bg-rose-50 hover:border-rose-200 rounded-xl border border-slate-200/90 bg-white/80 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Link
                    to="/login"
                    className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-emerald-700 rounded-xl hover:bg-emerald-50 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile hamburger button */}
            <div className="flex md:hidden items-center">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                type="button"
                className="p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-slate-100 focus:outline-none transition-colors"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile menu dropdown */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-slate-200/80 pt-3 pb-4 space-y-3">
              {isAuthenticated ? (
                <>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {userInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
                        <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full border shrink-0 ${getRoleBadgeClass(
                        user?.role
                      )}`}
                    >
                      {user?.role}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {navItems.map((item, idx) => {
                      const isActive = item.path && location.pathname === item.path;

                      if (item.disabled) {
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between px-3 py-2 text-sm text-slate-400"
                          >
                            <span>{item.label}</span>
                            <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-full">
                              {item.badge || 'Soon'}
                            </span>
                          </div>
                        );
                      }

                      return (
                        <Link
                          key={idx}
                          to={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200/70'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full text-center py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-xl border border-slate-200"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full text-center py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs"
                  >
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
