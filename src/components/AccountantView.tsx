import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Save, Send } from 'lucide-react';
import { MODULES, type ModuleId, type PublicDashboardState } from '../../shared/catalog';
import { apiFetch } from '../lib/api';

interface AccountantViewProps {
  state: PublicDashboardState;
  onStateUpdate: (next: PublicDashboardState) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export const AccountantView: React.FC<AccountantViewProps> = ({
  state,
  onStateUpdate,
  onBack,
  onNotify,
}) => {
  const [schedule, setSchedule] = useState(state.schedule);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState(state.telegram.chatId);
  const [dailyEnabled, setDailyEnabled] = useState(state.telegram.dailySummaryEnabled);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setSchedule(state.schedule);
  }, [state.schedule]);

  useEffect(() => {
    setChatId(state.telegram.chatId);
    setDailyEnabled(state.telegram.dailySummaryEnabled);
  }, [state.telegram.chatId, state.telegram.dailySummaryEnabled]);

  const [entryModule, setEntryModule] = useState<ModuleId>('mod1');
  const [entryPlatform, setEntryPlatform] = useState('Microworkers');
  const [entrySummaryEn, setEntrySummaryEn] = useState('');
  const [entrySummaryHa, setEntrySummaryHa] = useState('');
  const [entryAmount, setEntryAmount] = useState('0.00');

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('schedule');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/settings/schedule', {
        method: 'PUT',
        body: JSON.stringify(schedule),
      });
      onStateUpdate(res.state);
      onNotify('Schedule saved / An adana jadawalin hutu');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save schedule.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('tg-save');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/settings/telegram', {
        method: 'PUT',
        body: JSON.stringify({
          botToken,
          chatId,
          dailySummaryEnabled: dailyEnabled,
        }),
      });
      onStateUpdate(res.state);
      setBotToken('');
      onNotify('Telegram settings saved / An adana saitin Telegram');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Telegram settings.');
    } finally {
      setBusy(null);
    }
  };

  const handleSendTelegram = async () => {
    setBusy('tg-send');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/telegram/send', {
        method: 'POST',
      });
      onStateUpdate(res.state);
      onNotify('Daily bilingual report sent to Telegram / An aika rahoton Telegram');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Telegram send failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleLogEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('ledger');
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/ledger', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: entryModule,
          platform: entryPlatform,
          summaryEn: entrySummaryEn,
          summaryHa: entrySummaryHa || entrySummaryEn,
          amountUsd: Number(entryAmount),
        }),
      });
      onStateUpdate(res.state);
      setEntrySummaryEn('');
      setEntrySummaryHa('');
      setEntryAmount('0.00');
      onNotify('Earnings entry logged / An rubuta kudin shiga');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log entry.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b app-divider">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline mb-2 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back / Koma Baya
        </button>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
          07. Accountant, Schedule Guard &amp; Telegram Reporter
        </h1>
        <p className="text-sm font-medium text-gold mt-0.5">
          Akanta, Tsarin Hutu da Rahoton Telegram
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
          Enforce 7–9 hour nightly rest schedules, daytime breaks, unified earnings logging, and bilingual Telegram daily reports.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Circadian Sleep Schedule */}
        <form onSubmit={handleSaveSchedule} className="border app-surface rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Circadian Schedule / Jadawalin Hutu
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Nightly rest window (7–9h) + randomized breaks
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={schedule.circadianEnabled}
                onChange={(e) => setSchedule({ ...schedule, circadianEnabled: e.target.checked })}
                className="accent-emerald-600"
              />
              Active
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Sleep Start Hour (0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={schedule.sleepStartHour}
                onChange={(e) => setSchedule({ ...schedule, sleepStartHour: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Sleep Duration (7–9 hrs)</label>
              <input
                type="number"
                min={7}
                max={9}
                value={schedule.sleepDurationHours}
                onChange={(e) =>
                  setSchedule({ ...schedule, sleepDurationHours: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Task Delay (sec)</label>
              <input
                type="number"
                min={10}
                max={300}
                value={schedule.minDelaySec}
                onChange={(e) => setSchedule({ ...schedule, minDelaySec: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max Task Delay (sec)</label>
              <input
                type="number"
                min={30}
                max={600}
                value={schedule.maxDelaySec}
                onChange={(e) => setSchedule({ ...schedule, maxDelaySec: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Break Every (min)</label>
              <input
                type="number"
                min={20}
                max={240}
                value={schedule.daytimeBreakEveryMin}
                onChange={(e) =>
                  setSchedule({ ...schedule, daytimeBreakEveryMin: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Break Duration (min)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={schedule.daytimeBreakDurationMin}
                onChange={(e) =>
                  setSchedule({ ...schedule, daytimeBreakDurationMin: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy === 'schedule'}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            Save Schedule / Ajiye Saiti
          </button>
        </form>

        {/* Telegram Reporter */}
        <form onSubmit={handleSaveTelegram} className="border app-surface rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Telegram Bot Reporter / Rahoton Telegram
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Send bilingual daily summaries straight to your Telegram chat.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Bot Token / Mabudin Bot</label>
            <input
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder={
                state.telegram.hasBotToken
                  ? `Saved (${state.telegram.maskedBotToken}) — leave blank to keep`
                  : '123456:ABC-DEF...'
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Chat ID / Lambar Tattaunawa</label>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="e.g., 123456789"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={dailyEnabled}
              onChange={(e) => setDailyEnabled(e.target.checked)}
              className="accent-emerald-600"
            />
            Enable automatic daily summary / Kunna rahoton kullum
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy === 'tg-save'}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              Save Settings / Ajiye Saiti
            </button>
            <button
              type="button"
              onClick={handleSendTelegram}
              disabled={busy === 'tg-send'}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {busy === 'tg-send' ? 'Sending...' : 'Send Summary Now / Aika Yanzu'}
            </button>
          </div>

          {state.telegram.lastSentAt && (
            <p className="text-xs text-slate-500">
              Last sent: {new Date(state.telegram.lastSentAt).toLocaleString()}
            </p>
          )}
        </form>
      </div>

      {/* Record Earnings Entry */}
      <form onSubmit={handleLogEntry} className="border app-surface rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">
          Log Earnings or Task Entry / Rubuta Kudin Shiga ko Aiki
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <select
            value={entryModule}
            onChange={(e) => setEntryModule(e.target.value as ModuleId)}
            className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
          >
            {MODULES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.number}. {m.shortEn}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Platform / Dandamali"
            value={entryPlatform}
            onChange={(e) => setEntryPlatform(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
          />
          <input
            required
            placeholder="Summary (English)"
            value={entrySummaryEn}
            onChange={(e) => setEntrySummaryEn(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
          />
          <input
            placeholder="Summary (Hausa)"
            value={entrySummaryHa}
            onChange={(e) => setEntrySummaryHa(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              step="0.01"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              placeholder="USD"
              className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] font-mono text-sm tabular-nums"
            />
            <button
              type="submit"
              disabled={busy === 'ledger'}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium shrink-0 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
