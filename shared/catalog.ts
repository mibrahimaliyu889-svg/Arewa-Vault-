export type ModuleId = 'mod1' | 'mod2' | 'mod3' | 'mod4' | 'mod5' | 'mod6' | 'mod7';
export type AIProviderId = 'gemini' | 'openrouter' | 'groq' | 'openai';
export type EngineStatus = 'active' | 'resting' | 'stopped' | 'paused_verification';
export type DisplayTheme = 'dark' | 'amoled' | 'light';

export interface PlatformItem {
  id: string;
  name: string;
  url: string;
  focusEn: string;
  focusHa: string;
  requiresLogin: boolean;
}

export interface ModuleDefinition {
  id: ModuleId;
  number: string;
  shortEn: string;
  shortHa: string;
  titleEn: string;
  titleHa: string;
  subtitleEn: string;
  subtitleHa: string;
  zeroLogin: boolean;
  hasSlots: boolean;
  accent: 'emerald' | 'gold';
  platforms: PlatformItem[];
}

export interface AIProviderMeta {
  id: AIProviderId;
  name: string;
  endpointLabel: string;
  defaultModels: string[];
  helperEn: string;
  helperHa: string;
}

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    endpointLabel: 'generativelanguage.googleapis.com',
    defaultModels: ['gemini-2.5-flash', 'gemini-helium', 'gemini-3.5-flash-lite'],
    helperEn: 'Create a free key in Google AI Studio for fast multimodal and text generation.',
    helperHa: 'Kirkiro mabudin kyauta a Google AI Studio don saurin rubutu da bincike.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    endpointLabel: 'openrouter.ai/api/v1',
    defaultModels: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'deepseek/deepseek-r1:free',
      'qwen/qwen-2.5-72b-instruct:free',
      'google/gemma-3-27b-it:free',
    ],
    helperEn: 'Paste an OpenRouter key to unlock rotating zero-cost community models.',
    helperHa: 'Saka mabudin OpenRouter don amfani da samfuran kyauta daban-daban.',
  },
  {
    id: 'groq',
    name: 'Groq',
    endpointLabel: 'api.groq.com/openai/v1',
    defaultModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'mixtral-8x7b-32768',
      'gemma2-9b-it',
    ],
    helperEn: 'High-speed inference endpoint with generous free developer rate limits.',
    helperHa: 'Wurin sarrafa AI mai matukar gudu da iyakar amfani ta kyauta.',
  },
  {
    id: 'openai',
    name: 'OpenAI (GPT)',
    endpointLabel: 'api.openai.com/v1',
    defaultModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1-nano'],
    helperEn: 'Use an OpenAI API key for fallback compatibility across your pool.',
    helperHa: 'Yi amfani da mabudin OpenAI a matsayin madadin rumbun AI.',
  },
];

