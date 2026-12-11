import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, LayoutDashboard, LogOut, Server } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NavItem = ({ to, icon: Icon, label, end = false }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      `inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        isActive ? 'bg-zinc-100 text-ink' : 'text-zinc-500 hover:bg-zinc-50 hover:text-ink'
      }`
    }
  >
    <Icon className="h-4 w-4" strokeWidth={1.75} />
    <span className="hidden sm:inline">{label}</span>
  </NavLink>
);

const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-ink text-white">
                <Activity className="h-4 w-4" strokeWidth={2} />
              </span>
              <span className="text-sm font-semibold tracking-tight text-ink">OpsLog</span>
              <span className="hidden rounded-full border border-line px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500 md:inline">
                Incident tracker
              </span>
            </Link>

            <nav className="flex items-center gap-1">
              <NavItem to="/" icon={LayoutDashboard} label="Dashboard" end />
              <NavItem to="/services" icon={Server} label="Services" />
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-ink">{user?.name}</p>
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">{user?.role}</p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-zinc-50 text-xs font-semibold text-zinc-600">
              {initials}
            </div>
            <button type="button" className="btn-ghost" onClick={handleLogout} title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
