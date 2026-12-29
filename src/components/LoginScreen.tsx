import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';

interface LoginScreenProps {
  configured: boolean;
  onAuthenticated: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ configured, onAuthenticated }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/auth/login' : '/api/auth/setup';
      const payload = configured ? { password } : { password, confirm: confirmPassword };
      const res = await apiFetch<{ ok: boolean; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen app-canvas flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 items-stretch border app-surface rounded-2xl overflow-hidden shadow-2xl shadow-black/20">
        {/* Left Visual Identity Panel */}
        <div className="relative bg-[#061A14] text-slate-100 p-8 sm:p-10 flex flex-col justify-between min-h-[260px]">
          <div className="flex items-center gap-3">
            {!imgError ? (
              <img
                src="/src/assets/images/arewavault_emblem_1798501722251.jpg"
                alt="ArewaVault metallic gold and emerald shield emblem"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-12 h-12 rounded-xl object-cover border border-amber-400/30 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gold-metallic flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6 text-[#061A14]" />
              </div>
            )}
            <span className="font-display text-xl font-bold tracking-tight text-amber-200 whitespace-nowrap">
              ArewaVault
            </span>
          </div>

          <div className="mt-10 lg:mt-0 space-y-4">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white heading-balance">
              Multi-Engine Automation & Control Suite
            </h1>
            <p className="text-sm text-emerald-100/80 leading-relaxed">
              Tsarin Ayyuka Masu Zaman Kansu — English &amp; Hausa workspace with encrypted local storage, 7 isolated modules, and ready-to-deploy cloud export.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-emerald-800/60 flex items-center gap-3 text-xs text-emerald-200/75">
            <Lock className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Server-side salted hash verification / Tabbatar da kalmar sirri a uwar garke</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-8">
            <p className="text-xs font-medium text-gold mb-2">
              {configured ? 'Protected Vault / Ma\'ajiya Mai Tsaro' : 'First-Run Setup / Saita Na Farko'}
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              {configured ? 'Unlock Workspace' : 'Create Admin Password'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {configured
                ? 'Shigar da kalmar sirri ta gudanarwa don budewa.'
                : 'Zabi kalmar sirri (akalla haruffa 8) don kulle wannan ma\'ajiya. Ana adana ta a boye a uwar garke.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="vault-password" className="block text-sm font-medium mb-1.5">
                {configured ? 'Password / Kalmar Sirri' : 'New Admin Password / Sabuwar Kalmar Sirri'}
              </label>
              <div className="relative">
                <input
                  id="vault-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={configured ? 'current-password' : 'new-password'}
                  placeholder="Enter password / Shigar da kalmar sirri"
                  required
                  className="w-full h-11 px-3.5 pr-11 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!configured && (
              <div>
                <label htmlFor="vault-password-confirm" className="block text-sm font-medium mb-1.5">
                  Confirm Password / Maimaita Kalmar Sirri
                </label>
                <input
                  id="vault-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Repeat password / Maimaita kalmar sirri"
                  required
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {submitting
                ? 'Verifying... / Ana tantancewa...'
                : configured
                ? 'Unlock Dashboard / Bude Shafi'
                : 'Save & Unlock / Ajiye Kuma Bude'}
            </button>
          </form>

          {!configured && (
            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Tip: Before deploying publicly, you can also set <span className="font-mono">APP_ADMIN_PASSWORD</span> in your host&apos;s Secrets panel.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