export const MODULES: ModuleDefinition[] = [
  {
    id: 'mod1',
    number: '01',
    shortEn: 'Micro-Tasks',
    shortHa: 'Kananan Ayyuka',
    titleEn: 'Micro-Tasks & Surveys',
    titleHa: 'Kananan Ayyuka da Binciken Ra\'ayi',
    subtitleEn: 'Organize 8 independent accounts across 11 vetted micro-task platforms with per-slot IMAP OTP support.',
    subtitleHa: 'Tsara asusu 8 masu zaman kansu a kan dandamali 11 na kananan ayyuka tare da tallafin OTP na imel.',
    zeroLogin: false,
    hasSlots: true,
    accent: 'emerald',
    platforms: [
      { id: 'microworkers', name: 'Microworkers', url: 'https://www.microworkers.com', focusEn: 'Micro-jobs & tagging', focusHa: 'Kananan ayyuka da lakabi', requiresLogin: true },
      { id: 'rapidworkers', name: 'RapidWorkers', url: 'https://rapidworkers.com', focusEn: 'Quick paid tasks', focusHa: 'Ayyuka masu sauri na biya', requiresLogin: true },
      { id: 'sproutgigs', name: 'SproutGigs', url: 'https://sproutgigs.com', focusEn: 'Crowd gigs & surveys', focusHa: 'Ayyukan jama\'a da bincike', requiresLogin: true },
      { id: 'clickworker', name: 'Clickworker', url: 'https://www.clickworker.com', focusEn: 'Data & UHRS tasks', focusHa: 'Ayyukan bayanai da UHRS', requiresLogin: true },
      { id: 'toloka', name: 'Toloka', url: 'https://toloka.ai', focusEn: 'AI data annotation', focusHa: 'Auna bayanan AI', requiresLogin: true },
      { id: 'picoworkers', name: 'Picoworkers', url: 'https://sproutgigs.com', focusEn: 'Legacy SproutGigs portal', focusHa: 'Tsohon kofar SproutGigs', requiresLogin: true },
      { id: 'timebucks', name: 'TimeBucks', url: 'https://timebucks.com', focusEn: 'Surveys & daily tasks', focusHa: 'Binciken ra\'ayi da ayyuka', requiresLogin: true },
      { id: 'remotasks', name: 'Remotasks', url: 'https://www.remotasks.com', focusEn: 'RLHF & labeling queues', focusHa: 'Aikin lakabi da tantancewa', requiresLogin: true },
      { id: 'appen', name: 'Appen', url: 'https://appen.com/jobs', focusEn: 'Evaluation & audio tasks', focusHa: 'Ayyukan tantancewa da sauti', requiresLogin: true },
      { id: 'scaleai', name: 'Scale AI', url: 'https://outlier.ai', focusEn: 'Contributor task portal', focusHa: 'Kofar masu bayar da gudummawa', requiresLogin: true },
      { id: 'neevo', name: 'Neevo', url: 'https://www.neevo.ai', focusEn: 'Speech & text checks', focusHa: 'Duba rubutu da magana', requiresLogin: true },
    ],
  },
  {
    id: 'mod2',
    number: '02',
    shortEn: 'Bug Testing',
    shortHa: 'Gwajin Kura-kurai',
    titleEn: 'Website & App Bug Testing',
    titleHa: 'Gwajin Kura-kuran Yanar Gizo da Manhajoji',
    subtitleEn: 'Track 8 tester profiles across 10 QA and usability testing networks strictly isolated to software testing.',
    subtitleHa: 'Kula da bayanan masu gwaji 8 a dandamali 10 na gwajin manhajoji da yanar gizo kawai.',
    zeroLogin: false,
    hasSlots: true,
    accent: 'emerald',
    platforms: [
      { id: 'utest', name: 'uTest', url: 'https://www.utest.com', focusEn: 'Functional QA cycles', focusHa: 'Zagayen gwajin aiki', requiresLogin: true },
      { id: 'testbirds', name: 'Testbirds', url: 'https://www.testbirds.com', focusEn: 'Crowd UX & bug hunts', focusHa: 'Nemo kura-kuran UX', requiresLogin: true },
      { id: 'trymata', name: 'Trymata', url: 'https://trymata.com', focusEn: 'Usability test sessions', focusHa: 'Zaman gwajin saukin amfani', requiresLogin: true },
      { id: 'usertesting', name: 'UserTesting', url: 'https://www.usertesting.com', focusEn: 'Recorded product feedback', focusHa: 'Ra\'ayin samfura da bidiyo', requiresLogin: true },
      { id: 'userlytics', name: 'Userlytics', url: 'https://www.userlytics.com', focusEn: 'Mobile & web QA tests', focusHa: 'Gwajin waya da yanar gizo', requiresLogin: true },
      { id: 'testio', name: 'Test.io', url: 'https://test.io', focusEn: 'Exploratory bug reports', focusHa: 'Rahoton kura-kurai', requiresLogin: true },
      { id: 'enrollapp', name: 'EnrollApp', url: 'https://enrollapp.com', focusEn: 'Quick interface polls', focusHa: 'Gajeren gwajin shafi', requiresLogin: true },
      { id: 'testingtime', name: 'TestingTime', url: 'https://www.testingtime.com', focusEn: 'Moderated research calls', focusHa: 'Binciken mai amfani', requiresLogin: true },
      { id: 'pingpong', name: 'PingPong', url: 'https://www.hellopingpong.com', focusEn: 'Remote UX interviews', focusHa: 'Tattaunawar UX ta nesa', requiresLogin: true },
      { id: 'ferpection', name: 'Ferpection', url: 'https://ferpection.com', focusEn: 'Guided app test missions', focusHa: 'Manufofin gwajin manhaja', requiresLogin: true },
    ],
  },
  {
    id: 'mod3',
    number: '03',
    shortEn: 'Freelance',
    shortHa: 'Aikin Kai',
    titleEn: 'Freelance Bid & Task Workspace',
    titleHa: 'Filin Tayin Aikin Kai da Kammala Ayyuka',
    subtitleEn: 'Manage 8 freelance accounts across 10 marketplaces and draft tailored proposals with AI assistance.',
    subtitleHa: 'Sarrafa asusu 8 na aikin kai a kasuwanni 10 tare da taimakon AI wajen rubuta tayi.',
    zeroLogin: false,
    hasSlots: true,
    accent: 'gold',
    platforms: [
      { id: 'freelancer', name: 'Freelancer.com', url: 'https://www.freelancer.com', focusEn: 'Global project bidding', focusHa: 'Tayin ayyukan duniya', requiresLogin: true },
      { id: 'peopleperhour', name: 'PeoplePerHour', url: 'https://www.peopleperhour.com', focusEn: 'Hourly & fixed offers', focusHa: 'Ayyukan sa\'a da farashi', requiresLogin: true },
      { id: 'guru', name: 'Guru', url: 'https://www.guru.com', focusEn: 'Contract & agency work', focusHa: 'Ayyukan kwangila', requiresLogin: true },
      { id: 'truelancer', name: 'Truelancer', url: 'https://www.truelancer.com', focusEn: 'Remote digital gigs', focusHa: 'Ayyukan dijital daga nesa', requiresLogin: true },
      { id: 'workana', name: 'Workana', url: 'https://www.workana.com', focusEn: 'Web, design & writing', focusHa: 'Yanar gizo, zane da rubutu', requiresLogin: true },
      { id: 'twine', name: 'Twine', url: 'https://www.twine.net', focusEn: 'Creative & tech briefs', focusHa: 'Ayyukan fasaha da kirkira', requiresLogin: true },
      { id: 'contra', name: 'Contra', url: 'https://contra.com', focusEn: 'Commission-free projects', focusHa: 'Ayyuka ba tare da caji ba', requiresLogin: true },
      { id: 'legiit', name: 'Legiit', url: 'https://legiit.com', focusEn: 'SEO & marketing offers', focusHa: 'SEO da tallan dijital', requiresLogin: true },
      { id: 'seoclerks', name: 'SEOClerks', url: 'https://www.seoclerks.com', focusEn: 'Micro-freelance services', focusHa: 'Kananan ayyukan SEO', requiresLogin: true },
      { id: 'hubstaff', name: 'Hubstaff Talent', url: 'https://hubstafftalent.net', focusEn: 'Direct remote roles', focusHa: 'Ayyukan kai tsaye na nesa', requiresLogin: true },
    ],
  },
  {
    id: 'mod4',
    number: '04',
    shortEn: 'B2B Leads',
    shortHa: 'Bayanin Kasuwanci',
    titleEn: 'B2B Lead Generation & Directory',
    titleHa: 'Taro Bayanan Kasuwanci da Fitar da CSV',
    subtitleEn: 'Autonomous zero-login directory workspace across 10 B2B sources. Organize leads by niche and city and export clean CSV files.',
    subtitleHa: 'Sashi mai zaman kansa ba tare da bukatar login ba a dandamali 10 na kasuwanci. Tsara bayanai bisa fanni da birni sannan ka fitar da CSV.',
    zeroLogin: true,
    hasSlots: true,
    accent: 'emerald',
    platforms: [
      { id: 'gmaps', name: 'Google Maps', url: 'https://maps.google.com', focusEn: 'Local business listings', focusHa: 'Jerin shagunan gari', requiresLogin: false },
      { id: 'yellowpages', name: 'YellowPages', url: 'https://www.yellowpages.com', focusEn: 'Regional service firms', focusHa: 'Kamfanonin hidima', requiresLogin: false },
      { id: 'yelp', name: 'Yelp', url: 'https://www.yelp.com', focusEn: 'Reviewed local vendors', focusHa: 'Kasuwanni masu bita', requiresLogin: false },
      { id: 'opencorporates', name: 'OpenCorporates', url: 'https://opencorporates.com', focusEn: 'Corporate registry data', focusHa: 'Rijistar kamfanoni', requiresLogin: false },
      { id: 'foursquare', name: 'Foursquare', url: 'https://foursquare.com', focusEn: 'Venue & place metadata', focusHa: 'Bayanan wurare', requiresLogin: false },
      { id: 'bbb', name: 'BBB', url: 'https://www.bbb.org', focusEn: 'Accredited businesses', focusHa: 'Kamfanoni masu aminci', requiresLogin: false },
      { id: 'manta', name: 'Manta', url: 'https://www.manta.com', focusEn: 'Small business profiles', focusHa: 'Kananan kamfanoni', requiresLogin: false },
      { id: 'hotfrog', name: 'Hotfrog', url: 'https://www.hotfrog.com', focusEn: 'Global SME directory', focusHa: 'Kundin kananan kamfanoni', requiresLogin: false },
      { id: 'kompass', name: 'Kompass', url: 'https://www.kompass.com', focusEn: 'B2B supplier index', focusHa: 'Jerin masu samarwa', requiresLogin: false },
      { id: 'crunchbase', name: 'Crunchbase', url: 'https://www.crunchbase.com', focusEn: 'Startup & tech companies', focusHa: 'Kamfanonin fasaha', requiresLogin: false },
    ],
  },
  {
    id: 'mod5',
    number: '05',
    shortEn: 'Testnet EVM',
    shortHa: 'Walat & Testnet',
    titleEn: 'Crypto Testnet & EVM Wallet Manager',
    titleHa: 'Manajan Walat na EVM da Cibiyoyin Gwaji',
    subtitleEn: 'Generate real encrypted EVM wallets locally and track activity across 10 public test networks. No exchange account required.',
    subtitleHa: 'Kirkiri ainihin walat na EVM a boye sannan ka bibiyi cibiyoyin gwaji 10. Ba ya bukatar asusun kasuwa.',
    zeroLogin: true,
    hasSlots: true,
    accent: 'gold',
    platforms: [
      { id: 'sepolia', name: 'Sepolia', url: 'https://sepolia.etherscan.io', focusEn: 'Ethereum L1 testnet', focusHa: 'Cibiyar gwajin Ethereum', requiresLogin: false },
      { id: 'holesky', name: 'Holesky', url: 'https://holesky.etherscan.io', focusEn: 'Validator & infra net', focusHa: 'Cibiyar tabbatarwa', requiresLogin: false },
      { id: 'monad', name: 'Monad', url: 'https://testnet.monadexplorer.com', focusEn: 'Parallel EVM testnet', focusHa: 'Cibiyar gwajin Monad', requiresLogin: false },
      { id: 'berachain', name: 'Berachain', url: 'https://bartio.beratrail.io', focusEn: 'Proof-of-liquidity net', focusHa: 'Cibiyar gwajin Berachain', requiresLogin: false },
      { id: 'taiko', name: 'Taiko', url: 'https://hekla.taikoscan.io', focusEn: 'Based rollup testnet', focusHa: 'Cibiyar gwajin Taiko', requiresLogin: false },
      { id: 'linea', name: 'Linea Sepolia', url: 'https://sepolia.lineascan.build', focusEn: 'zkEVM rollup testnet', focusHa: 'Cibiyar gwajin Linea', requiresLogin: false },
      { id: 'base', name: 'Base Sepolia', url: 'https://sepolia.basescan.org', focusEn: 'OP Stack L2 testnet', focusHa: 'Cibiyar gwajin Base', requiresLogin: false },
      { id: 'arbitrum', name: 'Arbitrum Sepolia', url: 'https://sepolia.arbiscan.io', focusEn: 'Arbitrum L2 testnet', focusHa: 'Cibiyar gwajin Arbitrum', requiresLogin: false },
      { id: 'optimism', name: 'Optimism Sepolia', url: 'https://sepolia-optimism.etherscan.io', focusEn: 'OP mainnet sandbox', focusHa: 'Cibiyar gwajin Optimism', requiresLogin: false },
      { id: 'scroll', name: 'Scroll Sepolia', url: 'https://sepolia.scrollscan.com', focusEn: 'zkEVM L2 testnet', focusHa: 'Cibiyar gwajin Scroll', requiresLogin: false },
    ],
  },
  {
    id: 'mod6',
    number: '06',
    shortEn: 'Affiliate Studio',
    shortHa: 'Rubutun Talla',
    titleEn: 'Affiliate Review & Content Engine',
    titleHa: 'Injinin Rubutun Bita da Tallan Haɗin Gwiwa',
    subtitleEn: 'Connect 8 publishing profiles across 10 platforms with Jumia KOL, Amazon Associates, and ClickBank links plus bilingual AI drafts.',
    subtitleHa: 'Hada asusun wallafa 8 a dandamali 10 tare da hanyar Jumia KOL, Amazon Associates da ClickBank da taimakon AI.',
    zeroLogin: false,
    hasSlots: true,
    accent: 'emerald',
    platforms: [
      { id: 'medium', name: 'Medium', url: 'https://medium.com', focusEn: 'Long-form essays', focusHa: 'Dogayen makaloli', requiresLogin: true },
      { id: 'quora', name: 'Quora', url: 'https://www.quora.com', focusEn: 'Expert Q&A answers', focusHa: 'Amsoshin tambayoyi', requiresLogin: true },
      { id: 'vocal', name: 'Vocal.media', url: 'https://vocal.media', focusEn: 'Creator story hubs', focusHa: 'Labaran masu kirkira', requiresLogin: true },
      { id: 'blogger', name: 'Blogger', url: 'https://www.blogger.com', focusEn: 'Review blogs & SEO', focusHa: 'Shafukan rubutu da SEO', requiresLogin: true },
      { id: 'hashnode', name: 'Hashnode', url: 'https://hashnode.com', focusEn: 'Tech & SaaS guides', focusHa: 'Jagoran fasaha', requiresLogin: true },
      { id: 'devto', name: 'Dev.to', url: 'https://dev.to', focusEn: 'Developer tutorials', focusHa: 'Koyarwar shirye-shirye', requiresLogin: true },
      { id: 'substack', name: 'Substack', url: 'https://substack.com', focusEn: 'Newsletter digests', focusHa: 'Wasikun labarai', requiresLogin: true },
      { id: 'wordpress', name: 'WordPress.com', url: 'https://wordpress.com', focusEn: 'Editorial review sites', focusHa: 'Shafukan bita', requiresLogin: true },
      { id: 'tumblr', name: 'Tumblr', url: 'https://www.tumblr.com', focusEn: 'Visual micro-posts', focusHa: 'Gajerun labarai da hoto', requiresLogin: true },
      { id: 'livejournal', name: 'LiveJournal', url: 'https://www.livejournal.com', focusEn: 'Community journals', focusHa: 'Kundin al\'umma', requiresLogin: true },
    ],
  },
  {
    id: 'mod7',
    number: '07',
    shortEn: 'Accountant',
    shortHa: 'Akanta & Telegram',
    titleEn: 'Accountant, Schedule Guard & Telegram Reporter',
    titleHa: 'Akanta, Tsarin Hutu da Rahoton Telegram',
    subtitleEn: 'Configure circadian sleep windows (7–9h), daytime break intervals, earnings summaries, diagnostics, and bilingual Telegram dispatch.',
    subtitleHa: 'Saita lokutan barci (awanni 7–9), hutu da rana, jimillar kudin shiga, gyaran kuskure da rahoton Telegram.',
    zeroLogin: false,
    hasSlots: false,
    accent: 'gold',
    platforms: [],
  },
];

