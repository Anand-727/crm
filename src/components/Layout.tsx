import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bot,
  Building2,
  Briefcase,
  Kanban,
  LayoutDashboard,
  LogOut,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import { AgentDrawer } from './AgentDrawer';
import { QuickSearchModal } from './QuickSearchModal';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/deals', label: 'Deals', icon: Briefcase, end: false },
  { to: '/pipeline', label: 'Pipeline', icon: Kanban, end: false },
];

export function Layout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [agentOpen, setAgentOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  async function handleLogout() {
    await logout();
    showToast('Signed out');
    navigate('/login');
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAgentOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f1ea] text-slate-900">
      <header className="sticky top-0 z-30 bg-white border-b-2 border-slate-900">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <NavLink to="/" className="flex items-center gap-3 shrink-0 group">
            <div className="w-9 h-9 rounded-lg bg-[#ecad0a] border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] -rotate-3 group-hover:rotate-0 transition-transform flex items-center justify-center text-slate-900 font-display font-bold text-xs tracking-wider">
              CRM
            </div>
            <div className="hidden sm:block">
              <span className="font-display font-bold text-lg tracking-tight text-slate-900">
                Personal CRM
              </span>
            </div>
          </NavLink>

          <nav aria-label="Main navigation" className="flex items-center gap-1.5 overflow-x-auto py-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap border-2 ${
                    isActive
                      ? 'bg-[#209dd7] text-white border-slate-900 shadow-[2px_2px_0_#0f172a]'
                      : 'text-slate-700 border-transparent hover:border-slate-900 hover:bg-[#f4f1ea]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Quick search (Ctrl+K)"
              aria-label="Quick search"
              className="quirky-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-700" />
              <span className="hidden lg:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              title="Open CRM Agent (Ctrl+J)"
              className="quirky-btn-amber group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-bold cursor-pointer"
            >
              <Bot className="w-4 h-4 group-hover:animate-[gentle-wiggle_0.35s_ease-in-out]" />
              <span className="hidden md:inline">CRM Agent</span>
            </button>

            {user && (
              <div className="hidden xl:flex items-center gap-2 text-xs font-semibold text-slate-800 bg-[#f4f1ea] border-2 border-slate-900 px-2.5 py-1 rounded-full">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                <span>{user.name}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="quirky-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-700" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-7">
        <Outlet />
      </main>

      <AgentDrawer open={agentOpen} onClose={() => setAgentOpen(false)} />
      <QuickSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
