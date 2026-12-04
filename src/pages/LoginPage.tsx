import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Eye,
  EyeOff,
  FileDown,
  Kanban,
  KeyRound,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export function LoginPage() {
  const { user, loading, login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from || '/';

  if (!loading && user) {
    return <Navigate to={from} replace />;
  }

  function fillDemoCredentials() {
    setMode('login');
    setEmail('alex@personalcrm.local');
    setPassword('crm12345');
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        showToast('Welcome back!');
      } else {
        await register(name, email, password);
        showToast('Local account created!');
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f1ea] flex flex-col justify-center px-4 py-10">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Quirky Brand Showcase */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#ecad0a] border-2 border-slate-900 shadow-[3px_3px_0_#0f172a] -rotate-3 flex items-center justify-center text-slate-900 font-display font-bold text-sm tracking-wider">
              CRM
            </div>
            <div>
              <span className="font-display font-bold text-2xl tracking-tight text-slate-900">
                Personal CRM
              </span>
              <div className="text-xs font-semibold text-slate-600">
                Local SQLite · Fast & Private
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 leading-tight">
              Your deal HQ, without the cloud bloat.
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Sign in to track your accounts, drag deals across stages, export clean PDFs, and
              chat with your built-in CRM Agent.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="quirky-card-sm p-3.5 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-sky-100 border-2 border-slate-900 text-[#1882b4] flex items-center justify-center">
                <Kanban className="w-4 h-4" />
              </div>
              <div className="text-xs font-display font-bold text-slate-900">Visual Pipeline</div>
              <p className="text-[11px] text-slate-600">Drag-and-drop deals with live forecasts.</p>
            </div>

            <div className="quirky-card-sm p-3.5 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-[#ecad0a]/30 border-2 border-slate-900 text-slate-900 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div className="text-xs font-display font-bold text-slate-900">CRM Agent</div>
              <p className="text-[11px] text-slate-600">Query metrics & log updates fast.</p>
            </div>

            <div className="quirky-card-sm p-3.5 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-white border-2 border-slate-900 text-[#753991] flex items-center justify-center">
                <FileDown className="w-4 h-4" />
              </div>
              <div className="text-xs font-display font-bold text-slate-900">PDF Reports</div>
              <p className="text-[11px] text-slate-600">One-click sales & account exports.</p>
            </div>
          </div>
        </div>

        {/* Right Login / Register Card */}
        <div className="lg:col-span-6">
          <div className="quirky-card p-6 sm:p-7 space-y-5">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-sm font-display font-bold rounded-md transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 text-sm font-display font-bold rounded-md transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-display font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Your Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border-2 border-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-display font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@personalcrm.local"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border-2 border-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-display font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border-2 border-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border-2 border-rose-600 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="quirky-btn-primary w-full py-2.5 px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {submitting
                    ? mode === 'login'
                      ? 'Signing in...'
                      : 'Creating account...'
                    : mode === 'login'
                      ? 'Sign In to Workspace'
                      : 'Create Local Account'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Demo Credentials Box */}
            <div className="pt-4 border-t-2 border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-bold text-slate-800 inline-flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-[#ecad0a]" />
                  <span>Default Local Login</span>
                </div>
                <div className="font-mono text-[11px] text-slate-700">
                  alex@personalcrm.local / crm12345
                </div>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="quirky-btn-amber px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              >
                Fill Demo Login
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