export type IdentifierKind = 'email' | 'phone' | 'username' | 'empty';

export function detectIdentifierKind(value: string): IdentifierKind {
  const trimmed = value.trim();
  if (!trimmed) return 'empty';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'email';
  if (/^\+?[0-9][0-9\s\-()]{6,}$/.test(trimmed)) return 'phone';
  return 'username';
}

export interface SanitizedAccountSlot {
  slotIndex: number; // 1..8
  platformId: string;
  identifier: string;
  identifierKind: IdentifierKind;
  hasPassword: boolean;
  maskedPassword: string;
  hasImapPassword: boolean;
  maskedImapPassword: string;
  status: 'connected' | 'not_registered' | 'autonomous' | 'empty';
  accountLabel: string;
  affiliateNetwork?: string;
  affiliateUrl?: string;
  lastVerifiedAt: string | null;
  note: string;
}

export interface SanitizedAISlot {
  slotIndex: number; // 1..5
  provider: AIProviderId;
  model: string;
  hasApiKey: boolean;
  maskedKey: string;
  enabled: boolean;
  lastTestedAt: string | null;
  lastError: string | null;
}

export interface EngineRuntimeState {
  id: ModuleId;
  number: string;
  nameEn: string;
  nameHa: string;
  status: EngineStatus;
  currentTaskEn: string;
  currentTaskHa: string;
  restRemainingSec: number;
  lastRunAt: string | null;
  tasksCompleted: number;
  earningsUsd: number;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  moduleId: ModuleId;
  platform: string;
  summaryEn: string;
  summaryHa: string;
  amountUsd: number;
  status: 'completed' | 'pending' | 'paused_verification' | 'logged';
}

