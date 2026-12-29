import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Moon,
  Pause,
  Play,
  Send,
  Square,
  Sun,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  MODULES,
  type DisplayTheme,
  type EngineStatus,
  type PublicDashboardState,
} from '../../shared/catalog';
import { apiFetch } from '../lib/api';

interface SecretAdminPanelProps {
  state: PublicDashboardState;
  onStateUpdate: (next: PublicDashboardState) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export const SecretAdminPanel: React.FC<SecretAdminPanelProps> = ({
  state,
  onStateUpdate,
  onBack,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [syncedAtMs, setSyncedAtMs] = useState(() => Date.now());
  const [localBrightness, setLocalBrightness] = useState(state.display.brightness);
  const brightnessTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSyncedAtMs(Date.now());
  }, [state.engines]);

  useEffect(() => {
    setLocalBrightness(state.display.brightness);
  }, [state.display.brightness]);

  // Live countdown ticker for resting engines
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (brightnessTimerRef.current) window.clearTimeout(brightnessTimerRef.current);
    };
  }, []);

  const handleRunAll = async () => {
    setBusyId('run-all');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/engines/run-all', {
        method: 'POST',
      });
      onStateUpdate(res.state);
      onNotify('All 7 engines activated / An kunna dukkan injina 7');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Override failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleEngine = async (engineId: string, status: EngineStatus) => {
    setBusyId(engineId);
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>(
        `/api/engines/${engineId}/toggle`,
        {
          method: 'POST',
          body: JSON.stringify({ status }),
        }
      );
      onStateUpdate(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDisplayChange = async (patch: { theme?: DisplayTheme; brightness?: number }) => {
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/settings/display', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      onStateUpdate(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Display setting failed.');
    }
  };

  const handleAutoFix = async (diagId: string) => {
    setBusyId(diagId);
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>(
        `/api/diagnostics/${diagId}/autofix`,
        { method: 'POST' }
      );
      onStateUpdate(res.state);
      onNotify('Auto-Fixed / An Gyara');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Auto-fix failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLedger = async (id: string) => {
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>(`/api/ledger/${id}`, {
        method: 'DELETE',
      });
      onStateUpdate(res.state);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleTelegramDispatch = async () => {
    setBusyId('tg');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/telegram/send', {
        method: 'POST',
      });
      onStateUpdate(res.state);
      onNotify('Summary sent to Telegram / An aika rahoton Telegram');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Telegram send failed.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.ledger.filter((row) => {
      if (moduleFilter !== 'all' && row.moduleId !== moduleFilter) return false;
      if (!q) return true;
      return (
        row.platform.toLowerCase().includes(q) ||
        row.summaryEn.toLowerCase().includes(q) ||
        row.summaryHa.toLowerCase().includes(q)
      );
    });
  }, [state.ledger, search, moduleFilter]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b app-divider">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline mb-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back / Koma Baya
          </button>
          <p className="text-xs font-medium text-gold">
            Hidden Operator Console / Babban Shafin Sirri
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
            Secret Admin Panel &amp; Live Engine Monitor
          </h1>
        </div>

        <button
          type="button"
          onClick={handleRunAll}
          disabled={busyId === 'run-all'}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-gold-metallic text-[#061A14] font-semibold text-sm shadow-sm hover:opacity-95 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Zap className="w-4 h-4" />
          Run All Engines Now / Kunna Dukkan Ayyuka Yanzu
        </button>
      </div>

      {/* 1. Live 7-Engine Real-Time Status Monitor */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold">
          Live 7-Engine Status Board / Yanayin Injina 7 Kai Tsaye
        </h2>
        <div className="border app-surface rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b app-divider text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Engine / Inji</th>
                <th className="py-3 px-4">Status / Matsayi</th>
                <th className="py-3 px-4">Current Activity / Aikin Yanzu</th>
                <th className="py-3 px-4 text-right">Tasks</th>
                <th className="py-3 px-4 text-right">Earnings</th>
                <th className="py-3 px-4 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-900/30 text-sm">
              {state.engines.map((eng) => {
                const elapsedSec = Math.max(0, Math.floor((nowMs - syncedAtMs) / 1000));
                const remain = Math.max(0, eng.restRemainingSec - elapsedSec);
                const statusBadge =
                  eng.status === 'active'
                    ? { text: 'ACTIVE / YANA AIKI YANZU', cls: 'text-emerald-600 dark:text-emerald-400' }
                    : eng.status === 'resting'
                    ? {
                        text: `RESTING / YANA HUTAWA (${remain}s)`,
                        cls: 'text-amber-600 dark:text-amber-400',
                      }
                    : eng.status === 'paused_verification'
                    ? {
                        text: 'VERIFY / AN TSAYA DON TABBATARWA',
                        cls: 'text-amber-600 dark:text-amber-400',
                      }
                    : { text: 'STOPPED / A KASHE YAKE', cls: 'text-red-600 dark:text-red-400' };

                return (
                  <tr key={eng.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-medium">
                        {eng.number}. {eng.nameEn}
                      </div>
                      <div className="text-xs text-slate-500">{eng.nameHa}</div>
                    </td>
                    <td className={`py-3.5 px-4 text-xs font-semibold tabular-nums ${statusBadge.cls}`}>
                      {statusBadge.text}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{eng.currentTaskEn}</div>
                      <div className="text-slate-500">{eng.currentTaskHa}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                      {eng.tasksCompleted}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                      ${eng.earningsUsd.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => handleToggleEngine(eng.id, 'active')}
                        disabled={busyId === eng.id}
                        title="Activate"
                        className="h-8 w-8 inline-flex items-center justify-center rounded border border-slate-300 dark:border-emerald-900/60 hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleEngine(eng.id, 'resting')}
                        disabled={busyId === eng.id}
                        title="Rest"
                        className="h-8 w-8 inline-flex items-center justify-center rounded border border-slate-300 dark:border-emerald-900/60 hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleEngine(eng.id, 'stopped')}
                        disabled={busyId === eng.id}
                        title="Stop"
                        className="h-8 w-8 inline-flex items-center justify-center rounded border border-slate-300 dark:border-emerald-900/60 hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Display Controls */}
      <section className="border app-surface rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <h2 className="font-display text-base font-semibold">
            Display Controls / Saitin Haske da Launi
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'dark', label: 'Dark Mode', icon: Moon },
                { id: 'amoled', label: 'AMOLED Black', icon: Moon },
                { id: 'light', label: 'Light Mode', icon: Sun },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = state.display.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleDisplayChange({ theme: id })}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-full lg:w-72 space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Brightness / Hasken Allo</span>
            <span className="font-mono tabular-nums">{localBrightness}%</span>
          </div>
          <input
            type="range"
            min={20}
            max={100}
            value={localBrightness}
            onChange={(e) => {
              const nextVal = Number(e.target.value);
              setLocalBrightness(nextVal);
              if (brightnessTimerRef.current) window.clearTimeout(brightnessTimerRef.current);
              brightnessTimerRef.current = window.setTimeout(() => {
                handleDisplayChange({ brightness: nextVal });
              }, 200);
            }}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </section>

      {/* 3. Unified Master Ledger */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">
            Unified Master Ledger / Babban Littafin Lissafi
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ledger / Bincika..."
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-xs"
            />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-xs"
            >
              <option value="all">All Modules / Duk Sashi</option>
              {MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.number}. {m.shortEn}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleTelegramDispatch}
              disabled={busyId === 'tg'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Telegram
            </button>
          </div>
        </div>

        <div className="border app-surface rounded-xl overflow-x-auto">
          {filteredLedger.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No ledger entries yet. Actions across Modules 1–7 appear here automatically. / Babu shigarwa a littafin lissafi tukuna.
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b app-divider text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Platform</th>
                  <th className="py-3 px-4">Activity / Aiki</th>
                  <th className="py-3 px-4 text-right">USD</th>
                  <th className="py-3 px-4 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-900/30 text-xs">
                {filteredLedger.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(row.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono uppercase">{row.moduleId}</td>
                    <td className="py-3 px-4 font-medium">{row.platform}</td>
                    <td className="py-3 px-4">
                      <div>{row.summaryEn}</div>
                      <div className="text-slate-500">{row.summaryHa}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      ${row.amountUsd.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteLedger(row.id)}
                        className="p-1 text-red-600 hover:bg-red-500/10 rounded cursor-pointer"
                        aria-label="Remove entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 4. Self-Healing Diagnostics & Auto-Fixer Log */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold">
          Self-Healing Diagnostics Log / Kundin Gyaran Kuskure ta AI
        </h2>
        <div className="border app-surface rounded-xl divide-y divide-slate-200/70 dark:divide-emerald-900/30">
          {state.diagnostics.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No selector errors recorded. / Babu kuskure.
            </div>
          ) : (
            state.diagnostics.map((d) => (
              <div key={d.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold uppercase text-gold">{d.moduleId}</span>
                    <span className="text-slate-500">· {d.target}</span>
                    {d.status === 'auto_fixed' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Auto-Fixed / An Gyara
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Needs Repair / Yana Bukatar Gyara
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{d.errorMessage}</p>
                  {d.proposedPatch && (
                    <pre className="mt-2 p-3 rounded-lg bg-slate-100 dark:bg-[#060E0B] text-xs font-mono whitespace-pre-wrap text-emerald-800 dark:text-emerald-300">
                      {d.proposedPatch}
                    </pre>
                  )}
                </div>

                {d.status !== 'auto_fixed' && (
                  <button
                    type="button"
                    onClick={() => handleAutoFix(d.id)}
                    disabled={busyId === d.id}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    {busyId === d.id ? 'Fixing...' : 'Auto-Fix / Gyara ta AI'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
