import React from 'react';
import { ArrowRight, Download, KeyRound, ShieldCheck, Wallet } from 'lucide-react';
import { MODULES, type ModuleId, type PublicDashboardState } from '../../shared/catalog';

interface OverviewViewProps {
  state: PublicDashboardState;
  onSelectView: (view: string) => void;
  onOpenAdmin: () => void;
}

const STATUS_LABEL: Record<string, { en: string; ha: string; cls: string }> = {
  active: { en: 'Active', ha: 'Yana Aiki', cls: 'text-emerald-700 dark:text-emerald-400' },
  resting: { en: 'Resting', ha: 'Yana Hutawa', cls: 'text-amber-700 dark:text-amber-400' },
  stopped: { en: 'Stopped', ha: 'A Kashe', cls: 'text-red-700 dark:text-red-400' },
  paused_verification: {
    en: 'Verify Needed',
    ha: 'Ana Jiran Tabbaci',
    cls: 'text-amber-700 dark:text-amber-400',
  },
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  onSelectView,
  onOpenAdmin,
}) => {
  return (
    <div className="space-y-8">
      {/* Executive Welcome */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b app-divider">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-gold mb-1.5">
            Control Overview / Babban Shafin Gudanarwa
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight heading-balance">
            Seven-Engine Operations &amp; Cloud Suite
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Manage isolated 8-slot accounts, generate encrypted EVM wallets, draft bilingual content, and export the full Python suite for 24/7 hosting. / Sarrafa asusu masu zaman kansu, kirkiri walat na EVM, kuma fitar da fayilolin Python don cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectView('export')}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export Python / Fitar da Python
          </button>
          <button
            type="button"
            onClick={() => onSelectView('ai-pool')}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4 text-gold" />
            AI Pool ({state.totals.configuredAiKeys}/5)
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border app-surface rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-emerald-900/35 overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total Earnings / Kudin Shiga
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 text-emerald-700 dark:text-emerald-400">
            ${state.totals.totalEarningsUsd.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {state.totals.totalTasks} ledger entries / shigarwa
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Connected Slots / Ramuka
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
            {state.totals.connectedSlots}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across Modules 1–6 / Sashi 1–6
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            EVM Wallets / Walat na EVM
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 text-gold">
            {state.totals.walletCount} / 8
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Encrypted at rest / A boye
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            B2B Leads / Bayanan Kasuwa
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5">
            {state.totals.leadCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Ready for CSV export / CSV
          </p>
        </div>
      </div>

      {/* 7-Module Live Directory Table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Seven Engine Modules / Injina 7 na Aiki
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tap the header brand title 5 times to open the Secret Admin Panel / Danna sunan manhaja sau 5 don bude Babban Shafin Sirri.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            Open Engine Monitor / Duba Yanayin Injina →
          </button>
        </div>

        <div className="border app-surface rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b app-divider text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 w-16">#</th>
                <th className="py-3 px-4">Module / Sashi</th>
                <th className="py-3 px-4">Mode / Yanayi</th>
                <th className="py-3 px-4">State / Matsayi</th>
                <th className="py-3 px-4 text-right">Tasks / Ayyuka</th>
                <th className="py-3 px-4 text-right">USD</th>
                <th className="py-3 px-4 text-right">Open / Bude</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-900/30 text-sm">
              {MODULES.map((mod) => {
                const eng = state.engines.find((e) => e.id === mod.id);
                const statusMeta = STATUS_LABEL[eng?.status || 'stopped'];
                return (
                  <tr
                    key={mod.id}
                    className="hover:bg-slate-50 dark:hover:bg-emerald-950/25 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {mod.number}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{mod.titleEn}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{mod.titleHa}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {mod.zeroLogin
                        ? 'Autonomous (No Login) / Kai tsaye'
                        : mod.hasSlots
                        ? `${mod.platforms.length} Platforms · 8 Slots`
                        : 'Schedule & Telegram'}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium ${statusMeta.cls}`}>
                      {statusMeta.en} / {statusMeta.ha}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {eng?.tasksCompleted ?? 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      ${(eng?.earningsUsd ?? 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectView(mod.id as ModuleId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Manage
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Vault Safeguard Note */}
      <div className="border app-surface rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div className="text-sm">
            <div className="font-medium">
              Encrypted Storage Ready / Ma&apos;ajin Bayanai Mai Rufewa
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Saved under <span className="font-mono">./storage/vault_data.json</span> with AES-256-GCM field encryption
              {state.encryptionSource === 'env'
                ? ' using STORAGE_ENCRYPTION_KEY.'
                : ' (ephemeral session key — set STORAGE_ENCRYPTION_KEY in Secrets for persistent decryption across restarts).'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectView('mod5')}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Wallet className="w-3.5 h-3.5 text-gold" />
          Generate EVM Wallet / Kirkiri Walat
        </button>
      </div>
    </div>
  );
};
