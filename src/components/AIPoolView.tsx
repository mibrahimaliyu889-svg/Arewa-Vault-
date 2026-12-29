import React, { useState } from 'react';
import { ArrowLeft, RefreshCw, Save } from 'lucide-react';
import {
  AI_PROVIDERS,
  type AIProviderId,
  type PublicDashboardState,
} from '../../shared/catalog';
import { apiFetch } from '../lib/api';

interface AIPoolViewProps {
  state: PublicDashboardState;
  onStateUpdate: (next: PublicDashboardState) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export const AIPoolView: React.FC<AIPoolViewProps> = ({
  state,
  onStateUpdate,
  onBack,
  onNotify,
}) => {
  const [modelOptions, setModelOptions] = useState<Record<number, string[]>>({});
  const [drafts, setDrafts] = useState<
    Record<number, { provider: AIProviderId; model: string; apiKey: string; enabled: boolean }>
  >({});
  const [loadingSlot, setLoadingSlot] = useState<number | null>(null);
  const [savingSlot, setSavingSlot] = useState<number | null>(null);

  const getDraft = (slotIndex: number) => {
    const slot = state.aiSlots.find((s) => s.slotIndex === slotIndex)!;
    return (
      drafts[slotIndex] || {
        provider: slot.provider,
        model: slot.model,
        apiKey: '',
        enabled: slot.enabled,
      }
    );
  };

  const setDraft = (slotIndex: number, patch: Partial<ReturnType<typeof getDraft>>) => {
    const base = getDraft(slotIndex);
    setDrafts((prev) => ({ ...prev, [slotIndex]: { ...base, ...patch } }));
  };

  const handleDiscoverModels = async (slotIndex: number) => {
    const d = getDraft(slotIndex);
    setLoadingSlot(slotIndex);
    try {
      const res = await apiFetch<{ models: string[]; live: boolean; note: string }>(
        '/api/ai/models',
        {
          method: 'POST',
          body: JSON.stringify({
            provider: d.provider,
            apiKey: d.apiKey,
            slotIndex,
          }),
        }
      );
      setModelOptions((prev) => ({ ...prev, [slotIndex]: res.models }));
      if (res.models.length > 0 && !res.models.includes(d.model)) {
        setDraft(slotIndex, { model: res.models[0] });
      }
      onNotify(res.note);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Model discovery failed.');
    } finally {
      setLoadingSlot(null);
    }
  };

  const handleSaveSlot = async (slotIndex: number) => {
    const d = getDraft(slotIndex);
    setSavingSlot(slotIndex);
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>(`/api/ai/slots/${slotIndex}`, {
        method: 'PUT',
        body: JSON.stringify(d),
      });
      onStateUpdate(res.state);
      setDrafts((prev) => ({ ...prev, [slotIndex]: { ...d, apiKey: '' } }));
      onNotify(`Saved AI Pool Slot ${slotIndex} / An adana Ramin AI ${slotIndex}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save AI slot.');
    } finally {
      setSavingSlot(null);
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
          Multi-Provider AI Failover Pool (5 Slots)
        </h1>
        <p className="text-sm font-medium text-gold mt-0.5">
          Rumbun Mabudan AI Masu Canjawa da Kansu (Gemini, OpenRouter, Groq, OpenAI)
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
          All 5 slots act as a unified failover pool. If one provider hits a rate limit or error, requests automatically move to the next enabled slot.
          {state.serverGeminiConfigured &&
            ' Server GEMINI_API_KEY is also active as the built-in fallback.'}
        </p>
      </div>

      <div className="divide-y divide-slate-200/80 dark:divide-emerald-900/35 border app-surface rounded-xl">
        {state.aiSlots.map((slot) => {
          const d = getDraft(slot.slotIndex);
          const providerMeta = AI_PROVIDERS.find((p) => p.id === d.provider)!;
          const options = modelOptions[slot.slotIndex] || providerMeta.defaultModels;

          return (
            <div key={slot.slotIndex} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-gold tabular-nums">
                      Slot {slot.slotIndex}
                    </span>
                    <span className="text-sm font-semibold">{providerMeta.name}</span>
                    <span className="text-xs text-slate-500">
                      · {slot.hasApiKey ? `Configured (${slot.maskedKey})` : 'No key saved'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {providerMeta.helperEn} / {providerMeta.helperHa}
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={d.enabled}
                    onChange={(e) => setDraft(slot.slotIndex, { enabled: e.target.checked })}
                    className="rounded border-slate-300 accent-emerald-600"
                  />
                  Enabled / Kunna
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Provider / Kamfanin AI</label>
                  <select
                    value={d.provider}
                    onChange={(e) => {
                      const nextProv = e.target.value as AIProviderId;
                      const nextMeta = AI_PROVIDERS.find((p) => p.id === nextProv)!;
                      setDraft(slot.slotIndex, {
                        provider: nextProv,
                        model: nextMeta.defaultModels[0],
                      });
                      setModelOptions((prev) => ({
                        ...prev,
                        [slot.slotIndex]: nextMeta.defaultModels,
                      }));
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                  >
                    {AI_PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Free / Active Model / Samfurin AI
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={d.model}
                      onChange={(e) => setDraft(slot.slotIndex, { model: e.target.value })}
                      className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-xs font-mono"
                    >
                      {!options.includes(d.model) && <option value={d.model}>{d.model}</option>}
                      {options.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDiscoverModels(slot.slotIndex)}
                      disabled={loadingSlot === slot.slotIndex}
                      title="Refresh live free models"
                      className="h-10 w-10 shrink-0 rounded-lg border border-slate-300 dark:border-emerald-900/60 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-emerald-900/30 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${loadingSlot === slot.slotIndex ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    API Key (Optional Failover) / Mabudin AI
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={d.apiKey}
                      onChange={(e) => setDraft(slot.slotIndex, { apiKey: e.target.value })}
                      placeholder={
                        slot.hasApiKey ? `Saved (${slot.maskedKey})` : 'Paste provider key...'
                      }
                      className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveSlot(slot.slotIndex)}
                      disabled={savingSlot === slot.slotIndex}
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save
                    </button>
                  </div>
                </div>
              </div>

              {slot.lastError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  Last error: {slot.lastError}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
