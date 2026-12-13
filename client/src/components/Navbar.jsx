import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isDoctor = user?.role === 'doctor';
  const homePath = isDoctor ? '/doctor' : '/';

  const linkClass = (path) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      location.pathname === path
        ? 'bg-teal-50 text-teal-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to={homePath} className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-sm font-bold text-white">
              S
            </span>
            <span>Sweety</span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-1">
            {isDoctor ? (
              <Link to="/doctor" className={linkClass('/doctor')}>
                Assigned Patients
              </Link>
            ) : (
              <>
                <Link to="/" className={linkClass('/')}>
                  Readings
                </Link>
                <Link to="/reports" className={linkClass('/reports')}>
                  Reports
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-sm text-slate-600 sm:inline-flex">
            <span>
              Hi, <span className="font-medium text-slate-900">{user?.name}</span>
            </span>
            {isDoctor && (
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
                Doctor
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
