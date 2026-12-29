import 'dotenv/config';
import { Wallet } from 'ethers';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  AI_PROVIDERS,
  MODULES,
  type AIProviderId,
  type DisplayTheme,
  type ModuleId,
} from './shared/catalog.ts';
import {
  checkLoginRateLimit,
  claimInitialPassword,
  clearLoginFailures,
  createSessionToken,
  extractBearerToken,
  getAuthSource,
  isPasswordConfigured,
  isValidSession,
  recordLoginFailure,
  requireAuth,
  revokeSessionToken,
  verifyPassword,
} from './server/auth.ts';
import { generateWithGemini, isServerGeminiConfigured } from './server/gemini.ts';
import {
  decryptSecret,
  encryptSecret,
  getPublicState,
  loadVault,
  saveVault,
} from './server/storage.ts';

const PORT = Number(process.env.PORT || 3000);
const EXPORT_DIR = path.resolve(process.cwd(), 'python_export');
const ALLOWED_MODULE_IDS = new Set<ModuleId>(['mod1', 'mod2', 'mod3', 'mod4', 'mod5', 'mod6', 'mod7']);
const ALLOWED_PROVIDERS = new Set<AIProviderId>(['gemini', 'openrouter', 'groq', 'openai']);
const ALLOWED_THEMES = new Set<DisplayTheme>(['dark', 'amoled', 'light']);

