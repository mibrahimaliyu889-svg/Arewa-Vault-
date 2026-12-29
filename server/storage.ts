import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AI_PROVIDERS,
  detectIdentifierKind,
  MODULES,
  type AIProviderId,
  type DiagnosticLog,
  type DisplaySettings,
  type DraftRecord,
  type EngineRuntimeState,
  type LeadRecord,
  type LedgerEntry,
  type ModuleId,
  type PublicDashboardState,
  type ScheduleSettings,
} from '../shared/catalog.ts';

const STORAGE_DIR = path.resolve(process.cwd(), 'storage');
const DATA_FILE = path.join(STORAGE_DIR, 'vault_data.json');

interface EncryptedField {
  iv: string;
  tag: string;
  ct: string;
}

interface StoredAccountSlot {
  slotIndex: number;
  platformId: string;
  identifier: string;
  passwordEnc: EncryptedField | null;
  imapPasswordEnc: EncryptedField | null;
  status: 'connected' | 'not_registered' | 'autonomous' | 'empty';
  accountLabel: string;
  affiliateNetwork?: string;
  affiliateUrl?: string;
  lastVerifiedAt: string | null;
  note: string;
}

interface StoredAISlot {
  slotIndex: number;
  provider: AIProviderId;
  model: string;
  apiKeyEnc: EncryptedField | null;
  enabled: boolean;
  lastTestedAt: string | null;
  lastError: string | null;
}

interface StoredWalletRecord {
  slotIndex: number;
  address: string;
  networkId: string;
  label: string;
  privateKeyEnc: EncryptedField | null;
  mnemonicEnc: EncryptedField | null;
  createdAt: string;
  lastActivityAt: string | null;
  status: 'ready' | 'active' | 'empty';
}

export interface PersistedVault {
  adminHash: { salt: string; hash: string } | null;
  slots: Record<ModuleId, StoredAccountSlot[]>;
  aiSlots: StoredAISlot[];
  engines: EngineRuntimeState[];
  ledger: LedgerEntry[];
  diagnostics: DiagnosticLog[];
  leads: LeadRecord[];
  wallets: StoredWalletRecord[];
  drafts: DraftRecord[];
  schedule: ScheduleSettings;
  display: DisplaySettings;
  telegram: {
    botTokenEnc: EncryptedField | null;
    chatId: string;
    dailySummaryEnabled: boolean;
    lastSentAt: string | null;
  };
}

// Encryption key strictly from process.env or in-memory fallback (never written as a plaintext keyfile).
const ENV_KEY = process.env.STORAGE_ENCRYPTION_KEY?.trim() || '';
export const ENCRYPTION_SOURCE: 'env' | 'ephemeral' = ENV_KEY ? 'env' : 'ephemeral';
const MASTER_KEY: Buffer = ENV_KEY
  ? crypto.createHash('sha256').update(ENV_KEY).digest()
  : crypto.randomBytes(32);

export function encryptSecret(plain: string): EncryptedField | null {
  const value = plain.trim();
  if (!value) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  const ct = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: ct.toString('base64'),
  };
}

