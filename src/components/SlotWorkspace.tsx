import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Globe,
  KeyRound,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  detectIdentifierKind,
  type ModuleDefinition,
  type PublicDashboardState,
} from '../../shared/catalog';
import { apiFetch, downloadWithAuth } from '../lib/api';
import { PlatformDirectoryModal } from './PlatformDirectoryModal';

interface SlotWorkspaceProps {
  moduleDef: ModuleDefinition;
  state: PublicDashboardState;
  onStateUpdate: (next: PublicDashboardState) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

const AFFILIATE_NETWORKS = ['Jumia KOL', 'Amazon Associates', 'ClickBank', 'Direct Partner'];

export const SlotWorkspace: React.FC<SlotWorkspaceProps> = ({
  moduleDef,
  state,
  onStateUpdate,
  onBack,
  onNotify,
}) => {
  const [showPlatforms, setShowPlatforms] = useState(false);
  const [activeSlotIndex, setActiveSlotIndex] = useState(1);
  const [savingSlot, setSavingSlot] = useState<number | null>(null);

  const slots = state.slots[moduleDef.id] || [];
  const activeSlot = slots.find((s) => s.slotIndex === activeSlotIndex) || slots[0];

  // Controlled draft fields per active slot
  const [drafts, setDrafts] = useState<
    Record<
      number,
      {
        platformId: string;
        identifier: string;
        password: string;
        imapAppPassword: string;
        accountLabel: string;
        affiliateNetwork: string;
        affiliateUrl: string;
        note: string;
      }
    >
  >({});

  const currentDraft = useMemo(() => {
    const saved = drafts[activeSlotIndex];
    if (saved) return saved;
    return {
      platformId: activeSlot?.platformId || moduleDef.platforms[0]?.id || '',
      identifier: activeSlot?.identifier || '',
      password: '',
      imapAppPassword: '',
      accountLabel: activeSlot?.accountLabel || '',
      affiliateNetwork: activeSlot?.affiliateNetwork || 'Jumia KOL',
      affiliateUrl: activeSlot?.affiliateUrl || '',
      note: activeSlot?.note || '',
    };
  }, [activeSlot, activeSlotIndex, drafts, moduleDef.platforms]);

  const updateDraft = (patch: Partial<typeof currentDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [activeSlotIndex]: { ...currentDraft, ...patch },
    }));
  };

  const detectedKind = detectIdentifierKind(currentDraft.identifier);

  const handleSaveSlot = async () => {
    setSavingSlot(activeSlotIndex);
    try {
      const res = await apiFetch<{ ok: boolean; state: PublicDashboardState }>(
        `/api/modules/${moduleDef.id}/slots/${activeSlotIndex}`,
        {
          method: 'PUT',
          body: JSON.stringify(currentDraft),
        }
      );
      onStateUpdate(res.state);
      // Clear sensitive inputs from local state after saving
      setDrafts((prev) => ({
        ...prev,
        [activeSlotIndex]: { ...currentDraft, password: '', imapAppPassword: '' },
      }));
      onNotify(`Saved Slot ${activeSlotIndex} / An adana Ramin ${activeSlotIndex}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save slot.');
    } finally {
      setSavingSlot(null);
    }
  };

  const handleVerifySlot = async () => {
    setSavingSlot(activeSlotIndex);
    try {
      const res = await apiFetch<{
        ok: boolean;
        messageEn: string;
        messageHa: string;
        state: PublicDashboardState;
      }>(`/api/modules/${moduleDef.id}/slots/${activeSlotIndex}/verify`, {
        method: 'POST',
      });
      onStateUpdate(res.state);
      onNotify(`${res.messageEn} / ${res.messageHa}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSavingSlot(null);
    }
  };

  // --- Module 4: B2B Leads ---
  const [leadForm, setLeadForm] = useState({
    companyName: '',
    niche: '',
    city: '',
    sourcePlatform: 'Google Maps',
    contactEmail: '',
    phone: '',
    website: '',
  });
  const [leadBusy, setLeadBusy] = useState(false);

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadBusy(true);
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>('/api/leads', {
        method: 'POST',
        body: JSON.stringify(leadForm),
      });
      onStateUpdate(res.state);
      setLeadForm({
        companyName: '',
        niche: leadForm.niche,
        city: leadForm.city,
        sourcePlatform: leadForm.sourcePlatform,
        contactEmail: '',
        phone: '',
        website: '',
      });
      onNotify('Lead saved / An adana bayanin kamfani');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add lead.');
    } finally {
      setLeadBusy(false);
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      const res = await apiFetch<{ state: PublicDashboardState }>(`/api/leads/${id}`, {
        method: 'DELETE',
      });
      onStateUpdate(res.state);
      onNotify('Lead removed / An cire bayani');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete lead.');
    }
  };

  // --- Module 5: EVM Wallets ---
  const [walletNet, setWalletNet] = useState('sepolia');
  const [walletLabel, setWalletLabel] = useState('');
  const [walletBusy, setWalletBusy] = useState<number | null>(null);
  const [revealSlot, setRevealSlot] = useState<number | null>(null);
  const [revealPassword, setRevealPassword] = useState('');
  const [revealedData, setRevealedData] = useState<{
    address: string;
    privateKey: string;
    mnemonic: string;
  } | null>(null);

  const handleGenerateWallet = async (slotIndex: number) => {
    setWalletBusy(slotIndex);
    try {
      const res = await apiFetch<{ address: string; state: PublicDashboardState }>(
        '/api/wallets/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            slotIndex,
            networkId: walletNet,
            label: walletLabel || `Wallet ${slotIndex}`,
          }),
        }
      );
      onStateUpdate(res.state);
      onNotify(`Generated Wallet #${slotIndex}: ${res.address.slice(0, 10)}...`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Wallet generation failed.');
    } finally {
      setWalletBusy(null);
    }
  };

  const handleRevealWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revealSlot) return;
    try {
      const res = await apiFetch<{ address: string; privateKey: string; mnemonic: string }>(
        `/api/wallets/${revealSlot}/reveal`,
        {
          method: 'POST',
          body: JSON.stringify({ password: revealPassword }),
        }
      );
      setRevealedData(res);
      setRevealPassword('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to reveal key.');
    }
  };

  // --- Module 3 & 6: AI Drafting ---
  const [aiTopic, setAiTopic] = useState('');
  const [aiPlatform, setAiPlatform] = useState(moduleDef.platforms[0]?.name || '');
  const [aiAffiliateUrl, setAiAffiliateUrl] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    try {
      const kind = moduleDef.id === 'mod3' ? 'proposal' : 'article';
      const res = await apiFetch<{ usedProvider: string; state: PublicDashboardState }>(
        '/api/ai/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            kind,
            topic: aiTopic,
            platform: aiPlatform || moduleDef.platforms[0]?.name,
            affiliateUrl: moduleDef.id === 'mod6' ? aiAffiliateUrl : '',
          }),
        }
      );
      onStateUpdate(res.state);
      setAiTopic('');
      onNotify(`Draft generated via ${res.usedProvider} / An kirkiri rubutu ta AI`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const relevantDrafts = state.drafts.filter((d) =>
    moduleDef.id === 'mod3' ? d.kind === 'proposal' : d.kind === 'article'
  );

  return (
    <div className="space-y-8">
      {/* Header with Universal Back Button */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b app-divider">
        <div className="max-w-2xl">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline mb-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back / Koma Baya
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight heading-balance">
            {moduleDef.number}. {moduleDef.titleEn}
          </h1>
          <p className="text-sm font-medium text-gold mt-0.5">{moduleDef.titleHa}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            {moduleDef.subtitleEn}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPlatforms(true)}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Globe className="w-4 h-4" />
          Supported Platforms ({moduleDef.platforms.length}) / Shafukan Wannan Sashi
        </button>
      </div>

      {/* Category-Isolated 8-Slot Credential Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">
              8 Independent Account Slots / Ramukan Asusu 8
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {moduleDef.zeroLogin
                ? 'Autonomous (No Account Needed / Ba Ya Bukatar Account) — optional labels only.'
                : 'Select a slot below. Credentials and IMAP App Passwords are encrypted server-side per slot.'}
            </p>
          </div>
        </div>

        {/* 8 Slot Selector Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {slots.map((s) => {
            const isActive = s.slotIndex === activeSlotIndex;
            const platName =
              moduleDef.platforms.find((p) => p.id === s.platformId)?.name || 'Platform';
            const statusText =
              s.status === 'connected'
                ? 'Connected'
                : s.status === 'autonomous'
                ? 'Autonomous'
                : s.status === 'not_registered'
                ? 'Unverified'
                : 'Empty';
            const statusColor =
              s.status === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : s.status === 'autonomous'
                ? 'text-amber-600 dark:text-amber-400'
                : s.status === 'not_registered'
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-500';
            return (
              <button
                key={s.slotIndex}
                type="button"
                onClick={() => setActiveSlotIndex(s.slotIndex)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-600/10 dark:bg-emerald-500/15'
                    : 'app-surface hover:border-emerald-500/50'
                }`}
              >
                <div className="font-mono text-xs font-semibold tabular-nums">
                  Slot {s.slotIndex}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  {platName}
                </div>
                <div className={`text-[11px] font-medium mt-1 truncate ${statusColor}`}>
                  {statusText}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Slot Editor */}
        {activeSlot && (
          <div className="border app-surface rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b app-divider">
              <div>
                <h3 className="font-display text-base font-semibold">
                  Slot {activeSlotIndex} Configuration / Saitin Ramin {activeSlotIndex}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeSlot.status === 'connected' &&
                    `Connected | Account: ${activeSlot.accountLabel || activeSlot.identifier} | 100% Ready`}
                  {activeSlot.status === 'autonomous' &&
                    'Autonomous (No Account Needed / Ba Ya Bukatar Account)'}
                  {activeSlot.status === 'not_registered' &&
                    'Not Registered / Ba a Bude Account Ba — complete fields below.'}
                  {activeSlot.status === 'empty' &&
                    'Empty slot / Ramin yana fanko — choose a platform and save.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleVerifySlot}
                  disabled={savingSlot === activeSlotIndex}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Verify / Tabbatar
                </button>
                <button
                  type="button"
                  onClick={handleSaveSlot}
                  disabled={savingSlot === activeSlotIndex}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingSlot === activeSlotIndex ? 'Saving...' : 'Save Slot / Ajiye'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Platform (Category Isolated) / Dandamali
                </label>
                <select
                  value={currentDraft.platformId}
                  onChange={(e) => updateDraft({ platformId: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                >
                  {moduleDef.platforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.focusEn}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Only platforms belonging strictly to Module {moduleDef.number} are listed here.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Account Label / Sunan Bayani
                </label>
                <input
                  type="text"
                  value={currentDraft.accountLabel}
                  onChange={(e) => updateDraft({ accountLabel: e.target.value })}
                  placeholder="e.g., Main Profile / Babban Asusu"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                />
              </div>

              {!moduleDef.zeroLogin && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Login Identifier (Email / Username / Phone) / Imel, Suna ko Lamba
                    </label>
                    <input
                      type="text"
                      value={currentDraft.identifier}
                      onChange={(e) => updateDraft({ identifier: e.target.value })}
                      placeholder="user@gmail.com, username, or +234..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Auto-detected type:{' '}
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        {detectedKind === 'empty' ? 'waiting input' : detectedKind}
                      </span>{' '}
                      — matched accurately in the Python runner.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Password / Key / Kalmar Sirri
                    </label>
                    <input
                      type="password"
                      value={currentDraft.password}
                      onChange={(e) => updateDraft({ password: e.target.value })}
                      placeholder={
                        activeSlot.hasPassword
                          ? `Saved (${activeSlot.maskedPassword}) — leave blank to keep`
                          : 'Enter password or key / Shigar da kalmar sirri'
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Encrypted with AES-256-GCM before persisting to ./storage.
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium mb-1.5">
                      Optional Email IMAP App Password (OTP Reader) / Mabudin IMAP na Imel (Na Zabi)
                    </label>
                    <input
                      type="password"
                      value={currentDraft.imapAppPassword}
                      onChange={(e) => updateDraft({ imapAppPassword: e.target.value })}
                      placeholder={
                        activeSlot.hasImapPassword
                          ? `Saved (${activeSlot.maskedImapPassword}) — leave blank to keep`
                          : '16-character app password bound ONLY to this slot\'s email'
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Used by the Python IMAP OTP reader strictly for Slot {activeSlotIndex}&apos;s email address when a platform requests a verification code. / Don karanta lambar OTP ta wannan imel kadai.
                    </p>
                  </div>
                </>
              )}

              {moduleDef.id === 'mod6' && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Affiliate Network / Dandalin Talla
                    </label>
                    <select
                      value={currentDraft.affiliateNetwork}
                      onChange={(e) => updateDraft({ affiliateNetwork: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    >
                      {AFFILIATE_NETWORKS.map((net) => (
                        <option key={net} value={net}>
                          {net}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Affiliate Referral URL / Hanyar Tallan Haɗin Gwiwa
                    </label>
                    <input
                      type="url"
                      value={currentDraft.affiliateUrl}
                      onChange={(e) => updateDraft({ affiliateUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* --- Category-Specific Feature Workspace --- */}

      {/* Module 4: B2B Lead Manager & CSV Export */}
      {moduleDef.id === 'mod4' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">
                B2B Lead Directory &amp; CSV Export / Rumbun Bayanan Kasuwanci
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record leads organized by niche &amp; city and download formula-safe CSV spreadsheets.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadWithAuth('/api/leads/csv', 'arewavault_b2b_leads.csv').catch((err) =>
                  onNotify(err.message)
                )
              }
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV / Zazzage CSV ({state.leads.length})
            </button>
          </div>

          <form
            onSubmit={handleAddLead}
            className="border app-surface rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <input
              required
              placeholder="Company Name / Sunan Kamfani"
              value={leadForm.companyName}
              onChange={(e) => setLeadForm({ ...leadForm, companyName: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <input
              required
              placeholder="Niche / Fanni (e.g., Solar)"
              value={leadForm.niche}
              onChange={(e) => setLeadForm({ ...leadForm, niche: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <input
              required
              placeholder="City / Birni (e.g., Kano)"
              value={leadForm.city}
              onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <select
              value={leadForm.sourcePlatform}
              onChange={(e) => setLeadForm({ ...leadForm, sourcePlatform: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            >
              {moduleDef.platforms.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              placeholder="Contact Email / Imel"
              value={leadForm.contactEmail}
              onChange={(e) => setLeadForm({ ...leadForm, contactEmail: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <input
              placeholder="Phone / Lambar Waya"
              value={leadForm.phone}
              onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <input
              placeholder="Website (https://...)"
              value={leadForm.website}
              onChange={(e) => setLeadForm({ ...leadForm, website: e.target.value })}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
            />
            <button
              type="submit"
              disabled={leadBusy}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Lead / Kara Bayani
            </button>
          </form>

          <div className="border app-surface rounded-xl overflow-x-auto">
            {state.leads.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No leads saved yet. Add your first business contact above to start building your CSV list. / Babu bayanan kamfani tukuna.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b app-divider text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Niche</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-900/30 text-sm">
                  {state.leads.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-4 font-medium">{l.companyName}</td>
                      <td className="py-3 px-4 text-xs">{l.niche}</td>
                      <td className="py-3 px-4 text-xs">{l.city}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{l.sourcePlatform}</td>
                      <td className="py-3 px-4 text-xs font-mono">
                        {l.contactEmail || l.phone || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(l.id)}
                          className="p-1.5 rounded text-red-600 hover:bg-red-500/10 cursor-pointer"
                          aria-label={`Delete ${l.companyName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* Module 5: Real EVM Wallet Generator */}
      {moduleDef.id === 'mod5' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">
                8 EVM Testnet Wallet Slots / Ramukan Walat 8 na EVM
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real cryptographic EVM wallets generated server-side and encrypted in ./storage. For testnet and sandbox use.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={walletNet}
                onChange={(e) => setWalletNet(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-xs"
              >
                {moduleDef.platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={walletLabel}
                onChange={(e) => setWalletLabel(e.target.value)}
                placeholder="Label (optional)"
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-xs w-36"
              />
            </div>
          </div>

          <div className="border app-surface rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b app-divider text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Slot</th>
                  <th className="py-3 px-4">Network</th>
                  <th className="py-3 px-4">Address</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-emerald-900/30 text-sm">
                {state.wallets.map((w) => (
                  <tr key={w.slotIndex}>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      #{w.slotIndex} · {w.label}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {moduleDef.platforms.find((p) => p.id === w.networkId)?.name || w.networkId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {w.address ? (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(w.address);
                            onNotify('Address copied / An kwafi adireshin walat');
                          }}
                          className="inline-flex items-center gap-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                        >
                          {w.address.slice(0, 10)}...{w.address.slice(-8)}
                          <Copy className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-slate-400">Not generated / Ba a kirkira ba</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {w.address ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Encrypted Ready
                        </span>
                      ) : (
                        <span className="text-slate-500">Empty</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {w.address && (
                        <button
                          type="button"
                          onClick={() => {
                            setRevealSlot(w.slotIndex);
                            setRevealedData(null);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-slate-300 dark:border-emerald-900/60 text-xs hover:bg-slate-100 dark:hover:bg-emerald-900/30 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          Reveal
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleGenerateWallet(w.slotIndex)}
                        disabled={walletBusy === w.slotIndex}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium cursor-pointer"
                      >
                        <Wallet className="w-3 h-3" />
                        {walletBusy === w.slotIndex
                          ? 'Creating...'
                          : w.address
                          ? 'Regenerate'
                          : 'Generate New EVM Wallet'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {revealSlot !== null && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
              <div className="w-full max-w-lg border app-surface rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-gold" />
                    Reveal Wallet #{revealSlot} Keys
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setRevealSlot(null);
                      setRevealedData(null);
                    }}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    ← Back / Koma Baya
                  </button>
                </div>

                {!revealedData ? (
                  <form onSubmit={handleRevealWallet} className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Confirm your admin password to decrypt and display the private key and recovery phrase once.
                    </p>
                    <input
                      type="password"
                      required
                      value={revealPassword}
                      onChange={(e) => setRevealPassword(e.target.value)}
                      placeholder="Admin password / Kalmar sirri"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                    >
                      Verify &amp; Reveal / Tabbatar Kuma Nuna
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="text-slate-500 mb-1">Address</div>
                      <div className="p-2.5 rounded bg-slate-100 dark:bg-[#07110E] font-mono break-all">
                        {revealedData.address}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 mb-1">Private Key</div>
                      <div className="p-2.5 rounded bg-slate-100 dark:bg-[#07110E] font-mono break-all">
                        {revealedData.privateKey}
                      </div>
                    </div>
                    {revealedData.mnemonic && (
                      <div>
                        <div className="text-slate-500 mb-1">Mnemonic Phrase</div>
                        <div className="p-2.5 rounded bg-slate-100 dark:bg-[#07110E] font-mono break-all">
                          {revealedData.mnemonic}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRevealSlot(null);
                        setRevealedData(null);
                      }}
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-emerald-900/60 font-medium cursor-pointer"
                    >
                      Done / An Gama
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modules 3 & 6: Bilingual AI Drafter */}
      {(moduleDef.id === 'mod3' || moduleDef.id === 'mod6') && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold" />
              {moduleDef.id === 'mod3'
                ? 'AI Proposal Drafter / Rubutun Tayin Aikin Kai'
                : 'Bilingual Affiliate Article Drafter / Injinin Rubutun Bita'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Uses your configured AI Pool failover or server Gemini key to produce honest English + Hausa drafts.
            </p>
          </div>

          <form
            onSubmit={handleGenerateDraft}
            className="border app-surface rounded-xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Target Platform / Dandamali</label>
                <select
                  value={aiPlatform}
                  onChange={(e) => setAiPlatform(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                >
                  {moduleDef.platforms.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              {moduleDef.id === 'mod6' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Affiliate Disclosure Link / Hanyar Tallan Haɗin Gwiwa
                  </label>
                  <input
                    type="url"
                    value={aiAffiliateUrl}
                    onChange={(e) => setAiAffiliateUrl(e.target.value)}
                    placeholder="https://www.jumia.com.ng/..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                {moduleDef.id === 'mod3'
                  ? 'Project Brief / Bayanin Aiki'
                  : 'Product or Topic / Samfuri ko Taken Rubutu'}
              </label>
              <textarea
                required
                rows={3}
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder={
                  moduleDef.id === 'mod3'
                    ? 'Paste the client requirements here...'
                    : 'e.g., Honest review of budget solar inverter kits for home offices...'
                }
                className="w-full p-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 bg-white dark:bg-[#08120F] text-sm resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={aiBusy}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${aiBusy ? 'animate-spin' : ''}`} />
              {aiBusy
                ? 'Generating... / Ana rubutawa...'
                : 'Generate Bilingual Draft / Kirkiri Rubutu'}
            </button>
          </form>

          {relevantDrafts.length > 0 && (
            <div className="space-y-4">
              {relevantDrafts.map((d) => (
                <div key={d.id} className="border app-surface rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {d.title}
                    </span>
                    <span>
                      {d.platform} · {new Date(d.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm leading-relaxed">
                    <div>
                      <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-1">
                        English
                      </div>
                      <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                        {d.bodyEn}
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-gold mb-1">Hausa</div>
                      <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                        {d.bodyHa}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {showPlatforms && (
        <PlatformDirectoryModal
          moduleDef={moduleDef}
          onClose={() => setShowPlatforms(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