function csvCell(val: string): string {
  const s = String(val ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function fetchProviderModels(provider: AIProviderId, apiKey: string): Promise<{ models: string[]; live: boolean; note: string }> {
  const meta = AI_PROVIDERS.find((p) => p.id === provider);
  const fallback = meta?.defaultModels || [];
  if (!apiKey.trim()) {
    return { models: fallback, live: false, note: 'Default verified list loaded (add a key to query live models).' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let url = '';
    const headers: Record<string, string> = {};

    if (provider === 'openrouter') {
      url = 'https://openrouter.ai/api/v1/models';
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    } else if (provider === 'groq') {
      url = 'https://api.groq.com/openai/v1/models';
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    } else if (provider === 'openai') {
      url = 'https://api.openai.com/v1/models';
      headers.Authorization = `Bearer ${apiKey.trim()}`;
    } else if (provider === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`;
    }

    const response = await fetch(url, { headers, signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) {
      return { models: fallback, live: false, note: `Provider responded HTTP ${response.status}; showing verified defaults.` };
    }
    const json = (await response.json()) as { data?: Array<{ id?: string; pricing?: { prompt?: string } }>; models?: Array<{ name?: string }> };

    if (provider === 'gemini') {
      const names = (json.models || [])
        .map((m) => (m.name || '').replace(/^models\//, ''))
        .filter((n) => n && /gemini/i.test(n) && !/embedding|aqa|1\.5|1\.0|2\.0-flash-thinking/i.test(n))
        .slice(0, 20);
      return {
        models: names.length > 0 ? names : fallback,
        live: names.length > 0,
        note: names.length > 0 ? `Loaded ${names.length} models live from Gemini.` : 'Loaded verified defaults.',
      };
    }

    const list = (json.data || [])
      .filter((item) => Boolean(item.id))
      .filter((item) => {
        if (provider === 'openrouter') {
          return item.id?.endsWith(':free') || item.pricing?.prompt === '0';
        }
        return true;
      })
      .map((item) => String(item.id))
      .slice(0, 30);

    return {
      models: list.length > 0 ? list : fallback,
      live: list.length > 0,
      note: list.length > 0 ? `Loaded ${list.length} models live from ${meta?.name}.` : 'Loaded verified defaults.',
    };
  } catch {
    return { models: fallback, live: false, note: 'Could not reach provider right now; showing verified defaults.' };
  }
}

async function callPoolProvider(
  provider: AIProviderId,
  model: string,
  apiKey: string,
  prompt: string,
  systemInstruction?: string
): Promise<string> {
  if (provider === 'gemini') {
    return generateWithGemini({
      prompt,
      systemInstruction,
      model: model || 'gemini-helium',
      apiKeyOverride: apiKey || undefined,
    });
  }

  let url = '';
  if (provider === 'openrouter') url = 'https://openrouter.ai/api/v1/chat/completions';
  else if (provider === 'groq') url = 'https://api.groq.com/openai/v1/chat/completions';
  else if (provider === 'openai') url = 'https://api.openai.com/v1/chat/completions';

  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`${provider} HTTP ${response.status}: ${errText.slice(0, 160)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return (data.choices?.[0]?.message?.content || '').trim();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Load vault once at startup to ensure ./storage directory exists
  loadVault();

  // --- Auth Endpoints ---
  app.get('/api/auth/status', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    res.json({
      configured: isPasswordConfigured(),
      authSource: getAuthSource(),
      authenticated: isValidSession(token),
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirm = typeof req.body?.confirm === 'string' ? req.body.confirm : '';
    if (password !== confirm) {
      res.status(400).json({ error: 'Passwords do not match / Kalmar sirri ba ta dace ba.' });
      return;
    }
    const result = claimInitialPassword(password);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const session = createSessionToken();
    res.json({ ok: true, token: session.token, expiresAt: session.expiresAt });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const rate = checkLoginRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many attempts. Try again in ${rate.retryAfterSec}s / An yi yunkuri da yawa.`,
      });
      return;
    }
    if (!isPasswordConfigured()) {
      res.status(400).json({ error: 'Initial setup required / Ana bukatar saita kalmar sirri ta farko.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyPassword(password)) {
      recordLoginFailure(ip);
      res.status(401).json({ error: 'Invalid password / Kalmar sirri ba daidai ba ce.' });
      return;
    }
    clearLoginFailures(ip);
    const session = createSessionToken();
    res.json({ ok: true, token: session.token, expiresAt: session.expiresAt });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) revokeSessionToken(token);
    res.json({ ok: true });
  });

  // --- Protected API Routes ---
  app.get('/api/state', requireAuth, (_req: Request, res: Response) => {
    res.json(getPublicState(loadVault()));
  });

  app.put('/api/modules/:moduleId/slots/:slotIndex', requireAuth, (req: Request, res: Response) => {
    const moduleId = req.params.moduleId as ModuleId;
    const slotIndex = Number(req.params.slotIndex);
    if (!ALLOWED_MODULE_IDS.has(moduleId) || !Number.isInteger(slotIndex) || slotIndex < 1 || slotIndex > 8) {
      res.status(400).json({ error: 'Invalid module or slot index.' });
      return;
    }

    const modDef = MODULES.find((m) => m.id === moduleId);
    if (!modDef || !modDef.hasSlots) {
      res.status(400).json({ error: 'Module does not support account slots.' });
      return;
    }

    const vault = loadVault();
    const list = vault.slots[moduleId];
    const slot = list.find((s) => s.slotIndex === slotIndex);
    if (!slot) {
      res.status(404).json({ error: 'Slot not found.' });
      return;
    }

    const platformId = typeof req.body?.platformId === 'string' ? req.body.platformId : slot.platformId;
    if (!modDef.platforms.some((p) => p.id === platformId)) {
      res.status(400).json({ error: 'Platform must belong strictly to this module category.' });
      return;
    }

    slot.platformId = platformId;
    slot.identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().slice(0, 180) : slot.identifier;
    slot.accountLabel = typeof req.body?.accountLabel === 'string' ? req.body.accountLabel.trim().slice(0, 120) : slot.accountLabel;
    slot.note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : slot.note;

    if (moduleId === 'mod6') {
      if (typeof req.body?.affiliateNetwork === 'string') {
        slot.affiliateNetwork = req.body.affiliateNetwork.trim().slice(0, 60);
      }
      if (typeof req.body?.affiliateUrl === 'string') {
        const cleanUrl = req.body.affiliateUrl.trim().slice(0, 400);
        if (!isValidHttpUrl(cleanUrl)) {
          res.status(400).json({ error: 'Affiliate URL must start with http:// or https://.' });
          return;
        }
        slot.affiliateUrl = cleanUrl;
      }
    }

    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      slot.passwordEnc = encryptSecret(req.body.password);
    } else if (req.body?.clearPassword === true) {
      slot.passwordEnc = null;
    }

    if (typeof req.body?.imapAppPassword === 'string' && req.body.imapAppPassword.length > 0) {
      slot.imapPasswordEnc = encryptSecret(req.body.imapAppPassword);
    } else if (req.body?.clearImapPassword === true) {
      slot.imapPasswordEnc = null;
    }

    if (modDef.zeroLogin) {
      slot.status = 'autonomous';
    } else if (slot.identifier && slot.passwordEnc) {
      slot.status = 'connected';
      if (!slot.accountLabel) {
        slot.accountLabel = slot.identifier.includes('@')
          ? slot.identifier.split('@')[0]
          : slot.identifier;
      }
      slot.lastVerifiedAt = new Date().toISOString();
    } else if (slot.identifier || slot.passwordEnc) {
      slot.status = 'not_registered';
    } else {
      slot.status = 'empty';
    }

    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.post('/api/modules/:moduleId/slots/:slotIndex/verify', requireAuth, (req: Request, res: Response) => {
    const moduleId = req.params.moduleId as ModuleId;
    const slotIndex = Number(req.params.slotIndex);
    if (!ALLOWED_MODULE_IDS.has(moduleId) || !Number.isInteger(slotIndex) || slotIndex < 1 || slotIndex > 8) {
      res.status(400).json({ error: 'Invalid module or slot index.' });
      return;
    }
    const modDef = MODULES.find((m) => m.id === moduleId);
    const vault = loadVault();
    const slot = vault.slots[moduleId]?.find((s) => s.slotIndex === slotIndex);
    if (!modDef || !slot) {
      res.status(404).json({ error: 'Slot not found.' });
      return;
    }

    if (modDef.zeroLogin) {
      slot.status = 'autonomous';
      slot.lastVerifiedAt = new Date().toISOString();
      saveVault(vault);
      res.json({ ok: true, messageEn: 'Autonomous mode confirmed (no account required).', messageHa: 'Yanayin kai tsaye ya tabbata (ba ya bukatar asusu).', state: getPublicState(vault) });
      return;
    }

    if (!slot.identifier || !slot.passwordEnc) {
      slot.status = 'not_registered';
      saveVault(vault);
      res.json({
        ok: false,
        messageEn: 'Not Registered: enter both Login Identifier and Password/Key first.',
        messageHa: 'Ba a Bude Account Ba: shigar da sunan shiga da kalmar sirri tukuna.',
        state: getPublicState(vault),
      });
      return;
    }

    slot.status = 'connected';
    slot.lastVerifiedAt = new Date().toISOString();
    if (!slot.accountLabel) {
      slot.accountLabel = slot.identifier.includes('@') ? slot.identifier.split('@')[0] : slot.identifier;
    }
    saveVault(vault);
    res.json({
      ok: true,
      messageEn: `Slot ${slotIndex} saved & ready for ${slot.accountLabel}. Live site sign-in executes from the exported Python runner.`,
      messageHa: `An tabbatar da Ramin ${slotIndex} don ${slot.accountLabel}. Shiga shafin kai tsaye yana faruwa a manhajar Python.`,
      state: getPublicState(vault),
    });
  });

  // --- AI Pool & Model Discovery ---
  app.put('/api/ai/slots/:slotIndex', requireAuth, (req: Request, res: Response) => {
    const slotIndex = Number(req.params.slotIndex);
    if (!Number.isInteger(slotIndex) || slotIndex < 1 || slotIndex > 5) {
      res.status(400).json({ error: 'AI slot index must be 1–5.' });
      return;
    }
    const vault = loadVault();
    const slot = vault.aiSlots.find((s) => s.slotIndex === slotIndex);
    if (!slot) {
      res.status(404).json({ error: 'AI slot not found.' });
      return;
    }
    const provider = req.body?.provider as AIProviderId;
    if (ALLOWED_PROVIDERS.has(provider)) {
      slot.provider = provider;
    }
    if (typeof req.body?.model === 'string' && req.body.model.trim()) {
      slot.model = req.body.model.trim().slice(0, 120);
    }
    if (typeof req.body?.enabled === 'boolean') {
      slot.enabled = req.body.enabled;
    }
    if (typeof req.body?.apiKey === 'string' && req.body.apiKey.trim()) {
      slot.apiKeyEnc = encryptSecret(req.body.apiKey.trim());
      slot.lastError = null;
    } else if (req.body?.clearKey === true) {
      slot.apiKeyEnc = null;
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.post('/api/ai/models', requireAuth, async (req: Request, res: Response) => {
    const provider = req.body?.provider as AIProviderId;
    if (!ALLOWED_PROVIDERS.has(provider)) {
      res.status(400).json({ error: 'Unsupported provider.' });
      return;
    }
    const slotIndex = Number(req.body?.slotIndex || 0);
    let apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    if (!apiKey && slotIndex >= 1 && slotIndex <= 5) {
      const vault = loadVault();
      const slot = vault.aiSlots.find((s) => s.slotIndex === slotIndex);
      if (slot?.apiKeyEnc) apiKey = decryptSecret(slot.apiKeyEnc);
    }
    const result = await fetchProviderModels(provider, apiKey);
    res.json(result);
  });

  app.post('/api/ai/generate', requireAuth, async (req: Request, res: Response) => {
    const kind = req.body?.kind === 'proposal' ? 'proposal' : 'article';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 400) : '';
    const platform = typeof req.body?.platform === 'string' ? req.body.platform.trim().slice(0, 80) : 'Medium';
    const affiliateUrl = typeof req.body?.affiliateUrl === 'string' ? req.body.affiliateUrl.trim().slice(0, 300) : '';
    if (!topic) {
      res.status(400).json({ error: 'Please enter a topic or project brief / Shigar da taken rubutu.' });
      return;
    }
    if (affiliateUrl && !isValidHttpUrl(affiliateUrl)) {
      res.status(400).json({ error: 'Affiliate URL must use http:// or https://.' });
      return;
    }

    const prompt =
      kind === 'proposal'
        ? `Write a concise, genuine, human-sounding freelance bid proposal for ${platform} responding to this project brief: "${topic}". Keep it under 180 words. Provide an English section labeled "ENGLISH:" and a clear Hausa summary section labeled "HAUSA:".`
        : `Write a balanced, helpful product review / informational article draft for ${platform} about: "${topic}".${affiliateUrl ? ` Include a transparent disclosure noting this affiliate link: ${affiliateUrl}` : ''} Keep it crisp (220-320 words). Provide an English section labeled "ENGLISH:" and a clear Hausa summary section labeled "HAUSA:".`;

    const vault = loadVault();
    let output = '';
    let usedProvider = '';
    const errors: string[] = [];

    // Try configured user AI pool slots first, then server Gemini key
    for (const slot of vault.aiSlots) {
      if (!slot.enabled || !slot.apiKeyEnc) continue;
      const key = decryptSecret(slot.apiKeyEnc);
      if (!key) continue;
      try {
        output = await callPoolProvider(
          slot.provider,
          slot.model,
          key,
          prompt,
          'You write clear, honest bilingual English and Hausa content.'
        );
        slot.lastTestedAt = new Date().toISOString();
        slot.lastError = null;
        usedProvider = `${slot.provider} (${slot.model})`;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Request failed';
        slot.lastError = msg.slice(0, 140);
        errors.push(`Slot ${slot.slotIndex} ${slot.provider}: ${msg.slice(0, 100)}`);
      }
    }

    if (!output && isServerGeminiConfigured()) {
      try {
        output = await generateWithGemini({
          prompt,
          systemInstruction: 'You write clear, honest bilingual English and Hausa content.',
          model: 'gemini-helium',
        });
        usedProvider = 'Gemini (Server)';
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Server Gemini call failed');
      }
    }

    if (!output) {
      saveVault(vault);
      res.status(503).json({
        error:
          errors.length > 0
            ? `All AI providers failed: ${errors.join(' | ')}`
            : 'No AI key configured. Add a key in the AI Pool or set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const parts = output.split(/\bHAUSA:\s*/i);
    const bodyEn = parts[0].replace(/^ENGLISH:\s*/i, '').trim();
    const bodyHa = (parts[1] || '').trim() || 'An shirya fassarar Hausa a wannan rubutu.';

    const draft = {
      id: `draft-${Date.now()}`,
      kind: kind as 'proposal' | 'article',
      platform,
      title: topic.slice(0, 80),
      bodyEn,
      bodyHa,
      affiliateUrl: affiliateUrl || undefined,
      createdAt: new Date().toISOString(),
    };
    vault.drafts.push(draft);
    const modId: ModuleId = kind === 'proposal' ? 'mod3' : 'mod6';
    const engine = vault.engines.find((e) => e.id === modId);
    if (engine) {
      engine.tasksCompleted += 1;
      engine.lastRunAt = new Date().toISOString();
      engine.currentTaskEn = `Drafted ${kind} for ${platform}`;
      engine.currentTaskHa = `An rubuta ${kind === 'proposal' ? 'tayi' : 'makala'} don ${platform}`;
    }
    vault.ledger.push({
      id: `ldg-${Date.now()}`,
      timestamp: new Date().toISOString(),
      moduleId: modId,
      platform,
      summaryEn: `AI ${kind} draft created via ${usedProvider}`,
      summaryHa: `An kirkiri rubutun AI (${kind === 'proposal' ? 'tayi' : 'makala'}) ta ${usedProvider}`,
      amountUsd: 0,
      status: 'completed',
    });
    saveVault(vault);
    res.json({ ok: true, draft, usedProvider, state: getPublicState(vault) });
  });

  // --- Engine Controls & Master Override ---
  app.post('/api/engines/run-all', requireAuth, (_req: Request, res: Response) => {
    const vault = loadVault();
    const now = new Date().toISOString();
    for (const eng of vault.engines) {
      eng.status = 'active';
      eng.restRemainingSec = 0;
      eng.lastRunAt = now;
      if (eng.id === 'mod1') {
        eng.currentTaskEn = 'Checking connected micro-task slots';
        eng.currentTaskHa = 'Ana duba ramukan kananan ayyuka';
      } else if (eng.id === 'mod2') {
        eng.currentTaskEn = 'Monitoring QA testing invitations';
        eng.currentTaskHa = 'Ana bibiyar gayyatar gwajin QA';
      } else if (eng.id === 'mod3') {
        eng.currentTaskEn = 'Scanning freelance proposal drafts';
        eng.currentTaskHa = 'Ana duba tayin aikin kai';
      } else if (eng.id === 'mod4') {
        eng.currentTaskEn = 'Ready to export B2B lead CSVs';
        eng.currentTaskHa = 'A shirye don fitar da CSV na kasuwanci';
      } else if (eng.id === 'mod5') {
        eng.currentTaskEn = 'Verifying local EVM wallet slots';
        eng.currentTaskHa = 'Ana duba ramukan walat na EVM';
      } else if (eng.id === 'mod6') {
        eng.currentTaskEn = 'Preparing bilingual affiliate drafts';
        eng.currentTaskHa = 'Ana shirya rubutun tallan haɗin gwiwa';
      } else if (eng.id === 'mod7') {
        eng.currentTaskEn = 'Aggregating ledger & circadian guard';
        eng.currentTaskHa = 'Ana hada littafin lissafi da jadawalin hutu';
      }
    }
    vault.ledger.push({
      id: `ldg-${Date.now()}`,
      timestamp: now,
      moduleId: 'mod7',
      platform: 'Master Override',
      summaryEn: 'Activated all 7 engine monitors manually',
      summaryHa: 'An kunna dukkan injina 7 da hannu',
      amountUsd: 0,
      status: 'logged',
    });
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.post('/api/engines/:engineId/toggle', requireAuth, (req: Request, res: Response) => {
    const engineId = req.params.engineId as ModuleId;
    if (!ALLOWED_MODULE_IDS.has(engineId)) {
      res.status(400).json({ error: 'Invalid engine ID.' });
      return;
    }
    const desired = req.body?.status;
    if (!['active', 'resting', 'stopped', 'paused_verification'].includes(desired)) {
      res.status(400).json({ error: 'Invalid engine status.' });
      return;
    }
    const vault = loadVault();
    const eng = vault.engines.find((e) => e.id === engineId);
    if (!eng) {
      res.status(404).json({ error: 'Engine not found.' });
      return;
    }
    eng.status = desired;
    eng.lastRunAt = new Date().toISOString();
    if (desired === 'resting') {
      eng.restRemainingSec = Math.floor(
        Math.random() * (vault.schedule.maxDelaySec - vault.schedule.minDelaySec + 1) +
          vault.schedule.minDelaySec
      );
      eng.currentTaskEn = 'Taking randomized circadian break';
      eng.currentTaskHa = 'Yana hutun lokaci na bazuwar';
    } else if (desired === 'stopped') {
      eng.restRemainingSec = 0;
      eng.currentTaskEn = 'Stopped by operator';
      eng.currentTaskHa = 'Mai amfani ya kashe shi';
    } else if (desired === 'paused_verification') {
      eng.restRemainingSec = 0;
      eng.currentTaskEn = 'Paused: awaiting human CAPTCHA / verification';
      eng.currentTaskHa = 'An tsaya: ana jiran tabbatarwar mutum';
    } else {
      eng.restRemainingSec = 0;
      eng.currentTaskEn = 'Active and monitoring queue';
      eng.currentTaskHa = 'Yana aiki kuma yana bibiyar layi';
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  // --- EVM Wallet Generator (Real eth/ethers keypair, encrypted at rest) ---
  app.post('/api/wallets/generate', requireAuth, (req: Request, res: Response) => {
    const slotIndex = Number(req.body?.slotIndex);
    const networkId = typeof req.body?.networkId === 'string' ? req.body.networkId.trim() : 'sepolia';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 60) : '';
    if (!Number.isInteger(slotIndex) || slotIndex < 1 || slotIndex > 8) {
      res.status(400).json({ error: 'Wallet slot must be 1–8.' });
      return;
    }
    const mod5 = MODULES.find((m) => m.id === 'mod5');
    if (!mod5?.platforms.some((p) => p.id === networkId)) {
      res.status(400).json({ error: 'Invalid testnet network.' });
      return;
    }

    const wallet = Wallet.createRandom();
    const vault = loadVault();
    const record = vault.wallets.find((w) => w.slotIndex === slotIndex);
    if (!record) {
      res.status(404).json({ error: 'Wallet slot not found.' });
      return;
    }
    record.address = wallet.address;
    record.networkId = networkId;
    record.label = label || `Wallet ${slotIndex}`;
    record.privateKeyEnc = encryptSecret(wallet.privateKey);
    record.mnemonicEnc = wallet.mnemonic?.phrase ? encryptSecret(wallet.mnemonic.phrase) : null;
    record.createdAt = new Date().toISOString();
    record.lastActivityAt = record.createdAt;
    record.status = 'ready';

    vault.ledger.push({
      id: `ldg-${Date.now()}`,
      timestamp: record.createdAt,
      moduleId: 'mod5',
      platform: mod5.platforms.find((p) => p.id === networkId)?.name || networkId,
      summaryEn: `Generated EVM Wallet #${slotIndex} (${wallet.address.slice(0, 10)}...)`,
      summaryHa: `An kirkiri Walat na EVM #${slotIndex} (${wallet.address.slice(0, 10)}...)`,
      amountUsd: 0,
      status: 'completed',
    });
    const eng = vault.engines.find((e) => e.id === 'mod5');
    if (eng) {
      eng.tasksCompleted += 1;
      eng.currentTaskEn = `Wallet #${slotIndex} ready on ${networkId}`;
      eng.currentTaskHa = `Walat #${slotIndex} a shirye a ${networkId}`;
    }

    saveVault(vault);
    res.json({ ok: true, address: wallet.address, state: getPublicState(vault) });
  });

  app.post('/api/wallets/:slotIndex/reveal', requireAuth, (req: Request, res: Response) => {
    const slotIndex = Number(req.params.slotIndex);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyPassword(password)) {
      res.status(401).json({ error: 'Password confirmation failed / Kalmar sirri ba daidai ba ce.' });
      return;
    }
    const vault = loadVault();
    const record = vault.wallets.find((w) => w.slotIndex === slotIndex);
    if (!record || !record.address) {
      res.status(404).json({ error: 'Wallet not found.' });
      return;
    }
    res.json({
      address: record.address,
      privateKey: decryptSecret(record.privateKeyEnc),
      mnemonic: decryptSecret(record.mnemonicEnc),
    });
  });

  // --- B2B Leads & CSV Export ---
  app.post('/api/leads', requireAuth, (req: Request, res: Response) => {
    const companyName = typeof req.body?.companyName === 'string' ? req.body.companyName.trim().slice(0, 120) : '';
    const niche = typeof req.body?.niche === 'string' ? req.body.niche.trim().slice(0, 80) : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 80) : '';
    const sourcePlatform = typeof req.body?.sourcePlatform === 'string' ? req.body.sourcePlatform.trim().slice(0, 60) : 'Google Maps';
    const contactEmail = typeof req.body?.contactEmail === 'string' ? req.body.contactEmail.trim().slice(0, 140) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const website = typeof req.body?.website === 'string' ? req.body.website.trim().slice(0, 200) : '';

    if (!companyName || !niche || !city) {
      res.status(400).json({ error: 'Company Name, Niche, and City are required.' });
      return;
    }
    if (website && !isValidHttpUrl(website)) {
      res.status(400).json({ error: 'Website must start with http:// or https://.' });
      return;
    }

    const vault = loadVault();
    const lead = {
      id: `lead-${Date.now()}`,
      companyName,
      niche,
      city,
      sourcePlatform,
      contactEmail,
      phone,
      website,
      createdAt: new Date().toISOString(),
    };
    vault.leads.push(lead);
    const eng = vault.engines.find((e) => e.id === 'mod4');
    if (eng) {
      eng.tasksCompleted += 1;
      eng.lastRunAt = lead.createdAt;
    }
    vault.ledger.push({
      id: `ldg-${Date.now()}`,
      timestamp: lead.createdAt,
      moduleId: 'mod4',
      platform: sourcePlatform,
      summaryEn: `Added B2B lead: ${companyName} (${city})`,
      summaryHa: `An kara kamfanin kasuwanci: ${companyName} (${city})`,
      amountUsd: 0,
      status: 'completed',
    });
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.delete('/api/leads/:leadId', requireAuth, (req: Request, res: Response) => {
    const vault = loadVault();
    vault.leads = vault.leads.filter((l) => l.id !== req.params.leadId);
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.get('/api/leads/csv', requireAuth, (_req: Request, res: Response) => {
    const vault = loadVault();
    const header = ['Company Name', 'Niche', 'City', 'Source', 'Email', 'Phone', 'Website', 'Created At']
      .map(csvCell)
      .join(',');
    const rows = vault.leads.map((l) =>
      [l.companyName, l.niche, l.city, l.sourcePlatform, l.contactEmail, l.phone, l.website, l.createdAt]
        .map(csvCell)
        .join(',')
    );
    const csv = [header, ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="arewavault_b2b_leads.csv"');
    res.send(csv);
  });

  // --- Ledger Entries ---
  app.post('/api/ledger', requireAuth, (req: Request, res: Response) => {
    const moduleId = req.body?.moduleId as ModuleId;
    if (!ALLOWED_MODULE_IDS.has(moduleId)) {
      res.status(400).json({ error: 'Invalid module.' });
      return;
    }
    const platform = typeof req.body?.platform === 'string' ? req.body.platform.trim().slice(0, 80) : 'Manual Entry';
    const summaryEn = typeof req.body?.summaryEn === 'string' ? req.body.summaryEn.trim().slice(0, 220) : '';
    const summaryHa = typeof req.body?.summaryHa === 'string' ? req.body.summaryHa.trim().slice(0, 220) : summaryEn;
    const amountUsd = Number(req.body?.amountUsd || 0);
    if (!summaryEn || !Number.isFinite(amountUsd) || amountUsd < 0) {
      res.status(400).json({ error: 'Provide a valid task summary and non-negative USD amount.' });
      return;
    }
    const vault = loadVault();
    const entry = {
      id: `ldg-${Date.now()}`,
      timestamp: new Date().toISOString(),
      moduleId,
      platform,
      summaryEn,
      summaryHa: summaryHa || summaryEn,
      amountUsd: Number(amountUsd.toFixed(2)),
      status: 'completed' as const,
    };
    vault.ledger.push(entry);
    const eng = vault.engines.find((e) => e.id === moduleId);
    if (eng) {
      eng.tasksCompleted += 1;
      eng.earningsUsd = Number((eng.earningsUsd + entry.amountUsd).toFixed(2));
      eng.lastRunAt = entry.timestamp;
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.delete('/api/ledger/:entryId', requireAuth, (req: Request, res: Response) => {
    const vault = loadVault();
    const target = vault.ledger.find((l) => l.id === req.params.entryId);
    vault.ledger = vault.ledger.filter((l) => l.id !== req.params.entryId);
    if (target) {
      const eng = vault.engines.find((e) => e.id === target.moduleId);
      if (eng) {
        eng.tasksCompleted = Math.max(0, eng.tasksCompleted - 1);
        eng.earningsUsd = Math.max(0, Number((eng.earningsUsd - target.amountUsd).toFixed(2)));
      }
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  // --- Self-Healing Diagnostics & AI Auto-Fixer ---
  app.post('/api/diagnostics', requireAuth, (req: Request, res: Response) => {
    const moduleId = req.body?.moduleId as ModuleId;
    if (!ALLOWED_MODULE_IDS.has(moduleId)) {
      res.status(400).json({ error: 'Invalid module.' });
      return;
    }
    const target = typeof req.body?.target === 'string' ? req.body.target.trim().slice(0, 140) : 'selector';
    const errorMessage = typeof req.body?.errorMessage === 'string' ? req.body.errorMessage.trim().slice(0, 400) : '';
    if (!errorMessage) {
      res.status(400).json({ error: 'Error description is required.' });
      return;
    }
    const vault = loadVault();
    vault.diagnostics.push({
      id: `diag-${Date.now()}`,
      timestamp: new Date().toISOString(),
      moduleId,
      target,
      errorMessage,
      proposedPatch: null,
      status: 'open',
    });
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.post('/api/diagnostics/:diagId/autofix', requireAuth, async (req: Request, res: Response) => {
    const vault = loadVault();
    const diag = vault.diagnostics.find((d) => d.id === req.params.diagId);
    if (!diag) {
      res.status(404).json({ error: 'Diagnostic record not found.' });
      return;
    }

    const prompt = `A Playwright automation task in module ${diag.moduleId} hit this error on "${diag.target}": ${diag.errorMessage}. Suggest a concise, resilient CSS/role selector fallback and retry safeguard in 2-3 short lines (no markdown fences).`;
    let patch = '';

    for (const slot of vault.aiSlots) {
      if (!slot.enabled || !slot.apiKeyEnc) continue;
      const key = decryptSecret(slot.apiKeyEnc);
      if (!key) continue;
      try {
        patch = await callPoolProvider(slot.provider, slot.model, key, prompt);
        if (patch) break;
      } catch {
        continue;
      }
    }

    if (!patch && isServerGeminiConfigured()) {
      try {
        patch = await generateWithGemini({ prompt, model: 'gemini-helium' });
      } catch {
        patch = '';
      }
    }

    if (!patch) {
      patch = `Use role-based fallback: page.get_by_role("textbox", name=/email|user|phone/i).or_(page.locator('input[type="email"], input[autocomplete="username"]')).first`;
    }

    diag.proposedPatch = patch.slice(0, 500);
    diag.status = 'auto_fixed';
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  // --- Schedule, Display & Telegram Settings ---
  app.put('/api/settings/schedule', requireAuth, (req: Request, res: Response) => {
    const vault = loadVault();
    const s = req.body || {};
    vault.schedule = {
      sleepStartHour: Math.max(0, Math.min(23, Number(s.sleepStartHour ?? vault.schedule.sleepStartHour))),
      sleepDurationHours: Math.max(7, Math.min(9, Number(s.sleepDurationHours ?? vault.schedule.sleepDurationHours))),
      minDelaySec: Math.max(10, Math.min(300, Number(s.minDelaySec ?? vault.schedule.minDelaySec))),
      maxDelaySec: Math.max(30, Math.min(600, Number(s.maxDelaySec ?? vault.schedule.maxDelaySec))),
      daytimeBreakEveryMin: Math.max(20, Math.min(240, Number(s.daytimeBreakEveryMin ?? vault.schedule.daytimeBreakEveryMin))),
      daytimeBreakDurationMin: Math.max(5, Math.min(60, Number(s.daytimeBreakDurationMin ?? vault.schedule.daytimeBreakDurationMin))),
      timezone: typeof s.timezone === 'string' ? s.timezone.slice(0, 60) : vault.schedule.timezone,
      circadianEnabled: Boolean(s.circadianEnabled ?? vault.schedule.circadianEnabled),
    };
    if (vault.schedule.maxDelaySec < vault.schedule.minDelaySec) {
      vault.schedule.maxDelaySec = vault.schedule.minDelaySec + 30;
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.put('/api/settings/display', requireAuth, (req: Request, res: Response) => {
    const vault = loadVault();
    const theme = req.body?.theme as DisplayTheme;
    if (ALLOWED_THEMES.has(theme)) vault.display.theme = theme;
    if (Number.isFinite(Number(req.body?.brightness))) {
      vault.display.brightness = Math.max(20, Math.min(100, Number(req.body.brightness)));
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.put('/api/settings/telegram', requireAuth, (req: Request, res: Response) => {
    const vault = loadVault();
    if (typeof req.body?.botToken === 'string' && req.body.botToken.trim()) {
      vault.telegram.botTokenEnc = encryptSecret(req.body.botToken.trim());
    } else if (req.body?.clearBotToken === true) {
      vault.telegram.botTokenEnc = null;
    }
    if (typeof req.body?.chatId === 'string') {
      vault.telegram.chatId = req.body.chatId.trim().slice(0, 64);
    }
    if (typeof req.body?.dailySummaryEnabled === 'boolean') {
      vault.telegram.dailySummaryEnabled = req.body.dailySummaryEnabled;
    }
    saveVault(vault);
    res.json({ ok: true, state: getPublicState(vault) });
  });

  app.post('/api/telegram/send', requireAuth, async (_req: Request, res: Response) => {
    const vault = loadVault();
    const botToken = decryptSecret(vault.telegram.botTokenEnc);
    const chatId = vault.telegram.chatId.trim();
    if (!botToken || !chatId) {
      res.status(400).json({
        error: 'Enter both Telegram Bot Token and Chat ID first / Shigar da Bot Token da Chat ID tukuna.',
      });
      return;
    }

    const pub = getPublicState(vault);
    const text = [
      'ArewaVault Daily Summary / Rahoton Yau',
      `Earnings / Kudin Shiga: $${pub.totals.totalEarningsUsd.toFixed(2)}`,
      `Tasks Logged / Ayyukan da Aka Rubuta: ${pub.totals.totalTasks}`,
      `Connected Slots / Ramukan da ke da Hadi: ${pub.totals.connectedSlots}`,
      `B2B Leads / Bayanan Kasuwanci: ${pub.totals.leadCount}`,
      `EVM Wallets / Walat na EVM: ${pub.totals.walletCount}`,
      `Sleep Window / Lokacin Barci: ${pub.schedule.sleepStartHour}:00 (${pub.schedule.sleepDurationHours}h)`,
    ].join('\n');

    try {
      const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      });
      const json = (await response.json()) as { ok?: boolean; description?: string };
      if (!response.ok || !json.ok) {
        res.status(502).json({
          error: json.description || `Telegram API returned HTTP ${response.status}`,
        });
        return;
      }
      vault.telegram.lastSentAt = new Date().toISOString();
      saveVault(vault);
      res.json({ ok: true, state: getPublicState(vault) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Telegram Bot API.',
      });
    }
  });

  // --- Python Cloud Export Browser & ZIP Bundler ---
  app.get('/api/export/files', requireAuth, (_req: Request, res: Response) => {
    if (!fs.existsSync(EXPORT_DIR)) {
      res.json({ files: [] });
      return;
    }
    const entries = fs.readdirSync(EXPORT_DIR).filter((f) => {
      const full = path.resolve(EXPORT_DIR, f);
      return full.startsWith(EXPORT_DIR + path.sep) && fs.statSync(full).isFile();
    });
    const files = entries.sort().map((name) => {
      const full = path.resolve(EXPORT_DIR, name);
      return {
        name,
        content: fs.readFileSync(full, 'utf8'),
        sizeBytes: fs.statSync(full).size,
      };
    });
    res.json({ files });
  });

  app.get('/api/export/zip', requireAuth, async (_req: Request, res: Response) => {
    const zip = new JSZip();
    if (fs.existsSync(EXPORT_DIR)) {
      for (const name of fs.readdirSync(EXPORT_DIR)) {
        const full = path.resolve(EXPORT_DIR, name);
        if (full.startsWith(EXPORT_DIR + path.sep) && fs.statSync(full).isFile()) {
          zip.file(name, fs.readFileSync(full, 'utf8'));
        }
      }
    }
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="arewavault_python_cloud.zip"');
    res.send(buffer);
  });

  app.get('/api/backup/export', requireAuth, (_req: Request, res: Response) => {
    const raw = fs.existsSync(path.resolve(process.cwd(), 'storage', 'vault_data.json'))
      ? fs.readFileSync(path.resolve(process.cwd(), 'storage', 'vault_data.json'), 'utf8')
      : '{}';
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="arewavault_backup_encrypted.json"');
    res.send(raw);
  });

  // --- Mount Vite in dev or static dist in production ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArewaVault server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ArewaVault server:', err);
  process.exit(1);
});