export function decryptSecret(field: EncryptedField | null | undefined): string {
  if (!field) return '';
  try {
    const iv = Buffer.from(field.iv, 'base64');
    const tag = Buffer.from(field.tag, 'base64');
    const ct = Buffer.from(field.ct, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecret(plain: string): string {
  if (!plain) return '';
  if (plain.length <= 4) return '••••';
  return `••••${plain.slice(-4)}`;
}

function makeDefaultSlots(modId: ModuleId, zeroLogin: boolean, defaultPlatformId: string): StoredAccountSlot[] {
  return Array.from({ length: 8 }, (_, i) => ({
    slotIndex: i + 1,
    platformId: defaultPlatformId,
    identifier: '',
    passwordEnc: null,
    imapPasswordEnc: null,
    status: zeroLogin ? 'autonomous' : 'empty',
    accountLabel: '',
    affiliateNetwork: modId === 'mod6' ? 'Jumia KOL' : undefined,
    affiliateUrl: modId === 'mod6' ? '' : undefined,
    lastVerifiedAt: null,
    note: '',
  }));
}

function createInitialVault(): PersistedVault {
  const slots = {} as Record<ModuleId, StoredAccountSlot[]>;
  for (const m of MODULES) {
    slots[m.id] = makeDefaultSlots(m.id, m.zeroLogin, m.platforms[0]?.id ?? '');
  }

  const aiSlots: StoredAISlot[] = [
    { slotIndex: 1, provider: 'gemini', model: 'gemini-2.5-flash', apiKeyEnc: null, enabled: true, lastTestedAt: null, lastError: null },
    { slotIndex: 2, provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct:free', apiKeyEnc: null, enabled: true, lastTestedAt: null, lastError: null },
    { slotIndex: 3, provider: 'openrouter', model: 'deepseek/deepseek-r1:free', apiKeyEnc: null, enabled: true, lastTestedAt: null, lastError: null },
    { slotIndex: 4, provider: 'groq', model: 'llama-3.3-70b-versatile', apiKeyEnc: null, enabled: true, lastTestedAt: null, lastError: null },
    { slotIndex: 5, provider: 'openai', model: 'gpt-4o-mini', apiKeyEnc: null, enabled: false, lastTestedAt: null, lastError: null },
  ];

  const engines: EngineRuntimeState[] = [
    {
      id: 'mod1',
      number: '01',
      nameEn: 'Micro-Tasks & Surveys',
      nameHa: 'Kananan Ayyuka da Bincike',
      status: 'stopped',
      currentTaskEn: 'Waiting for account configuration',
      currentTaskHa: 'Ana jiran saitin asusu',
      restRemainingSec: 0,
      lastRunAt: null,
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod2',
      number: '02',
      nameEn: 'Website & App Bug Testing',
      nameHa: 'Gwajin Kura-kuran Manhajoji',
      status: 'stopped',
      currentTaskEn: 'Ready to track QA cycles',
      currentTaskHa: 'A shirye don bibiyar gwajin QA',
      restRemainingSec: 0,
      lastRunAt: null,
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod3',
      number: '03',
      nameEn: 'Freelance Bid & Task Workspace',
      nameHa: 'Filin Tayin Aikin Kai',
      status: 'resting',
      currentTaskEn: 'Scheduled break between checks',
      currentTaskHa: 'Hutun tsari tsakanin dubawa',
      restRemainingSec: 185,
      lastRunAt: null,
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod4',
      number: '04',
      nameEn: 'B2B Lead Generation & Directory',
      nameHa: 'Taro Bayanan Kasuwanci',
      status: 'active',
      currentTaskEn: 'Ready for niche & city CSV exports',
      currentTaskHa: 'A shirye don fitar da CSV',
      restRemainingSec: 0,
      lastRunAt: new Date().toISOString(),
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod5',
      number: '05',
      nameEn: 'Crypto Testnet & Wallet Manager',
      nameHa: 'Manajan Walat da Testnet',
      status: 'active',
      currentTaskEn: 'Awaiting EVM wallet generation',
      currentTaskHa: 'Ana jiran kirkirar walat na EVM',
      restRemainingSec: 0,
      lastRunAt: new Date().toISOString(),
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod6',
      number: '06',
      nameEn: 'Affiliate Review & Content Engine',
      nameHa: 'Injinin Rubutun Tallan Haɗin Gwiwa',
      status: 'stopped',
      currentTaskEn: 'AI bilingual drafting ready',
      currentTaskHa: 'Rubutun AI na harsuna biyu a shirye',
      restRemainingSec: 0,
      lastRunAt: null,
      tasksCompleted: 0,
      earningsUsd: 0,
    },
    {
      id: 'mod7',
      number: '07',
      nameEn: 'Accountant, Guard & Telegram',
      nameHa: 'Akanta, Tsari da Telegram',
      status: 'active',
      currentTaskEn: 'Monitoring circadian schedule & ledger',
      currentTaskHa: 'Bibiyar jadawalin barci da littafin lissafi',
      restRemainingSec: 0,
      lastRunAt: new Date().toISOString(),
      tasksCompleted: 0,
      earningsUsd: 0,
    },
  ];

  const wallets: StoredWalletRecord[] = Array.from({ length: 8 }, (_, i) => ({
    slotIndex: i + 1,
    address: '',
    networkId: 'sepolia',
    label: `Wallet ${i + 1}`,
    privateKeyEnc: null,
    mnemonicEnc: null,
    createdAt: '',
    lastActivityAt: null,
    status: 'empty',
  }));

  const diagnostics: DiagnosticLog[] = [
    {
      id: 'diag-initial-1',
      timestamp: new Date().toISOString(),
      moduleId: 'mod1',
      target: 'input[name="email"] -> login form selector',
      errorMessage: 'Sample selector mismatch alert: login form switched from #user_email to input[type="email"].',
      proposedPatch: null,
      status: 'open',
    },
  ];

  return {
    adminHash: null,
    slots,
    aiSlots,
    engines,
    ledger: [],
    diagnostics,
    leads: [],
    wallets,
    drafts: [],
    schedule: {
      sleepStartHour: 23,
      sleepDurationHours: 8,
      minDelaySec: 55,
      maxDelaySec: 140,
      daytimeBreakEveryMin: 90,
      daytimeBreakDurationMin: 18,
      timezone: 'Africa/Lagos',
      circadianEnabled: true,
    },
    display: {
      theme: 'dark',
      brightness: 100,
    },
    telegram: {
      botTokenEnc: process.env.TELEGRAM_BOT_TOKEN ? encryptSecret(process.env.TELEGRAM_BOT_TOKEN) : null,
      chatId: process.env.TELEGRAM_CHAT_ID || '',
      dailySummaryEnabled: true,
      lastSentAt: null,
    },
  };
}

let cachedVault: PersistedVault | null = null;

function ensureDir() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export function loadVault(): PersistedVault {
  if (cachedVault) return cachedVault;
  ensureDir();
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedVault;
      // Backfill any newly added structure defensively
      const defaults = createInitialVault();
      cachedVault = {
        ...defaults,
        ...parsed,
        slots: { ...defaults.slots, ...(parsed.slots || {}) },
        schedule: { ...defaults.schedule, ...(parsed.schedule || {}) },
        display: { ...defaults.display, ...(parsed.display || {}) },
        telegram: { ...defaults.telegram, ...(parsed.telegram || {}) },
      };
      return cachedVault;
    } catch {
      cachedVault = createInitialVault();
      saveVault(cachedVault);
      return cachedVault;
    }
  }
  cachedVault = createInitialVault();
  saveVault(cachedVault);
  return cachedVault;
}

export function saveVault(vault: PersistedVault): void {
  ensureDir();
  cachedVault = vault;
  const tmpFile = `${DATA_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(vault, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DATA_FILE);
}

export function getPublicState(vault: PersistedVault): PublicDashboardState {
  const sanitizedSlots = {} as PublicDashboardState['slots'];
  let connectedSlots = 0;

  for (const mod of MODULES) {
    const rawSlots = vault.slots[mod.id] || [];
    sanitizedSlots[mod.id] = rawSlots.map((s) => {
      const pw = decryptSecret(s.passwordEnc);
      const imap = decryptSecret(s.imapPasswordEnc);
      if (s.status === 'connected' || s.status === 'autonomous') {
        connectedSlots += s.status === 'connected' ? 1 : 0;
      }
      return {
        slotIndex: s.slotIndex,
        platformId: s.platformId,
        identifier: s.identifier,
        identifierKind: detectIdentifierKind(s.identifier),
        hasPassword: Boolean(s.passwordEnc),
        maskedPassword: s.passwordEnc ? maskSecret(pw) : '',
        hasImapPassword: Boolean(s.imapPasswordEnc),
        maskedImapPassword: s.imapPasswordEnc ? maskSecret(imap) : '',
        status: s.status,
        accountLabel: s.accountLabel,
        affiliateNetwork: s.affiliateNetwork,
        affiliateUrl: s.affiliateUrl,
        lastVerifiedAt: s.lastVerifiedAt,
        note: s.note,
      };
    });
  }

  const aiSlots = vault.aiSlots.map((slot) => {
    const key = decryptSecret(slot.apiKeyEnc);
    return {
      slotIndex: slot.slotIndex,
      provider: slot.provider,
      model: slot.model || AI_PROVIDERS.find((p) => p.id === slot.provider)?.defaultModels[0] || '',
      hasApiKey: Boolean(slot.apiKeyEnc),
      maskedKey: slot.apiKeyEnc ? maskSecret(key) : '',
      enabled: slot.enabled,
      lastTestedAt: slot.lastTestedAt,
      lastError: slot.lastError,
    };
  });

  const wallets = vault.wallets.map((w) => ({
    slotIndex: w.slotIndex,
    address: w.address,
    networkId: w.networkId,
    label: w.label,
    hasPrivateKey: Boolean(w.privateKeyEnc),
    hasMnemonic: Boolean(w.mnemonicEnc),
    createdAt: w.createdAt,
    lastActivityAt: w.lastActivityAt,
    status: w.status,
  }));

  const botToken = decryptSecret(vault.telegram.botTokenEnc);
  const totalEarningsUsd = vault.ledger.reduce((acc, row) => acc + (Number.isFinite(row.amountUsd) ? row.amountUsd : 0), 0);

  return {
    storageMode: './storage/vault_data.json (AES-256-GCM encrypted fields)',
    encryptionActive: true,
    encryptionSource: ENCRYPTION_SOURCE,
    slots: sanitizedSlots,
    aiSlots,
    engines: vault.engines,
    ledger: [...vault.ledger].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    diagnostics: [...vault.diagnostics].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    leads: [...vault.leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    wallets,
    drafts: [...vault.drafts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    schedule: vault.schedule,
    display: vault.display,
    telegram: {
      hasBotToken: Boolean(vault.telegram.botTokenEnc),
      maskedBotToken: vault.telegram.botTokenEnc ? maskSecret(botToken) : '',
      chatId: vault.telegram.chatId,
      dailySummaryEnabled: vault.telegram.dailySummaryEnabled,
      lastSentAt: vault.telegram.lastSentAt,
    },
    serverGeminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    totals: {
      totalEarningsUsd: Number(totalEarningsUsd.toFixed(2)),
      totalTasks: vault.ledger.length,
      connectedSlots,
      configuredAiKeys: aiSlots.filter((a) => a.hasApiKey).length,
      walletCount: wallets.filter((w) => Boolean(w.address)).length,
      leadCount: vault.leads.length,
    },
  };
}