export interface DiagnosticLog {
  id: string;
  timestamp: string;
  moduleId: ModuleId;
  target: string;
  errorMessage: string;
  proposedPatch: string | null;
  status: 'open' | 'auto_fixed';
}

export interface LeadRecord {
  id: string;
  companyName: string;
  niche: string;
  city: string;
  sourcePlatform: string;
  contactEmail: string;
  phone: string;
  website: string;
  createdAt: string;
}

export interface SanitizedWalletRecord {
  slotIndex: number; // 1..8
  address: string;
  networkId: string;
  label: string;
  hasPrivateKey: boolean;
  hasMnemonic: boolean;
  createdAt: string;
  lastActivityAt: string | null;
  status: 'ready' | 'active' | 'empty';
}

export interface DraftRecord {
  id: string;
  kind: 'proposal' | 'article';
  platform: string;
  title: string;
  bodyEn: string;
  bodyHa: string;
  affiliateUrl?: string;
  createdAt: string;
}

export interface ScheduleSettings {
  sleepStartHour: number; // 0..23
  sleepDurationHours: number; // 7..9
  minDelaySec: number;
  maxDelaySec: number;
  daytimeBreakEveryMin: number;
  daytimeBreakDurationMin: number;
  timezone: string;
  circadianEnabled: boolean;
}

export interface DisplaySettings {
  theme: DisplayTheme;
  brightness: number; // 20..100
}

export interface TelegramSettingsPublic {
  hasBotToken: boolean;
  maskedBotToken: string;
  chatId: string;
  dailySummaryEnabled: boolean;
  lastSentAt: string | null;
}

export interface PublicDashboardState {
  storageMode: string;
  encryptionActive: boolean;
  encryptionSource: 'env' | 'ephemeral';
  slots: Record<ModuleId, SanitizedAccountSlot[]>;
  aiSlots: SanitizedAISlot[];
  engines: EngineRuntimeState[];
  ledger: LedgerEntry[];
  diagnostics: DiagnosticLog[];
  leads: LeadRecord[];
  wallets: SanitizedWalletRecord[];
  drafts: DraftRecord[];
  schedule: ScheduleSettings;
  display: DisplaySettings;
  telegram: TelegramSettingsPublic;
  serverGeminiConfigured: boolean;
  totals: {
    totalEarningsUsd: number;
    totalTasks: number;
    connectedSlots: number;
    configuredAiKeys: number;
    walletCount: number;
    leadCount: number;
  };
}
