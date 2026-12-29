import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Bug,
  Building2,
  ClipboardCheck,
  Download,
  FileCode2,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  PenTool,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { MODULES, type ModuleId, type PublicDashboardState } from '../shared/catalog';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { apiFetch, clearAuthToken, setUnauthorizedHandler } from './lib/api';
import { AccountantView } from './components/AccountantView';
import { AIPoolView } from './components/AIPoolView';
import { CloudExportView } from './components/CloudExportView';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import { SecretAdminPanel } from './components/SecretAdminPanel';
import { SlotWorkspace } from './components/SlotWorkspace';

type ActiveView = 'overview' | ModuleId | 'ai-pool' | 'export' | 'admin';

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  mod1: ClipboardCheck,
  mod2: Bug,
  mod3: Briefcase,
  mod4: Building2,
  mod5: Wallet,
  mod6: PenTool,
  mod7: ShieldCheck,
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<'loading' | 'locked' | 'authenticated'>('loading');
  const [authConfigured, setAuthConfigured] = useState(true);
  const [state, setState] = useState<PublicDashboardState | null>(null);
  const [view, setView] = useState<ActiveView>('overview');
  const [history, setHistory] = useState<ActiveView[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Secret Admin Panel: tap/click brand title 5 consecutive times within 3 seconds
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const navigate = useCallback((next: ActiveView) => {
    setView((curr) => {
      if (curr === next) return curr;
      setHistory((prev) => [...prev.slice(-12), curr]);
      return next;
    });
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) {
        setView('overview');
        return [];
      }
      const next = prev[prev.length - 1];
      setView(next);
      return prev.slice(0, -1);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadState = useCallback(async () => {
    const data = await apiFetch<PublicDashboardState>('/api/state');
    setState(data);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setState(null);
      setView('overview');
      setHistory([]);
      setAuthConfigured(true);
      setAuthStatus('locked');
      showToast('Session expired — please sign in again / Zaman shiga ya kare.');
    });
    return () => setUnauthorizedHandler(null);
  }, [showToast]);

  useEffect(() => {
    apiFetch<{ configured: boolean; authenticated: boolean }>('/api/auth/status')
      .then((res) => {
        setAuthConfigured(res.configured);
        if (res.authenticated) {
          setAuthStatus('authenticated');
          return loadState();
        }
        setAuthStatus('locked');
        return undefined;
      })
      .catch(() => {
        setAuthStatus('locked');
      });
  }, [loadState]);

  // Apply Dark / AMOLED / Light theme classes cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    const theme = state?.display.theme || 'dark';
    if (theme === 'light') {
      root.classList.remove('dark', 'amoled');
    } else if (theme === 'amoled') {
      root.classList.add('dark', 'amoled');
    } else {
      root.classList.add('dark');
      root.classList.remove('amoled');
    }
  }, [state?.display.theme]);

  const handleTitleTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      navigate('admin');
      showToast('Secret Admin Panel opened / An bude Babban Shafin Sirri');
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 3000);
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error on logout
    }
    clearAuthToken();
    setState(null);
    setView('overview');
    setHistory([]);
    setAuthConfigured(true);
    setAuthStatus('locked');
  };

  if (authStatus === 'loading') {
    return (
      <div className="min-h-screen app-canvas flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading ArewaVault...</div>
      </div>
    );
  }

  if (authStatus === 'locked' || !state) {
    return (
      <LoginScreen
        configured={authConfigured}
        onAuthenticated={() => {
          setAuthStatus('authenticated');
          loadState().catch((err) => showToast(err.message));
        }}
      />
    );
  }

  const activeModule = MODULES.find((m) => m.id === view);

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b app-divider flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleTitleTap}
          title="Tap 5 times for Admin Panel"
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          {!emblemError ? (
            <img
              src="/src/assets/images/arewavault_emblem_1798501722251.jpg"
              alt="ArewaVault"
              referrerPolicy="no-referrer"
              onError={() => setEmblemError(true)}
              className="w-8 h-8 rounded-lg object-cover border border-amber-400/30 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-gold-metallic flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#061A14]" />
            </div>
          )}
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap truncate">
            ArewaVault
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-emerald-900/30 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        <button
          type="button"
          onClick={() => navigate('overview')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
            view === 'overview'
              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/35'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span className="truncate">Overview / Taƙaitawa</span>
        </button>

        <div className="pt-4 pb-1 px-3 text-[11px] font-medium text-slate-500">
          Modules 1–7 / Sashe 1–7
        </div>

        {MODULES.map((m) => {
          const Icon = MODULE_ICONS[m.id];
          const active = view === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => navigate(m.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/35'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm truncate leading-tight">
                  {m.number}. {m.shortEn}
                </span>
                <span className="block text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                  {m.shortHa}
                </span>
              </span>
            </button>
          );
        })}

        <div className="pt-4 pb-1 px-3 text-[11px] font-medium text-slate-500">
          System / Tsari
        </div>

        <button
          type="button"
          onClick={() => navigate('ai-pool')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
            view === 'ai-pool'
              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/35'
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0 text-gold" />
          <span className="truncate">AI Pool / Rumbun AI</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('export')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
            view === 'export'
              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/35'
          }`}
        >
          <FileCode2 className="w-4 h-4 shrink-0" />
          <span className="truncate">Cloud Export / Fitarwa</span>
        </button>
      </nav>

      <div className="p-3 border-t app-divider">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 h-10 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" />
          Lock Vault / Kulle
        </button>
      </div>
    </div>
  );

  const dimOpacity = Math.max(0, Math.min(0.72, ((100 - state.display.brightness) / 80) * 0.72));

  return (
    <div className="min-h-screen app-canvas flex transition-colors duration-150">
      {/* Brightness Dimming Overlay (keeps position: fixed modals & sticky bars intact) */}
      {dimOpacity > 0.005 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[100] bg-black pointer-events-none transition-opacity duration-150"
          style={{ opacity: dimOpacity }}
        />
      )}
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r app-sidebar sticky top-0 h-screen">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r app-sidebar h-full shadow-2xl">
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b app-topbar flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-9 w-9 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-emerald-900/30 cursor-pointer shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleTitleTap}
              className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer lg:hidden"
            >
              ArewaVault
            </button>

            <span className="hidden lg:inline text-sm text-slate-500 dark:text-slate-400 truncate">
              {view === 'overview' && 'Overview / Taƙaitawa'}
              {view === 'ai-pool' && 'AI Pool / Rumbun AI'}
              {view === 'export' && 'Cloud Export / Fitarwa'}
              {view === 'admin' && 'Secret Admin Panel / Babban Shafin Sirri'}
              {activeModule && `${activeModule.number}. ${activeModule.titleEn} / ${activeModule.shortHa}`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => install()}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Install iOS
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-300 dark:border-emerald-900/60 cursor-pointer"
              aria-label="Lock vault"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
          {view === 'overview' && (
            <OverviewView
              state={state}
              onSelectView={(v) => navigate(v as ActiveView)}
              onOpenAdmin={() => navigate('admin')}
            />
          )}
          {activeModule && activeModule.hasSlots && (
            <SlotWorkspace
              key={activeModule.id}
              moduleDef={activeModule}
              state={state}
              onStateUpdate={setState}
              onBack={goBack}
              onNotify={showToast}
            />
          )}
          {view === 'mod7' && (
            <AccountantView
              state={state}
              onStateUpdate={setState}
              onBack={goBack}
              onNotify={showToast}
            />
          )}
          {view === 'ai-pool' && (
            <AIPoolView
              state={state}
              onStateUpdate={setState}
              onBack={goBack}
              onNotify={showToast}
            />
          )}
          {view === 'export' && <CloudExportView onBack={goBack} onNotify={showToast} />}
          {view === 'admin' && (
            <SecretAdminPanel
              state={state}
              onStateUpdate={setState}
              onBack={goBack}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Thumb Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe border-t app-topbar grid grid-cols-4 items-center">
        {(
          [
            { id: 'overview', label: 'Home', icon: LayoutDashboard },
            { id: 'mod4', label: 'Leads', icon: Building2 },
            { id: 'mod5', label: 'Wallets', icon: Wallet },
            { id: 'export', label: 'Export', icon: FileCode2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
                active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* iOS Safari Install Guide */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm border app-surface rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold">Install on iPhone / iPad</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-10 rounded-lg bg-emerald-600 text-white text-sm font-medium cursor-pointer"
            >
              Close / Rufe
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-medium shadow-lg">
          Offline Mode — Cached interface active / Babu intanet
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-5 right-4 z-50 max-w-sm px-4 py-2.5 rounded-lg bg-[#061A14] border border-amber-400/40 text-amber-100 text-xs font-medium shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
