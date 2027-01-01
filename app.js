const DEFAULT_HEALTH_URL = 'https://www.gstatic.com/generate_204';
const DEFAULT_GENERATED_USER_AGENT = 'ClashMeta/1.19.24; mihomo/1.19.24';
const DEFAULT_BULK_INTERVAL = '86400';
const DEFAULT_BULK_HEALTH_INTERVAL = '300';
const ROUTE_CHILD_LIMIT = 24;
const ROUTE_AUTO_PROXIES_TARGET = '__route_auto_proxies__';
const HAPP_BROWSER_DECRYPTOR_MODULE = './happ-decryptor/happ-decryptor.js';
const HAPP_BROWSER_DECRYPTOR_VERSION = '20260709-1';
const APP_SECTIONS = new Set(['overview', 'providers', 'xkeen-files', 'connection', 'nodes', 'whitelist', 'dns', 'review', 'system']);
const MOBILE_SECTION_TABS_MEDIA = '(max-width: 560px)';
const XKEEN_NETWORK_FILE_KEYS = ['portProxying', 'portExclude', 'ipExclude', 'xkeenConfig'];
const MISSING_GROUPS_DIAGNOSTIC = 'Файл: отсутствует обязательный раздел proxy-groups.';
const PROVIDER_URL_MASKING_STORAGE_KEY = 'webmihomo.hideProviderUrls';
const YAML_HTTP_URL_PATTERN = /https?:\/\/[^\s"'<>[\]{},]+/gi;
const CONFIG_CHECK_STORAGE_KEY = 'webmihomo.lastSuccessfulConfigCheck';
const MIHUI_UPDATE_CHECK_RETRY_DELAYS_MS = [3000, 10000, 30000];
const SERVICE_HEALTH_REFRESH_MS = 30000;
const routerPollBackoff = new Map();
const PROVIDER_STATUS_REFRESH_MS = 5 * 60 * 1000;
const RESOURCE_MONITOR_REFRESH_MS = 30000;
const RESOURCE_MONITOR_HISTORY_HOURS = 24;
const RESOURCE_MONITOR_SWITCH_NOTE_TTL_SECONDS = 2 * 60 * 60;
const WHITELIST_MONITOR_REFRESH_MS = 30000;
const WHITELIST_FALLBACK_MARKER = 'webmihomo-whitelist:';
const PROVIDER_STALE_GRACE_MS = 15 * 60 * 1000;
const SUBSCRIPTION_EXPIRY_WARNING_MS = 3 * 24 * 60 * 60 * 1000;
const SUBSCRIPTION_TRAFFIC_WARNING_RATIO = 0.9;
const RESOURCE_MONITOR_DEFINITIONS = {
  youtube: { title: 'YouTube', group: 'YOUTUBE', icon: 'youtube', testUrl: 'https://www.youtube.com/generate_204', expectedStatus: '204' },
  tiktok: { title: 'TikTok', group: 'TIKTOK', icon: 'tiktok', testUrl: 'https://www.tiktok.com/robots.txt', expectedStatus: '200' },
  telegram: { title: 'Telegram', group: 'TELEGRAM', icon: 'telegram', testUrl: 'https://telegram.org/', expectedStatus: '200' },
  whatsapp: { title: 'WhatsApp', group: 'WHATSAPP', icon: 'whatsapp', testUrl: 'https://www.whatsapp.com/', expectedStatus: '200' },
  instagram: { title: 'Instagram', group: 'INSTAGRAM', icon: 'instagram', testUrl: 'https://www.instagram.com/robots.txt', expectedStatus: '200' },
  twitter: { title: 'X (Twitter)', group: 'TWITTER', icon: 'twitter', testUrl: 'https://x.com/robots.txt', expectedStatus: '200' },
  ai: { title: 'AI', group: 'AI', icon: 'sparkles', testUrl: 'https://chatgpt.com/cdn-cgi/trace', expectedStatus: '200' },
};
let resourceMonitorHistoryTooltipTarget = null;
let resourceMonitorHistoryTooltipPinned = false;
const RESOURCE_MONITOR_RULE_PROVIDERS = {
  tiktok: [
    {
      name: 'tiktok@domain',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/tiktok.mrs',
    },
  ],
  twitter: [
    {
      name: 'twitter@domain',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/twitter.mrs',
    },
  ],
  instagram: [
    {
      name: 'instagram@domain',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/instagram.mrs',
    },
  ],
  ai: [
    {
      name: 'openai@domain',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/openai.mrs',
    },
    {
      name: 'anthropic@domain',
      url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/anthropic.mrs',
    },
  ],
};
const RESOURCE_MONITOR_RULES = {
  tiktok: [
    ['RULE-SET', 'tiktok@domain', 'TIKTOK'],
  ],
  twitter: [
    ['RULE-SET', 'twitter@domain', 'TWITTER'],
  ],
  youtube: [
    ['GEOSITE', 'youtube', 'YOUTUBE'],
  ],
  telegram: [
    ['DOMAIN-SUFFIX', 'telegram.org', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 't.me', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'telegram.me', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'telegram.dog', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'telegra.ph', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'tdesktop.com', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'cdn-telegram.org', 'TELEGRAM'],
    ['DOMAIN-SUFFIX', 'telegram-cdn.org', 'TELEGRAM'],
    ['GEOIP', 'telegram', 'TELEGRAM', 'no-resolve'],
  ],
  whatsapp: [
    ['DOMAIN-SUFFIX', 'whatsapp.com', 'WHATSAPP'],
    ['DOMAIN-SUFFIX', 'whatsapp.net', 'WHATSAPP'],
  ],
  instagram: [
    ['RULE-SET', 'instagram@domain', 'INSTAGRAM'],
    ['DOMAIN-KEYWORD', 'instagram', 'INSTAGRAM'],
    ['DOMAIN', 'api.facebook.com', 'INSTAGRAM'],
    ['DOMAIN', 'graph.facebook.com', 'INSTAGRAM'],
    ['DOMAIN', 'edge-mqtt.facebook.com', 'INSTAGRAM'],
  ],
  ai: [
    ['RULE-SET', 'openai@domain', 'AI'],
    ['RULE-SET', 'anthropic@domain', 'AI'],
  ],
};
const CONNECTION_SETTING_DEFS = [
  {
    key: 'global-client-fingerprint',
    title: 'Отпечаток клиента',
    recommended: 'chrome',
    explanation: 'Помогает некоторым серверам видеть клиент как обычный браузер при TLS-подключении.',
  },
  {
    key: 'unified-delay',
    title: 'Честная проверка задержки',
    recommended: 'true',
    explanation: 'Проверяет задержку ближе к реальному подключению, а не только быстрый ответ.',
  },
  {
    key: 'tcp-concurrent',
    title: 'Быстрое TCP-подключение',
    recommended: 'true',
    explanation: 'Пробует несколько TCP-подключений параллельно и берет то, которое быстрее ответило.',
  },
];
const CONNECTION_SETTING_KEYS = new Set(CONNECTION_SETTING_DEFS.map((setting) => setting.key));
const EXCLUDE_TYPE_OPTIONS = [
  'ss',
  'ssr',
  'vmess',
  'vless',
  'trojan',
  'hysteria',
  'hysteria2',
  'hy2',
  'tuic',
  'http',
  'socks5',
  'snell',
  'wireguard',
  'wg',
  'ssh',
  'mieru',
  'anytls',
  'socks',
  'direct',
];
const ALLOWED_EXCLUDE_TYPES = new Set(EXCLUDE_TYPE_OPTIONS);
const PROXY_SHARE_SCHEMES = new Set([
  'ss',
  'shadowsocks',
  'ssr',
  'vmess',
  'vless',
  'trojan',
  'hysteria',
  'hysteria2',
  'hy2',
  'tuic',
  'wireguard',
  'wg',
]);
const FIXED_HEADER_KEYS = new Set(['User-Agent', 'x-hwid']);
const GENERIC_HOST_LABELS = new Set([
  'www',
  'sub',
  'subs',
  'subscribe',
  'api',
  'raw',
  'cdn',
  'node',
  'nodes',
  'client',
  'clients',
  'link',
  'links',
]);
const COMMON_DOMAIN_SUFFIXES = new Set([
  'com',
  'net',
  'org',
  'ru',
  'su',
  'io',
  'online',
  'site',
  'app',
  'dev',
  'me',
  'info',
  'biz',
  'xyz',
  'top',
  'pro',
  'co',
  'uk',
]);
const NODE_COUNTRY_CODES = new Map([
  ['ae', 'AE'],
  ['argentina', 'AR'],
  ['australia', 'AU'],
  ['brazil', 'BR'],
  ['canada', 'CA'],
  ['china', 'CN'],
  ['croatia', 'HR'],
  ['de', 'DE'],
  ['deutschland', 'DE'],
  ['ee', 'EE'],
  ['estonia', 'EE'],
  ['fr', 'FR'],
  ['france', 'FR'],
  ['germany', 'DE'],
  ['hk', 'HK'],
  ['hongkong', 'HK'],
  ['india', 'IN'],
  ['ireland', 'IE'],
  ['italy', 'IT'],
  ['japan', 'JP'],
  ['jp', 'JP'],
  ['kazakhstan', 'KZ'],
  ['korea', 'KR'],
  ['kr', 'KR'],
  ['malaysia', 'MY'],
  ['mexico', 'MX'],
  ['moldova', 'MD'],
  ['nigeria', 'NG'],
  ['norway', 'NO'],
  ['nl', 'NL'],
  ['netherlands', 'NL'],
  ['peru', 'PE'],
  ['poland', 'PL'],
  ['portugal', 'PT'],
  ['russia', 'RU'],
  ['ru', 'RU'],
  ['singapore', 'SG'],
  ['slovakia', 'SK'],
  ['southafrica', 'ZA'],
  ['spain', 'ES'],
  ['sweden', 'SE'],
  ['turkey', 'TR'],
  ['ukraine', 'UA'],
  ['uae', 'AE'],
  ['uk', 'GB'],
  ['unitedkingdom', 'GB'],
  ['unitedstates', 'US'],
  ['us', 'US'],
  ['usa', 'US'],
  ['vietnam', 'VN'],
  ['аргентина', 'AR'],
  ['австралия', 'AU'],
  ['бразилия', 'BR'],
  ['венгрия', 'HU'],
  ['эстония', 'EE'],
  ['израиль', 'IL'],
  ['ирландия', 'IE'],
  ['казахстан', 'KZ'],
  ['литва', 'LT'],
  ['малайзия', 'MY'],
  ['мексика', 'MX'],
  ['молдова', 'MD'],
  ['нигерия', 'NG'],
  ['норвегия', 'NO'],
  ['португалия', 'PT'],
  ['перу', 'PE'],
  ['словакия', 'SK'],
  ['украина', 'UA'],
  ['финляндия', 'FI'],
  ['хорватия', 'HR'],
  ['швейцария', 'CH'],
  ['юар', 'ZA'],
  ['южнаяафрика', 'ZA'],
  ['южнаякорея', 'KR'],
  ['великобритания', 'GB'],
  ['германия', 'DE'],
  ['гонконг', 'HK'],
  ['индия', 'IN'],
  ['испания', 'ES'],
  ['италия', 'IT'],
  ['канада', 'CA'],
  ['китай', 'CN'],
  ['нидерланды', 'NL'],
  ['оаэ', 'AE'],
  ['польша', 'PL'],
  ['россия', 'RU'],
  ['сингапур', 'SG'],
  ['сша', 'US'],
  ['турция', 'TR'],
  ['франция', 'FR'],
  ['швеция', 'SE'],
  ['япония', 'JP'],
]);
const FLAG_EMOJI_PATTERN = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
const NATIVE_FLAG_TEST_EMOJI = String.fromCodePoint(0x1F1F3, 0x1F1F4);
const NODE_FLAG_PATTERNS = {
  AE: { type: 'ae' },
  AR: { type: 'h', colors: ['#74acdf', '#fff', '#74acdf'] },
  AT: { type: 'h', colors: ['#ed2939', '#fff', '#ed2939'] },
  AU: { type: 'au' },
  BE: { type: 'v', colors: ['#000', '#fae042', '#ed2939'] },
  BG: { type: 'h', colors: ['#fff', '#00966e', '#d62612'] },
  BR: { type: 'br' },
  CA: { type: 'v', colors: ['#d80621', '#fff', '#d80621'] },
  CH: { type: 'swiss' },
  CN: { type: 'cn' },
  CO: { type: 'h', colors: ['#fcd116', '#fcd116', '#003893', '#ce1126'] },
  CZ: { type: 'h', colors: ['#fff', '#d7141a'] },
  DE: { type: 'h', colors: ['#000', '#dd0000', '#ffce00'] },
  DK: { type: 'nordic', background: '#c60c30', cross: '#fff' },
  EE: { type: 'h', colors: ['#0072ce', '#000', '#fff'] },
  ES: { type: 'h', colors: ['#aa151b', '#f1bf00', '#f1bf00', '#aa151b'] },
  FI: { type: 'nordic', background: '#fff', cross: '#002f6c' },
  FR: { type: 'v', colors: ['#0055a4', '#fff', '#ef4135'] },
  GB: { type: 'gb' },
  GR: { type: 'h', colors: ['#0d5eaf', '#fff', '#0d5eaf', '#fff', '#0d5eaf'] },
  HK: { type: 'hk' },
  HR: { type: 'hr' },
  HU: { type: 'h', colors: ['#ce2939', '#fff', '#477050'] },
  IE: { type: 'v', colors: ['#169b62', '#fff', '#ff883e'] },
  IL: { type: 'il' },
  IN: { type: 'h', colors: ['#ff9933', '#fff', '#138808'] },
  IT: { type: 'v', colors: ['#009246', '#fff', '#ce2b37'] },
  JP: { type: 'circle', background: '#fff', circle: '#bc002d' },
  KR: { type: 'kr' },
  KZ: { type: 'kz' },
  LT: { type: 'h', colors: ['#fdb913', '#006a44', '#c1272d'] },
  LV: { type: 'h', colors: ['#9e3039', '#fff', '#9e3039'] },
  MD: { type: 'md' },
  MX: { type: 'mx' },
  MY: { type: 'my' },
  NG: { type: 'v', colors: ['#008751', '#fff', '#008751'] },
  NL: { type: 'h', colors: ['#ae1c28', '#fff', '#21468b'] },
  NO: { type: 'no' },
  PE: { type: 'v', colors: ['#d91023', '#fff', '#d91023'] },
  PL: { type: 'h', colors: ['#fff', '#dc143c'] },
  PT: { type: 'pt' },
  RO: { type: 'v', colors: ['#002b7f', '#fcd116', '#ce1126'] },
  RU: { type: 'h', colors: ['#fff', '#0039a6', '#d52b1e'] },
  SE: { type: 'nordic', background: '#006aa7', cross: '#fecc00' },
  SG: { type: 'h', colors: ['#ef3340', '#fff'] },
  SK: { type: 'sk' },
  TR: { type: 'tr' },
  UA: { type: 'h', colors: ['#0057b7', '#ffd700'] },
  US: { type: 'us' },
  VN: { type: 'vn' },
  ZA: { type: 'za' },
};
const PROXY_MODE_TYPES = new Set(['fallback', 'url-test', 'load-balance', 'relay']);
const GROUP_TYPE_OPTIONS = ['select', 'url-test', 'fallback', 'load-balance', 'relay', 'smart'];
const RULE_TYPE_OPTIONS = ['DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'GEOSITE', 'GEOIP', 'IP-CIDR', 'MATCH'];
const BUILT_IN_OUTBOUNDS = new Set(['DIRECT', 'PASS', 'PASS-RULE', 'REJECT', 'REJECT-DROP', 'GLOBAL', 'COMPATIBLE']);
const RULE_OPTIONS = new Set(['no-resolve', 'src']);
let ruleIdCounter = 1;
let flagEmojiSupportCache = null;
const PROVIDER_DIFF_FIELDS = [
  { key: 'hasUrl', label: 'ссылка подписки' },
  { key: 'url', label: 'ссылка подписки' },
  { key: 'hasFilter', label: 'фильтр серверов' },
  { key: 'filter', label: 'фильтр серверов' },
  { key: 'hasExcludeFilter', label: 'исключения из фильтра' },
  { key: 'excludeFilter', label: 'исключения из фильтра' },
  { key: 'hasExcludeType', label: 'исключенные типы серверов' },
  { key: 'excludeType', label: 'исключенные типы серверов' },
  { key: 'hasUserAgent', label: 'User-Agent' },
  { key: 'userAgent', label: 'User-Agent' },
  { key: 'hasXHwid', label: 'x-hwid' },
  { key: 'xHwid', label: 'x-hwid' },
  { key: 'customHeaders', label: 'заголовки' },
  { key: 'hasUdp', label: 'UDP' },
  { key: 'udp', label: 'UDP' },
  { key: 'hasTfo', label: 'быстрое открытие TCP (TFO)' },
  { key: 'tfo', label: 'быстрое открытие TCP (TFO)' },
  { key: 'hasPath', label: 'путь сохранения' },
  { key: 'path', label: 'путь сохранения' },
  { key: 'hasInterval', label: 'интервал обновления подписки' },
  { key: 'interval', label: 'интервал обновления подписки' },
  { key: 'hasHealthUrl', label: 'адрес проверки нод' },
  { key: 'healthUrl', label: 'адрес проверки нод' },
  { key: 'hasHealthInterval', label: 'период проверки нод' },
  { key: 'healthInterval', label: 'период проверки нод' },
];

const state = {
  interfaceMode: 'advanced',
  simpleGroups: { items: [], loading: false, error: '', replacing: '', feedback: Object.create(null), pollTimer: 0 },
  fileName: '',
  configLoadedAt: 0,
  originalText: '',
  providers: [],
  groups: [],
  rules: [],
  ruleSetInspector: { name: '', query: '', offset: 0, data: null, loading: false, error: '', requestId: 0 },
  originalProviders: [],
  originalGroups: [],
  originalRules: [],
  originalConnectionSettings: {},
  connectionSettings: {},
  outputText: '',
  hasProvidersSection: false,
  hasGroupsSection: false,
  hasRulesSection: false,
  intervalToolsOpen: false,
  isEditingConfiguration: false,
  selectedProviderName: '',
  providerInspectorEditing: false,
  providerCreateDraft: null,
  providerEditDraft: null,
  providerSearch: '',
  selectedGroupName: '',
  groupInspectorEditing: false,
  groupSearch: '',
  groupTypeFilter: 'all',
  selectedRouteScenarioId: '',
  providerStatuses: {},
  providerStatusLoading: false,
  providerUpdatingName: '',
  happDecodeProviderName: '',
  happDecodeFeedback: null,
  mihomoNodes: [],
  mihomoGroupSelections: [],
  nodeInventoryLoading: false,
  nodeInventoryError: '',
  nodeInventoryErrorDetail: '',
  nodeGroupSelectionsError: '',
  nodeGroupSelectingName: '',
  nodeInventoryUpdatedAt: 0,
  nodeFilters: {
    search: '',
    provider: '',
    group: '',
    protocol: '',
    status: '',
  },
  nodeFiltersCollapsed: null,
  nodeGroupSelectionsCollapsed: null,
  resourceMonitor: {
    loaded: false,
    loading: false,
    checking: false,
    config: null,
    runtime: null,
    readiness: null,
    events: [],
    pendingSettings: null,
    pollTimer: 0,
  },
  whitelistMonitor: {
    loaded: false,
    loading: false,
    checking: false,
    error: '',
    config: null,
    runtime: null,
    domainList: null,
    events: [],
    draft: null,
    dirty: false,
    pendingSettings: null,
    proposalSnapshot: null,
    pollTimer: 0,
    proxyCheckingId: '',
    manualProxyResults: {},
  },
  dnsObservation: { data: null, loading: false, busy: false, dirty: false, error: '' },
  protectedDns: {
    loaded: false,
    loading: false,
    action: '',
    error: '',
    notice: '',
    noticeTone: '',
    data: null,
    preview: null,
    events: [],
    proxyGroupDraft: '',
    upstreamsDraft: null,
    lanInterfaces: [],
    lanSelectionInitialized: false,
  },
  lastConfigCheckText: '',
  lastConfigCheckOk: false,
  configurationError: null,
  kernelCheckBusy: false,
  routerMode: false,
  routerApiAvailable: false,
  routerConfigPath: '',
  routerConfigRevision: '',
  xrayProviderAdapterUrl: '',
  routerSavedText: '',
  routerBusy: false,
  xkeenFiles: {
    loaded: false,
    loading: false,
    saving: false,
    restartRequested: false,
    available: false,
    directory: '/opt/etc/xkeen',
    files: {},
    originals: {},
    paths: {},
    errors: [],
  },
  xkeenCommands: {
    loaded: false,
    loading: false,
    available: false,
    groups: [],
    error: '',
    job: null,
    pollTimer: 0,
    rendered: false,
    outputLength: 0,
  },
  backups: [],
  selectedBackupName: '',
  updatePollTimer: 0,
  mihuiUpdateCheckTimer: 0,
  mihuiUpdateCheckFailed: false,
  github: { loaded: false, busy: false, data: {}, error: '' },
  mihuiUpdateStartedAt: 0,
  mihuiUpdateAccepted: false,
  mihuiUpdateReconnects: 0,
  activeSection: 'overview',
  providerView: 'editor',
  routingView: 'map',
  selectedRuleId: '',
  ruleInspectorEditing: false,
  ruleFilters: {
    search: '',
    type: '',
    target: '',
  },
  recommendationCount: 0,
  changeCount: 0,
  hideProviderUrls: readProviderUrlMaskingPreference(),
  serviceHealth: {
    loading: false,
    checkedAt: 0,
    services: {
      xkeen: { state: 'unavailable', message: 'Доступно только в MihUI', detail: '' },
      mihomo: { state: 'unavailable', message: 'Доступно только в MihUI', detail: '' },
    },
  },
  components: {
    loading: false,
    loaded: false,
    checkedAt: 0,
    updateCount: 0,
    mihuiServiceRepairRequired: false,
    entware: null,
    mihomoCoreSwitchAvailable: false,
    pendingAction: null,
    actionError: '',
    items: {
      xkeen: { installed: false, current: '', channel: '', latest: '', versions: [], updateAvailable: false, error: '' },
      mihomo: { installed: false, current: '', channel: '', latest: '', versions: [], updateAvailable: false, error: '' },
    },
    job: { running: false, ok: null, component: '', action: '', target: '', phase: 'idle', message: '', output: '' },
    jobVisible: false,
    pollTimer: 0,
    xkeenChannelCurrent: '',
    xkeenChannelSelection: '',
    mihomoCoreCurrent: 'mihomo',
    mihomoCoreSelection: 'mihomo',
    view: 'updates',
  },
  overviewDiagnostics: [],
  overviewProviderAttentionItems: [],
  lastUndo: null,
};

let happBrowserDecryptorPromise = null;

const els = {
  interfaceModeButtons: document.querySelectorAll('[data-interface-mode]'),
  simpleModePanel: document.querySelector('#simpleModePanel'),
  simpleGroupsStatus: document.querySelector('#simpleGroupsStatus'),
  simpleGroupsGrid: document.querySelector('#simpleGroupsGrid'),
  routerLoadButton: document.querySelector('#routerLoadButton'),
  routerSaveButton: document.querySelector('#routerSaveButton'),
  fileTools: document.querySelector('#fileTools'),
  backupHistoryButton: document.querySelector('#backupHistoryButton'),
  backupHistoryDialog: document.querySelector('#backupHistoryDialog'),
  backupHistoryList: document.querySelector('#backupHistoryList'),
  backupHistoryEmpty: document.querySelector('#backupHistoryEmpty'),
  backupHistoryStatus: document.querySelector('#backupHistoryStatus'),
  backupUnsavedWarning: document.querySelector('#backupUnsavedWarning'),
  updateHint: document.querySelector('#updateHint'),
  githubTokenForm: document.querySelector('#githubTokenForm'),
  githubToken: document.querySelector('#githubToken'),
  githubTokenSaveButton: document.querySelector('#githubTokenSaveButton'),
  githubTokenCheckButton: document.querySelector('#githubTokenCheckButton'),
  githubTokenDeleteButton: document.querySelector('#githubTokenDeleteButton'),
  githubTokenStatus: document.querySelector('#githubTokenStatus'),
  uiLinks: document.querySelector('#uiLinks'),
  restoreBackupButton: document.querySelector('#restoreBackupButton'),
  fileInput: document.querySelector('#fileInput'),
  downloadButton: document.querySelector('#downloadButton'),
  reviewDownloadButton: document.querySelector('#reviewDownloadButton'),
  addProviderButton: document.querySelector('#addProviderButton'),
  providerCreateDialog: document.querySelector('#providerCreateDialog'),
  providerCreateForm: document.querySelector('#providerCreateForm'),
  providerCreateCloseButton: document.querySelector('#providerCreateCloseButton'),
  providerCreateCancelButton: document.querySelector('#providerCreateCancelButton'),
  providerCreateSubmitButton: document.querySelector('#providerCreateSubmitButton'),
  providerCreateUrl: document.querySelector('#providerCreateUrl'),
  providerCreateUrlError: document.querySelector('#providerCreateUrlError'),
  providerCreateFormat: document.querySelector('#providerCreateFormat'),
  providerCreateFormatHint: document.querySelector('#providerCreateFormatHint'),
  providerCreateName: document.querySelector('#providerCreateName'),
  providerCreateNameError: document.querySelector('#providerCreateNameError'),
  providerCreateGroups: document.querySelector('#providerCreateGroups'),
  providerCreateGroupsSummary: document.querySelector('#providerCreateGroupsSummary'),
  providerCreateInterval: document.querySelector('#providerCreateInterval'),
  providerCreateHealthInterval: document.querySelector('#providerCreateHealthInterval'),
  providerEditDialog: document.querySelector('#providerEditDialog'),
  providerEditForm: document.querySelector('#providerEditForm'),
  providerEditCloseButton: document.querySelector('#providerEditCloseButton'),
  providerEditCancelButton: document.querySelector('#providerEditCancelButton'),
  providerEditSubmitButton: document.querySelector('#providerEditSubmitButton'),
  providerEditTitleName: document.querySelector('#providerEditTitleName'),
  providerEditError: document.querySelector('#providerEditError'),
  providerEditBody: document.querySelector('#providerEditBody'),
  providersPageSummary: document.querySelector('#providersPageSummary'),
  addGroupButton: document.querySelector('#addGroupButton'),
  groupSearchInput: document.querySelector('#groupSearchInput'),
  groupTypeFilters: document.querySelectorAll('[data-group-type-filter]'),
  addRuleButton: document.querySelector('#addRuleButton'),
  providerListActionHome: document.querySelector('#providerListActionHome'),
  groupListActionHome: document.querySelector('#groupListActionHome'),
  providerStatusRefreshButton: document.querySelector('#providerStatusRefreshButton'),
  providerSearchInput: document.querySelector('#providerSearchInput'),
  intervalToolsButton: document.querySelector('#intervalToolsButton'),
  intervalTools: document.querySelector('#intervalTools'),
  bulkIntervalInput: document.querySelector('#bulkIntervalInput'),
  bulkIntervalHint: document.querySelector('#bulkIntervalHint'),
  bulkHealthIntervalInput: document.querySelector('#bulkHealthIntervalInput'),
  bulkHealthIntervalHint: document.querySelector('#bulkHealthIntervalHint'),
  bulkIntervalPending: document.querySelector('#bulkIntervalPending'),
  intervalPresets: document.querySelectorAll('.interval-preset'),
  applyIntervalsButton: document.querySelector('#applyIntervalsButton'),
  editConfigButton: document.querySelector('#editConfigButton'),
  applyConfigButton: document.querySelector('#applyConfigButton'),
  cancelConfigEditButton: document.querySelector('#cancelConfigEditButton'),
  checkConfigButton: document.querySelector('#checkConfigButton'),
  copyButton: document.querySelector('#copyButton'),
  mihomoUiUpdateButton: document.querySelector('#mihomoUiUpdateButton'),
  changesJumpButton: document.querySelector('#changesJumpButton'),
  recommendationsJumpButton: document.querySelector('#recommendationsJumpButton'),
  downloadWarning: document.querySelector('#downloadWarning'),
  fileMeta: document.querySelector('#fileMeta'),
  appSidebar: document.querySelector('.app-sidebar'),
  primarySectionTabs: document.querySelector('.section-tabs'),
  topbar: document.querySelector('.topbar'),
  mobileSectionTabs: document.querySelector('#mobileSectionTabs'),
  topbarValidation: document.querySelector('#topbarValidation'),
  componentOpenButtons: document.querySelectorAll('[data-components-open]'),
  systemMaintenanceButton: document.querySelector('#systemMaintenanceButton'),
  serviceHealthItems: document.querySelectorAll('[data-service-health]'),
  serviceHealthChecked: document.querySelectorAll('[data-service-health-checked]'),
  serviceUpdateBadges: document.querySelectorAll('[data-service-update-badge]'),
  componentManagerDialog: document.querySelector('#componentManagerDialog'),
  componentManagerTitle: document.querySelector('#componentManagerTitle'),
  componentManagerDescription: document.querySelector('#componentManagerDescription'),
  closeComponentManagerButton: document.querySelector('#closeComponentManagerButton'),
  componentManagerNotice: document.querySelector('#componentManagerNotice'),
  componentUpdatesViews: document.querySelectorAll('[data-component-updates-view]'),
  componentCards: document.querySelectorAll('[data-component-card]'),
  componentStates: document.querySelectorAll('[data-component-state]'),
  componentCurrentVersions: document.querySelectorAll('[data-component-current]'),
  componentLatestVersions: document.querySelectorAll('[data-component-latest]'),
  componentLatestLabels: document.querySelectorAll('[data-component-latest-label]'),
  componentChannels: document.querySelectorAll('[data-component-channel]'),
  componentUpdateButtons: document.querySelectorAll('[data-component-update]'),
  componentAdvancedButtons: document.querySelectorAll('[data-component-advanced-toggle]'),
  componentRollbackButtons: document.querySelectorAll('[data-component-rollback]'),
  xkeenChannelOptions: document.querySelectorAll('[data-xkeen-channel]'),
  xkeenChannelApplyButton: document.querySelector('#xkeenChannelApplyButton'),
  xkeenChannelHint: document.querySelector('#xkeenChannelHint'),
  reinstallXkeenButton: document.querySelector('#reinstallXkeenButton'),
  componentMaintenanceButtons: document.querySelectorAll('[data-maintenance-component][data-maintenance-action]'),
  xkeenUiMaintenanceRow: document.querySelector('#xkeenUiMaintenanceRow'),
  repairMihuiButton: document.querySelector('#repairMihuiButton'),
  restartMihuiButton: document.querySelector('#restartMihuiButton'),
  componentMaintenance: document.querySelector('#componentMaintenance'),
  openComponentMaintenanceButton: document.querySelector('#openComponentMaintenanceButton'),
  backToComponentUpdatesButton: document.querySelector('#backToComponentUpdatesButton'),
  componentUpdateFooter: document.querySelector('#componentUpdateFooter'),
  mihomoVersionSelect: document.querySelector('#mihomoVersionSelect'),
  mihomoCoreSelect: document.querySelector('#mihomoCoreSelect'),
  switchMihomoCoreButton: document.querySelector('#switchMihomoCoreButton'),
  mihomoCoreHint: document.querySelector('#mihomoCoreHint'),
  mihomoCoreLabels: document.querySelectorAll('[data-mihomo-core-label]'),
  installMihomoVersionButton: document.querySelector('#installMihomoVersionButton'),
  checkComponentUpdatesButton: document.querySelector('#checkComponentUpdatesButton'),
  updateAllComponentsButton: document.querySelector('#updateAllComponentsButton'),
  componentVersionsChecked: document.querySelector('#componentVersionsChecked'),
  componentJobPanel: document.querySelector('#componentJobPanel'),
  componentJobTitle: document.querySelector('#componentJobTitle'),
  componentJobMessage: document.querySelector('#componentJobMessage'),
  dismissComponentJobButton: document.querySelector('#dismissComponentJobButton'),
  componentJobDetails: document.querySelector('#componentJobDetails'),
  componentJobOutput: document.querySelector('#componentJobOutput'),
  providerCount: document.querySelector('#providerCount'),
  groupCount: document.querySelector('#groupCount'),
  rulesMetric: document.querySelector('#rulesMetric'),
  rulesStatus: document.querySelector('#rulesStatus'),
  rulesHint: document.querySelector('#rulesHint'),
  messageBox: document.querySelector('#messageBox'),
  sectionTabs: document.querySelectorAll('.section-tab, .mobile-section-tab'),
  sectionTargets: document.querySelectorAll('[data-section-target]'),
  sectionPanels: document.querySelectorAll('[data-section-panel]'),
  xkeenFileEditors: document.querySelectorAll('[data-xkeen-file]'),
  xkeenFileCards: document.querySelectorAll('[data-xkeen-file-card]'),
  xkeenFileCounts: document.querySelectorAll('[data-xkeen-file-count]'),
  xkeenFilePaths: document.querySelectorAll('[data-xkeen-file-path]'),
  xkeenFileErrors: document.querySelectorAll('[data-xkeen-file-error]'),
  xkeenFilesDirectory: document.querySelector('#xkeenFilesDirectory'),
  xkeenFilesNotice: document.querySelector('#xkeenFilesNotice'),
  xkeenRestartButton: document.querySelector('#xkeenRestartButton'),
  xkeenFilesRefreshButton: document.querySelector('#xkeenFilesRefreshButton'),
  xkeenFilesSaveButton: document.querySelector('#xkeenFilesSaveButton'),
  xkeenRestartAfterSave: document.querySelector('#xkeenRestartAfterSave'),
  xkeenFilesChangeStatus: document.querySelector('#xkeenFilesChangeStatus'),
  xkeenFilesStatus: document.querySelector('#xkeenFilesStatus'),
  xkeenCommandsAvailability: document.querySelector('#xkeenCommandsAvailability'),
  xkeenCommandsBody: document.querySelector('#xkeenCommandsBody'),
  xkeenCommandConsole: document.querySelector('#xkeenCommandConsole'),
  xkeenCommandStatus: document.querySelector('#xkeenCommandStatus'),
  xkeenCommandTitle: document.querySelector('#xkeenCommandTitle'),
  xkeenCommandOutput: document.querySelector('#xkeenCommandOutput'),
  xkeenCommandInputForm: document.querySelector('#xkeenCommandInputForm'),
  xkeenCommandInput: document.querySelector('#xkeenCommandInput'),
  xkeenCommandStopButton: document.querySelector('#xkeenCommandStopButton'),
  xkeenCommandError: document.querySelector('#xkeenCommandError'),
  overviewProvidersSummary: document.querySelector('#overviewProvidersSummary'),
  overviewRoutingSummary: document.querySelector('#overviewRoutingSummary'),
  overviewNodesStatus: document.querySelector('#overviewNodesStatus'),
  overviewNodesSummary: document.querySelector('#overviewNodesSummary'),
  overviewReviewSummary: document.querySelector('#overviewReviewSummary'),
  overviewAttentionList: document.querySelector('#overviewAttentionList'),
  overviewHealth: document.querySelector('.overview-health'),
  overviewHealthIconUse: document.querySelector('#overviewHealthIcon use'),
  overviewHealthTitle: document.querySelector('#overviewHealthTitle'),
  overviewHealthSummary: document.querySelector('#overviewHealthSummary'),
  overviewHealthAction: document.querySelector('#overviewHealthAction'),
  overviewWhitelistMonitorStatus: document.querySelector('#overviewWhitelistMonitorStatus'),
  overviewWhitelistMonitorTitle: document.querySelector('#overviewWhitelistMonitorTitle'),
  overviewWhitelistMonitorBadge: document.querySelector('#overviewWhitelistMonitorBadge'),
  overviewWhitelistMonitorCheckedAt: document.querySelector('#overviewWhitelistMonitorCheckedAt'),
  overviewConfigSource: document.querySelector('#overviewConfigSource'),
  overviewConfigPath: document.querySelector('#overviewConfigPath'),
  overviewConfigChanges: document.querySelector('#overviewConfigChanges'),
  overviewConfigLoadedLabel: document.querySelector('#overviewConfigLoadedLabel'),
  overviewConfigLoadedAt: document.querySelector('#overviewConfigLoadedAt'),
  mobileFlowActions: document.querySelector('#mobileFlowActions'),
  mobileChangesButton: document.querySelector('#mobileChangesButton'),
  mobileReviewButton: document.querySelector('#mobileReviewButton'),
  mobileDownloadButton: document.querySelector('#mobileDownloadButton'),
  reviewWorkflow: document.querySelector('#reviewWorkflow'),
  reviewSummaryPanel: document.querySelector('.review-summary-panel'),
  reviewSummaryStatus: document.querySelector('#reviewSummaryStatus'),
  reviewChecklist: document.querySelector('#reviewChecklist'),
  reviewChangeStatus: document.querySelector('#reviewChangeStatus'),
  reviewYamlStatus: document.querySelector('#reviewYamlStatus'),
  reviewYamlMeta: document.querySelector('#reviewYamlMeta'),
  diagnosticsPanel: document.querySelector('#diagnosticsPanel'),
  connectionSettingsPanel: document.querySelector('#connectionSettingsPanel'),
  changesPanel: document.querySelector('#changesPanel'),
  nodeInventoryPanel: document.querySelector('#nodeInventoryPanel'),
  connectionPanel: document.querySelector('#connectionPanel'),
  connectionStatus: document.querySelector('#connectionStatus'),
  connectionRefreshButton: document.querySelector('#connectionRefreshButton'),
  nodeInventoryControls: document.querySelector('.node-inventory-controls'),
  nodeInventoryStatus: document.querySelector('#nodeInventoryStatus'),
  nodeInventoryRefreshButton: document.querySelector('#nodeInventoryRefreshButton'),
  nodeResetFiltersButton: document.querySelector('#nodeResetFiltersButton'),
  nodeFiltersToggleButton: document.querySelector('#nodeFiltersToggleButton'),
  nodeFiltersToggleSummary: document.querySelector('#nodeFiltersToggleSummary'),
  nodeGroupSelections: document.querySelector('#nodeGroupSelections'),
  nodeInventorySummary: document.querySelector('#nodeInventorySummary'),
  nodeInventoryList: document.querySelector('#nodeInventoryList'),
  nodeSearchInput: document.querySelector('#nodeSearchInput'),
  nodeProviderFilter: document.querySelector('#nodeProviderFilter'),
  nodeGroupFilter: document.querySelector('#nodeGroupFilter'),
  nodeProtocolFilter: document.querySelector('#nodeProtocolFilter'),
  nodeStatusFilter: document.querySelector('#nodeStatusFilter'),
  resourceMonitorPanel: document.querySelector('#resourceMonitorPanel'),
  resourceMonitorSummary: document.querySelector('#resourceMonitorSummary'),
  resourceMonitorSettingsButton: document.querySelector('#resourceMonitorSettingsButton'),
  resourceMonitorHistory: document.querySelector('#resourceMonitorHistory'),
  resourceMonitorHistoryRows: document.querySelector('#resourceMonitorHistoryRows'),
  resourceMonitorHistorySummary: document.querySelector('#resourceMonitorHistorySummary'),
  resourceMonitorHistoryTooltip: document.querySelector('#resourceMonitorHistoryTooltip'),
  resourceMonitorRows: document.querySelector('#resourceMonitorRows'),
  resourceMonitorEventsCount: document.querySelector('#resourceMonitorEventsCount'),
  resourceMonitorEventsList: document.querySelector('#resourceMonitorEventsList'),
  resourceMonitorJournalButton: document.querySelector('#resourceMonitorJournalButton'),
  resourceMonitorNotice: document.querySelector('#resourceMonitorNotice'),
  resourceMonitorDialog: document.querySelector('#resourceMonitorDialog'),
  resourceMonitorDialogClose: document.querySelector('#resourceMonitorDialogClose'),
  resourceMonitorSources: document.querySelector('#resourceMonitorSources'),
  resourceMonitorInterval: document.querySelector('#resourceMonitorInterval'),
  resourceMonitorFailures: document.querySelector('#resourceMonitorFailures'),
  resourceMonitorLatencyThreshold: document.querySelector('#resourceMonitorLatencyThreshold'),
  resourceMonitorProactiveEnabled: document.querySelector('#resourceMonitorProactiveEnabled'),
  resourceMonitorProactiveState: document.querySelector('#resourceMonitorProactiveState'),
  resourceMonitorProactiveThreshold: document.querySelector('#resourceMonitorProactiveThreshold'),
  resourceMonitorMinimumImprovement: document.querySelector('#resourceMonitorMinimumImprovement'),
  resourceMonitorQuarantine: document.querySelector('#resourceMonitorQuarantine'),
  resourceMonitorDialogNotice: document.querySelector('#resourceMonitorDialogNotice'),
  resourceMonitorJournal: document.querySelector('#resourceMonitorJournal'),
  resourceMonitorJournalList: document.querySelector('#resourceMonitorJournalList'),
  resourceMonitorCheckAllButton: document.querySelector('#resourceMonitorCheckAllButton'),
  resourceMonitorSaveButton: document.querySelector('#resourceMonitorSaveButton'),
  whitelistMonitorEnabled: document.querySelector('#whitelistMonitorEnabled'),
  whitelistMonitorEnabledLabel: document.querySelector('#whitelistMonitorEnabledLabel'),
  whitelistMonitorTimeline: document.querySelector('#whitelistMonitorTimeline'),
  whitelistMonitorHistorySummary: document.querySelector('#whitelistMonitorHistorySummary'),
  whitelistMonitorIntro: document.querySelector('#whitelistMonitorIntro'),
  whitelistMonitorDetails: document.querySelector('#whitelistMonitorDetails'),
  whitelistMonitorStateBadge: document.querySelector('#whitelistMonitorStateBadge'),
  whitelistMonitorStateTitle: document.querySelector('#whitelistMonitorStateTitle'),
  whitelistMonitorStateMessage: document.querySelector('#whitelistMonitorStateMessage'),
  whitelistMonitorCheckedAt: document.querySelector('#whitelistMonitorCheckedAt'),
  whitelistMonitorPositiveCount: document.querySelector('#whitelistMonitorPositiveCount'),
  whitelistMonitorDirectFailures: document.querySelector('#whitelistMonitorDirectFailures'),
  whitelistMonitorProxyRecoveries: document.querySelector('#whitelistMonitorProxyRecoveries'),
  whitelistMonitorYandexRecoveries: document.querySelector('#whitelistMonitorYandexRecoveries'),
  whitelistMonitorCheckButton: document.querySelector('#whitelistMonitorCheckButton'),
  whitelistDomainListBadge: document.querySelector('#whitelistDomainListBadge'),
  whitelistDomainListTitle: document.querySelector('#whitelistDomainListTitle'),
  whitelistDomainListMessage: document.querySelector('#whitelistDomainListMessage'),
  whitelistDomainListSource: document.querySelector('#whitelistDomainListSource'),
  whitelistDomainListCount: document.querySelector('#whitelistDomainListCount'),
  whitelistDomainListUpdatedAt: document.querySelector('#whitelistDomainListUpdatedAt'),
  whitelistDomainListNextAt: document.querySelector('#whitelistDomainListNextAt'),
  whitelistMonitorProposal: document.querySelector('#whitelistMonitorProposal'),
  whitelistMonitorProposalBadge: document.querySelector('#whitelistMonitorProposalBadge'),
  whitelistMonitorProposalTitle: document.querySelector('#whitelistMonitorProposalTitle'),
  whitelistMonitorProposalMessage: document.querySelector('#whitelistMonitorProposalMessage'),
  whitelistMonitorProposalButton: document.querySelector('#whitelistMonitorProposalButton'),
  whitelistMonitorInterval: document.querySelector('#whitelistMonitorInterval'),
  whitelistMonitorConfirmations: document.querySelector('#whitelistMonitorConfirmations'),
  whitelistMonitorRecoveryConfirmations: document.querySelector('#whitelistMonitorRecoveryConfirmations'),
  whitelistMonitorTimeout: document.querySelector('#whitelistMonitorTimeout'),
  whitelistMonitorProxyGroup: document.querySelector('#whitelistMonitorProxyGroup'),
  whitelistMonitorActionMode: document.querySelector('#whitelistMonitorActionMode'),
  whitelistMonitorYandexRelayEnabled: document.querySelector('#whitelistMonitorYandexRelayEnabled'),
  whitelistMonitorPositiveEndpoints: document.querySelector('#whitelistMonitorPositiveEndpoints'),
  whitelistMonitorControlEndpoints: document.querySelector('#whitelistMonitorControlEndpoints'),
  whitelistMonitorAddButtons: document.querySelectorAll('[data-whitelist-add]'),
  whitelistMonitorEventsCount: document.querySelector('#whitelistMonitorEventsCount'),
  whitelistMonitorEvents: document.querySelector('#whitelistMonitorEvents'),
  whitelistMonitorNotice: document.querySelector('#whitelistMonitorNotice'),
  whitelistMonitorRestoreButton: document.querySelector('#whitelistMonitorRestoreButton'),
  whitelistMonitorSaveButton: document.querySelector('#whitelistMonitorSaveButton'),
  dnsRefreshButton: document.querySelector('#dnsRefreshButton'),
  dnsSettings: document.querySelector('#dnsSettings'),
  dnsPreflightDetails: document.querySelector('#dnsPreflightDetails'),
  dnsFlowSteps: document.querySelector('#dnsFlowSteps'),
  dnsCurrentGroup: document.querySelector('#dnsCurrentGroup'),
  dnsObservationEnabled: document.querySelector('#dnsObservationEnabled'),
  dnsObservationInterval: document.querySelector('#dnsObservationInterval'),
  dnsObservationTimeout: document.querySelector('#dnsObservationTimeout'),
  dnsObservationNames: document.querySelector('#dnsObservationNames'),
  dnsObservationNotice: document.querySelector('#dnsObservationNotice'),
  dnsObservationSummary: document.querySelector('#dnsObservationSummary'),
  dnsObservationResults: document.querySelector('#dnsObservationResults'),
  dnsObservationEvents: document.querySelector('#dnsObservationEvents'),
  dnsObservationSave: document.querySelector('#dnsObservationSave'),
  dnsObservationCheck: document.querySelector('#dnsObservationCheck'),
  dnsObservationRefresh: document.querySelector('#dnsObservationRefresh'),
  dnsObservationDownload: document.querySelector('#dnsObservationDownload'),
  dnsStateBadge: document.querySelector('#dnsStateBadge'),
  dnsFallbackBadge: document.querySelector('#dnsFallbackBadge'),
  dnsStateTitle: document.querySelector('#dnsStateTitle'),
  dnsStateMessage: document.querySelector('#dnsStateMessage'),
  dnsProtectedPath: document.querySelector('#dnsProtectedPath'),
  dnsRouteDestination: document.querySelector('#dnsRouteDestination'),
  dnsRouteNoteLabel: document.querySelector('#dnsRouteNoteLabel'),
  dnsFallbackPath: document.querySelector('#dnsFallbackPath'),
  dnsModeValue: document.querySelector('#dnsModeValue'),
  dnsProfileValue: document.querySelector('#dnsProfileValue'),
  dnsListenerValue: document.querySelector('#dnsListenerValue'),
  dnsIpv4Value: document.querySelector('#dnsIpv4Value'),
  dnsIpv6Value: document.querySelector('#dnsIpv6Value'),
  dnsCheckedAt: document.querySelector('#dnsCheckedAt'),
  dnsProfileResilient: document.querySelector('#dnsProfileResilient'),
  dnsProfileStrict: document.querySelector('#dnsProfileStrict'),
  dnsProxyGroup: document.querySelector('#dnsProxyGroup'),
  dnsSmartGroupSource: document.querySelector('#dnsSmartGroupSource'),
  dnsSmartGroupCreate: document.querySelector('#dnsSmartGroupCreate'),
  dnsSmartGroupStatus: document.querySelector('#dnsSmartGroupStatus'),
  dnsWhitelistDns: document.querySelector('#dnsWhitelistDns'),
  dnsWhitelistDnsStatus: document.querySelector('#dnsWhitelistDnsStatus'),
  dnsUpstreams: document.querySelector('#dnsUpstreams'),
  dnsUpstreamServers: document.querySelector('#dnsUpstreamServers'),
  dnsUpstreamStatus: document.querySelector('#dnsUpstreamStatus'),
  dnsLanInterfaces: document.querySelector('#dnsLanInterfaces'),
  dnsLanSelectionMessage: document.querySelector('#dnsLanSelectionMessage'),
  dnsStrictOptions: document.querySelector('#dnsStrictOptions'),
  dnsStrictIgnoreProvider: document.querySelector('#dnsStrictIgnoreProvider'),
  dnsStrictInterceptTransit: document.querySelector('#dnsStrictInterceptTransit'),
  dnsStrictWanConfirm: document.querySelector('#dnsStrictWanConfirm'),
  dnsPreviewButton: document.querySelector('#dnsPreviewButton'),
  dnsEnableButton: document.querySelector('#dnsEnableButton'),
  dnsBlockers: document.querySelector('#dnsBlockers'),
  dnsRoutePolicy: document.querySelector('#dnsRoutePolicy'),
  dnsSwitchButton: document.querySelector('#dnsSwitchButton'),
  dnsFlowHint: document.querySelector('#dnsFlowHint'),
  dnsCapabilities: document.querySelector('#dnsCapabilities'),
  dnsConfigCheck: document.querySelector('#dnsConfigCheck'),
  dnsConfigCheckSummary: document.querySelector('#dnsConfigCheckSummary'),
  dnsConfigCheckOutput: document.querySelector('#dnsConfigCheckOutput'),
  dnsPlan: document.querySelector('#dnsPlan'),
  dnsWarnings: document.querySelector('#dnsWarnings'),
  dnsSystemResolver: document.querySelector('#dnsSystemResolver'),
  dnsLocalResolver: document.querySelector('#dnsLocalResolver'),
  dnsProviderServers: document.querySelector('#dnsProviderServers'),
  dnsIgnoreProviderV4: document.querySelector('#dnsIgnoreProviderV4'),
  dnsIgnoreProviderV6: document.querySelector('#dnsIgnoreProviderV6'),
  dnsTransitState: document.querySelector('#dnsTransitState'),
  dnsFallbackState: document.querySelector('#dnsFallbackState'),
  dnsExclusions: document.querySelector('#dnsExclusions'),
  dnsActionNotice: document.querySelector('#dnsActionNotice'),
  dnsSystemButton: document.querySelector('#dnsSystemButton'),
  dnsTestButton: document.querySelector('#dnsTestButton'),
  dnsActivateButton: document.querySelector('#dnsActivateButton'),
  dnsEventsCount: document.querySelector('#dnsEventsCount'),
  dnsDownloadButton: document.querySelector('#dnsDownloadButton'),
  dnsEvents: document.querySelector('#dnsEvents'),
  hideProviderUrlsSetting: document.querySelector('#hideProviderUrlsSetting'),
  providersList: document.querySelector('#providersList'),
  providerViewTabs: document.querySelectorAll('[data-provider-view]'),
  providerViewPanels: document.querySelectorAll('[data-provider-view-panel]'),
  routingViewTabs: document.querySelectorAll('[data-routing-view]'),
  routingViewPanels: document.querySelectorAll('[data-routing-view-panel]'),
  rulesViewCount: document.querySelector('#rulesViewCount'),
  ruleSearchInput: document.querySelector('#ruleSearchInput'),
  ruleTypeFilter: document.querySelector('#ruleTypeFilter'),
  ruleTargetFilter: document.querySelector('#ruleTargetFilter'),
  rulesFilterSummary: document.querySelector('#rulesFilterSummary'),
  rulesOrderSummary: document.querySelector('#rulesOrderSummary'),
  rulesTargetSummary: document.querySelector('#rulesTargetSummary'),
  groupOrderList: document.querySelector('#groupOrderList'),
  rulesEditorList: document.querySelector('#rulesEditorList'),
  ruleInspector: document.querySelector('#ruleInspector'),
  ruleSetDialog: document.querySelector('#ruleSetDialog'),
  ruleSetSelect: document.querySelector('#ruleSetSelect'),
  ruleSetOpen: document.querySelector('#ruleSetOpen'),
  ruleSetTitle: document.querySelector('#ruleSetTitle'),
  ruleSetClose: document.querySelector('#ruleSetClose'),
  ruleSetSearchForm: document.querySelector('#ruleSetSearchForm'),
  ruleSetQuery: document.querySelector('#ruleSetQuery'),
  ruleSetSearch: document.querySelector('#ruleSetSearch'),
  ruleSetStatus: document.querySelector('#ruleSetStatus'),
  ruleSetEntries: document.querySelector('#ruleSetEntries'),
  ruleSetPage: document.querySelector('#ruleSetPage'),
  ruleSetPrevious: document.querySelector('#ruleSetPrevious'),
  ruleSetNext: document.querySelector('#ruleSetNext'),
  groupsMatrix: document.querySelector('#groupsMatrix'),
  configurationPreview: document.querySelector('#configurationPreview'),
  configurationEditHelp: document.querySelector('#configurationEditHelp'),
  outputViewer: document.querySelector('#outputViewer'),
  outputCodeView: document.querySelector('#outputCodeView'),
  outputPreview: document.querySelector('#outputPreview'),
  configurationError: document.querySelector('#configurationError'),
  configurationErrorMessage: document.querySelector('#configurationErrorMessage'),
  configurationErrorJump: document.querySelector('#configurationErrorJump'),
  providerTemplate: document.querySelector('#providerTemplate'),
};

els.routerLoadButton.addEventListener('click', reloadRouterConfig);
els.interfaceModeButtons.forEach((button) => button.addEventListener('click', () => setInterfaceMode(button.dataset.interfaceMode)));
els.routerSaveButton.addEventListener('click', handleTopbarSaveAction);
els.backupHistoryButton.addEventListener('click', openBackupHistoryDialog);
els.backupHistoryList.addEventListener('change', handleBackupSelection);
els.restoreBackupButton.addEventListener('click', restoreSelectedBackup);
els.fileInput.addEventListener('change', handleFileSelect);
els.downloadButton.addEventListener('click', downloadYaml);
els.reviewDownloadButton.addEventListener('click', downloadYaml);
els.addProviderButton.addEventListener('click', openProviderCreateDialog);
els.providerCreateForm.addEventListener('submit', submitProviderCreateDialog);
els.providerCreateCloseButton.addEventListener('click', closeProviderCreateDialog);
els.providerCreateCancelButton.addEventListener('click', closeProviderCreateDialog);
els.providerCreateDialog.addEventListener('close', resetProviderCreateDialog);
els.providerCreateUrl.addEventListener('input', handleProviderCreateUrlInput);
els.providerCreateUrl.addEventListener('blur', () => syncProviderCreateValidation({ showErrors: true }));
els.providerCreateFormat.addEventListener('change', handleProviderCreateFormatChange);
els.providerCreateName.addEventListener('input', handleProviderCreateNameInput);
els.providerCreateName.addEventListener('blur', () => syncProviderCreateValidation({ showErrors: true }));
els.providerCreateGroups.addEventListener('change', handleProviderCreateGroupsChange);
els.providerCreateInterval.addEventListener('input', handleProviderCreateIntervalInput);
els.providerCreateHealthInterval.addEventListener('input', handleProviderCreateIntervalInput);
els.providerEditForm.addEventListener('submit', submitProviderEditDialog);
els.providerEditCloseButton.addEventListener('click', closeProviderEditDialog);
els.providerEditCancelButton.addEventListener('click', closeProviderEditDialog);
els.providerEditDialog.addEventListener('close', resetProviderEditDialog);
els.addGroupButton.addEventListener('click', addGroup);
els.addRuleButton?.addEventListener('click', addRule);
els.providerStatusRefreshButton.addEventListener('click', () => loadProviderStatuses({ silent: false }));
els.providerSearchInput.addEventListener('input', () => {
  state.providerSearch = els.providerSearchInput.value || '';
  render();
});
els.groupSearchInput.addEventListener('input', () => {
  state.groupSearch = els.groupSearchInput.value || '';
  render();
});
els.groupTypeFilters.forEach((button) => button.addEventListener('click', () => {
  state.groupTypeFilter = button.dataset.groupTypeFilter || 'all';
  state.groupInspectorEditing = false;
  render();
}));
els.intervalToolsButton.addEventListener('click', toggleIntervalTools);
els.bulkIntervalInput.addEventListener('input', handleBulkIntervalInput);
els.bulkHealthIntervalInput.addEventListener('input', handleBulkIntervalInput);
els.intervalPresets.forEach((button) => button.addEventListener('click', applyIntervalPreset));
els.applyIntervalsButton.addEventListener('click', applyBulkIntervals);
els.editConfigButton.addEventListener('click', beginConfigurationEdit);
els.applyConfigButton.addEventListener('click', applyConfigurationEdit);
els.cancelConfigEditButton.addEventListener('click', cancelConfigurationEdit);
els.configurationErrorJump.addEventListener('click', jumpToConfigurationError);
els.outputPreview.addEventListener('input', handleConfigurationDraftInput);
els.outputPreview.addEventListener('scroll', syncConfigurationEditorScroll, { passive: true });
els.outputPreview.addEventListener('click', handleConfigurationUrlClick);
els.outputCodeView.addEventListener('click', handleYamlUrlPreviewClick);
els.outputCodeView.addEventListener('auxclick', handleYamlUrlPreviewClick);
els.checkConfigButton.addEventListener('click', () => checkRouterConfig({ silent: false }));
els.copyButton.addEventListener('click', copyYaml);
els.hideProviderUrlsSetting.addEventListener('change', () => setProviderUrlMasking(els.hideProviderUrlsSetting.checked));
els.updateHint.addEventListener('click', handleMihuiUpdateHintClick);
els.githubTokenForm.addEventListener('submit', (event) => {
  event.preventDefault();
  updateGithubSettings('save');
});
els.githubTokenCheckButton.addEventListener('click', () => updateGithubSettings('check'));
els.githubTokenDeleteButton.addEventListener('click', () => updateGithubSettings('delete'));
const rciTokenForm = document.querySelector('#rciTokenForm');
let rciSettingsBusy = false;
rciTokenForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  loadRciSettings('save');
});
document.querySelector('#rciTokenCheckButton')?.addEventListener('click', () => loadRciSettings('check'));
const xkeenJournalForm = document.querySelector('#xkeenJournalForm');
const xkeenBackupForm = document.querySelector('#xkeenBackupForm');
let xkeenSettingsData = null;
let xkeenSettingsBusy = false;
document.querySelector('#xkeenJournalPanel')?.addEventListener('toggle', (event) => {
  if (event.target.open) loadXkeenSettings();
});
document.querySelector('#xkeenJournalRefresh')?.addEventListener('click', () => loadXkeenSettings());
xkeenJournalForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  loadXkeenSettings({ logging: {
    mode: document.querySelector('#xkeenJournalMode').value,
    level: document.querySelector('#xkeenJournalLevel').value,
    maxKb: document.querySelector('#xkeenJournalSize').valueAsNumber,
  } });
});
xkeenBackupForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const count = document.querySelector('#xkeenBackupCount').valueAsNumber;
  if (count > 0 && !window.confirm('При следующем успешном создании копии XKeen удалит лишние старые копии соответствующего типа. Продолжить?')) return;
  loadXkeenSettings({ maxCount: count });
});
document.querySelector('#xkeenJournalDownload')?.addEventListener('click', () => {
  if (!xkeenSettingsData?.log) return;
  const url = URL.createObjectURL(new Blob([xkeenSettingsData.log], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'xkeen-service.log';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});
els.changesJumpButton.addEventListener('click', focusChangesPanel);
els.recommendationsJumpButton.addEventListener('click', focusConnectionSettingsPanel);
els.mobileChangesButton.addEventListener('click', focusChangesPanel);
els.mobileReviewButton.addEventListener('click', handleTopbarSaveAction);
els.mobileDownloadButton.addEventListener('click', downloadYaml);
els.nodeInventoryRefreshButton.addEventListener('click', () => loadNodeInventory({ silent: false }));
els.connectionRefreshButton.addEventListener('click', () => loadNodeInventory({ silent: false }));
els.nodeResetFiltersButton.addEventListener('click', resetNodeFilters);
els.nodeFiltersToggleButton.addEventListener('click', toggleNodeFilters);
els.nodeSearchInput.addEventListener('input', handleNodeFilterChange);
els.nodeProviderFilter.addEventListener('change', handleNodeFilterChange);
els.nodeGroupFilter.addEventListener('change', handleNodeFilterChange);
els.nodeProtocolFilter.addEventListener('change', handleNodeFilterChange);
els.nodeStatusFilter.addEventListener('change', handleNodeFilterChange);
els.resourceMonitorSettingsButton.addEventListener('click', () => openResourceMonitorDialog());
els.resourceMonitorJournalButton.addEventListener('click', () => openResourceMonitorDialog({ journal: true }));
els.resourceMonitorDialogClose.addEventListener('click', closeResourceMonitorDialog);
els.resourceMonitorSaveButton.addEventListener('click', saveResourceMonitorDialog);
els.resourceMonitorCheckAllButton.addEventListener('click', () => checkResourceMonitor(''));
els.resourceMonitorSources.addEventListener('change', handleResourceMonitorDialogChange);
els.resourceMonitorProactiveEnabled.addEventListener('change', syncResourceMonitorProactiveControls);
els.resourceMonitorLatencyThreshold.addEventListener('change', syncResourceMonitorProactiveControls);
els.whitelistMonitorEnabled.addEventListener('change', toggleWhitelistMonitor);
els.whitelistMonitorCheckButton.addEventListener('click', checkWhitelistMonitor);
els.whitelistMonitorProposalButton.addEventListener('click', handleWhitelistMonitorProposal);
els.whitelistMonitorSaveButton.addEventListener('click', saveWhitelistMonitorSettings);
els.whitelistMonitorRestoreButton.addEventListener('click', restoreWhitelistMonitorDefaults);
els.whitelistMonitorAddButtons.forEach((button) => button.addEventListener('click', addWhitelistMonitorEndpoint));
[els.whitelistMonitorInterval, els.whitelistMonitorConfirmations, els.whitelistMonitorRecoveryConfirmations, els.whitelistMonitorTimeout, els.whitelistMonitorProxyGroup, els.whitelistMonitorActionMode, els.whitelistMonitorYandexRelayEnabled]
  .forEach((control) => {
    control.addEventListener('input', handleWhitelistMonitorPolicyInput);
    control.addEventListener('change', handleWhitelistMonitorPolicyInput);
  });
[els.whitelistMonitorPositiveEndpoints, els.whitelistMonitorControlEndpoints].forEach((container) => {
  container.addEventListener('input', handleWhitelistMonitorEndpointInput);
  container.addEventListener('change', handleWhitelistMonitorEndpointInput);
  container.addEventListener('click', handleWhitelistMonitorEndpointClick);
});
els.dnsRefreshButton?.addEventListener('click', () => loadProtectedDns({ resetPreview: true }));
els.dnsUpstreamServers?.addEventListener('input', handleProtectedDnsUpstreamsInput);
[els.dnsProfileResilient, els.dnsProfileStrict].forEach((control) => control?.addEventListener('change', handleProtectedDnsDraftChange));
[els.dnsProxyGroup, els.dnsWhitelistDns, els.dnsStrictIgnoreProvider, els.dnsStrictInterceptTransit, els.dnsStrictWanConfirm]
  .forEach((control) => control?.addEventListener('change', handleProtectedDnsDraftChange));
els.dnsLanInterfaces?.addEventListener('change', handleProtectedDnsLanChange);
els.dnsSmartGroupSource?.addEventListener('change', renderProtectedDnsSmartGroup);
els.dnsSmartGroupCreate?.addEventListener('click', createProtectedDnsSmartGroup);
els.dnsPreviewButton?.addEventListener('click', previewProtectedDns);
els.dnsEnableButton?.addEventListener('click', enableProtectedDns);
els.dnsSwitchButton?.addEventListener('click', () => runProtectedDnsAction('switch'));
els.dnsSystemButton?.addEventListener('click', () => runProtectedDnsAction('system'));
els.dnsTestButton?.addEventListener('click', () => runProtectedDnsAction('test'));
els.dnsActivateButton?.addEventListener('click', () => runProtectedDnsAction('activate'));
els.dnsDownloadButton?.addEventListener('click', downloadProtectedDnsLog);
[els.dnsObservationEnabled, els.dnsObservationInterval, els.dnsObservationTimeout, els.dnsObservationNames]
  .forEach((control) => control?.addEventListener('input', () => {
    state.dnsObservation.dirty = true;
    renderDnsObservation();
  }));
els.dnsObservationRefresh?.addEventListener('click', loadDnsObservation);
els.dnsObservationSave?.addEventListener('click', () => runDnsObservationAction('settings'));
els.dnsObservationCheck?.addEventListener('click', () => runDnsObservationAction('check'));
els.dnsObservationDownload?.addEventListener('click', downloadDnsObservation);
els.rulesMetric.addEventListener('click', openOverviewCheck);
els.overviewHealthAction.addEventListener('click', openOverviewHealthTarget);
els.downloadWarning.addEventListener('click', focusDiagnosticsPanel);
document.querySelector('#egressCheckButton')?.addEventListener('click', checkEgressInfo);
els.sectionTabs.forEach((button) => button.addEventListener('click', () => setActiveSection(button.dataset.section)));
els.sectionTargets.forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.providerViewTarget) setProviderView(button.dataset.providerViewTarget);
  setActiveSection(button.dataset.sectionTarget);
}));
window.addEventListener?.('scroll', updateMobileSectionTabsVisibility, { passive: true });
window.addEventListener?.('resize', updateMobileSectionTabsVisibility);
window.addEventListener?.('beforeunload', handleBeforeUnload);
window.addEventListener?.('keydown', handleYamlUrlModifierState);
window.addEventListener?.('keyup', handleYamlUrlModifierState);
window.addEventListener?.('blur', clearYamlUrlNavigationMode);
document.addEventListener?.('click', handleResourceMonitorHistoryOutsideClick);
els.xkeenFileEditors.forEach((editor) => {
  editor.addEventListener('input', handleXkeenNetworkFileInput);
  editor.addEventListener('scroll', syncXkeenFileHighlightScroll);
});
els.xkeenRestartButton.addEventListener('click', restartXkeenFromFiles);
els.xkeenFilesRefreshButton.addEventListener('click', reloadXkeenNetworkFiles);
els.xkeenFilesSaveButton.addEventListener('click', saveXkeenNetworkFiles);
els.xkeenRestartAfterSave.addEventListener('change', renderXkeenNetworkFiles);
els.xkeenCommandsBody.addEventListener('click', handleXkeenCommandsClick);
els.xkeenCommandInputForm.addEventListener('submit', sendXkeenCommandInput);
els.xkeenCommandStopButton.addEventListener('click', stopXkeenCommand);
els.providerViewTabs.forEach((button) => {
  button.addEventListener('click', () => setProviderView(button.dataset.providerView));
  button.addEventListener('keydown', (event) => handleSubsectionTabKeydown(event, els.providerViewTabs, 'providerView', setProviderView));
});
els.routingViewTabs.forEach((button) => {
  button.addEventListener('click', () => setRoutingView(button.dataset.routingView));
  button.addEventListener('keydown', (event) => handleSubsectionTabKeydown(event, els.routingViewTabs, 'routingView', setRoutingView));
});
els.ruleSearchInput?.addEventListener('input', handleRuleFilterChange);
els.ruleTypeFilter?.addEventListener('change', handleRuleFilterChange);
els.ruleTargetFilter?.addEventListener('change', handleRuleFilterChange);
els.ruleSetOpen?.addEventListener('click', () => openRuleSetInspector(els.ruleSetSelect.value));
els.ruleSetClose?.addEventListener('click', () => els.ruleSetDialog.close());
els.ruleSetDialog?.addEventListener('close', closeRuleSetInspector);
els.ruleSetSearchForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  state.ruleSetInspector.query = els.ruleSetQuery.value.trim();
  loadRuleSetPage(0);
});
els.ruleSetPrevious?.addEventListener('click', () => loadRuleSetPage(Math.max(0, state.ruleSetInspector.offset - 50)));
els.ruleSetNext?.addEventListener('click', () => loadRuleSetPage(state.ruleSetInspector.offset + 50));
els.componentOpenButtons.forEach((button) => button.addEventListener('click', openComponentManager));
els.systemMaintenanceButton.addEventListener('click', () => {
  openComponentManager();
  openComponentMaintenance();
});
els.closeComponentManagerButton.addEventListener('click', closeComponentManager);
els.componentManagerDialog.addEventListener('close', handleComponentManagerClosed);
els.dismissComponentJobButton.addEventListener('click', dismissComponentJob);
els.checkComponentUpdatesButton.addEventListener('click', checkComponentVersions);
els.updateAllComponentsButton.addEventListener('click', handleComponentPrimaryAction);
els.componentUpdateButtons.forEach((button) => button.addEventListener('click', () => updateComponent(button.dataset.componentUpdate)));
els.componentAdvancedButtons.forEach((button) => button.addEventListener('click', () => {
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  const expanded = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!expanded));
  if (panel) panel.hidden = expanded;
  if (panel?.id === 'xkeenAdvancedPanel' && !expanded) loadXkeenSettings();
}));
els.componentRollbackButtons.forEach((button) => button.addEventListener('click', () => rollbackComponent(button.dataset.componentRollback)));
els.xkeenChannelOptions.forEach((button) => button.addEventListener('click', () => selectXkeenChannel(button.dataset.xkeenChannel)));
els.xkeenChannelApplyButton.addEventListener('click', applyXkeenChannel);
els.mihomoCoreSelect.addEventListener('change', () => {
  state.components.mihomoCoreSelection = els.mihomoCoreSelect.value;
  renderComponentManager();
});
els.switchMihomoCoreButton.addEventListener('click', switchMihomoCore);
els.reinstallXkeenButton.addEventListener('click', reinstallXkeen);
els.openComponentMaintenanceButton.addEventListener('click', openComponentMaintenance);
els.backToComponentUpdatesButton.addEventListener('click', openComponentUpdates);
els.componentMaintenanceButtons.forEach((button) => button.addEventListener('click', () => startMaintenanceAction(button.dataset.maintenanceComponent, button.dataset.maintenanceAction)));
els.repairMihuiButton.addEventListener('click', repairMihui);
els.restartMihuiButton.addEventListener('click', restartMihui);
document.querySelector('#smartCoreReturnDialog').addEventListener('close', (event) => {
  const mode = event.target.returnValue;
  if (mode === 'mihui' || mode === 'off') prepareSmartCoreReturn(mode);
});
els.installMihomoVersionButton.addEventListener('click', installSelectedMihomoVersion);
renderInterfaceSettings();
setInterfaceMode(readInterfaceMode());
renderServiceHealth();
renderComponentManager();
renderXkeenNetworkFiles();
renderXkeenCommands();
updateMobileSectionTabsVisibility();
initRouterMode();

function readProviderUrlMaskingPreference() {
  try {
    const stored = window.localStorage?.getItem(PROVIDER_URL_MASKING_STORAGE_KEY);
    return stored === null || stored === undefined ? true : stored === 'true';
  } catch {
    return true;
  }
}

function renderInterfaceSettings() {
  els.hideProviderUrlsSetting.checked = state.hideProviderUrls;
}

function setProviderUrlMasking(enabled) {
  state.hideProviderUrls = Boolean(enabled);
  try {
    window.localStorage?.setItem(PROVIDER_URL_MASKING_STORAGE_KEY, String(state.hideProviderUrls));
  } catch {
    // Настройка работает и без доступного localStorage.
  }
  render();
}

function readInterfaceMode() {
  try {
    return window.localStorage?.getItem('mihui.interfaceMode') === 'simple' ? 'simple' : 'advanced';
  } catch {
    return 'advanced';
  }
}

function setInterfaceMode(mode) {
  if (!['simple', 'advanced'].includes(mode)) return;
  const returningToAdvanced = mode === 'advanced' && state.interfaceMode === 'simple';
  state.interfaceMode = mode;
  try {
    window.localStorage?.setItem('mihui.interfaceMode', mode);
  } catch { /* При запрете хранилища режим действует до перезагрузки. */ }
  const simple = mode === 'simple';
  document.body.classList.toggle('is-simple-mode', simple);
  els.simpleModePanel.hidden = !simple;
  els.interfaceModeButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.interfaceMode === mode)));
  if (state.simpleGroups.pollTimer) window.clearInterval(state.simpleGroups.pollTimer);
  state.simpleGroups.pollTimer = 0;
  if (simple) {
    loadSimpleGroups();
    state.simpleGroups.pollTimer = window.setInterval(() => pollRouterStatus('groups', 30000, loadSimpleGroups), 30000);
  }
  updateMobileSectionTabsVisibility();
  if (returningToAdvanced && state.routerApiAvailable) {
    loadNodeInventory({ silent: true });
    loadResourceMonitor({ silent: true });
  }
}

async function loadSimpleGroups() {
  const view = state.simpleGroups;
  if (state.interfaceMode !== 'simple' || view.loading || view.replacing) return;
  view.loading = true;
  const revision = view.revision;
  renderSimpleGroups();
  try {
    const data = await apiJson('/api/groups');
    if (revision !== view.revision) return;
    view.items = Array.isArray(data.groups)
      ? data.groups.filter((group) => group?.name && group.name !== 'GLOBAL' && ['smart', 'select', 'selector'].includes(String(group.type).toLowerCase()))
        .sort((left, right) => Number(/^DNS(?:$|-)/i.test(left.name)) - Number(/^DNS(?:$|-)/i.test(right.name)))
      : [];
    for (const [name, result] of Object.entries(view.feedback)) {
      const group = view.items.find((item) => item.name === name);
      if (!group || Date.now() >= result.expires || (result.type && result.type !== group.type)
          || (result.now && result.now !== group.now) || (result.fixed !== undefined && result.fixed !== group.fixed)) {
        delete view.feedback[name];
      }
    }
    view.error = '';
    return true;
  } catch {
    if (revision !== view.revision) return;
    view.items = [];
    view.error = 'Не удалось получить группы. Проверьте подключение к роутеру.';
    return false;
  } finally {
    view.loading = false;
    if (revision !== view.revision && !view.replacing) return loadSimpleGroups();
    renderSimpleGroups();
  }
}

function renderSimpleGroups() {
  const view = state.simpleGroups;
  const active = document.activeElement;
  const focusedGroup = els.simpleGroupsGrid.contains(active) ? active.dataset.groupReplace : '';
  const focusedUndo = active?.dataset?.undo;
  els.simpleGroupsGrid.replaceChildren(...view.items.map(createSimpleGroupCard));
  const message = view.error || (view.loading && !view.items.length ? 'Загрузка групп…' : !view.items.length ? 'Существующих групп пока нет.' : '');
  els.simpleGroupsStatus.textContent = message;
  els.simpleGroupsStatus.hidden = !message;
  els.simpleGroupsStatus.classList.toggle('is-error', Boolean(view.error));
  els.simpleGroupsGrid.setAttribute('aria-busy', String(view.loading || Boolean(view.replacing)));
  if (focusedGroup && state.interfaceMode === 'simple') {
    const buttons = [...els.simpleGroupsGrid.querySelectorAll('[data-group-replace]')].filter((button) => button.dataset.groupReplace === focusedGroup);
    (buttons.find((button) => button.dataset.undo === focusedUndo) || buttons[0])?.focus({ preventScroll: true });
  }
}

function getSimpleGroupIcon(name) {
  const key = stripNodeFlagEmoji(String(name)).trim().toLowerCase();
  const service = Object.keys(RESOURCE_MONITOR_DEFINITIONS).find((item) => {
    const definition = RESOURCE_MONITOR_DEFINITIONS[item];
    return [item, definition.group.toLowerCase(), definition.title.toLowerCase()].includes(key);
  }) || ({ x: 'twitter', gpt: 'ai', chatgpt: 'ai', openai: 'ai' })[key];
  return { service: service || 'group', icon: service === 'ai' ? 'openai' : RESOURCE_MONITOR_DEFINITIONS[service]?.icon || 'groups' };
}

function simpleGroupDetails(group) {
  const smart = String(group.type).toLowerCase() === 'smart';
  if (smart && typeof group.fixed !== 'string') return 'Ядро не поддерживает смену в этой группе';
  if (group.canReplace === false || group.all?.length < 2) return 'Нет другого сервера для замены';
  if (smart && !group.fixed) return 'Автоматический выбор для каждого подключения';
  const parts = [];
  if (smart) parts.push('Сервер закреплён');
  const code = getFlagEmojiCountryCode(group.fixed || group.now || '');
  if (code) {
    try { parts.push(new Intl.DisplayNames(['ru'], { type: 'region' }).of(code)); }
    catch { parts.push(code); }
  }
  const node = group.selected;
  if (node?.alive === false) parts.push('Последняя проверка узла не пройдена');
  else if (node?.delay > 0 && node.delay < 65535) parts.push(`Последний замер · ${node.delay} мс`);
  else if (node?.alive === true) parts.push('Узел отвечает');
  return parts.join(' · ') || 'Нет данных о задержке';
}

function createSimpleGroupCard(group) {
  const view = state.simpleGroups;
  const card = document.createElement('article');
  const head = document.createElement('div');
  const icon = document.createElement('span');
  const title = document.createElement('h2');
  const button = document.createElement('button');
  const feedback = document.createElement('p');
  const groupIcon = getSimpleGroupIcon(group.name);
  const appendIcon = (container, name) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#icon-${name}`);
    svg.append(use);
    container.append(svg);
  };
  card.className = 'simple-group-card';
  head.className = 'simple-group-head';
  icon.className = `simple-group-icon is-${groupIcon.service}`;
  appendIcon(icon, groupIcon.icon);
  title.textContent = group.name;
  button.className = 'button primary simple-group-replace';
  button.type = 'button';
  button.dataset.groupReplace = group.name;
  const result = view.feedback[group.name];
  const pending = view.replacing === group.name;
  const retry = result?.retry && !pending;
  const action = retry ? 'Не помогло · Сменить ещё раз' : 'Сменить сервер';
  button.setAttribute('aria-label', `${action} в группе ${group.name}`);
  button.disabled = Boolean(view.replacing || view.error || group.canReplace === false || group.all?.length < 2
    || (String(group.type).toLowerCase() === 'smart' && typeof group.fixed !== 'string'));
  appendIcon(button, 'refresh');
  const label = document.createElement('span');
  label.textContent = pending ? (view.undoing ? 'Возвращаем…' : 'Подбираем…') : action;
  button.append(label);
  button.addEventListener('click', () => replaceSimpleGroupServer(group.name));
  feedback.className = 'simple-group-feedback';
  feedback.setAttribute('role', 'status');
  feedback.textContent = result?.message || '';
  feedback.hidden = !result?.message;
  feedback.classList.toggle('is-error', Boolean(result?.error));
  const details = document.createElement('p');
  details.className = 'simple-group-details';
  details.textContent = simpleGroupDetails(group);
  head.append(icon, title);
  card.append(head, details, button, feedback);
  if (result?.undo && result.expires > Date.now()) {
    const undo = document.createElement('button');
    undo.className = 'button compact simple-group-undo';
    undo.type = 'button';
    undo.dataset.groupReplace = group.name;
    undo.dataset.undo = 'true';
    undo.disabled = Boolean(view.replacing);
    undo.textContent = 'Вернуть предыдущий';
    undo.setAttribute('aria-label', `Вернуть предыдущий сервер в группе ${group.name}`);
    undo.addEventListener('click', () => replaceSimpleGroupServer(group.name, result.undo));
    card.append(undo);
  }
  return card;
}

async function replaceSimpleGroupServer(groupName, undo) {
  const view = state.simpleGroups;
  if (!groupName || view.replacing || view.error) return;
  const group = view.items.find((item) => item.name === groupName);
  const smart = String(group?.type).toLowerCase() === 'smart';
  if (smart && group.fixed && !window.confirm(`В группе «${groupName}» сервер закреплён. Снять закрепление и включить автоматический выбор? Это действие нельзя отменить в простом режиме.`)) return;
  const restoreFocus = document.activeElement?.dataset.groupReplace === groupName;
  const body = { group: groupName, undo };
  if (smart) body.fixed = group.fixed;
  else if (group) body.expected = group.now;
  view.revision = (view.revision || 0) + 1;
  view.replacing = groupName;
  view.undoing = Boolean(undo);
  const previous = view.feedback[groupName];
  delete view.feedback[groupName];
  renderSimpleGroups();
  const result = { type: group?.type, expires: Date.now() + 600000 };
  try {
    const data = await apiJson('/api/groups/replace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'group-replace' },
      body: JSON.stringify(body),
    });
    result.message = data.requestAccepted
      ? `${data.pinCleared ? 'Закрепление снято. ' : ''}Запрос передан. Откройте сервис снова, чтобы ядро подобрало маршрут.`
      : data.message || (data.changed ? 'Сервер сменён.' : 'Изменение не подтверждено.');
    result.now = data.now;
    result.fixed = smart ? '' : undefined;
    result.retry = Boolean(data.changed || data.requestAccepted);
    result.error = data.checked === false;
    result.undo = data.undo;
  } catch (error) {
    const uncertain = error?.data?.uncertain || !error?.status;
    const pin = error?.data?.pinCleared ? 'Закрепление снято. ' : '';
    result.message = uncertain ? pin + 'Результат смены неизвестен. Проверьте работу сервиса.'
      : error?.data?.message || 'Не удалось сменить сервер. Попробуйте снова.';
    result.error = true;
    if (!undo && !uncertain && previous?.undo && previous.now === group?.now) {
      result.undo = previous.undo;
      result.now = previous.now;
      result.expires = previous.expires;
    }
  } finally {
    view.feedback[groupName] = result;
    view.replacing = '';
    view.undoing = false;
    renderSimpleGroups();
    await loadSimpleGroups();
    if (restoreFocus && state.interfaceMode === 'simple' && document.activeElement === document.body) {
      [...els.simpleGroupsGrid.querySelectorAll('[data-group-replace]')].find((button) => button.dataset.groupReplace === groupName)?.focus({ preventScroll: true });
    }
  }
}

function getMobileSectionTabsHeight() {
  if (typeof window.getComputedStyle !== 'function') return 44;
  return Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--mobile-section-tabs-height')) || 44;
}

function getStickyTopbarHeight() {
  const isMobile = Boolean(window.matchMedia?.(MOBILE_SECTION_TABS_MEDIA).matches);
  return isMobile ? getMobileSectionTabsHeight() : els.topbar?.offsetHeight || 0;
}

function setActiveSection(section, options = {}) {
  if (!APP_SECTIONS.has(section)) return;

  const shouldScroll = options.scroll !== false;
  const isNewSection = section !== state.activeSection;
  const switchSection = () => {
    state.activeSection = section;
    renderSectionTabs();
    if (section === 'whitelist' && state.routerApiAvailable) {
      loadWhitelistMonitor({ silent: true });
    }
    if (section === 'dns' && state.routerApiAvailable) {
      loadProtectedDns({ silent: true });
      loadDnsObservation();
    }
    if (section === 'system' && !state.xkeenCommands.loaded && !state.xkeenCommands.loading) {
      loadXkeenCommands({ silent: true });
    }
    if (section === 'system') {
      loadGithubSettings();
      loadRciSettings();
    }
    updateMobileSectionTabsVisibility();
    centerActiveMobileSectionTab();
  };
  const scrollToSection = () => {
    if (!shouldScroll) return;

    const panel = document.querySelector(`[data-section-panel="${section}"]`);
    if (!panel?.scrollIntoView) return;

    panel.style.removeProperty('scroll-margin-top');
    const configuredMargin = Number.parseFloat(window.getComputedStyle(panel).scrollMarginTop) || 0;
    const stickyTopbarMargin = getStickyTopbarHeight() + 12;
    panel.style.scrollMarginTop = `${Math.max(configuredMargin, stickyTopbarMargin)}px`;
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const reduceMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  if (isNewSection && !reduceMotion && typeof document.startViewTransition === 'function') {
    const transition = document.startViewTransition(switchSection);
    transition.updateCallbackDone.then(scrollToSection, scrollToSection);
    return;
  }

  switchSection();
  if (isNewSection && !reduceMotion) {
    const panel = document.querySelector(`[data-section-panel="${section}"]`);
    panel?.classList.add('is-entering');
    panel?.addEventListener('animationend', () => panel.classList.remove('is-entering'), { once: true });
  }
  scrollToSection();
}

function updateMobileSectionTabsVisibility() {
  if (!els.mobileSectionTabs || !els.appSidebar) return;
  if (state.interfaceMode === 'simple') {
    els.mobileSectionTabs.hidden = true;
    els.mobileSectionTabs.setAttribute('aria-hidden', 'true');
    return;
  }
  const isMobile = Boolean(window.matchMedia?.(MOBILE_SECTION_TABS_MEDIA).matches);
  const sidebarBottom = els.appSidebar.getBoundingClientRect?.().bottom ?? Number.POSITIVE_INFINITY;
  const shouldShow = isMobile && sidebarBottom <= 0;
  const visibilityChanged = els.mobileSectionTabs.hidden === shouldShow;

  els.mobileSectionTabs.hidden = !shouldShow;
  els.mobileSectionTabs.setAttribute('aria-hidden', String(!shouldShow));

  if (els.primarySectionTabs) {
    els.primarySectionTabs.inert = shouldShow;
    els.primarySectionTabs.setAttribute('aria-hidden', String(shouldShow));
  }

  if (shouldShow && visibilityChanged) centerActiveMobileSectionTab();
}

function centerActiveMobileSectionTab() {
  if (!els.mobileSectionTabs || els.mobileSectionTabs.hidden) return;
  const activeTab = els.mobileSectionTabs.querySelector(`[data-section="${state.activeSection}"]`);
  if (!activeTab) return;
  const left = activeTab.offsetLeft - (els.mobileSectionTabs.clientWidth - activeTab.offsetWidth) / 2;
  els.mobileSectionTabs.scrollTo?.({ left: Math.max(0, left), behavior: 'smooth' });
}

function renderSectionTabs() {
  els.sectionTabs.forEach((button) => {
    const isActive = button.dataset.section === state.activeSection;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });

  els.sectionPanels.forEach((panel) => {
    const isActive = panel.dataset.sectionPanel === state.activeSection;
    panel.hidden = !isActive;
    panel.classList.toggle('is-active', isActive);
  });

  renderProviderView();
  renderRoutingView();
  renderXkeenNetworkFiles();
  els.recommendationsJumpButton.hidden = !shouldShowRecommendations(state.recommendationCount, state.activeSection);
}

function setProviderView(view) {
  if (!['editor', 'relations'].includes(view)) return;
  state.providerView = view;
  renderProviderView();
}

function renderProviderView() {
  els.providerViewTabs.forEach((button) => {
    const isActive = button.dataset.providerView === state.providerView;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-selected', String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });
  els.providerViewPanels.forEach((panel) => {
    panel.hidden = panel.dataset.providerViewPanel !== state.providerView;
  });
  renderProviderPageSummary();
}

function renderProviderPageSummary() {
  if (!els.providersPageSummary) return;
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  if (state.providerView === 'relations') {
    els.providersPageSummary.textContent = `${formatRouteCount(activeProviders.length, 'подписка', 'подписки', 'подписок')} · ${formatRouteCount(state.groups.length, 'группа', 'группы', 'групп')}`;
    return;
  }
  const connectedCount = activeProviders.filter((provider) => getProviderUseGroupNames(provider.name).length > 0).length;
  els.providersPageSummary.textContent = `${activeProviders.length} подписок · ${connectedCount} используются в группах`;
}

function setRoutingView(view) {
  if (!['map', 'rules'].includes(view)) return;
  state.routingView = view;
  renderRoutingView();
}

function renderRoutingView() {
  els.routingViewTabs.forEach((button) => {
    const isActive = button.dataset.routingView === state.routingView;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-selected', String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });
  els.routingViewPanels.forEach((panel) => {
    panel.hidden = panel.dataset.routingViewPanel !== state.routingView;
  });
}

function handleSubsectionTabKeydown(event, tabs, dataKey, setView) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const items = [...tabs];
  const currentIndex = items.indexOf(event.currentTarget);
  if (currentIndex === -1) return;
  event.preventDefault();
  let nextIndex = currentIndex;
  if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + items.length) % items.length;
  if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length;
  if (event.key === 'Home') nextIndex = 0;
  if (event.key === 'End') nextIndex = items.length - 1;
  const next = items[nextIndex];
  setView(next.dataset[dataKey]);
  next.focus();
}

function handleFileSelect(event) {
  const [file] = event.target.files;
  if (!file) return;
  els.fileTools.open = false;

  const reader = new FileReader();
  reader.onload = () => {
    state.routerMode = false;
    state.routerConfigPath = '';
    state.xrayProviderAdapterUrl = '';
    state.routerSavedText = '';
    state.providerStatuses = {};
    state.mihomoNodes = [];
    state.mihomoGroupSelections = [];
    state.nodeInventoryError = '';
    state.nodeInventoryErrorDetail = '';
    state.nodeGroupSelectionsError = '';
    state.resourceMonitor.pendingSettings = null;
    state.whitelistMonitor.pendingSettings = null;
    state.whitelistMonitor.proposalSnapshot = null;
    state.lastConfigCheckText = '';
    state.lastConfigCheckOk = false;
    resetWorkspaceViewState();
    state.fileName = file.name;
    state.configLoadedAt = Date.now();
    state.originalText = String(reader.result || '');
    state.isEditingConfiguration = false;
    parseAndRender();
  };
  reader.readAsText(file);
}

function initRouterMode() {
  if (typeof fetch !== 'function' || window.location?.protocol === 'file:') {
    return;
  }

  loadRouterMetadata();
  loadRouterConfig({ silent: true });
  loadXkeenNetworkFiles({ silent: true });
  loadXkeenCommands({ silent: true });
  loadServiceHealth({ silent: true });
  loadComponents({ silent: true });
  loadResourceMonitor({ silent: true });
  loadWhitelistMonitor({ silent: true });
  loadProtectedDns({ silent: true });
  startServiceHealthPolling();
  startProviderStatusPolling();
  startResourceMonitorPolling();
  startWhitelistMonitorPolling();
  initializeMihuiUpdate();
}

async function loadRouterConfig(options = {}) {
  if (typeof fetch !== 'function') return;
  setRouterBusy(true, 'Открытие...');

  try {
    const data = await apiJson('/api/config');
    state.routerApiAvailable = true;
    state.routerMode = true;
    state.routerConfigPath = data.path || '';
    state.routerConfigRevision = String(data.revision || '');
    state.xrayProviderAdapterUrl = String(data.xrayProviderAdapterUrl || '');
    state.fileName = state.routerConfigPath || 'router config';
    state.configLoadedAt = Date.now();
    state.originalText = String(data.text || '');
    state.routerSavedText = state.originalText;
    state.isEditingConfiguration = false;
    state.lastConfigCheckText = '';
    state.lastConfigCheckOk = false;
    state.resourceMonitor.pendingSettings = null;
    state.whitelistMonitor.pendingSettings = null;
    state.whitelistMonitor.proposalSnapshot = null;
    resetWorkspaceViewState();
    parseAndRender();
    await loadBackups();
    await loadProviderStatuses({ silent: true });
    await loadNodeInventory({ silent: true });
    await loadResourceMonitor({ silent: true });
    await loadWhitelistMonitor({ silent: true });
    await loadProtectedDns({ silent: true });
    if (!options.silent) showMessage(`Открыт конфиг: ${getDisplayFileName(state.routerConfigPath)}`, { severity: 'success' });
  } catch (error) {
    if (!options.silent) {
      const detail = error?.message || String(error);
      showMessage('Не удалось получить конфигурацию с роутера.', {
        severity: 'error',
        details: detail,
        actions: [
          { label: 'Повторить', onClick: () => loadRouterConfig({ silent: false }) },
          { label: 'Открыть файл', onClick: () => els.fileInput.click() },
        ],
      });
    }
    renderBackups([]);
    render();
  } finally {
    setRouterBusy(false, 'Перезагрузить с роутера');
  }
}

async function reloadRouterConfig() {
  if (hasUnsavedRouterChanges()) {
    const confirmed = window.confirm('Несохраненные изменения будут заменены конфигурацией с роутера. Продолжить?');
    if (!confirmed) return;
  }
  els.fileTools?.removeAttribute('open');
  await loadRouterConfig({ silent: false });
}

function resetWorkspaceViewState() {
  state.providerView = 'editor';
  state.providerInspectorEditing = false;
  state.providerEditDraft = null;
  state.providerSearch = '';
  state.groupInspectorEditing = false;
  state.groupSearch = '';
  state.groupTypeFilter = 'all';
  state.routingView = 'map';
  state.ruleFilters = { search: '', type: '', target: '' };
  state.selectedRuleId = '';
  state.ruleInspectorEditing = false;
  state.lastUndo = null;
}

async function saveRouterConfig() {
  if (!state.outputText) return;
  if (!state.routerMode) {
    if (state.changeCount > 0) {
      focusChangesPanel();
    } else {
      setActiveSection('review');
    }
    return;
  }

  if (hasBlockingLocalErrors()) {
    showMessage('Сначала исправьте ошибки структуры и связей.', { severity: 'error' });
    focusReviewSummary();
    return;
  }

  if (!await validateWhitelistProposalSnapshot()) return;

  if (!isCurrentConfigKernelChecked()) {
    const check = await checkRouterConfig({ silent: true, allowUnavailable: true });
    if (check === false) {
      focusReviewSummary();
      return;
    }
  }

  if (!confirmHighRiskSave()) return;

  setRouterBusy(true, 'Сохранение...');

  try {
    const data = await apiJson('/api/config/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: state.outputText,
        expectedRevision: state.routerConfigRevision || undefined,
      }),
    });
    state.routerMode = true;
    state.routerConfigPath = data.path || state.routerConfigPath;
    state.routerConfigRevision = String(data.revision || state.routerConfigRevision);
    state.fileName = state.routerConfigPath;
    state.configLoadedAt = Date.now();
    state.originalText = state.outputText;
    state.routerSavedText = state.outputText;
    state.whitelistMonitor.proposalSnapshot = null;
    state.lastConfigCheckText = state.outputText;
    state.lastConfigCheckOk = true;
    persistSuccessfulConfigCheck(state.outputText);
    parseAndRender();
    await loadBackups();
    await loadProviderStatuses({ silent: true });
    await loadNodeInventory({ silent: true });
    let monitorSettingsApplied = true;
    try {
      await applyPendingResourceMonitorSettings();
    } catch (error) {
      monitorSettingsApplied = false;
      showMessage(`Конфиг сохранён, но мониторинг ещё не включён: ${error?.message || error}`, {
        severity: 'warning',
      });
    }
    let whitelistSettingsApplied = true;
    try {
      await applyPendingWhitelistMonitorSettings();
    } catch (error) {
      whitelistSettingsApplied = false;
      state.whitelistMonitor.pendingSettings = null;
      renderWhitelistMonitor();
      showMessage(`Конфиг восстановлен, но наблюдение за белыми списками ещё не выключено: ${error?.message || error}`, {
        severity: 'warning',
      });
    }

    const appliedAt = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (data.reload?.smartReset?.ok === false) {
      showMessage('Конфиг сохранён, но автовыбор Smart ещё не включён.', {
        severity: 'warning',
        details: data.reload.smartReset.message || 'Снимите фиксацию в разделе «Подключение».',
      });
    } else if (monitorSettingsApplied && whitelistSettingsApplied) {
      showMessage(`Конфиг сохранен и подтвержден Mihomo. Применено в ${appliedAt}.`, { severity: 'success' });
    }
  } catch (error) {
    const result = error?.data || {};
    if (result.stage === 'conflict') {
      showMessage('Конфиг на роутере изменился после открытия этой вкладки. Черновик не записан.', {
        severity: 'warning',
        actions: [
          { label: 'Скачать черновик', onClick: downloadYaml },
          { label: 'Перезагрузить с роутера', onClick: reloadRouterConfig },
        ],
      });
      focusReviewSummary();
      return;
    }
    if (result.saved && result.uncertain) {
      state.routerMode = true;
      state.routerConfigPath = result.path || state.routerConfigPath;
      state.routerConfigRevision = String(result.revision || state.routerConfigRevision);
      state.fileName = state.routerConfigPath;
      state.configLoadedAt = Date.now();
      state.originalText = state.outputText;
      state.routerSavedText = state.outputText;
      state.lastConfigCheckText = state.outputText;
      state.lastConfigCheckOk = true;
      parseAndRender();
      await loadBackups();
      await loadProviderStatuses({ silent: true });
      await loadNodeInventory({ silent: true });
      showMessage('Конфиг сохранен, но Mihomo не подтвердил применение. Проверьте состояние сервиса перед следующим изменением.', {
        severity: 'warning',
        details: result.reload?.message || error?.message || String(error),
      });
      return;
    }
    if (result.rolledBack) {
      state.routerConfigRevision = String(result.revision || state.routerConfigRevision);
      await loadBackups();
      showMessage('Mihomo не применил конфиг. Предыдущая версия восстановлена, локальные изменения оставлены для повторной попытки.', {
        severity: 'warning',
        details: result.reload?.message || error?.message || String(error),
      });
      focusReviewSummary();
      return;
    }
    showMessage('Не удалось сохранить конфиг.', { severity: 'error', details: error?.message || String(error) });
    focusReviewSummary();
  } finally {
    setRouterBusy(false, 'Перезагрузить с роутера');
  }
}

async function restoreSelectedBackup() {
  const name = state.selectedBackupName;
  if (!name) return;
  setBackupRestoreBusy(true);
  setBackupHistoryStatus('Проверяем выбранную версию и восстанавливаем конфигурацию…');
  setRouterBusy(true, 'Восстановление...');

  try {
    const data = await apiJson('/api/backups/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        expectedRevision: state.routerConfigRevision || undefined,
      }),
    });
    await loadRouterConfig({ silent: true });
    els.backupHistoryDialog.close();
    if (data.reload?.smartReset?.ok === false) {
      showMessage('Версия восстановлена, но автовыбор Smart ещё не включён.', {
        severity: 'warning',
        details: data.reload.smartReset.message || 'Снимите фиксацию в разделе «Подключение».',
      });
    } else {
      showMessage(data.reload?.ok ? 'Версия восстановлена, Mihomo перезагружен.' : 'Версия восстановлена, но Mihomo не удалось перезагрузить.', {
        severity: data.reload?.ok ? 'success' : 'warning',
      });
    }
  } catch (error) {
    const result = error?.data || {};
    if (result.stage === 'conflict') {
      setBackupHistoryStatus('Конфиг на роутере изменился. Закройте историю и перезагрузите конфиг с роутера.', 'error');
      return;
    }
    if (result.restored && result.uncertain) {
      await loadRouterConfig({ silent: true });
      els.backupHistoryDialog.close();
      showMessage('Версия записана, но Mihomo не подтвердил применение.', {
        severity: 'warning',
        details: result.reload?.message || error?.message || String(error),
      });
      return;
    }
    if (result.rolledBack) {
      state.routerConfigRevision = String(result.revision || state.routerConfigRevision);
      await loadBackups();
      setBackupHistoryStatus('Mihomo не применил версию. Текущий конфиг восстановлен.', 'error');
      return;
    }
    setBackupHistoryStatus(`Не удалось восстановить версию: ${error?.message || error}`, 'error');
  } finally {
    setRouterBusy(false, 'Перезагрузить с роутера');
    setBackupRestoreBusy(false);
  }
}

function openBackupHistoryDialog() {
  els.fileTools.removeAttribute('open');
  state.selectedBackupName = '';
  renderBackupHistoryList();
  setBackupHistoryStatus('');
  els.backupUnsavedWarning.hidden = !hasUnsavedRouterChanges();
  els.backupHistoryDialog.showModal();
}

function handleBackupSelection(event) {
  const target = event.target;
  if (target?.name !== 'backupHistoryVersion') return;
  state.selectedBackupName = String(target.value || '');
  syncBackupSelection();
}

function syncBackupSelection() {
  els.backupHistoryList.querySelectorAll('.backup-history-item').forEach((item) => {
    const selected = item.dataset.backupName === state.selectedBackupName;
    item.classList.toggle('is-selected', selected);
    const input = item.querySelector('input');
    if (input) input.checked = selected;
  });
  els.restoreBackupButton.disabled = state.routerBusy || !state.selectedBackupName;
}

function setBackupRestoreBusy(isBusy) {
  els.backupHistoryList.setAttribute('aria-busy', String(isBusy));
  els.backupHistoryList.querySelectorAll('input').forEach((input) => {
    input.disabled = isBusy;
  });
  els.backupHistoryDialog.querySelectorAll('[value="cancel"]').forEach((button) => {
    button.disabled = isBusy;
  });
  const label = els.restoreBackupButton.querySelector('span');
  if (label) label.textContent = isBusy ? 'Восстановление…' : 'Восстановить эту версию';
  els.restoreBackupButton.disabled = isBusy || !state.selectedBackupName;
}

function setBackupHistoryStatus(text, severity = '') {
  els.backupHistoryStatus.textContent = text;
  els.backupHistoryStatus.hidden = !text;
  els.backupHistoryStatus.className = `backup-history-status${severity ? ` is-${severity}` : ''}`;
}

async function loadBackups() {
  try {
    const data = await apiJson('/api/backups');
    renderBackups(data.backups || []);
  } catch (error) {
    renderBackups([]);
  }
}

async function loadRouterMetadata() {
  try {
    const data = await apiJson('/api/router/uis');
    state.routerApiAvailable = true;
    renderUiLinks(data.items || []);
  } catch (error) {
    renderUiLinks([]);
  }
}

function renderGithubSettings() {
  const { loaded, busy, data, error } = state.github;
  els.githubToken.disabled = busy;
  els.githubTokenSaveButton.disabled = busy || !loaded;
  els.githubTokenCheckButton.disabled = busy || !loaded;
  els.githubTokenDeleteButton.disabled = busy || !loaded || !data.configured;
  const parts = [data.configured ? 'Токен сохранён.' : 'Токен не задан. Проверка без авторизации.'];
  if (data.lastCheckOk === true) parts.push(data.configured ? 'Токен работает.' : 'GitHub доступен.');
  if (Number.isInteger(data.remaining) && Number.isInteger(data.limit)) {
    parts.push(`Осталось ${data.remaining} из ${data.limit} запросов.`);
  }
  if (data.resetAt) parts.push(`Сброс квоты в ${new Date(data.resetAt * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}.`);
  if (data.retryAt > Date.now() / 1000) parts.push(`Следующая проверка после ${new Date(data.retryAt * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}.`);
  if (error || data.lastError) parts.push(error || data.lastError);
  els.githubTokenStatus.textContent = busy ? 'Выполняется…' : parts.join(' ');
  els.githubTokenStatus.dataset.error = String(Boolean(error || data.lastCheckOk === false));
}

async function loadGithubSettings() {
  if (state.github.busy || window.location?.protocol === 'file:') return;
  state.github.busy = true;
  renderGithubSettings();
  try {
    state.github.data = await apiJson('/api/github/status');
    state.github.loaded = true;
    state.github.error = '';
  } catch (error) {
    state.github.error = `Настройка GitHub недоступна: ${error.message}`;
  } finally {
    state.github.busy = false;
    renderGithubSettings();
  }
}

async function updateGithubSettings(action) {
  if (state.github.busy) return;
  const token = action === 'save' ? els.githubToken.value.trim() : '';
  if (action === 'save' && !token) return;
  state.github.busy = true;
  state.github.error = '';
  renderGithubSettings();
  try {
    state.github.data = await apiJson(action === 'check' ? '/api/github/check' : '/api/github/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'github-token' },
      body: JSON.stringify(action === 'check' ? {} : { token }),
    });
    if (action === 'check') {
      await checkMihuiUpdate();
    } else {
      if (state.mihuiUpdateCheckTimer) window.clearTimeout(state.mihuiUpdateCheckTimer);
      state.mihuiUpdateCheckTimer = 0;
      state.mihuiUpdateCheckFailed = true;
      setMihuiUpdateHint(false, `${String(els.updateHint.textContent || 'MihUI').split(' · ')[0].split(' -> ')[0]} · проверить снова`);
    }
  } catch (error) {
    if (error.data && typeof error.data.configured === 'boolean') state.github.data = error.data;
    state.github.error = error.message;
  } finally {
    els.githubToken.value = '';
    state.github.busy = false;
    renderGithubSettings();
  }
}

async function loadRciSettings(action = '') {
  if (rciSettingsBusy || window.location?.protocol === 'file:' || !rciTokenForm) return;
  const input = document.querySelector('#rciToken');
  const status = document.querySelector('#rciTokenStatus');
  const save = document.querySelector('#rciTokenSaveButton');
  const check = document.querySelector('#rciTokenCheckButton');
  const token = action === 'save' ? input.value.trim() : '';
  if (action === 'save' && !token) return;
  rciSettingsBusy = true;
  input.disabled = save.disabled = check.disabled = true;
  status.textContent = 'Проверяем авторизацию RCI…';
  try {
    const data = await apiJson(action ? '/api/rci/token' : '/api/rci/status', action ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'rci-token' },
      body: JSON.stringify(action === 'save' ? { token } : {}),
    } : undefined);
    status.textContent = data.message;
    status.dataset.error = String(!data.ok);
  } catch (error) {
    status.textContent = error?.data?.message || 'Авторизация RCI недоступна.';
    status.dataset.error = 'true';
  } finally {
    if (action === 'save') input.value = '';
    input.disabled = save.disabled = check.disabled = false;
    rciSettingsBusy = false;
  }
}

async function loadXkeenSettings(changes = null) {
  if (xkeenSettingsBusy || !xkeenJournalForm || !xkeenBackupForm || window.location?.protocol === 'file:') return;
  if (changes && (state.xkeenFiles.saving || getChangedXkeenNetworkFileKeys().length)) {
    showMessage('Сначала сохраните или отмените изменения файлов XKeen.', { severity: 'warning' });
    return;
  }
  const journalStatus = document.querySelector('#xkeenJournalStatus');
  const backupStatus = document.querySelector('#xkeenBackupStatus');
  const controls = [...xkeenJournalForm.elements, ...xkeenBackupForm.elements, document.querySelector('#xkeenJournalRefresh')];
  const download = document.querySelector('#xkeenJournalDownload');
  xkeenSettingsBusy = true;
  controls.forEach((control) => { control.disabled = true; });
  journalStatus.textContent = backupStatus.textContent = changes ? 'Сохранение…' : 'Проверка поддержки…';
  try {
    const data = await apiJson('/api/xkeen/settings', changes ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'xkeen-settings' },
      body: JSON.stringify({ revision: xkeenSettingsData?.revision, ...changes }),
    } : undefined);
    xkeenSettingsData = data;
    xkeenJournalForm.hidden = !data.supported?.logging;
    xkeenBackupForm.hidden = !data.supported?.backups;
    journalStatus.textContent = data.supported?.logging
      ? (data.logError || (changes?.logging ? 'Настройки сохранены.' : 'Последние 100 записей локального журнала.'))
      : 'Журнал службы не поддерживается установленной сборкой XKeen.';
    backupStatus.textContent = data.supported?.backups
      ? (changes && 'maxCount' in changes ? 'Лимит сохранён.' : 'Ротация резервных копий XKeen')
      : 'Ротация не поддерживается установленной сборкой XKeen.';
    if (data.logging) {
      document.querySelector('#xkeenJournalMode').value = data.logging.mode;
      document.querySelector('#xkeenJournalLevel').value = data.logging.level;
      document.querySelector('#xkeenJournalSize').value = data.logging.maxKb;
      document.querySelector('#xkeenJournalOutput').textContent = data.log || 'Локальный журнал пуст или ещё не создан.';
    }
    if (data.supported?.backups) document.querySelector('#xkeenBackupCount').value = data.maxCount;
    if (changes && state.xkeenFiles.loaded && !getChangedXkeenNetworkFileKeys().length) {
      await loadXkeenNetworkFiles({ silent: true });
    }
  } catch (error) {
    journalStatus.textContent = backupStatus.textContent = error.data?.message || 'Настройки XKeen недоступны. Обновите данные.';
    if (!changes) {
      xkeenSettingsData = null;
      xkeenJournalForm.hidden = xkeenBackupForm.hidden = true;
    }
  } finally {
    xkeenSettingsBusy = false;
    controls.forEach((control) => { control.disabled = false; });
    download.disabled = !xkeenSettingsData?.log;
  }
}

function handleMihuiUpdateHintClick() {
  if (state.mihuiUpdateCheckFailed) {
    state.mihuiUpdateCheckFailed = false;
    setMihuiUpdateHint(true, 'Проверка обновления...');
    checkMihuiUpdate();
    return;
  }
  updateMihui();
}

async function checkMihuiUpdate(attempt = 0) {
  try {
    const data = await fetchMihuiUpdateCheck();
    if (state.mihuiUpdateCheckTimer) {
      window.clearTimeout(state.mihuiUpdateCheckTimer);
      state.mihuiUpdateCheckTimer = 0;
    }
    state.mihuiUpdateCheckFailed = false;
    state.routerApiAvailable = true;
    const currentVersion = data.version ? `MihUI ${data.version}` : 'MihUI';
    if (data.updateAvailable) {
      els.updateHint.textContent = data.latest ? `${currentVersion} -> ${data.latest}` : currentVersion;
      setMihuiUpdateHint(false);
    } else if (data.version) {
      setMihuiUpdateHint(true, currentVersion);
    } else {
      setMihuiUpdateHint(true, '');
    }
  } catch (error) {
    const currentVersion = error?.data?.version
      ? `MihUI ${error.data.version}`
      : String(els.updateHint.textContent || 'MihUI').split(' · ')[0].split(' -> ')[0];
    const delay = MIHUI_UPDATE_CHECK_RETRY_DELAYS_MS[attempt];
    const errorMessage = error?.message || String(error);
    if (error?.data?.retryAt || error?.data?.retryable === false) {
      if (state.mihuiUpdateCheckTimer) window.clearTimeout(state.mihuiUpdateCheckTimer);
      state.mihuiUpdateCheckTimer = 0;
      state.mihuiUpdateCheckFailed = true;
      const retryAt = Number(error.data.retryAt) || 0;
      const label = retryAt > Date.now() / 1000
        ? `повтор после ${new Date(retryAt * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
        : 'проверить снова';
      setMihuiUpdateHint(false, `${currentVersion} · ${label}`);
      els.updateHint.title = errorMessage;
      return;
    }
    if (delay !== undefined) {
      const delaySeconds = Math.ceil(delay / 1000);
      setMihuiUpdateHint(true, `${currentVersion} · ошибка проверки, повтор через ${delaySeconds} с`);
      els.updateHint.title = errorMessage;
      state.mihuiUpdateCheckTimer = window.setTimeout(() => {
        state.mihuiUpdateCheckTimer = 0;
        checkMihuiUpdate(attempt + 1);
      }, delay);
      return;
    }
    state.mihuiUpdateCheckFailed = true;
    setMihuiUpdateHint(false, `${currentVersion} · проверить снова`);
    els.updateHint.title = `Проверка обновления не удалась: ${errorMessage}`;
  }
}

async function initializeMihuiUpdate() {
  try {
    const status = await apiJson('/api/update/status');
    if (status.running) {
      resumeMihuiUpdatePolling(status);
      return;
    }
  } catch (error) {
    // The regular version check below remains available if status recovery fails.
  }
  checkMihuiUpdate();
}

function resumeMihuiUpdatePolling(status) {
  state.mihuiUpdateAccepted = true;
  state.mihuiUpdateStartedAt = Number(status?.startedAt) > 0
    ? Number(status.startedAt) * 1000
    : Date.now();
  state.mihuiUpdateReconnects = 0;
  setMihuiUpdateHint(true, 'Обновление...');
  showMihuiUpdateProgress(status);
  if (state.updatePollTimer) window.clearTimeout(state.updatePollTimer);
  state.updatePollTimer = window.setTimeout(pollMihuiUpdateStatus, 1000);
}

async function fetchMihuiUpdateCheck() {
  const response = await fetch('/api/update/check', { cache: 'no-store' });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(text);
    }
  }
  if (!response.ok || data.ok === false) {
    const error = new Error(data.message || `HTTP ${response.status}`);
    error.data = data;
    error.status = response.status;
    throw error;
  }
  return data;
}

function renderRouterControls() {
  const hasActiveProviders = state.providers.some((provider) => !provider.deleted);
  const saveState = getRouterSaveState();
  els.backupHistoryButton.hidden = window.location?.protocol === 'file:';
  els.backupHistoryButton.disabled = !state.routerApiAvailable || state.routerBusy;
  els.routerSaveButton.disabled = saveState.disabled;
  els.routerSaveButton.classList.toggle('primary', saveState.tone === 'primary');
  els.routerSaveButton.classList.toggle('danger', saveState.tone === 'danger');
  els.routerSaveButton.classList.toggle('is-attention', saveState.tone === 'primary');
  els.routerSaveButton.setAttribute('aria-busy', String(state.routerBusy || state.kernelCheckBusy));
  const saveLabel = els.routerSaveButton.querySelector('span');
  if (saveLabel) saveLabel.textContent = saveState.label;
  els.routerSaveButton.title = state.routerMode ? 'Сохранить конфигурацию на роутере' : saveState.label;
  els.providerStatusRefreshButton.disabled = !state.routerApiAvailable || state.providerStatusLoading || !hasActiveProviders;
  els.providerStatusRefreshButton.title = state.routerApiAvailable
    ? 'Получить статусы подписок из Mihomo API'
    : 'Доступно только в MihUI на роутере рядом с Mihomo';
  const statusLabel = els.providerStatusRefreshButton.querySelector('span');
  if (statusLabel) statusLabel.textContent = state.providerStatusLoading ? 'Обновляем...' : 'Обновить статусы';
  renderMobileFlowActions();
}

function getRouterSaveState() {
  if (!state.routerMode) {
    if (!state.outputText) return { disabled: true, label: 'Нет конфигурации' };
    if (!state.hasGroupsSection) return { disabled: true, label: 'Исправьте структуру' };
    return {
      disabled: state.routerBusy || state.isEditingConfiguration,
      label: state.isEditingConfiguration ? 'Завершите редактирование' : 'Перейти к проверке',
    };
  }

  const hasUnsavedChanges = hasUnsavedRouterChanges();
  if (state.isEditingConfiguration) return { disabled: true, label: 'Завершите редактирование' };
  if (!state.outputText) return { disabled: true, label: 'Нет конфигурации' };
  if (!hasUnsavedChanges) return { disabled: true, label: 'Нет изменений' };
  if (state.kernelCheckBusy) return { disabled: true, label: 'Проверка...' };
  if (state.routerBusy) return { disabled: true, label: 'Сохранение...' };
  if (hasBlockingLocalErrors()) return { disabled: false, label: 'Исправить ошибки', tone: 'danger' };
  return {
    disabled: false,
    label: isCurrentConfigKernelChecked() ? 'Сохранить и применить' : 'Проверить и сохранить',
    tone: 'primary',
  };
}

function hasUnsavedRouterChanges() {
  const savedText = state.routerMode ? state.routerSavedText : state.originalText;
  return Boolean(state.outputText && savedText && state.outputText !== savedText);
}

function hasUnsavedWorkspaceChanges() {
  const rawDraftChanged = state.isEditingConfiguration
    && String(els.outputPreview?.value || '') !== String(state.outputText || '');
  return hasUnsavedRouterChanges() || rawDraftChanged;
}

function handleBeforeUnload(event) {
  if (!hasUnsavedWorkspaceChanges()) return;
  event.preventDefault();
  event.returnValue = '';
}

function getHighRiskSaveSummaries() {
  const summaries = [];
  const deletedProviders = state.providers.filter((provider) => provider.deleted).map((provider) => provider.name);
  if (deletedProviders.length > 0) {
    summaries.push(`Удаляются подписки: ${deletedProviders.join(', ')}.`);
  }

  const ruleChanges = collectRuleChanges();
  if (ruleChanges.length > 0) {
    summaries.push(`Изменены правила маршрутизации (${ruleChanges.length}).`);
  }

  const originalMain = state.originalGroups.find((group) => normalizeLookupName(group.name) === 'proxy');
  const currentMain = state.groups.find((group) => normalizeLookupName(group.originalName || group.name) === 'proxy');
  if (originalMain && (!currentMain || !groupSnapshotsAreEqual(snapshotGroup(currentMain), originalMain))) {
    summaries.push('Изменена основная группа PROXY.');
  }

  return summaries;
}

function groupSnapshotsAreEqual(left, right) {
  return left.name === right.name
    && left.type === right.type
    && left.proxies.join('\n') === right.proxies.join('\n')
    && left.use.join('\n') === right.use.join('\n')
    && left.includeAll === right.includeAll
    && left.includeAllProxies === right.includeAllProxies
    && left.includeAllProviders === right.includeAllProviders
    && left.filter === right.filter
    && left.excludeFilter === right.excludeFilter
    && left.excludeType === right.excludeType
    && left.monitorSourceGroups.join('\n') === right.monitorSourceGroups.join('\n');
}

function confirmHighRiskSave() {
  const summaries = getHighRiskSaveSummaries();
  if (summaries.length === 0) return true;
  const details = summaries.map((summary) => `• ${summary}`).join('\n');
  return window.confirm(`Применить рискованные изменения?\n\n${details}\n\nMihomo проверит YAML, но не может проверить намерение пользователя.`);
}

function isCurrentConfigKernelChecked() {
  return Boolean(state.lastConfigCheckText === state.outputText && state.lastConfigCheckOk);
}

function hasBlockingLocalErrors() {
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  return collectDiagnostics(activeProviders).some((text) => getDiagnosticSeverity(text) === 'error');
}

async function handleTopbarSaveAction() {
  const action = getRouterSaveState();
  if (action.disabled) return;
  if (!state.routerMode || action.tone === 'danger') {
    if (action.tone === 'danger') {
      showMessage('Сначала исправьте ошибки структуры и связей.', { severity: 'error' });
    }
    focusReviewSummary();
    return;
  }
  await saveRouterConfig();
}

function getReviewPrimaryActionState() {
  const text = getCurrentConfigurationText();
  if (!text) return { disabled: true, label: 'Нет конфигурации' };
  if (!state.isEditingConfiguration && !state.hasGroupsSection) return { disabled: true, label: 'Исправьте структуру' };
  if (!state.routerApiAvailable) return { disabled: true, label: 'Проверка недоступна' };
  if (state.routerBusy) return { disabled: true, label: 'Сохранение...' };
  if (state.kernelCheckBusy) return { disabled: true, label: 'Проверка...' };
  if (state.lastConfigCheckText === text && state.lastConfigCheckOk) {
    return { disabled: false, label: 'Проверка пройдена · Проверить повторно', tone: 'success' };
  }
  if (state.lastConfigCheckText === text) {
    return { disabled: false, label: 'Проверка не пройдена · Проверить повторно', tone: 'danger' };
  }
  return { disabled: false, label: state.isEditingConfiguration ? 'Проверить черновик в Mihomo' : 'Проверить YAML в Mihomo' };
}

function renderReviewPrimaryActionButton() {
  const action = getReviewPrimaryActionState();
  els.checkConfigButton.disabled = action.disabled;
  els.checkConfigButton.title = action.label;
  els.checkConfigButton.classList.toggle('is-ok', action.tone === 'success');
  els.checkConfigButton.classList.toggle('danger', action.tone === 'danger');
  const label = els.checkConfigButton.querySelector('.button-label');
  if (label) label.textContent = action.label;
}

function renderBackups(backups) {
  state.backups = backups;
  if (!backups.some((backup) => backup.name === state.selectedBackupName)) state.selectedBackupName = '';
  renderBackupHistoryList();
}

function renderBackupHistoryList() {
  els.backupHistoryList.textContent = '';
  els.backupHistoryEmpty.hidden = state.backups.length > 0;

  state.backups.forEach((backup, index) => {
    const item = document.createElement('label');
    const input = document.createElement('input');
    const copy = document.createElement('span');
    const heading = document.createElement('span');
    const title = document.createElement('strong');
    const details = document.createElement('span');

    item.className = 'backup-history-item';
    item.dataset.backupName = backup.name;
    input.type = 'radio';
    input.name = 'backupHistoryVersion';
    input.value = backup.name;
    copy.className = 'backup-history-item-copy';
    heading.className = 'backup-history-item-heading';
    title.textContent = formatBackupVersionTitle(backup);
    details.className = 'backup-history-item-meta';
    details.textContent = [backup.name, formatBackupSize(backup.size)].filter(Boolean).join(' · ');
    heading.append(title);

    if (index === 0) {
      const latest = document.createElement('span');
      latest.className = 'backup-history-latest';
      latest.textContent = 'Последняя';
      heading.append(latest);
    }

    copy.append(heading, details);
    item.append(input, copy);
    els.backupHistoryList.append(item);
  });

  syncBackupSelection();
}

function formatBackupVersionTitle(backup) {
  const parsed = parseBackupName(backup.name);
  if (parsed) return `${parsed.date} · ${parsed.time}`;

  const mtime = formatBackupMtime(backup.mtime);
  return mtime || backup.name;
}

function parseBackupName(name) {
  const match = String(name || '').match(/^(.+)-(\d{8})-(\d{6})(?:-(\d+))?\.ya?ml$/i);
  if (!match) return null;
  const [, prefix, dateRaw, timeRaw, suffix = ''] = match;
  return {
    prefix,
    date: `${dateRaw.slice(6, 8)}.${dateRaw.slice(4, 6)}.${dateRaw.slice(0, 4)}`,
    time: `${timeRaw.slice(0, 2)}:${timeRaw.slice(2, 4)}:${timeRaw.slice(4, 6)}`,
    suffix,
  };
}

function formatBackupMtime(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatBackupSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return '';
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
  if (size >= 1024) return `${Math.ceil(size / 1024)} КБ`;
  return `${size} Б`;
}

function renderUiLinks(items) {
  els.uiLinks.textContent = '';
  if (!items.length) return;

  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const menu = document.createElement('div');
  const menuTitle = document.createElement('strong');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const iconUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');

  details.className = 'ui-links-details';
  summary.setAttribute('aria-label', 'Открыть список интерфейсов');
  summary.title = 'Другие интерфейсы';
  icon.classList.add('ui-switcher-icon');
  icon.setAttribute('aria-hidden', 'true');
  iconUse.setAttribute('href', '#icon-chevron-down');
  icon.append(iconUse);
  summary.append(icon);
  menu.className = 'ui-links-menu';
  menuTitle.className = 'ui-links-menu-title';
  menuTitle.textContent = 'Интерфейсы';
  menu.append(menuTitle);

  items.forEach((item) => {
    const group = document.createElement('span');
    const identity = document.createElement('span');
    const isCurrent = item.name === 'MihUI';
    group.className = 'ui-link-item';
    identity.className = 'ui-link-identity';
    group.classList.toggle('is-current', isCurrent);

    if (item.localUrl) {
      const localLink = document.createElement('a');
      localLink.href = item.localUrl;
      localLink.className = 'ui-link-main';
      localLink.textContent = item.name;
      if (isCurrent) localLink.setAttribute('aria-current', 'page');
      identity.append(localLink);
    } else {
      const name = document.createElement('span');
      name.className = 'ui-link-main';
      name.textContent = item.name;
      identity.append(name);
    }

    if (isCurrent) {
      const current = document.createElement('span');
      current.className = 'ui-link-current';
      current.textContent = 'Текущий';
      identity.append(current);
    }

    group.append(identity);

    if (item.githubUrl) {
      const githubLink = document.createElement('a');
      githubLink.href = item.githubUrl;
      githubLink.target = '_blank';
      githubLink.rel = 'noreferrer';
      githubLink.className = 'ui-link-github';
      githubLink.textContent = 'GitHub';
      group.append(githubLink);
    }

    menu.append(group);
  });

  details.append(summary, menu);
  els.uiLinks.append(details);
}

function setRouterBusy(isBusy, text) {
  state.routerBusy = isBusy;
  els.routerLoadButton.disabled = isBusy;
  const loadLabel = els.routerLoadButton.querySelector('span');
  if (loadLabel) loadLabel.textContent = text;
  els.routerSaveButton.disabled = isBusy || !state.outputText || !state.routerMode;
  renderRouterControls();
  renderReviewPrimaryActionButton();
}

async function apiJson(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(text);
    }
  }
  if (!response.ok || data.ok === false) {
    const error = new Error(data.message || `HTTP ${response.status}`);
    error.data = data;
    error.status = response.status;
    throw error;
  }
  return data;
}

function getChangedXkeenNetworkFileKeys() {
  return XKEEN_NETWORK_FILE_KEYS.filter((key) => String(state.xkeenFiles.files[key] ?? '') !== String(state.xkeenFiles.originals[key] ?? ''));
}

function getActiveXkeenNetworkFileLines(key) {
  return String(state.xkeenFiles.files[key] || '')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trimStart().startsWith('#'));
}

function formatXkeenEntryCount(count) {
  const value = Number(count) || 0;
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value} запись`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} записи`;
  return `${value} записей`;
}

function updateXkeenFileHighlight(editor, key, value) {
  const highlight = editor.previousElementSibling;
  if (!highlight || highlight.dataset.xkeenFileHighlight !== key) return;
  const fragment = document.createDocumentFragment();
  const text = String(value);
  const lines = text.split('\n');
  let inBlockComment = false;

  lines.forEach((line, index) => {
    const trimmed = line.trimStart();
    let isComment = trimmed.startsWith('#');
    if (key === 'xkeenConfig') {
      const startsBlockComment = !inBlockComment && trimmed.startsWith('/*');
      isComment = inBlockComment || trimmed.startsWith('//') || startsBlockComment;
      if ((inBlockComment || startsBlockComment) && line.includes('*/')) {
        inBlockComment = false;
      } else if (startsBlockComment) {
        inBlockComment = true;
      }
    }
    const lineNode = isComment ? document.createElement('span') : document.createTextNode(line);
    if (isComment) {
      lineNode.className = 'xkeen-file-comment';
      lineNode.textContent = line;
    }
    fragment.append(lineNode);
    if (index < lines.length - 1) fragment.append(document.createTextNode('\n'));
  });
  if (!text || text.endsWith('\n')) fragment.append(document.createTextNode(' '));
  highlight.replaceChildren(fragment);
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
}

function syncXkeenFileHighlightScroll(event) {
  const editor = event.currentTarget;
  const highlight = editor.previousElementSibling;
  if (!highlight) return;
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
}

function handleXkeenNetworkFileInput(event) {
  const key = event.currentTarget.dataset.xkeenFile;
  if (!XKEEN_NETWORK_FILE_KEYS.includes(key)) return;
  state.xkeenFiles.files[key] = event.currentTarget.value;
  state.xkeenFiles.errors = state.xkeenFiles.errors.filter((error) => error.file !== key);
  renderXkeenNetworkFiles();
}

function renderXkeenNetworkFiles() {
  const editorState = state.xkeenFiles;
  const changedKeys = getChangedXkeenNetworkFileKeys();
  const componentBusy = state.components.job.running;
  const restartBusy = componentBusy
    && state.components.job.component === 'xkeen'
    && state.components.job.action === 'restart';
  const disabled = !editorState.loaded || !editorState.available || editorState.loading || editorState.saving;
  const errorsByFile = new Map();
  editorState.errors.forEach((error) => {
    const items = errorsByFile.get(error.file) || [];
    items.push(error);
    errorsByFile.set(error.file, items);
  });

  els.xkeenFilesDirectory.textContent = editorState.directory || '/opt/etc/xkeen';
  els.xkeenFileEditors.forEach((editor) => {
    const key = editor.dataset.xkeenFile;
    const value = String(editorState.files[key] ?? '');
    if (editor.value !== value) editor.value = value;
    editor.disabled = disabled;
    editor.classList.toggle('is-invalid', errorsByFile.has(key));
    editor.parentElement?.classList.toggle('is-disabled', disabled);
    editor.parentElement?.classList.toggle('is-invalid', errorsByFile.has(key));
    updateXkeenFileHighlight(editor, key, value);
  });
  els.xkeenFileCards.forEach((card) => {
    const key = card.dataset.xkeenFileCard;
    card.classList.toggle('is-changed', changedKeys.includes(key));
    card.classList.toggle('has-error', errorsByFile.has(key));
  });
  els.xkeenFileCounts.forEach((element) => {
    const key = element.dataset.xkeenFileCount;
    element.textContent = key === 'xkeenConfig' ? 'JSONC' : formatXkeenEntryCount(getActiveXkeenNetworkFileLines(key).length);
  });
  els.xkeenFilePaths.forEach((element) => {
    const key = element.dataset.xkeenFilePath;
    element.textContent = editorState.paths[key] || element.textContent;
    element.title = editorState.paths[key] || '';
  });
  els.xkeenFileErrors.forEach((element) => {
    const items = errorsByFile.get(element.dataset.xkeenFileError) || [];
    element.hidden = items.length === 0;
    if (items.length) {
      const first = items[0];
      element.textContent = `${first.line ? `Строка ${first.line}: ` : ''}${first.message}${items.length > 1 ? ` · ещё ${items.length - 1}` : ''}`;
    } else {
      element.textContent = '';
    }
  });

  const hasPortConflict = getActiveXkeenNetworkFileLines('portProxying').length > 0
    && getActiveXkeenNetworkFileLines('portExclude').length > 0;
  const hasErrors = editorState.errors.length > 0;
  els.xkeenFilesNotice.hidden = !hasPortConflict && !hasErrors;
  els.xkeenFilesNotice.classList.toggle('is-error', hasErrors);
  if (hasErrors) {
    els.xkeenFilesNotice.textContent = 'Исправьте отмеченные ошибки: файлы не были сохранены.';
  } else if (hasPortConflict) {
    els.xkeenFilesNotice.textContent = 'Порты проксирования имеют приоритет: список исключений не будет применён.';
  }

  const canRequest = typeof fetch === 'function' && window.location?.protocol !== 'file:';
  els.xkeenRestartButton.disabled = disabled || componentBusy || !canRequest;
  els.xkeenRestartButton.setAttribute('aria-busy', String(restartBusy));
  els.xkeenRestartButton.querySelector('span').textContent = restartBusy ? 'Перезапускаем...' : 'Перезапустить XKeen';
  els.xkeenFilesRefreshButton.hidden = !editorState.loaded || !editorState.available;
  els.xkeenFilesRefreshButton.disabled = editorState.loading || editorState.saving || componentBusy || !canRequest;
  els.xkeenRestartAfterSave.disabled = disabled || changedKeys.length === 0;
  els.xkeenFilesSaveButton.disabled = disabled || changedKeys.length === 0 || hasErrors;
  els.xkeenFilesSaveButton.classList.toggle('is-loading', editorState.saving);
  els.xkeenFilesSaveButton.querySelector('span').textContent = editorState.saving
    ? 'Сохранение...'
    : els.xkeenRestartAfterSave.checked
      ? 'Сохранить и перезапустить'
      : 'Сохранить файлы';
  els.xkeenFilesChangeStatus.textContent = changedKeys.length ? `Изменено файлов: ${changedKeys.length}` : 'Изменений нет';
  if (restartBusy) {
    els.xkeenFilesStatus.textContent = 'XKeen и активное прокси-ядро перезапускаются...';
  } else if (editorState.loading) {
    els.xkeenFilesStatus.textContent = 'Загрузка файлов с роутера...';
  } else if (editorState.saving) {
    els.xkeenFilesStatus.textContent = els.xkeenRestartAfterSave.checked ? 'Сохранение и перезапуск XKeen...' : 'Сохранение файлов...';
  } else if (!editorState.loaded) {
    els.xkeenFilesStatus.textContent = 'Доступно только в MihUI на роутере';
  } else if (!editorState.available) {
    els.xkeenFilesStatus.textContent = 'XKeen не найден — редактирование недоступно';
  } else if (changedKeys.length) {
    els.xkeenFilesStatus.textContent = 'Все изменённые файлы будут сохранены одной операцией';
  } else {
    els.xkeenFilesStatus.textContent = 'Файлы загружены с роутера';
  }
}

async function loadXkeenNetworkFiles(options = {}) {
  if (typeof fetch !== 'function' || window.location?.protocol === 'file:') {
    renderXkeenNetworkFiles();
    return;
  }
  state.xkeenFiles.loading = true;
  renderXkeenNetworkFiles();
  try {
    const data = await apiJson('/api/xkeen/network-files');
    const files = {};
    const paths = {};
    XKEEN_NETWORK_FILE_KEYS.forEach((key) => {
      files[key] = String(data.files?.[key]?.text ?? '');
      paths[key] = String(data.files?.[key]?.path || data.files?.[key]?.name || '');
    });
    state.xkeenFiles.loaded = true;
    state.xkeenFiles.available = Boolean(data.available);
    state.xkeenFiles.directory = String(data.directory || '/opt/etc/xkeen');
    state.xkeenFiles.files = files;
    state.xkeenFiles.originals = { ...files };
    state.xkeenFiles.paths = paths;
    state.xkeenFiles.errors = Array.isArray(data.validation?.errors) ? data.validation.errors : [];
  } catch (error) {
    state.xkeenFiles.loaded = false;
    state.xkeenFiles.available = false;
    if (!options.silent) showMessage(`Не удалось загрузить файлы XKeen: ${error?.message || error}`, { severity: 'error' });
  } finally {
    state.xkeenFiles.loading = false;
    renderXkeenNetworkFiles();
  }
}

async function reloadXkeenNetworkFiles() {
  if (getChangedXkeenNetworkFileKeys().length > 0) {
    const confirmed = window.confirm('Несохранённые изменения файлов XKeen будут потеряны. Продолжить?');
    if (!confirmed) return;
  }
  await loadXkeenNetworkFiles({ silent: false });
}

async function restartXkeenFromFiles() {
  if (state.components.job.running || !state.xkeenFiles.available) return;
  const hasUnsavedChanges = getChangedXkeenNetworkFileKeys().length > 0;
  const warning = hasUnsavedChanges
    ? 'Есть несохранённые изменения. Они останутся в редакторе, но перезапуск применит только файлы, уже сохранённые на роутере. Продолжить?'
    : 'Перезапустить XKeen и активное прокси-ядро? Соединения могут кратковременно прерваться.';
  if (!window.confirm(warning)) return;
  const started = await startComponentAction({ component: 'xkeen', action: 'restart' });
  state.xkeenFiles.restartRequested = started;
  renderXkeenNetworkFiles();
}

async function saveXkeenNetworkFiles() {
  const changedKeys = getChangedXkeenNetworkFileKeys();
  if (!changedKeys.length || state.xkeenFiles.saving) return;
  const files = Object.fromEntries(changedKeys.map((key) => [key, state.xkeenFiles.files[key]]));
  state.xkeenFiles.saving = true;
  state.xkeenFiles.errors = [];
  renderXkeenNetworkFiles();
  try {
    const data = await apiJson('/api/xkeen/network-files', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'xkeen-network-files',
      },
      body: JSON.stringify({ files, restart: els.xkeenRestartAfterSave.checked }),
    });
    changedKeys.forEach((key) => {
      state.xkeenFiles.originals[key] = state.xkeenFiles.files[key];
    });
    showMessage(data.restarted ? 'Файлы сохранены, XKeen перезапущен.' : 'Файлы сохранены. Изменения применятся при следующем запуске XKeen.', { severity: 'success' });
    if (data.restarted) await loadServiceHealth({ silent: true });
  } catch (error) {
    state.xkeenFiles.errors = Array.isArray(error?.data?.errors) ? error.data.errors : [];
    showMessage(`Не удалось сохранить файлы XKeen: ${error?.message || error}`, { severity: 'error' });
  } finally {
    state.xkeenFiles.saving = false;
    renderXkeenNetworkFiles();
  }
}

function isXkeenCommandActive(job = state.xkeenCommands.job) {
  return Boolean(job && ['queued', 'running'].includes(job.status));
}

function renderXkeenCommandsCatalog() {
  const commandState = state.xkeenCommands;
  if (commandState.rendered) return;

  if (commandState.loading) {
    const loading = document.createElement('section');
    loading.className = 'panel commands-loading';
    loading.innerHTML = '<strong>Загружаем команды…</strong><span>Получаем доступные действия с роутера.</span>';
    els.xkeenCommandsBody.innerHTML = '';
    els.xkeenCommandsBody.append(loading);
    return;
  }

  if (commandState.error || !commandState.loaded) {
    const error = document.createElement('section');
    error.className = 'panel commands-loading has-error';
    const title = document.createElement('strong');
    title.textContent = 'Каталог команд недоступен';
    const detail = document.createElement('span');
    detail.textContent = commandState.error || 'Откройте раздел в MihUI на роутере.';
    const retry = document.createElement('button');
    retry.className = 'button compact';
    retry.type = 'button';
    retry.dataset.commandAction = 'retry';
    retry.textContent = 'Повторить';
    error.append(title, detail, retry);
    els.xkeenCommandsBody.innerHTML = '';
    els.xkeenCommandsBody.append(error);
    return;
  }

  const fragment = document.createDocumentFragment();
  commandState.groups.forEach((group) => {
    const card = document.createElement('section');
    card.className = `panel command-group is-${group.tone || 'info'}`;
    const header = document.createElement('header');
    header.className = 'command-group-head';
    const title = document.createElement('h3');
    title.textContent = String(group.title || 'Команды');
    const count = document.createElement('span');
    const items = Array.isArray(group.items) ? group.items : [];
    count.textContent = String(items.length);
    header.append(title, count);
    card.append(header);

    const list = document.createElement('div');
    list.className = 'command-list';
    items.forEach((item) => {
      const row = document.createElement('button');
      row.className = 'command-row';
      row.type = 'button';
      row.dataset.commandFlag = String(item.flag || '');
      const name = document.createElement('code');
      name.textContent = `xkeen ${item.flag}`;
      const description = document.createElement('span');
      description.textContent = String(item.description || '');
      row.append(name, description);
      list.append(row);
    });
    card.append(list);
    fragment.append(card);
  });
  els.xkeenCommandsBody.innerHTML = '';
  els.xkeenCommandsBody.append(fragment);
  commandState.rendered = true;
}

function renderXkeenCommands() {
  const commandState = state.xkeenCommands;
  renderXkeenCommandsCatalog();

  els.xkeenCommandsAvailability.classList.toggle('is-ok', commandState.loaded && commandState.available);
  els.xkeenCommandsAvailability.classList.toggle('is-error', commandState.loaded && !commandState.available);
  if (commandState.loading) {
    els.xkeenCommandsAvailability.textContent = 'Проверяем XKeen…';
  } else if (!commandState.loaded) {
    els.xkeenCommandsAvailability.textContent = 'Только на роутере';
  } else {
    els.xkeenCommandsAvailability.textContent = commandState.available ? 'XKeen доступен' : 'XKeen не найден';
  }

  const job = commandState.job;
  const active = isXkeenCommandActive(job);
  els.xkeenCommandsBody.querySelectorAll('[data-command-flag]').forEach((button) => {
    const isCurrent = active && button.dataset.commandFlag === job.flag;
    button.disabled = !commandState.available || active;
    button.classList.toggle('is-running', isCurrent);
    button.setAttribute('aria-busy', String(isCurrent));
  });

  els.xkeenCommandConsole.hidden = !job;
  if (!job) return;

  const statusLabels = {
    queued: 'Запуск',
    running: 'Выполняется',
    finished: 'Завершено',
    error: 'Ошибка',
    stopped: 'Остановлено',
  };
  els.xkeenCommandStatus.textContent = statusLabels[job.status] || 'Операция';
  els.xkeenCommandStatus.className = `command-status is-${job.status || 'idle'}`;
  els.xkeenCommandTitle.textContent = job.command || `xkeen ${job.flag || ''}`;
  els.xkeenCommandStopButton.hidden = !active;
  els.xkeenCommandInputForm.hidden = job.status !== 'running';
  els.xkeenCommandError.hidden = !job.error;
  els.xkeenCommandError.textContent = job.error || '';

  const output = String(job.output || '');
  const displayOutput = output || (active ? 'Запускаем команду…' : 'Команда не вернула текстовый вывод.');
  if (els.xkeenCommandOutput.textContent !== displayOutput) {
    els.xkeenCommandOutput.textContent = displayOutput;
    if (output.length !== commandState.outputLength) {
      els.xkeenCommandOutput.scrollTop = els.xkeenCommandOutput.scrollHeight;
      commandState.outputLength = output.length;
    }
  }
}

async function loadXkeenCommands(options = {}) {
  if (typeof fetch !== 'function' || window.location?.protocol === 'file:') {
    renderXkeenCommands();
    return;
  }
  state.xkeenCommands.loading = true;
  state.xkeenCommands.error = '';
  state.xkeenCommands.rendered = false;
  renderXkeenCommands();
  try {
    const data = await apiJson('/api/xkeen/commands');
    state.xkeenCommands.loaded = true;
    state.xkeenCommands.available = Boolean(data.available);
    state.xkeenCommands.groups = Array.isArray(data.groups) ? data.groups : [];
    if (data.activeJob) {
      state.xkeenCommands.job = data.activeJob;
      startXkeenCommandPolling();
    }
  } catch (error) {
    state.xkeenCommands.loaded = false;
    state.xkeenCommands.available = false;
    state.xkeenCommands.groups = [];
    state.xkeenCommands.error = error?.message || String(error);
    if (!options.silent) showMessage('Не удалось загрузить команды XKeen.', { severity: 'error', details: state.xkeenCommands.error });
  } finally {
    state.xkeenCommands.loading = false;
    state.xkeenCommands.rendered = false;
    renderXkeenCommands();
  }
}

function handleXkeenCommandsClick(event) {
  const retry = event.target.closest('[data-command-action="retry"]');
  if (retry) {
    loadXkeenCommands({ silent: false });
    return;
  }
  const button = event.target.closest('[data-command-flag]');
  if (!button) return;
  runXkeenCommand(button.dataset.commandFlag);
}

async function runXkeenCommand(flag) {
  if (!state.xkeenCommands.available || isXkeenCommandActive()) return;
  state.xkeenCommands.job = {
    flag,
    command: `xkeen ${flag}`,
    status: 'queued',
    output: '',
    error: '',
  };
  state.xkeenCommands.outputLength = 0;
  renderXkeenCommands();
  els.xkeenCommandConsole.scrollIntoView?.({ behavior: 'smooth', block: 'start' });

  try {
    const data = await apiJson('/api/xkeen/commands/run', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'xkeen-command',
      },
      body: JSON.stringify({ flag }),
    });
    state.xkeenCommands.job = data.job;
    renderXkeenCommands();
    startXkeenCommandPolling();
  } catch (error) {
    state.xkeenCommands.job = {
      ...state.xkeenCommands.job,
      status: 'error',
      error: error?.message || String(error),
    };
    await loadXkeenCommands({ silent: true });
    renderXkeenCommands();
  }
}

function startXkeenCommandPolling() {
  clearTimeout(state.xkeenCommands.pollTimer);
  pollXkeenCommandJob();
}

async function pollXkeenCommandJob() {
  const jobId = state.xkeenCommands.job?.id;
  if (!jobId) return;
  try {
    const data = await apiJson(`/api/xkeen/commands/job?id=${encodeURIComponent(jobId)}`);
    state.xkeenCommands.job = data.job;
    renderXkeenCommands();
  } catch (error) {
    if (state.xkeenCommands.job?.id === jobId) {
      state.xkeenCommands.job.error = `Не удалось обновить журнал: ${error?.message || error}`;
      renderXkeenCommands();
    }
  }
  if (state.xkeenCommands.job?.id === jobId && isXkeenCommandActive()) {
    state.xkeenCommands.pollTimer = window.setTimeout(pollXkeenCommandJob, 500);
  }
}

async function sendXkeenCommandInput(event) {
  event.preventDefault();
  const jobId = state.xkeenCommands.job?.id;
  if (!jobId || state.xkeenCommands.job.status !== 'running') return;
  const text = els.xkeenCommandInput.value;
  const submit = els.xkeenCommandInputForm.querySelector('[type="submit"]');
  els.xkeenCommandInput.disabled = true;
  submit.disabled = true;
  try {
    await apiJson('/api/xkeen/commands/input', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'xkeen-command',
      },
      body: JSON.stringify({ jobId, text }),
    });
    els.xkeenCommandInput.value = '';
  } catch (error) {
    state.xkeenCommands.job.error = error?.message || String(error);
    renderXkeenCommands();
  } finally {
    els.xkeenCommandInput.disabled = false;
    submit.disabled = false;
    els.xkeenCommandInput.focus();
  }
}

async function stopXkeenCommand() {
  const jobId = state.xkeenCommands.job?.id;
  if (!jobId || !isXkeenCommandActive()) return;
  els.xkeenCommandStopButton.disabled = true;
  try {
    await apiJson('/api/xkeen/commands/stop', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'xkeen-command',
      },
      body: JSON.stringify({ jobId }),
    });
    startXkeenCommandPolling();
  } catch (error) {
    state.xkeenCommands.job.error = error?.message || String(error);
    renderXkeenCommands();
  } finally {
    els.xkeenCommandStopButton.disabled = false;
  }
}

async function checkEgressInfo() {
  const button = document.querySelector('#egressCheckButton');
  const status = document.querySelector('#egressStatus');
  if (!button || !status || button.disabled) return;
  button.disabled = true;
  status.textContent = 'Проверка выходного IP…';
  try {
    const result = await apiJson('/api/egress', { method: 'POST', headers: { 'X-Mihui-Action': 'egress-check' } });
    const fields = [result.ip, result.country, result.city, result.asn, result.organization].filter(Boolean);
    const time = new Date(result.checkedAt * 1000).toLocaleTimeString('ru-RU');
    status.textContent = fields.join(' · ') + ' — ' + result.source + ', ' + time + (result.cached ? ' (недавняя проверка)' : '');
  } catch (error) {
    status.textContent = error?.data?.message || 'Не удалось проверить выходной IP через Mihomo.';
  } finally {
    button.disabled = false;
  }
}

// Browser polling only; router-side monitoring remains unchanged.
async function pollRouterStatus(key, interval, load) {
  if (document.hidden) return;
  const previous = routerPollBackoff.get(key) || { failures: 0, next: 0, running: false };
  if (previous.running || Date.now() < previous.next) return;
  const entry = { ...previous, running: true };
  routerPollBackoff.set(key, entry);
  let result;
  try {
    result = await load();
  } catch {
    result = false;
  } finally {
    if (result === true) { entry.failures = 0; entry.next = 0; }
    if (result === false) {
      entry.failures += 1;
      entry.next = Date.now() + Math.min(interval * 2 ** Math.min(entry.failures, 3), 600000);
    }
    entry.running = false;
  }
}

async function loadServiceHealth(options = {}) {
  if (state.serviceHealth.loading) return;
  if (typeof fetch !== 'function' || window.location?.protocol === 'file:') {
    renderServiceHealth();
    return;
  }

  state.serviceHealth.loading = true;
  renderServiceHealth();
  try {
    const data = await apiJson('/api/services/status');
    state.serviceHealth.services = {
      xkeen: normalizeServiceStatus(data.services?.xkeen),
      mihomo: normalizeServiceStatus(data.services?.mihomo),
    };
    state.serviceHealth.checkedAt = Number(data.checkedAt) || Math.floor(Date.now() / 1000);
    return true;
  } catch (error) {
    const detail = error?.message || String(error);
    if (!state.serviceHealth.checkedAt) {
      state.serviceHealth.services = {
        xkeen: { state: 'unavailable', message: 'Статус недоступен', detail },
        mihomo: { state: 'unavailable', message: 'Статус недоступен', detail },
      };
      state.serviceHealth.checkedAt = Math.floor(Date.now() / 1000);
    }
    if (!options.silent) showMessage('Не удалось обновить статусы сервисов.', { severity: 'warning', details: detail });
    return false;
  } finally {
    state.serviceHealth.loading = false;
    renderServiceHealth();
  }
}

function normalizeServiceStatus(service) {
  const stateValue = ['ok', 'error', 'unavailable'].includes(service?.state) ? service.state : 'unavailable';
  return {
    state: stateValue,
    message: String(service?.message || ''),
    detail: String(service?.detail || ''),
  };
}

function formatServiceStatusLabel(service, loading = false) {
  if (loading) return 'Проверка...';
  if (service?.state === 'ok') return 'Работает';
  if (service?.state === 'error') return 'Ошибка';
  return 'Не найден';
}

function renderServiceHealth() {
  const { loading, checkedAt, services } = state.serviceHealth;
  const initialLoading = loading && !checkedAt;
  els.serviceHealthItems.forEach((item) => {
    const serviceName = item.dataset.serviceHealth;
    const service = services[serviceName] || normalizeServiceStatus(null);
    const componentBusy = state.components.job.running && state.components.job.component === serviceName;
    item.classList.remove('is-loading', 'is-refreshing', 'is-ok', 'is-error', 'is-unavailable');
    item.classList.add(initialLoading || componentBusy ? 'is-loading' : `is-${service.state}`);
    item.classList.toggle('is-refreshing', loading && !initialLoading && !componentBusy);
    const status = item.querySelector('.service-health-status');
    if (status) {
      status.textContent = componentBusy
        ? state.components.job.action === 'restart' ? 'Перезапуск...' : 'Обновление...'
        : formatServiceStatusLabel(service, initialLoading);
    }
    const updateMarker = item.querySelector('[data-service-update-marker]');
    if (updateMarker) updateMarker.hidden = !state.components.items[serviceName]?.updateAvailable;
    const details = [service.message, service.detail].filter(Boolean).join(' · ');
    item.title = details;
  });

  const updateCount = Number(state.components.updateCount) || 0;
  const checkedLabel = loading
    ? checkedAt ? 'Обновляем...' : 'Проверка...'
    : checkedAt
      ? `Проверено ${formatServiceHealthTime(checkedAt)}`
      : 'Нажмите для проверки';
  els.serviceHealthChecked.forEach((element) => {
    element.textContent = checkedLabel;
    element.hidden = updateCount > 0;
  });
  els.serviceUpdateBadges.forEach((element) => {
    element.hidden = updateCount === 0;
    element.textContent = `Обновления · ${updateCount}`;
  });
  els.componentOpenButtons.forEach((button) => {
    button.setAttribute('aria-busy', String(loading || state.components.loading));
    button.classList.toggle('has-updates', updateCount > 0);
  });
  renderOverviewHealth();
}

function formatServiceHealthTime(value) {
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function startServiceHealthPolling() {
  if (typeof window.setInterval !== 'function') return;
  window.setInterval(() => {
    pollRouterStatus('services', SERVICE_HEALTH_REFRESH_MS, () => loadServiceHealth({ silent: true }));
    if (!document.hidden && state.activeSection === 'dns') loadDnsObservation();
  }, SERVICE_HEALTH_REFRESH_MS);
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadServiceHealth({ silent: true });
    });
  }
}

function startProviderStatusPolling() {
  if (typeof window.setInterval !== 'function') return;
  window.setInterval(() => {
    if (!document.hidden && state.routerApiAvailable && !state.providerStatusLoading) {
      pollRouterStatus('providers', PROVIDER_STATUS_REFRESH_MS, () => loadProviderStatuses({ silent: true }));
    }
  }, PROVIDER_STATUS_REFRESH_MS);
}

function normalizeComponentItem(item) {
  return {
    installed: Boolean(item?.installed),
    current: String(item?.current || ''),
    channel: String(item?.channel || ''),
    core: item?.core === 'prizrak' ? 'prizrak' : 'mihomo',
    latest: String(item?.latest || ''),
    buildTimestamp: String(item?.buildTimestamp || ''),
    latestBuildTimestamp: String(item?.latestBuildTimestamp || ''),
    versions: Array.isArray(item?.versions) ? item.versions.map((value) => String(value || '')).filter(Boolean) : [],
    updateAvailable: Boolean(item?.updateAvailable),
    error: String(item?.error || ''),
  };
}

function normalizeXkeenChannel(value) {
  const channel = String(value || '').trim().toLowerCase();
  if (channel === 'stable') return 'stable';
  if (channel === 'beta' || channel === 'dev') return 'beta';
  return '';
}

function normalizeComponentJob(job) {
  return {
    running: Boolean(job?.running),
    ok: job?.ok === true ? true : job?.ok === false ? false : null,
    component: String(job?.component || ''),
    action: String(job?.action || ''),
    target: String(job?.target || ''),
    phase: String(job?.phase || 'idle'),
    message: String(job?.message || ''),
    output: String(job?.output || ''),
  };
}

async function loadComponents(options = {}) {
  if (typeof fetch !== 'function' || window.location?.protocol === 'file:') {
    renderComponentManager();
    return;
  }

  state.components.loading = true;
  renderComponentManager();
  renderServiceHealth();
  try {
    const suffix = options.force ? '?force=1' : '';
    const data = await apiJson(`/api/components/status${suffix}`);
    state.components.loaded = true;
    state.components.checkedAt = Number(data.checkedAt) || Math.floor(Date.now() / 1000);
    state.components.items = {
      xkeen: normalizeComponentItem(data.components?.xkeen),
      mihomo: normalizeComponentItem(data.components?.mihomo),
      'xkeen-ui': normalizeComponentItem(data.components?.['xkeen-ui']),
    };
    const xkeenChannel = normalizeXkeenChannel(state.components.items.xkeen.channel);
    if (!state.components.xkeenChannelSelection || state.components.xkeenChannelCurrent !== xkeenChannel) {
      state.components.xkeenChannelSelection = xkeenChannel;
    }
    state.components.xkeenChannelCurrent = xkeenChannel;
    const core = state.components.items.mihomo.core;
    if (state.components.mihomoCoreCurrent !== core) state.components.mihomoCoreSelection = core;
    state.components.mihomoCoreCurrent = core;
    state.components.updateCount = Number(data.updateCount) || 0;
    state.components.mihomoCoreSwitchAvailable = data.capabilities?.mihomoCoreSwitch === true;
    state.components.entware = data.entware || null;
    state.components.mihuiServiceRepairRequired = data.mihuiService?.repairRequired === true
      || (data.mihuiService?.managed === true && !state.components.mihomoCoreSwitchAvailable);
    state.components.job = normalizeComponentJob(data.job);
    if (state.components.job.running) state.components.jobVisible = true;
    if (state.components.job.running) pollComponentJob();
  } catch (error) {
    if (!options.silent) showMessage('Не удалось проверить версии компонентов.', { severity: 'warning', details: error?.message || String(error) });
  } finally {
    state.components.loading = false;
    renderComponentManager();
    renderServiceHealth();
    render();
  }
}

function openComponentManager() {
  state.components.view = 'updates';
  document.body.classList.add('component-manager-open');
  if (typeof els.componentManagerDialog.showModal === 'function') els.componentManagerDialog.showModal();
  else els.componentManagerDialog.setAttribute('open', '');
  renderComponentManager();
  loadServiceHealth({ silent: true });
  if (!state.components.loaded) loadComponents({ silent: true });
}

function closeComponentManager() {
  if (typeof els.componentManagerDialog.close === 'function') els.componentManagerDialog.close();
  else els.componentManagerDialog.removeAttribute('open');
  document.body.classList.remove('component-manager-open');
}

function handleComponentManagerClosed() {
  document.body.classList.remove('component-manager-open');
  if (!state.components.job.running) dismissComponentJob();
}

function dismissComponentJob() {
  if (state.components.job.running || state.components.pendingAction) return;
  state.components.actionError = '';
  state.components.jobVisible = false;
  els.componentJobDetails.open = false;
  renderComponentJob();
}

function setComponentManagerView(view) {
  state.components.view = view === 'maintenance' ? 'maintenance' : 'updates';
  renderComponentManager();
  const body = els.componentManagerDialog.querySelector('.component-manager-body');
  if (body) body.scrollTop = 0;
}

function openComponentMaintenance() {
  setComponentManagerView('maintenance');
}

function openComponentUpdates() {
  setComponentManagerView('updates');
}

async function checkComponentVersions() {
  await Promise.all([
    loadServiceHealth({ silent: true }),
    loadComponents({ force: true, silent: false }),
  ]);
}

function formatComponentVersion(value) {
  const version = String(value || '').trim();
  if (!version) return '—';
  return version.startsWith('v') ? version : `v${version}`;
}

function formatXkeenBuildTimestamp(value) {
  const match = String(value || '').match(/^(20\d{2})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):\d{2}\s+MSK$/i);
  return match ? `${match[3]}.${match[2]}.${match[1]}, ${match[4]}:${match[5]}` : '';
}

function formatXkeenBuild(version, timestamp) {
  const date = formatXkeenBuildTimestamp(timestamp);
  return date ? `${formatComponentVersion(version)} · ${date}` : formatComponentVersion(version);
}

function componentVersionKey(value) {
  const match = String(value || '').match(/v?(\d+(?:\.\d+){1,3})(?:-r(\d+))?/i);
  if (!match) return [];
  const parts = match[1].split('.').map(Number);
  while (parts.length < 4) parts.push(0);
  parts.push(Number(match[2] || 0));
  return parts;
}

function compareComponentVersions(left, right) {
  const a = componentVersionKey(left);
  const b = componentVersionKey(right);
  if (!a.length || !b.length) return 0;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) > (b[index] || 0) ? 1 : -1;
  }
  return 0;
}

function getComponentServiceState(name) {
  return state.serviceHealth.services?.[name] || normalizeServiceStatus(null);
}

function renderComponentManager() {
  const busy = state.components.loading || state.components.job.running || Boolean(state.components.pendingAction);
  const updateCount = Number(state.components.updateCount) || 0;
  const errors = Object.values(state.components.items).filter((item) => item.error).length;
  const xkeen = state.components.items.xkeen || normalizeComponentItem(null);
  const xkeenChannel = normalizeXkeenChannel(xkeen.channel);
  const entware = state.components.entware;
  const opkgBlocked = ['segfault', 'error'].includes(entware?.state);
  const maintenanceView = state.components.view === 'maintenance';

  els.componentManagerTitle.textContent = maintenanceView ? 'Сервисные действия' : 'Сервисы и версии';
  els.componentManagerDescription.textContent = maintenanceView
    ? 'Перезапуск компонентов и ручное обновление геоданных.'
    : 'Проверка и обновление компонентов.';
  els.componentUpdatesViews.forEach((element) => { element.hidden = maintenanceView; });
  els.componentMaintenance.hidden = !maintenanceView;
  els.openComponentMaintenanceButton.hidden = maintenanceView;
  els.backToComponentUpdatesButton.hidden = !maintenanceView;
  els.componentUpdateFooter.hidden = maintenanceView;
  els.openComponentMaintenanceButton.disabled = busy;

  if (state.components.loading) {
    els.componentManagerNotice.textContent = 'Проверяем версии...';
  } else if (!state.components.loaded) {
    els.componentManagerNotice.textContent = 'Проверка версий доступна в MihUI на роутере.';
  } else if (updateCount > 0) {
    els.componentManagerNotice.textContent = `Доступно обновлений: ${updateCount}.`;
  } else if (errors > 0) {
    els.componentManagerNotice.textContent = 'Установленные версии получены, но GitHub не ответил на проверку обновлений.';
  } else {
    els.componentManagerNotice.textContent = 'Установлены актуальные версии.';
  }

  els.componentCards.forEach((card) => {
    const name = card.dataset.componentCard;
    const item = state.components.items[name] || normalizeComponentItem(null);
    card.classList.toggle('is-update-available', item.updateAvailable);
  });
  els.componentStates.forEach((element) => {
    const name = element.dataset.componentState;
    const item = state.components.items[name] || normalizeComponentItem(null);
    const service = getComponentServiceState(name);
    element.className = 'component-manager-state';
    if (!item.installed) {
      element.textContent = 'Не найден';
      element.classList.add('is-error');
    } else if (item.updateAvailable) {
      element.textContent = 'Есть обновление';
      element.classList.add('is-update');
    } else if (service.state === 'error') {
      element.textContent = 'Ошибка запуска';
      element.classList.add('is-error');
    } else if (item.error || !item.latest) {
      element.textContent = 'Проверка недоступна';
      element.classList.add('is-error');
    } else if (name === 'xkeen' && xkeenChannel === 'beta') {
      element.textContent = service.state === 'ok' ? 'Работает · Beta' : 'Канал Beta';
      if (service.state === 'ok') element.classList.add('is-ok');
    } else {
      element.textContent = service.state === 'ok' ? 'Работает · актуально' : 'Актуально';
      element.classList.add('is-ok');
    }
  });
  els.componentCurrentVersions.forEach((element) => {
    const name = element.dataset.componentCurrent;
    const item = state.components.items[name] || normalizeComponentItem(null);
    element.textContent = name === 'xkeen' && xkeenChannel === 'beta'
      ? formatXkeenBuild(item.current, item.buildTimestamp)
      : formatComponentVersion(item.current);
  });
  els.componentLatestVersions.forEach((element) => {
    const name = element.dataset.componentLatest;
    const item = state.components.items[name] || normalizeComponentItem(null);
    element.textContent = name === 'xkeen' && xkeenChannel === 'beta'
      ? formatXkeenBuild(item.latest, item.latestBuildTimestamp)
      : formatComponentVersion(item.latest);
  });
  els.componentLatestLabels.forEach((element) => {
    element.textContent = element.dataset.componentLatestLabel === 'xkeen' && xkeenChannel === 'beta'
      ? 'Последняя сборка'
      : 'Доступна';
  });
  els.componentChannels.forEach((element) => {
    const item = state.components.items[element.dataset.componentChannel] || normalizeComponentItem(null);
    element.textContent = item.channel || '';
  });
  els.componentUpdateButtons.forEach((button) => {
    const name = button.dataset.componentUpdate;
    const item = state.components.items[name] || normalizeComponentItem(null);
    const betaUpdate = name === 'xkeen' && xkeenChannel === 'beta';
    button.disabled = busy || !item.installed || !item.updateAvailable || (name === 'xkeen' && opkgBlocked);
    button.textContent = item.updateAvailable && betaUpdate
      ? 'Обновить сборку'
      : item.updateAvailable && item.latest
      ? `Обновить до ${formatComponentVersion(item.latest)}`
      : item.error || !item.latest
        ? 'Недоступно'
        : 'Актуально';
  });
  els.componentRollbackButtons.forEach((button) => {
    const item = state.components.items[button.dataset.componentRollback] || normalizeComponentItem(null);
    button.disabled = busy || !item.installed;
  });

  const selectedChannel = state.components.xkeenChannelSelection || xkeenChannel;
  els.xkeenChannelOptions.forEach((button) => {
    const selected = button.dataset.xkeenChannel === selectedChannel;
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = busy || !xkeen.installed;
  });
  els.xkeenChannelApplyButton.disabled = busy || opkgBlocked || !xkeen.installed || !selectedChannel || selectedChannel === xkeenChannel;
  els.xkeenChannelApplyButton.textContent = selectedChannel && selectedChannel !== xkeenChannel
    ? `Переключить на ${selectedChannel === 'stable' ? 'Stable' : 'Beta'}`
    : 'Канал выбран';
  els.xkeenChannelHint.textContent = selectedChannel && selectedChannel !== xkeenChannel
    ? 'Будет создана копия, затем установлена версия выбранного канала'
    : xkeenChannel === 'beta'
      ? 'Beta — свежие сборки из разработки'
      : 'Stable — проверенные релизы XKeen';
  els.reinstallXkeenButton.disabled = busy || opkgBlocked || !xkeen.installed;
  els.reinstallXkeenButton.textContent = xkeenChannel === 'beta'
    ? 'Переустановить текущую Beta-сборку'
    : 'Переустановить XKeen';

  els.componentMaintenanceButtons.forEach((button) => {
    if (button.dataset.maintenanceComponent === 'entware') {
      button.disabled = busy || !entware || (button.dataset.maintenanceAction === 'repair' && entware.repairAvailable !== true);
      return;
    }
    const item = state.components.items[button.dataset.maintenanceComponent] || normalizeComponentItem(null);
    button.disabled = busy || !item.installed;
  });
  const opkgWarning = document.querySelector('#opkgWarning');
  if (opkgWarning) {
    opkgWarning.hidden = maintenanceView || !opkgBlocked;
    document.querySelector('#opkgWarningMessage').textContent = entware ? `${entware.message}. Обновление XKeen недоступно до устранения ошибки.` : '';
    document.querySelector('#opkgMaintenanceRow').hidden = !entware;
    document.querySelector('#opkgMaintenanceStatus').textContent = entware?.message || '';
  }
  els.xkeenUiMaintenanceRow.hidden = !state.components.items['xkeen-ui']?.installed;
  els.repairMihuiButton.hidden = !state.components.mihuiServiceRepairRequired;
  els.repairMihuiButton.disabled = busy;
  els.restartMihuiButton.disabled = busy;

  const mihomo = state.components.items.mihomo;
  const core = mihomo.core || 'mihomo';
  const selectedCore = state.components.mihomoCoreSelection;
  const coreLabel = getMihomoCoreLabel(core);
  els.mihomoCoreLabels.forEach((element) => { element.textContent = coreLabel; });
  els.mihomoCoreSelect.value = selectedCore;
  els.mihomoCoreSelect.disabled = busy || !mihomo.installed || !state.components.mihomoCoreSwitchAvailable;
  els.switchMihomoCoreButton.disabled = busy || !mihomo.installed || !state.components.mihomoCoreSwitchAvailable || selectedCore === core;
  els.switchMihomoCoreButton.textContent = selectedCore !== core
    ? `Переключить на ${getMihomoCoreLabel(selectedCore)}` : 'Ядро выбрано';
  els.mihomoCoreHint.textContent = state.components.loaded && !state.components.mihomoCoreSwitchAvailable
    ? state.components.mihuiServiceRepairRequired
      ? 'Запущенная версия MihUI не поддерживает смену ядра. Если MihUI уже обновлён, откройте «Обслуживание» → «Восстановить службу».'
      : 'Запущенная версия MihUI не поддерживает смену ядра. Обновите MihUI, затем перезапустите его в «Обслуживании».'
    : selectedCore !== core
    ? `Будет установлено ${getMihomoCoreLabel(selectedCore)}. Конфигурация сохранится.`
    : `Обновления из официальных релизов ${coreLabel}.`;
  els.mihomoVersionSelect.setAttribute('aria-label', `Версия ${coreLabel}`);
  const selectedVersion = els.mihomoVersionSelect.value;
  els.mihomoVersionSelect.textContent = '';
  mihomo.versions.forEach((version) => {
    const option = document.createElement('option');
    option.value = version;
    option.textContent = `${formatComponentVersion(version)}${compareComponentVersions(version, mihomo.current) < 0 ? ' · понижение' : compareComponentVersions(version, mihomo.current) === 0 ? ' · текущая' : ''}`;
    els.mihomoVersionSelect.append(option);
  });
  if (mihomo.versions.includes(selectedVersion)) els.mihomoVersionSelect.value = selectedVersion;
  els.mihomoVersionSelect.disabled = busy || mihomo.versions.length === 0;
  els.installMihomoVersionButton.disabled = busy || !els.mihomoVersionSelect.value;
  els.checkComponentUpdatesButton.disabled = busy;
  els.updateAllComponentsButton.hidden = updateCount === 0;
  els.updateAllComponentsButton.disabled = busy || (opkgBlocked && xkeen.updateAvailable);
  els.updateAllComponentsButton.textContent = `Обновить всё (${updateCount})`;
  els.checkComponentUpdatesButton.textContent = state.components.loading
      ? 'Проверяем обновления...'
      : 'Проверить обновления';
  els.componentVersionsChecked.textContent = state.components.checkedAt
    ? `Проверено ${formatServiceHealthTime(state.components.checkedAt)}`
    : '';

  renderComponentJob();
}

function renderComponentJob() {
  const job = state.components.pendingAction
    ? { ...state.components.pendingAction, running: true, ok: null, message: 'Подготовка операции', output: '' }
    : state.components.actionError && !state.components.job.running
      ? { ...state.components.job, ok: false, message: state.components.actionError, output: '' }
      : state.components.job;
  const visible = job.running || (state.components.jobVisible && job.ok !== null);
  els.componentJobPanel.hidden = !visible;
  if (!visible) return;
  els.componentJobPanel.classList.toggle('is-error', job.ok === false);
  els.dismissComponentJobButton.hidden = job.running;
  els.componentJobTitle.textContent = job.running
    ? getComponentActionLabel(job)
    : job.ok
      ? getComponentActionSuccessLabel(job)
      : 'Операция не выполнена';
  const message = job.ok === true && job.message === 'Операция завершена' ? '' : job.message;
  els.componentJobMessage.textContent = message || '';
  els.componentJobMessage.hidden = !message;
  els.componentJobOutput.textContent = job.output || '';
  els.componentJobDetails.hidden = !job.output;
}

function getComponentActionLabel(job) {
  if (job.component === 'entware') return job.action === 'repair' ? 'Восстановление opkg' : 'Проверка Entware';
  if (job.component === 'all') return 'Обновление компонентов';
  const component = job.component === 'xkeen-ui' ? 'Xkeen-UI' : job.component === 'xkeen' ? 'XKeen' : getMihomoCoreLabel(state.components.items.mihomo.core);
  if (job.action === 'core') return 'Переключение ядра';
  if (job.action === 'restart') return `Перезапуск ${component}`;
  if (job.action === 'geo-update') return `Обновление GEO · ${component}`;
  if (job.action === 'channel') return `Переключение канала XKeen`;
  if (job.action === 'rollback') return 'Восстановление XKeen';
  return `Обновление ${component}`;
}

function getComponentActionSuccessLabel(job) {
  if (job.component === 'entware') return job.action === 'repair' ? 'Проверка восстановления opkg завершена' : 'Entware исправен';
  if (job.component === 'all') return 'Компоненты обновлены';
  const component = job.component === 'xkeen-ui' ? 'Xkeen-UI' : job.component === 'xkeen' ? 'XKeen' : getMihomoCoreLabel(state.components.items.mihomo.core);
  if (job.action === 'core') return 'Ядро переключено';
  if (job.action === 'restart') return `${component} перезапущен`;
  if (job.action === 'geo-update') return `Геоданные ${component} обновлены`;
  if (job.action === 'channel') return 'Канал XKeen переключён';
  if (job.action === 'rollback') return 'XKeen восстановлен';
  return `${component} обновлён`;
}

function getComponentUpdateSummary() {
  return Object.entries(state.components.items)
    .filter(([, item]) => item.updateAvailable)
    .map(([name, item]) => name === 'xkeen' && normalizeXkeenChannel(item.channel) === 'beta'
      ? `XKeen Beta → ${formatXkeenBuild(item.latest, item.latestBuildTimestamp)}`
      : `${name === 'xkeen' ? 'XKeen' : getMihomoCoreLabel(item.core)} ${formatComponentVersion(item.current)} → ${formatComponentVersion(item.latest)}`)
    .join(' · ');
}

async function updateComponent(component) {
  const item = state.components.items[component];
  if (!item?.updateAvailable) return;
  await startComponentAction({ component, action: 'update', target: component === 'mihomo' ? item.latest : '' });
}

async function handleComponentPrimaryAction() {
  if (state.components.updateCount > 0) {
    await updateAllComponents();
    return;
  }
  await checkComponentVersions();
}

async function updateAllComponents() {
  const count = Number(state.components.updateCount) || 0;
  if (!count || state.components.job.running) return;
  if (!window.confirm(`Обновить все доступные компоненты (${count})? Соединения могут кратковременно прерваться.`)) return;
  await startComponentAction({ component: 'all', action: 'update' });
}

async function reinstallXkeen() {
  const xkeen = state.components.items.xkeen;
  if (!xkeen?.installed || state.components.job.running) return;
  const label = normalizeXkeenChannel(xkeen.channel) === 'beta' ? 'текущую Beta-сборку' : 'текущую версию';
  if (!window.confirm(`Переустановить ${label} XKeen? Перед установкой будет создана резервная копия.`)) return;
  await startComponentAction({ component: 'xkeen', action: 'update' });
}

function selectXkeenChannel(channel) {
  if (!['stable', 'beta'].includes(channel)) return;
  state.components.xkeenChannelSelection = channel;
  renderComponentManager();
}

async function applyXkeenChannel() {
  const target = state.components.xkeenChannelSelection;
  const current = normalizeXkeenChannel(state.components.items.xkeen?.channel);
  if (!target || target === current) return;
  const label = target === 'stable' ? 'Stable' : 'Beta';
  const warning = target === 'beta'
    ? 'Переключить XKeen на Beta и установить последнюю тестовую сборку?'
    : 'Переключить XKeen на Stable и установить версию стабильного канала?';
  if (!window.confirm(warning)) return;
  await startComponentAction({ component: 'xkeen', action: 'channel', target });
  state.components.xkeenChannelSelection = target;
  els.xkeenChannelApplyButton.textContent = `Переключение на ${label}...`;
}

function getMihomoCoreLabel(core) {
  return core === 'prizrak' ? 'Prizrak-Core' : 'Mihomo';
}

async function switchMihomoCore() {
  if (!state.components.mihomoCoreSwitchAvailable) return;
  const target = state.components.mihomoCoreSelection;
  if (target === state.components.items.mihomo.core) return;
  if (target === 'mihomo' && (hasUnsavedRouterChanges() || state.resourceMonitor.pendingSettings || state.resourceMonitor.saving)) {
    showMessage('Сначала сохраните изменения режимов ресурсов и конфигурации, затем переключите ядро.', { severity: 'warning' });
    return;
  }
  if (target === 'mihomo' && state.groups.some((group) => !group.deleted && group.type === 'smart')) {
    const dialog = document.querySelector('#smartCoreReturnDialog');
    dialog.returnValue = '';
    dialog.showModal();
    return;
  }
  if (!window.confirm(`Установить ${getMihomoCoreLabel(target)} вместо текущего ядра? Конфигурация сохранится, соединения могут кратковременно прерваться.`)) return;
  await startComponentAction({ component: 'mihomo', action: 'core', target });
}

function prepareSmartCoreReturn(mode) {
  const smartGroups = state.groups.filter((group) => !group.deleted && group.type === 'smart');
  const resourceNames = new Set(Object.values(RESOURCE_MONITOR_DEFINITIONS).map((item) => item.group));
  if (smartGroups.some((group) => !group.managedMonitoring && !resourceNames.has(group.name))) {
    showMessage('В конфиге есть Smart-группы вне списка ресурсов. Измените или удалите их перед переходом на Mihomo.', { severity: 'error' });
    return;
  }
  const settings = structuredClone(getResourceMonitorConfigSettings());
  const sources = {};
  Object.entries(RESOURCE_MONITOR_DEFINITIONS).forEach(([key, definition]) => {
    const group = state.groups.find((item) => item.name === definition.group);
    sources[key] = getResourceMonitorGroupSourceNames(group);
    if (group?.type === 'smart') settings.services[key] = { ...settings.services[key], mode, enabled: mode !== 'off' };
  });
  const issue = getResourceMonitorDialogIssue(sources, settings.services);
  if (issue) {
    showMessage(issue, { severity: 'error' });
    return;
  }
  settings.enabled = Object.values(settings.services).some((item) => getResourceMonitorMode(item) !== 'off');
  prepareResourceMonitorConfig(sources, settings.services);
  state.resourceMonitor.pendingSettings = { ...settings, sources };
  closeComponentManager();
  setActiveSection('review');
  showMessage('Сохраните подготовленный конфиг, затем повторите переключение на Mihomo.', { severity: 'warning' });
}

async function startMaintenanceAction(component, action) {
  if (component === 'entware') {
    if (!state.components.entware || !['check', 'repair'].includes(action)) return;
    if (action === 'repair') {
      if (state.components.entware.repairAvailable !== true || !window.confirm('Восстановить opkg? MihUI проверит совместимость файла из официального репозитория Entware и сохранит резервную копию. Прокси-сервисы не будут остановлены.')) return;
      await startComponentAction({ component, action, confirm: true });
    } else {
      await startComponentAction({ component, action });
    }
    return;
  }
  if (!['xkeen', 'mihomo', 'xkeen-ui'].includes(component) || !['restart', 'geo-update'].includes(action)) return;
  if (component === 'xkeen-ui' && (action !== 'restart' || !state.components.items['xkeen-ui']?.installed)) return;
  if (action === 'restart') {
    const label = component === 'xkeen' ? 'XKeen и активное прокси-ядро' : 'ядро Mihomo';
    const warning = component === 'xkeen-ui'
      ? 'Перезапустить Xkeen-UI? Его веб-интерфейс будет недоступен несколько секунд.'
      : `Перезапустить ${label}? Соединения могут кратковременно прерваться.`;
    if (!window.confirm(warning)) return;
  } else {
    const label = component === 'xkeen' ? 'XKeen' : 'Mihomo';
    if (!window.confirm(`Обновить геоданные ${label}?`)) return;
  }
  await startComponentAction({ component, action });
}

async function restartMihui() {
  if (!window.confirm('Перезапустить MiHUI? Интерфейс будет недоступен несколько секунд.')) return;

  els.restartMihuiButton.disabled = true;
  els.restartMihuiButton.textContent = 'Перезапуск...';
  try {
    const status = await apiJson('/api/services/status');
    const previousInstanceId = String(status.instanceId || '').trim();
    await apiJson('/api/mihui/restart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'mihui-restart' },
      body: '{}',
    });
    closeComponentManager();
    showMessage('MiHUI перезапускается. Страница обновится после запуска сервиса.', { severity: 'warning' });
    await waitForMihuiRestart(previousInstanceId);
  } catch (error) {
    els.restartMihuiButton.disabled = false;
    els.restartMihuiButton.textContent = 'Перезапустить';
    showMessage(`Не удалось перезапустить MiHUI: ${error?.message || error}`, { severity: 'error' });
  }
}

async function repairMihui() {
  if (!window.confirm('Восстановить службу MiHUI? Скрипт запуска будет заменен исправленной версией, а текущий сохранен в резервную копию. Настройки не изменятся.')) return;

  els.repairMihuiButton.disabled = true;
  els.repairMihuiButton.textContent = 'Восстановление...';
  try {
    const status = await apiJson('/api/services/status');
    const previousInstanceId = String(status.instanceId || '').trim();
    await apiJson('/api/mihui/repair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'mihui-repair' },
      body: '{}',
    });
    closeComponentManager();
    showMessage('Служба MiHUI восстановлена. Страница обновится после перезапуска.', { severity: 'warning' });
    await waitForMihuiRestart(previousInstanceId);
  } catch (error) {
    els.repairMihuiButton.disabled = false;
    els.repairMihuiButton.textContent = 'Восстановить службу';
    showMessage(`Не удалось восстановить службу MiHUI: ${error?.message || error}`, { severity: 'error' });
  }
}

async function waitForMihuiRestart(previousInstanceId) {
  await new Promise((resolve) => window.setTimeout(resolve, 2500));
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch('/api/services/status', { cache: 'no-store' });
      if (response.ok) {
        const status = await response.json();
        const instanceId = String(status.instanceId || '').trim();
        if (instanceId && instanceId !== previousInstanceId) {
          window.location.reload();
          return;
        }
      }
    } catch (error) {
      // Краткая потеря связи ожидаема во время перезапуска сервиса.
    }
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
  }
  throw new Error('не удалось подтвердить запуск нового сервера в течение минуты');
}

async function rollbackComponent(component) {
  if (component !== 'xkeen') return;
  if (!window.confirm('Восстановить последнюю резервную копию XKeen?')) return;
  await startComponentAction({ component, action: 'rollback' });
}

async function installSelectedMihomoVersion() {
  const target = els.mihomoVersionSelect.value;
  if (!target) return;
  const current = state.components.items.mihomo.current;
  const label = getMihomoCoreLabel(state.components.items.mihomo.core);
  if (compareComponentVersions(target, current) < 0) {
    if (!window.confirm(`Понизить ${label} ${formatComponentVersion(current)} → ${formatComponentVersion(target)}?`)) return;
  } else if (compareComponentVersions(target, current) === 0) {
    if (!window.confirm(`Переустановить ${label} ${formatComponentVersion(current)}?`)) return;
  }
  await startComponentAction({ component: 'mihomo', action: 'update', target });
}

async function startComponentAction(payload) {
  if (state.components.pendingAction || state.components.job.running) return false;
  state.components.pendingAction = payload;
  state.components.actionError = '';
  state.components.jobVisible = true;
  els.componentJobDetails.open = false;
  renderComponentManager();
  try {
    const data = await apiJson('/api/components/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'components' },
      body: JSON.stringify(payload),
    });
    state.components.job = normalizeComponentJob(data.job);
    state.components.jobVisible = true;
    els.componentJobDetails.open = false;
    renderComponentManager();
    renderXkeenNetworkFiles();
    pollComponentJob();
    return true;
  } catch (error) {
    state.components.actionError = `Не удалось запустить операцию: ${error?.message || error}`;
    if (error?.status === 409) {
      await pollComponentJob();
      if (state.components.job.running) state.components.actionError = '';
    } else if (payload.action === 'update') {
      await loadComponents({ force: true, silent: true });
    }
    if (state.components.actionError) showMessage(state.components.actionError, { severity: 'warning' });
    return false;
  } finally {
    state.components.pendingAction = null;
    renderComponentManager();
  }
}

async function pollComponentJob() {
  if (state.components.pollTimer) {
    window.clearTimeout(state.components.pollTimer);
    state.components.pollTimer = 0;
  }
  try {
    const data = await apiJson('/api/components/job');
    state.components.job = normalizeComponentJob(data.job);
    if (state.components.job.running) state.components.jobVisible = true;
    renderComponentManager();
    renderXkeenNetworkFiles();
    if (state.components.job.running) {
      state.components.pollTimer = window.setTimeout(pollComponentJob, 1500);
      return;
    }
    if (state.xkeenFiles.restartRequested
      && state.components.job.component === 'xkeen'
      && state.components.job.action === 'restart') {
      showMessage(
        state.components.job.ok ? 'XKeen успешно перезапущен.' : `Не удалось перезапустить XKeen: ${state.components.job.message || 'операция не выполнена'}`,
        { severity: state.components.job.ok ? 'success' : 'error' },
      );
      state.xkeenFiles.restartRequested = false;
    }
    const refreshTasks = [
      loadServiceHealth({ silent: true }),
      loadComponents({ force: true, silent: true }),
    ];
    if (state.components.job.component === 'mihomo' && state.components.job.action === 'core') {
      refreshTasks.push(loadProviderStatuses({ silent: true }), loadNodeInventory({ silent: true }), loadResourceMonitor({ silent: true }));
    }
    await Promise.all(refreshTasks);
    renderXkeenNetworkFiles();
  } catch (error) {
    state.components.pollTimer = window.setTimeout(pollComponentJob, 2000);
  }
}

async function checkRouterConfig(options = {}) {
  const checkedText = getCurrentConfigurationText();
  if (!checkedText || !state.routerApiAvailable) return null;
  if (state.kernelCheckBusy) return false;
  setConfigCheckBusy(true);

  try {
    const data = await apiJson('/api/config/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: checkedText }),
    });
    if (getCurrentConfigurationText() !== checkedText) return false;
    state.configurationError = null;
    state.lastConfigCheckText = checkedText;
    state.lastConfigCheckOk = Boolean(data.available);
    if (state.lastConfigCheckOk) persistSuccessfulConfigCheck(checkedText);
    if (!options.silent) {
      showMessage(data.available ? 'Проверка Mihomo пройдена.' : `Проверка недоступна: ${data.message || 'mihomo не найден'}`);
    }
    return true;
  } catch (error) {
    if (getCurrentConfigurationText() !== checkedText) return false;
    state.configurationError = getConfigurationCheckError(error, checkedText);
    state.lastConfigCheckText = checkedText;
    state.lastConfigCheckOk = false;
    clearPersistedConfigCheck(checkedText);
    showMessage(`Проверка Mihomo не прошла: ${error?.message || error}`, { severity: 'error' });
    return false;
  } finally {
    setConfigCheckBusy(false);
    render();
  }
}

function getConfigFingerprint(text) {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `${text.length}:${first >>> 0}:${second >>> 0}`;
}

function getPersistedConfigCheck() {
  try {
    return window.localStorage?.getItem(CONFIG_CHECK_STORAGE_KEY) || '';
  } catch (error) {
    return '';
  }
}

function persistSuccessfulConfigCheck(text) {
  try {
    window.localStorage?.setItem(CONFIG_CHECK_STORAGE_KEY, getConfigFingerprint(text));
  } catch (error) {
    // Проверка работает и без доступного localStorage.
  }
}

function clearPersistedConfigCheck(text) {
  try {
    if (getPersistedConfigCheck() === getConfigFingerprint(text)) {
      window.localStorage?.removeItem(CONFIG_CHECK_STORAGE_KEY);
    }
  } catch (error) {
    // Проверка работает и без доступного localStorage.
  }
}

function restorePersistedConfigCheck() {
  const isPersisted = Boolean(
    state.lastConfigCheckOk && state.lastConfigCheckText === state.outputText
      || state.routerApiAvailable
        && state.outputText
        && getPersistedConfigCheck() === getConfigFingerprint(state.outputText),
  );
  state.lastConfigCheckText = isPersisted ? state.outputText : '';
  state.lastConfigCheckOk = isPersisted;
}

function setConfigCheckBusy(isBusy) {
  state.kernelCheckBusy = isBusy;
  renderReviewPrimaryActionButton();
  renderRouterControls();
}

async function loadProviderStatuses(options = {}) {
  if (state.providerStatusLoading) return;
  if (!state.routerApiAvailable || typeof fetch !== 'function') return;
  state.providerStatusLoading = true;
  render();

  try {
    const data = await apiJson('/api/providers/status');
    state.providerStatuses = {};
    (data.providers || []).forEach((provider) => {
      if (provider?.name) state.providerStatuses[provider.name] = provider;
    });
    return true;
  } catch (error) {
    state.providerStatuses = {};
    if (!options.silent) showMessage(`Не удалось получить статусы подписок: ${error?.message || error}`);
    return false;
  } finally {
    state.providerStatusLoading = false;
    render();
  }
}

async function loadResourceMonitor(options = {}) {
  if (state.resourceMonitor.loading) return;
  if (!state.routerApiAvailable || typeof fetch !== 'function') return;
  state.resourceMonitor.loading = true;
  renderResourceMonitor();
  try {
    const data = await apiJson('/api/resource-monitor');
    state.resourceMonitor.loaded = true;
    state.resourceMonitor.config = data.config || null;
    state.resourceMonitor.runtime = data.runtime || null;
    state.resourceMonitor.readiness = data.readiness || null;
    state.resourceMonitor.smartSupport = data.smartSupport || null;
    state.resourceMonitor.events = Array.isArray(data.events) ? data.events : [];
    state.resourceMonitor.checking = Boolean(data.job?.running);
    return true;
  } catch (error) {
    if (!options.silent) {
      showMessage(`Не удалось получить состояние мониторинга: ${error?.message || error}`, { severity: 'error' });
    }
    return false;
  } finally {
    state.resourceMonitor.loading = false;
    renderResourceMonitor();
  }
}

function startResourceMonitorPolling() {
  if (typeof window.setInterval !== 'function') return;
  if (state.resourceMonitor.pollTimer) window.clearInterval(state.resourceMonitor.pollTimer);
  state.resourceMonitor.pollTimer = window.setInterval(() => {
    if (!document.hidden && state.routerApiAvailable) pollRouterStatus('resources', RESOURCE_MONITOR_REFRESH_MS, () => loadResourceMonitor({ silent: true }));
  }, RESOURCE_MONITOR_REFRESH_MS);
}

function getResourceMonitorHistoryTimestamp(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric > 1e12 ? numeric : numeric * 1000;
  }
  const parsed = Date.parse(String(value || ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeResourceMonitorHistoryState(value) {
  if (['available', 'recovered', 'latency_recovered', 'switch'].includes(value)) return 'available';
  if (['warning', 'checking', 'failure', 'high_latency', 'latency_no_better'].includes(value)) return 'warning';
  if (['error', 'needs_sync', 'unavailable', 'switch_failed', 'config_drift'].includes(value)) return 'error';
  return 'idle';
}

function buildResourceMonitorTimeline(events, runtime, service, nowMs = Date.now(), hours = RESOURCE_MONITOR_HISTORY_HOURS) {
  const hourMs = 60 * 60 * 1000;
  const totalHours = Math.max(1, Number(hours) || RESOURCE_MONITOR_HISTORY_HOURS);
  const windowEnd = Number(nowMs);
  const windowStart = windowEnd - totalHours * hourMs;
  const transitions = (Array.isArray(events) ? events : [])
    .filter((event) => event?.service === service)
    .map((event) => ({
      at: getResourceMonitorHistoryTimestamp(event.timestamp ?? event.at),
      state: normalizeResourceMonitorHistoryState(event.type),
      hasSwitch: event.type === 'switch',
      event,
    }))
    .filter((event) => Number.isFinite(event.at) && event.at <= windowEnd && event.state !== 'idle');
  const runtimeAt = getResourceMonitorHistoryTimestamp(runtime?.checkedAt);
  if (Number.isFinite(runtimeAt) && runtimeAt <= windowEnd) {
    transitions.push({
      at: runtimeAt,
      state: normalizeResourceMonitorHistoryState(runtime?.state),
      hasSwitch: false,
      event: {
        timestamp: runtime.checkedAt,
        type: 'runtime',
        message: runtime.message || '',
        node: runtime.currentNode || '',
        delay: runtime.delay,
      },
    });
  }
  transitions.sort((left, right) => left.at - right.at);

  let currentState = 'idle';
  let currentContext = null;
  let transitionIndex = 0;
  while (transitionIndex < transitions.length && transitions[transitionIndex].at < windowStart) {
    currentState = transitions[transitionIndex].state;
    currentContext = transitions[transitionIndex].event;
    transitionIndex += 1;
  }

  const priority = { idle: 0, available: 1, warning: 2, error: 3 };
  const result = [];
  for (let index = 0; index < totalHours; index += 1) {
    const start = windowStart + index * hourMs;
    const end = start + hourMs;
    const inheritedState = currentState;
    const states = [];
    const intervalEvents = [];
    let hasSwitch = false;
    while (transitionIndex < transitions.length && transitions[transitionIndex].at < end) {
      currentState = transitions[transitionIndex].state;
      currentContext = transitions[transitionIndex].event;
      states.push(currentState);
      hasSwitch ||= transitions[transitionIndex].hasSwitch;
      intervalEvents.push(transitions[transitionIndex].event);
      transitionIndex += 1;
    }
    const stateValue = (states.length > 0 ? states : [inheritedState]).reduce(
      (selected, candidate) => priority[candidate] > priority[selected] ? candidate : selected,
      'idle',
    );
    result.push({
      start,
      end,
      state: stateValue,
      hasSwitch,
      events: intervalEvents,
      context: currentContext,
    });
  }
  return result;
}

function getResourceMonitorHistoryStateLabel(value) {
  return {
    available: 'Доступен',
    warning: 'Требует внимания',
    error: 'Недоступен',
    idle: 'Нет данных',
  }[value] || 'Нет данных';
}

function getResourceMonitorHistoryTooltipContent(definition, item) {
  const start = new Date(item.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const end = new Date(item.end).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const events = (Array.isArray(item.events) ? item.events : []).filter(Boolean);
  const recordedEvents = events.filter((event) => event.type !== 'runtime');
  const latest = events.at(-1) || null;
  const switchEvent = [...recordedEvents].reverse().find((event) => event.type === 'switch') || null;
  const node = switchEvent?.previousNode && switchEvent?.node
    ? `${switchEvent.previousNode} → ${switchEvent.node}`
    : latest?.node || '';
  const delay = Number(latest?.delay);
  const previousDelay = Number(switchEvent?.previousDelay);
  const threshold = Number(switchEvent?.threshold ?? latest?.threshold);
  const eventLines = recordedEvents.slice(-3).map((event) => {
    const timestamp = getResourceMonitorHistoryTimestamp(event.timestamp ?? event.at);
    const time = Number.isFinite(timestamp)
      ? new Date(timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      : '';
    return `${time ? `${time} · ` : ''}${event.message || getResourceMonitorHistoryStateLabel(normalizeResourceMonitorHistoryState(event.type))}`;
  });
  if (recordedEvents.length > 3) {
    eventLines.unshift(`Ещё событий: ${recordedEvents.length - 3}`);
  }
  if (eventLines.length === 0) {
    eventLines.push(
      item.state === 'idle'
        ? 'За этот час мониторинг не сохранил данных.'
        : latest?.message || 'Новых событий в этом интервале нет.',
    );
  }

  return {
    title: `${definition.title} · ${start}–${end}`,
    state: item.state,
    stateLabel: getResourceMonitorHistoryStateLabel(item.state),
    node,
    delay: Number.isFinite(previousDelay) && Number.isFinite(delay)
      ? `до смены ${previousDelay} мс${Number.isFinite(threshold) ? ` · лимит ${threshold} мс` : ''} · после ${delay} мс`
      : Number.isFinite(delay)
        ? `${delay} мс${Number.isFinite(threshold) ? ` · лимит ${threshold} мс` : ''}`
        : '',
    reason: switchEvent?.reason || latest?.detail || '',
    eventLines,
  };
}

function hideResourceMonitorHistoryTooltip() {
  if (!els.resourceMonitorHistoryTooltip) return;
  resourceMonitorHistoryTooltipTarget?.classList.remove('is-selected');
  resourceMonitorHistoryTooltipTarget = null;
  resourceMonitorHistoryTooltipPinned = false;
  els.resourceMonitorHistoryTooltip.hidden = true;
}

function showResourceMonitorHistoryTooltip(target, content, options = {}) {
  if (!els.resourceMonitorHistoryTooltip || !target) return;
  resourceMonitorHistoryTooltipTarget?.classList.remove('is-selected');
  resourceMonitorHistoryTooltipTarget = target;
  resourceMonitorHistoryTooltipPinned = Boolean(options.pinned);
  target.classList.toggle('is-selected', resourceMonitorHistoryTooltipPinned);

  const tooltip = els.resourceMonitorHistoryTooltip;
  const header = document.createElement('div');
  const title = document.createElement('strong');
  const stateLabel = document.createElement('span');
  const metrics = document.createElement('dl');
  const events = document.createElement('div');
  header.className = 'resource-monitor-history-tooltip-head';
  title.textContent = content.title;
  stateLabel.className = `resource-monitor-history-tooltip-state is-${content.state}`;
  stateLabel.textContent = content.stateLabel;
  header.append(title, stateLabel);
  metrics.className = 'resource-monitor-history-tooltip-metrics';
  [
    ['Нода', content.node],
    ['Задержка', content.delay],
    ['Причина', content.reason],
  ].filter(([, value]) => value).forEach(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    metrics.append(row);
  });
  events.className = 'resource-monitor-history-tooltip-events';
  content.eventLines.forEach((line) => {
    const event = document.createElement('span');
    event.textContent = line;
    events.append(event);
  });
  tooltip.textContent = '';
  tooltip.append(header);
  if (metrics.children.length > 0) tooltip.append(metrics);
  tooltip.append(events);
  tooltip.hidden = false;

  const targetRect = target.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  const viewportPadding = 10;
  const left = Math.min(
    Math.max(viewportPadding, targetRect.left + targetRect.width / 2 - tooltipRect.width / 2),
    window.innerWidth - tooltipRect.width - viewportPadding,
  );
  const fitsBelow = targetRect.bottom + 8 + tooltipRect.height <= window.innerHeight - viewportPadding;
  const top = fitsBelow
    ? targetRect.bottom + 8
    : Math.max(viewportPadding, targetRect.top - tooltipRect.height - 8);
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

function handleResourceMonitorHistoryOutsideClick(event) {
  if (!resourceMonitorHistoryTooltipPinned) return;
  if (event.target?.closest?.('.resource-monitor-history-segment')) return;
  hideResourceMonitorHistoryTooltip();
}

function renderResourceMonitorHistory(enabledEntries, runtime) {
  if (!els.resourceMonitorHistory || !els.resourceMonitorHistoryRows || !els.resourceMonitorHistorySummary) return;
  hideResourceMonitorHistoryTooltip();
  const visible = state.resourceMonitor.loaded && enabledEntries.length > 0;
  els.resourceMonitorHistory.hidden = !visible;
  els.resourceMonitorHistoryRows.textContent = '';
  if (!visible) return;

  const intervalCounts = { available: 0, warning: 0, error: 0, idle: 0 };
  enabledEntries.forEach(([key, definition]) => {
    const row = document.createElement('article');
    const title = document.createElement('strong');
    const track = document.createElement('div');
    const timeline = buildResourceMonitorTimeline(
      state.resourceMonitor.events,
      runtime[key] || {},
      key,
    );
    row.className = 'resource-monitor-history-row';
    row.setAttribute('role', 'listitem');
    title.textContent = definition.title;
    track.className = 'resource-monitor-history-track';
    track.setAttribute('role', 'list');
    track.setAttribute('aria-label', `История проверок ${definition.title}`);

    timeline.forEach((item) => {
      const segment = document.createElement('button');
      const content = getResourceMonitorHistoryTooltipContent(definition, item);
      const accessibleLabel = [
        content.title,
        content.stateLabel,
        content.node ? `Нода: ${content.node}` : '',
        content.delay ? `Задержка: ${content.delay}` : '',
        content.reason ? `Причина: ${content.reason}` : '',
        ...content.eventLines,
      ].filter(Boolean).join('. ');
      intervalCounts[item.state] += 1;
      segment.className = `resource-monitor-history-segment is-${item.state}${item.hasSwitch ? ' has-switch' : ''}`;
      segment.type = 'button';
      segment.setAttribute('role', 'listitem');
      segment.setAttribute('aria-label', accessibleLabel);
      segment.addEventListener('mouseenter', () => {
        if (!resourceMonitorHistoryTooltipPinned) showResourceMonitorHistoryTooltip(segment, content);
      });
      segment.addEventListener('mouseleave', () => {
        if (!resourceMonitorHistoryTooltipPinned) hideResourceMonitorHistoryTooltip();
      });
      segment.addEventListener('focus', () => showResourceMonitorHistoryTooltip(segment, content));
      segment.addEventListener('blur', () => {
        if (!resourceMonitorHistoryTooltipPinned) hideResourceMonitorHistoryTooltip();
      });
      segment.addEventListener('click', () => {
        const shouldClose = resourceMonitorHistoryTooltipPinned
          && resourceMonitorHistoryTooltipTarget === segment;
        if (shouldClose) {
          hideResourceMonitorHistoryTooltip();
        } else {
          showResourceMonitorHistoryTooltip(segment, content, { pinned: true });
        }
      });
      segment.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') hideResourceMonitorHistoryTooltip();
      });
      track.append(segment);
    });
    row.append(title, track);
    els.resourceMonitorHistoryRows.append(row);
  });

  const enabledKeys = new Set(enabledEntries.map(([key]) => key));
  const windowStart = Date.now() - RESOURCE_MONITOR_HISTORY_HOURS * 60 * 60 * 1000;
  const switchCount = state.resourceMonitor.events.filter((event) => (
    event?.type === 'switch'
    && enabledKeys.has(event.service)
    && Number(getResourceMonitorHistoryTimestamp(event.timestamp ?? event.at)) >= windowStart
  )).length;
  const knownIntervals = intervalCounts.available + intervalCounts.warning + intervalCounts.error;
  const totalIntervals = knownIntervals + intervalCounts.idle;
  els.resourceMonitorHistorySummary.textContent = knownIntervals
    ? `Данные: ${knownIntervals} из ${totalIntervals} интервалов · внимание: ${intervalCounts.warning} · недоступно: ${intervalCounts.error} · смен нод: ${switchCount}`
    : 'За последние сутки данных пока нет.';
}

function isRecentResourceMonitorSwitch(item, nowSeconds = Date.now() / 1000) {
  const switchedAt = Number(item?.lastSwitch?.at || 0);
  const age = Number(nowSeconds) - switchedAt;
  return switchedAt > 0 && age >= 0 && age < RESOURCE_MONITOR_SWITCH_NOTE_TTL_SECONDS;
}

function formatResourceMonitorSwitchAge(value, nowSeconds = Date.now() / 1000) {
  const ageSeconds = Math.max(0, Number(nowSeconds) - Number(value || 0));
  if (ageSeconds < 60) return 'только что';
  const minutes = Math.floor(ageSeconds / 60);
  if (minutes < 60) return `${minutes} мин назад`;
  return `${Math.floor(minutes / 60)} ч назад`;
}

function renderResourceMonitor() {
  if (!els.resourceMonitorPanel) return;
  const visible = state.routerMode && state.routerApiAvailable;
  els.resourceMonitorPanel.hidden = !visible;
  if (!visible) return;

  const lines = splitLines(state.routerSavedText || state.originalText);
  const section = findTopSection(lines, 'proxy-groups');
  const config = getResourceMonitorConfigSettings(undefined, section ? parseGroups(lines, section) : []);
  els.resourceMonitorSettingsButton.disabled = Boolean(state.resourceMonitor.saving);
  const runtime = state.resourceMonitor.runtime?.services || {};
  const enabledEntries = config.enabled ? getEnabledResourceMonitorEntries(config.services) : [];
  const enabledKeys = new Set(enabledEntries.map(([key]) => key));
  const mihuiEntries = enabledEntries.filter(([key]) => getResourceMonitorMode(config.services[key]) === 'mihui');
  const smartCount = enabledEntries.length - mihuiEntries.length;
  const serviceStates = mihuiEntries.map(([key]) => runtime[key] || {});
  const availableCount = serviceStates.filter((item) => item.state === 'available').length;
  const recentSwitches = serviceStates.filter((item) => {
    const switchedAt = Number(item.lastSwitch?.at || 0);
    return switchedAt > 0 && Date.now() / 1000 - switchedAt < 24 * 60 * 60;
  }).length;
  const summaryParts = mihuiEntries.length ? [`${availableCount} ${availableCount === 1 ? 'доступен' : 'доступны'}`] : [];
  if (smartCount) summaryParts.push(`${smartCount} под управлением Prizrak`);
  if (recentSwitches > 0) summaryParts.push(`${recentSwitches} ${recentSwitches === 1 ? 'нода недавно переключена' : 'ноды недавно переключены'}`);
  els.resourceMonitorSummary.textContent = state.resourceMonitor.loading && !state.resourceMonitor.loaded
    ? 'Получаем состояние проверок…'
    : summaryParts.join(' · ') || 'Все ресурсы выключены';
  renderResourceMonitorHistory(mihuiEntries, runtime);

  els.resourceMonitorRows.textContent = '';
  enabledEntries.forEach(([key, definition]) => {
    const smart = getResourceMonitorMode(config.services[key]) === 'prizrak';
    const item = runtime[key] || {};
    const row = document.createElement('tr');
    const resourceCell = document.createElement('td');
    const resource = document.createElement('div');
    const icon = document.createElement('span');
    const iconSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const iconUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    const resourceName = document.createElement('strong');
    resource.className = 'resource-monitor-resource';
    icon.className = 'resource-monitor-resource-icon';
    iconSvg.setAttribute('aria-hidden', 'true');
    iconUse.setAttribute('href', `#icon-${definition.icon}`);
    iconSvg.append(iconUse);
    icon.append(iconSvg);
    resourceName.textContent = definition.title;
    resource.append(icon, resourceName);
    resourceCell.append(resource);

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    const normalizedState = smart ? state.resourceMonitor.readiness?.services?.[key]?.ready ? 'idle' : 'needs_sync' : item.state || 'idle';
    status.className = `resource-monitor-status is-${normalizedState}`;
    status.textContent = smart
      ? normalizedState === 'idle' ? 'Управляет Prizrak' : 'Smart в конфиге; ядро не подтвердило готовность'
      : getResourceMonitorStateLabel(normalizedState);
    statusCell.append(status);

    const nodeCell = document.createElement('td');
    const node = document.createElement('div');
    const nodeName = document.createElement('strong');
    node.className = 'resource-monitor-node';
    nodeName.textContent = smart ? 'Выбор по направлению' : item.currentNode || '—';
    node.append(nodeName);
    const hasRecentSwitch = !smart && isRecentResourceMonitorSwitch(item);
    if (hasRecentSwitch) {
      const note = document.createElement('span');
      const fullNote = `Нода переключена в ${formatResourceMonitorTime(item.lastSwitch.at)}${item.lastSwitch.reason ? ` · ${item.lastSwitch.reason}` : ''}`;
      note.textContent = `Сменена ${formatResourceMonitorSwitchAge(item.lastSwitch.at)}`;
      note.title = fullNote;
      note.setAttribute('aria-label', fullNote);
      node.append(note);
    }
    nodeCell.append(node);

    const checkedCell = document.createElement('td');
    checkedCell.textContent = !smart && item.checkedAt ? formatResourceMonitorTime(item.checkedAt) : '—';
    const delayCell = document.createElement('td');
    delayCell.className = 'resource-monitor-delay';
    delayCell.textContent = !smart && item.delay != null && Number.isFinite(Number(item.delay)) ? `${Number(item.delay)} мс` : '—';
    const actionCell = document.createElement('td');
    const checkButton = document.createElement('button');
    checkButton.className = 'button ghost compact';
    if (hasRecentSwitch) checkButton.classList.add('is-visible');
    checkButton.type = 'button';
    checkButton.textContent = 'Проверить';
    checkButton.disabled = state.resourceMonitor.checking || Boolean(state.resourceMonitor.pendingSettings);
    checkButton.hidden = smart;
    checkButton.addEventListener('click', () => checkResourceMonitor(key));
    actionCell.append(checkButton);
    const switchButton = document.createElement('button');
    switchButton.className = 'button ghost compact is-visible';
    switchButton.type = 'button';
    switchButton.textContent = 'Сменить ноду';
    switchButton.title = `Исключить текущую ноду на ${Math.ceil(config.quarantineSeconds / 60)} мин и выбрать следующую по рейтингу`;
    switchButton.setAttribute('aria-label', `Сменить ноду для ${definition.title}`);
    switchButton.disabled = state.resourceMonitor.checking || Boolean(state.resourceMonitor.pendingSettings) || !item.currentNode;
    switchButton.hidden = smart;
    switchButton.addEventListener('click', () => checkResourceMonitor(key, true));
    actionCell.className = 'resource-monitor-actions';
    actionCell.append(switchButton);
    row.append(resourceCell, statusCell, nodeCell, checkedCell, delayCell, actionCell);
    els.resourceMonitorRows.append(row);
  });

  const journalEvents = state.resourceMonitor.events.slice().reverse();
  const events = journalEvents.filter((event) => enabledKeys.has(event.service));
  els.resourceMonitorEventsCount.textContent = String(events.length);
  renderResourceMonitorEventList(els.resourceMonitorEventsList, events.slice(0, 3));
  renderResourceMonitorEventList(els.resourceMonitorJournalList, journalEvents);

  const readiness = state.resourceMonitor.readiness;
  const needsConfig = readiness && !readiness.ready;
  els.resourceMonitorNotice.hidden = !needsConfig && !state.resourceMonitor.pendingSettings;
  els.resourceMonitorNotice.textContent = state.resourceMonitor.pendingSettings
    ? 'Есть подготовленные изменения. До сохранения конфига действуют прежние режимы ресурсов.'
    : needsConfig
    ? 'Группы мониторинга ещё не подготовлены. Откройте настройки, чтобы добавить их в конфиг через обычную проверку и сохранение.'
    : '';
}

function getResourceMonitorStateLabel(value) {
  return {
    available: 'Доступен',
    warning: 'Повторная проверка',
    error: 'Недоступен',
    needs_sync: 'Нужен конфиг',
    checking: 'Проверка',
    idle: 'Нет данных',
  }[value] || 'Нет данных';
}

function formatResourceMonitorTime(value) {
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return '—';
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return date.toLocaleString('ru-RU', sameDay
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function renderResourceMonitorEventList(container, events) {
  if (!container) return;
  container.textContent = '';
  if (!events.length) {
    const empty = document.createElement('span');
    empty.className = 'muted';
    empty.textContent = 'Событий пока нет';
    container.append(empty);
    return;
  }
  events.forEach((event) => {
    const item = document.createElement('article');
    const dot = document.createElement('span');
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    const meta = document.createElement('span');
    const tone = ['failure', 'high_latency', 'latency_no_better', 'unavailable', 'switch_failed', 'config_drift'].includes(event.type)
      ? ['failure', 'high_latency', 'latency_no_better'].includes(event.type) ? 'warning' : 'error'
      : 'success';
    item.className = 'resource-monitor-event';
    dot.className = `resource-monitor-event-dot is-${tone}`;
    copy.className = 'resource-monitor-event-copy';
    title.textContent = event.message || 'Событие мониторинга';
    meta.textContent = `${RESOURCE_MONITOR_DEFINITIONS[event.service]?.title || event.service || 'Мониторинг'} · ${formatResourceMonitorTime(event.timestamp)}`;
    copy.append(title, meta);
    item.append(dot, copy);
    container.append(item);
  });
}

function defaultResourceMonitorClientSettings() {
  return {
    enabled: false,
    intervalSeconds: 300,
    failureThreshold: 2,
    latencyThresholdMs: 400,
    proactiveSwitchEnabled: true,
    proactiveLatencyThresholdMs: 250,
    minimumLatencyImprovementMs: 100,
    quarantineSeconds: 1800,
    maxAlternatives: 3,
    timeoutMs: 8000,
    services: Object.fromEntries(
      Object.entries(RESOURCE_MONITOR_DEFINITIONS).map(([key, item]) => [
        key,
        { enabled: true, group: item.group, sources: [] },
      ]),
    ),
  };
}

function getResourceMonitorMode(service) {
  if (service?.enabled === false || service?.mode === 'off') return 'off';
  return service?.mode === 'prizrak' ? 'prizrak' : 'mihui';
}

function getResourceMonitorConfigSettings(settings = state.resourceMonitor.config || defaultResourceMonitorClientSettings(), groups = state.groups) {
  const services = Object.fromEntries(Object.entries(RESOURCE_MONITOR_DEFINITIONS).map(([key, definition]) => {
    const saved = settings.services?.[key] || { group: definition.group, sources: [] };
    const group = groups.find((item) => !item.deleted && item.name === definition.group);
    const savedMode = settings.enabled ? getResourceMonitorMode(saved) : 'off';
    const mode = String(group?.type || '').toLowerCase() === 'smart'
      ? 'prizrak' : savedMode === 'prizrak' ? 'off' : savedMode;
    return [key, { ...saved, group: definition.group, mode, enabled: mode !== 'off',
      sources: mode === 'prizrak' && group && !group.managedMonitoring ? [] : saved.sources || [] }];
  }));
  return { ...settings, enabled: Object.values(services).some((item) => item.enabled), services };
}

function getResourceMonitorConfiguredSourceText(group) {
  const names = [...new Set([...(group.use || []), ...(group.proxies || [])])];
  if (group.includeAll) names.push('Все ноды и подписки');
  else {
    if (group.includeAllProxies) names.push('Все ноды');
    if (group.includeAllProviders) names.push('Все подписки');
  }
  return names.join(', ') || 'Источники не заданы';
}

function resourceMonitorUsesConfiguredSources(group) {
  return Boolean(group && (!group.managedMonitoring || group.monitorDirectSources));
}

function resourceMonitorCanChangeGroup(group) {
  return Boolean(group && (group.managedMonitoring || String(group.type).toLowerCase() === 'smart'));
}

function resourceMonitorCanRemoveRule(rule, service, group) {
  return isManagedResourceMonitorRule(rule, service)
    || (resourceMonitorCanChangeGroup(group) && resourceMonitorUsesConfiguredSources(group)
      && (RESOURCE_MONITOR_RULES[service] || []).some((parts) => resourceMonitorRuleMatches(rule, parts)));
}

function resourceMonitorRedundantCheckKeys(group, mode) {
  return mode === 'prizrak' ? [] : group?.resourceCheckKeys || [];
}

function getEnabledResourceMonitorEntries(services = null) {
  const currentServices = services
    || state.resourceMonitor.config?.services
    || defaultResourceMonitorClientSettings().services;
  return Object.entries(RESOURCE_MONITOR_DEFINITIONS)
    .filter(([key]) => getResourceMonitorMode(currentServices[key]) !== 'off');
}

function openResourceMonitorDialog(options = {}) {
  renderResourceMonitorDialog();
  els.resourceMonitorDialog.showModal();
  if (options.journal) {
    window.setTimeout(() => els.resourceMonitorJournal.scrollIntoView({ block: 'start' }), 0);
  }
}

function closeResourceMonitorDialog() {
  els.resourceMonitorDialog.close();
}

function syncResourceMonitorProactiveControls() {
  const enabled = els.resourceMonitorProactiveEnabled.checked;
  const criticalThreshold = Number(els.resourceMonitorLatencyThreshold.value);
  const thresholdOptions = [...els.resourceMonitorProactiveThreshold.options];
  thresholdOptions.forEach((option) => {
    option.disabled = Number(option.value) >= criticalThreshold;
  });
  if (Number(els.resourceMonitorProactiveThreshold.value) >= criticalThreshold) {
    const fallback = thresholdOptions.filter((option) => !option.disabled).at(-1);
    els.resourceMonitorProactiveThreshold.value = fallback?.value || '';
  }
  els.resourceMonitorProactiveThreshold.disabled = !enabled;
  els.resourceMonitorMinimumImprovement.disabled = !enabled;
  els.resourceMonitorProactiveState.textContent = enabled ? 'Включена' : 'Выключена';
}

function renderResourceMonitorDialog() {
  const settings = state.resourceMonitor.pendingSettings || getResourceMonitorConfigSettings();
  els.resourceMonitorInterval.value = String(settings.intervalSeconds || 300);
  els.resourceMonitorFailures.value = String(settings.failureThreshold || 2);
  els.resourceMonitorLatencyThreshold.value = String(settings.latencyThresholdMs || 400);
  els.resourceMonitorProactiveEnabled.checked = settings.proactiveSwitchEnabled !== false;
  els.resourceMonitorProactiveThreshold.value = String(settings.proactiveLatencyThresholdMs || 250);
  els.resourceMonitorMinimumImprovement.value = String(settings.minimumLatencyImprovementMs || 100);
  els.resourceMonitorQuarantine.value = String(settings.quarantineSeconds || 1800);
  syncResourceMonitorProactiveControls();
  els.resourceMonitorSources.textContent = '';
  const sources = getResourceMonitorSourceGroups();
  const preferred = sources.find((group) => group.name === 'FASTEST') || sources[0];

  Object.entries(RESOURCE_MONITOR_DEFINITIONS).forEach(([key, definition]) => {
    const target = state.groups.find((group) => group.name === definition.group);
    const mode = settings.enabled ? getResourceMonitorMode(settings.services?.[key]) : 'off';
    const enabled = mode !== 'off';
    const field = document.createElement('article');
    const head = document.createElement('div');
    const title = document.createElement('strong');
    const checkbox = document.createElement('select');
    const sourceField = document.createElement('div');
    const sourceTitle = document.createElement('span');
    const sourcePicker = document.createElement('details');
    const sourceSummary = document.createElement('summary');
    const sourceSummaryText = document.createElement('span');
    const sourceIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const sourceIconUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    const sourceMenu = document.createElement('div');
    const hint = document.createElement('small');
    field.className = 'resource-monitor-source';
    field.classList.toggle('is-disabled', !enabled);
    head.className = 'resource-monitor-source-head';
    title.textContent = definition.title;
    checkbox.className = 'resource-monitor-mode';
    [['off', 'Выключено'], ['mihui', 'MihUI'], ['prizrak', 'Prizrak · LightGBM']].forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value === 'prizrak' && String(target?.type).toLowerCase() === 'smart' && !target.useLightGBM ? 'Prizrak · Smart' : label;
      option.disabled = value === 'prizrak' && !state.resourceMonitor.smartSupport?.supported && mode !== 'prizrak';
      checkbox.append(option);
    });
    checkbox.value = mode;
    checkbox.disabled = Boolean(state.resourceMonitor.saving);
    checkbox.dataset.resourceMonitorEnabled = key;
    checkbox.setAttribute('aria-label', `Режим ${definition.title}`);
    checkbox.title = state.resourceMonitor.smartSupport?.message || '';
    head.append(title, checkbox);
    sourceField.className = 'resource-monitor-source-select';
    sourceTitle.textContent = resourceMonitorUsesConfiguredSources(target) ? 'Источники из конфига' : mode === 'prizrak' ? 'Источники нод' : 'Приоритетные группы-источники';
    sourceTitle.dataset.resourceMonitorSourceTitle = key;
    const configuredSources = getResourceMonitorGroupSourceNames(target);
    const pendingSources = normalizeResourceMonitorSourceNames(state.resourceMonitor.pendingSettings?.sources?.[key]);
    const savedSources = normalizeResourceMonitorSourceNames(state.resourceMonitor.config?.services?.[key]?.sources);
    const locked = resourceMonitorUsesConfiguredSources(target) || sources.length === 0 || Boolean(state.resourceMonitor.saving);
    const selectedSources = resourceMonitorUsesConfiguredSources(target)
      ? []
      : configuredSources.length > 0
        ? configuredSources
        : pendingSources.length > 0
          ? pendingSources
          : savedSources.length > 0
          ? savedSources
          : preferred
            ? [preferred.name]
            : [];
    sourcePicker.className = 'resource-monitor-source-picker';
    sourcePicker.classList.toggle('is-disabled', !enabled || locked);
    sourcePicker.dataset.resourceMonitorLocked = String(locked);
    sourcePicker.dataset.mode = mode;
    if (resourceMonitorUsesConfiguredSources(target)) sourcePicker.dataset.configuredSources = getResourceMonitorConfiguredSourceText(target);
    sourceSummary.setAttribute('aria-label', `Выбрать группы-источники ${definition.title}`);
    sourceSummary.setAttribute('aria-disabled', String(!enabled || locked));
    sourceSummary.tabIndex = !enabled || locked ? -1 : 0;
    sourceSummaryText.dataset.resourceMonitorSourceSummary = key;
    sourceIcon.classList.add('resource-monitor-source-chevron');
    sourceIcon.setAttribute('aria-hidden', 'true');
    sourceIconUse.setAttribute('href', '#icon-chevron-down');
    sourceIcon.append(sourceIconUse);
    sourceSummary.append(sourceSummaryText, sourceIcon);
    sourceMenu.className = 'resource-monitor-source-menu';
    sourceMenu.setAttribute('role', 'group');
    sourceMenu.setAttribute('aria-label', `Группы-источники ${definition.title}`);
    sources.forEach((group) => {
      const option = document.createElement('label');
      const input = document.createElement('input');
      const name = document.createElement('span');
      option.className = 'resource-monitor-source-option';
      input.type = 'checkbox';
      input.value = group.name;
      input.checked = selectedSources.includes(group.name);
      input.disabled = !enabled || locked;
      input.dataset.resourceMonitorSource = key;
      name.textContent = group.name;
      option.append(input, name);
      sourceMenu.append(option);
    });
    sourcePicker.append(sourceSummary, sourceMenu);
    sourcePicker.addEventListener('toggle', () => {
      if (!sourcePicker.open) return;
      els.resourceMonitorSources.querySelectorAll('.resource-monitor-source-picker[open]').forEach((other) => {
        if (other !== sourcePicker) other.open = false;
      });
    });
    sourceSummary.addEventListener('click', (event) => {
      if (sourcePicker.classList.contains('is-disabled')) event.preventDefault();
    });
    updateResourceMonitorSourcePickerSummary(sourcePicker);
    hint.textContent = getResourceMonitorSourceHint(definition, target, mode);
    sourceField.append(sourceTitle, sourcePicker);
    field.append(head, sourceField, hint);
    els.resourceMonitorSources.append(field);
  });

  updateResourceMonitorDialogActions();
  renderResourceMonitorEventList(
    els.resourceMonitorJournalList,
    state.resourceMonitor.events.slice().reverse(),
  );
}

function getResourceMonitorSourceHint(definition, target, mode) {
  if (resourceMonitorCanChangeGroup(target) && resourceMonitorUsesConfiguredSources(target)) {
    if (mode === 'off') return `Группа ${definition.group} и её штатные правила будут удалены после сохранения конфига`;
    if (mode === 'mihui') return `Нынешние источники нод сохраняются. После сохранения ресурсом управляет MihUI.`;
    if (String(target.type).toLowerCase() !== 'smart') return `Нынешние источники сохраняются. После сохранения группа ${definition.group} станет Smart с LightGBM.`;
  }
  if (target && !target.managedMonitoring && String(target.type).toLowerCase() === 'smart') {
    return `Smart настроен в конфиге${target.useLightGBM ? ', LightGBM включён' : ', LightGBM выключен'}. Проверки MihUI отключены. Режим можно изменить здесь.`;
  }
  if (mode === 'off') {
    return target?.managedMonitoring
      ? `Группа ${definition.group} и её правила будут удалены из конфига`
      : target ? `Управление выключено; пользовательская группа ${definition.group} сохраняется` : 'Отдельная группа не создаётся; трафик идёт по общим правилам';
  }
  if (mode === 'prizrak') return `Smart-группа ${definition.group}: общий набор нод, выбор выполняет Prizrak. Проверки MihUI отключены.`;
  return target && !target.managedMonitoring
    ? `Будет использована существующая группа ${definition.group}`
    : `В конфиге появится select-группа ${definition.group}`;
}

function updateResourceMonitorSourcePickerSummary(sourcePicker) {
  const summary = sourcePicker?.querySelector('[data-resource-monitor-source-summary]');
  if (!summary) return;
  const selected = [...sourcePicker.querySelectorAll('[data-resource-monitor-source]:checked')]
    .map((input) => input.value);
  const text = sourcePicker.dataset.configuredSources || (selected.length > 0
    ? selected.join(sourcePicker.dataset.mode === 'prizrak' ? ', ' : ' → ')
    : sourcePicker.dataset.resourceMonitorLocked === 'true'
      ? 'Выбор недоступен'
      : 'Выберите группы');
  summary.textContent = text;
  summary.title = text;
}

function handleResourceMonitorDialogChange(event) {
  const checkbox = event.target.closest?.('[data-resource-monitor-enabled]');
  if (checkbox) {
    const key = checkbox.dataset.resourceMonitorEnabled;
    const mode = checkbox.value;
    const enabled = mode !== 'off';
    const definition = RESOURCE_MONITOR_DEFINITIONS[key];
    const target = state.groups.find((group) => group.name === definition.group);
    const field = checkbox.closest('.resource-monitor-source');
    const sourceInputs = field?.querySelectorAll('[data-resource-monitor-source]') || [];
    const sourcePicker = field?.querySelector('.resource-monitor-source-picker');
    const sourceSummary = sourcePicker?.querySelector('summary');
    const locked = sourcePicker?.dataset.resourceMonitorLocked === 'true';
    const hint = field?.querySelector('small');
    field?.classList.toggle('is-disabled', !enabled);
    sourceInputs.forEach((input) => {
      input.disabled = !enabled || locked;
    });
    sourcePicker?.classList.toggle('is-disabled', !enabled || locked);
    if (sourcePicker) {
      sourcePicker.dataset.mode = mode;
      if (!enabled) sourcePicker.open = false;
      updateResourceMonitorSourcePickerSummary(sourcePicker);
    }
    if (sourceSummary) {
      const disabled = !enabled || locked;
      sourceSummary.setAttribute('aria-disabled', String(disabled));
      sourceSummary.tabIndex = disabled ? -1 : 0;
    }
    if (hint) hint.textContent = getResourceMonitorSourceHint(definition, target, mode);
    const sourceTitle = field?.querySelector('[data-resource-monitor-source-title]');
    if (sourceTitle) sourceTitle.textContent = resourceMonitorUsesConfiguredSources(target) ? 'Источники из конфига' : mode === 'prizrak' ? 'Источники нод' : 'Приоритетные группы-источники';
  }
  const sourceCheckbox = event.target.closest?.('[data-resource-monitor-source]');
  if (sourceCheckbox) {
    updateResourceMonitorSourcePickerSummary(sourceCheckbox.closest('.resource-monitor-source-picker'));
  }
  updateResourceMonitorDialogActions();
}

function collectResourceMonitorDialogServices() {
  return Object.fromEntries(
    Object.entries(RESOURCE_MONITOR_DEFINITIONS).map(([key, item]) => {
      const checkbox = els.resourceMonitorSources.querySelector(`[data-resource-monitor-enabled="${key}"]`);
      const mode = checkbox?.value || 'off';
      return [key, { mode, enabled: mode !== 'off', group: item.group }];
    }),
  );
}

function collectResourceMonitorDialogSources() {
  const sources = Object.fromEntries(
    Object.keys(RESOURCE_MONITOR_DEFINITIONS).map((key) => [key, []]),
  );
  els.resourceMonitorSources.querySelectorAll('[data-resource-monitor-source]:checked').forEach((input) => {
    sources[input.dataset.resourceMonitorSource].push(input.value);
  });
  return sources;
}

function updateResourceMonitorDialogActions() {
  const services = collectResourceMonitorDialogServices();
  const sources = collectResourceMonitorDialogSources();
  const issue = getResourceMonitorDialogIssue(sources, services);
  const needsConfig = resourceMonitorNeedsConfigChanges(sources, services);
  const removingAll = !Object.values(services).some((service) => service.enabled);
  const hasMihui = Object.values(services).some((service) => getResourceMonitorMode(service) === 'mihui');
  const { settings } = collectResourceMonitorDialogSettings();
  const saved = getResourceMonitorConfigSettings();
  const changedSettings = ['intervalSeconds', 'failureThreshold', 'latencyThresholdMs', 'proactiveSwitchEnabled',
    'proactiveLatencyThresholdMs', 'minimumLatencyImprovementMs', 'quarantineSeconds'].some((key) => settings[key] !== saved[key])
    || Object.keys(services).some((key) => getResourceMonitorMode(services[key]) !== (saved.enabled ? getResourceMonitorMode(saved.services[key]) : 'off')
      || (services[key].enabled && !resourceMonitorSourceNamesEqual(sources[key], saved.services[key]?.sources)));
  const policy = document.querySelector('#resourceMonitorPolicy');
  if (policy) policy.hidden = !hasMihui;
  els.resourceMonitorDialogNotice.hidden = !issue;
  els.resourceMonitorDialogNotice.textContent = issue;
  els.resourceMonitorSaveButton.disabled = Boolean(issue) || Boolean(state.resourceMonitor.saving);
  els.resourceMonitorSaveButton.textContent = needsConfig
    ? removingAll ? 'Убрать из конфига' : 'Подготовить конфиг'
    : 'Сохранить настройки';
  els.resourceMonitorCheckAllButton.disabled = state.resourceMonitor.checking
    || Boolean(state.resourceMonitor.saving)
    || !hasMihui
    || changedSettings
    || Boolean(state.resourceMonitor.pendingSettings)
    || needsConfig;
  els.resourceMonitorCheckAllButton.hidden = !hasMihui;
}

function getResourceMonitorSourceGroups() {
  const targetNames = new Set(Object.values(RESOURCE_MONITOR_DEFINITIONS).map((item) => item.group));
  return state.groups.filter((group) => {
    if (targetNames.has(group.name)) return false;
    return group.use.length > 0
      || group.proxies.some((name) => !isBuiltinProxyName(name))
      || group.includeAll
      || group.includeAllProxies
      || group.includeAllProviders;
  });
}

function isBuiltinProxyName(name) {
  return ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE', 'GLOBAL'].includes(String(name || '').toUpperCase());
}

function normalizeResourceMonitorSourceNames(value) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(values.map((item) => String(item || '').trim()).filter(Boolean))];
}

function getResourceMonitorGroupSourceNames(group) {
  const stored = normalizeResourceMonitorSourceNames(group?.monitorSourceGroups);
  return stored.length > 0
    ? stored
    : normalizeResourceMonitorSourceNames(group?.monitorSourceGroup);
}

function resourceMonitorSourceNamesEqual(left, right) {
  return normalizeResourceMonitorSourceNames(left).join('\n')
    === normalizeResourceMonitorSourceNames(right).join('\n');
}

function formatResourceMonitorGroupMarker(group) {
  if (!group.managedMonitoring) return '';
  if (group.monitorDirectSources) return ` # webmihomo-monitor: group ${group.monitorService || ''} direct`;
  const sources = getResourceMonitorGroupSourceNames(group);
  const sourceMarker = sources.length <= 1
    ? `source=${sources[0] || ''}`
    : `sources=${sources.map((name) => encodeURIComponent(name)).join(',')}`;
  return ` # webmihomo-monitor: group ${group.monitorService || ''} ${sourceMarker}`;
}

function parseResourceMonitorGroupMarker(value) {
  const direct = String(value || '').match(/#\s*webmihomo-monitor:\s*group\s+([a-z0-9_-]+)\s+direct\s*$/i);
  if (direct) return { service: direct[1], sources: [], directSources: true };
  const marker = String(value || '').match(
    /#\s*webmihomo-monitor:\s*group\s+([a-z0-9_-]+)\s+(source|sources)=(.+?)\s*$/i,
  );
  if (!marker) return null;
  const sources = marker[2].toLowerCase() === 'sources'
    ? marker[3].split(',').map((name) => {
      try {
        return decodeURIComponent(name);
      } catch (error) {
        return name;
      }
    })
    : [marker[3]];
  return {
    service: marker[1],
    sources: normalizeResourceMonitorSourceNames(sources),
  };
}

function resourceMonitorNeedsConfigChanges(sources = null, services = null) {
  const currentServices = services || state.resourceMonitor.config?.services || defaultResourceMonitorClientSettings().services;
  const enabledEntries = getEnabledResourceMonitorEntries(services);
  const enabledKeys = new Set(enabledEntries.map(([key]) => key));
  const groupsNeedChanges = Object.entries(RESOURCE_MONITOR_DEFINITIONS).some(([key, definition]) => {
    const group = state.groups.find((item) => item.name === definition.group);
    if (!enabledKeys.has(key)) return resourceMonitorCanChangeGroup(group);
    const mode = getResourceMonitorMode(currentServices[key]);
    if (resourceMonitorRedundantCheckKeys(group, mode).length > 0) return true;
    if (mode === 'prizrak' && (group?.testUrl !== definition.testUrl || group?.expectedStatus !== definition.expectedStatus)) return true;
    const types = mode === 'prizrak' ? ['smart'] : ['select', 'selector'];
    if (!group || !types.includes(String(group.type || '').toLowerCase())) return true;
    if (mode === 'prizrak' && group.managedMonitoring && !group.useLightGBM) return true;
    if (
      group.proxies.length === 0
      && group.use.length === 0
      && !group.includeAll
      && !group.includeAllProxies
      && !group.includeAllProviders
    ) return true;
    return Boolean(
      sources
      && group.managedMonitoring
      && !group.monitorDirectSources
      && !resourceMonitorSourceNamesEqual(getResourceMonitorGroupSourceNames(group), sources[key]),
    );
  });
  if (groupsNeedChanges) return true;
  if (
    state.groups.some((group) => group.managedMonitoring && group.type !== 'smart' && enabledKeys.has(group.monitorService))
    && !isResourceMonitorSelectionPersistenceEnabled(state.outputText || state.originalText)
  ) return true;
  const lines = splitLines(state.outputText || state.originalText);
  if (syncSmartModelSettings(lines).join('\n') !== lines.join('\n')) return true;
  if (resourceMonitorRulesNeedChanges(enabledKeys)) return true;
  return resourceMonitorRuleProvidersNeedChanges(
    enabledKeys,
    state.outputText || state.originalText,
  );
}

function isResourceMonitorSelectionPersistenceEnabled(text) {
  const lines = splitLines(text);
  const profile = findTopSection(lines, 'profile');
  if (!profile) return false;
  const entry = parseTopLevelKeyValueLine(lines[profile.start]);
  const inlineMap = parseInlineMap(entry?.value);
  if (inlineMap?.has('store-selected')) {
    return cleanScalar(inlineMap.get('store-selected')).toLowerCase() === 'true';
  }
  return lines
    .slice(profile.start + 1, profile.end)
    .some((line) => {
      const item = parseKeyValueLine(line, 2);
      return item?.key === 'store-selected' && cleanScalar(item.value).toLowerCase() === 'true';
    });
}

function createResourceMonitorProfileReplacement(lines, groupsSection) {
  if (!state.groups.some((group) => group.requiresSelectionPersistence)) return null;
  const profile = findTopSection(lines, 'profile');
  if (!profile) {
    return {
      start: groupsSection.start,
      end: groupsSection.start,
      lines: ['profile:', '  store-selected: true', ''],
    };
  }

  const header = parseTopLevelKeyValueLine(lines[profile.start]);
  const inlineMap = parseInlineMap(header?.value);
  if (inlineMap) {
    inlineMap.set('store-selected', 'true');
    const comment = splitYamlHighlightComment(lines[profile.start]).comment;
    return {
      start: profile.start,
      end: profile.start + 1,
      lines: [
        `profile: {${[...inlineMap.entries()].map(([key, value]) => `${formatKey(key)}: ${value}`).join(', ')}}${comment ? ` ${comment.trim()}` : ''}`,
      ],
    };
  }

  const block = lines.slice(profile.start, profile.end);
  const selectedIndex = block.findIndex((line, index) => (
    index > 0 && parseKeyValueLine(line, 2)?.key === 'store-selected'
  ));
  if (selectedIndex === -1) {
    block.splice(1, 0, '  store-selected: true');
  } else {
    const comment = splitYamlHighlightComment(block[selectedIndex]).comment;
    block[selectedIndex] = `  store-selected: true${comment ? ` ${comment.trim()}` : ''}`;
  }
  return { start: profile.start, end: profile.end, lines: block };
}

function hasResourceMonitorRule(parts) {
  return getActiveRules().some((rule) => resourceMonitorRuleMatches(rule, parts));
}

function resourceMonitorRuleMatches(rule, parts) {
  const [type, value, target, ...options] = parts;
  return (
    normalizeRuleType(rule.type) === normalizeRuleType(type)
    && String(rule.value || '') === value
    && String(rule.target || '') === target
    && (rule.options || []).join('|') === options.join('|')
  );
}

function isManagedResourceMonitorRule(rule, service) {
  const marker = String(rule?.comment || '').match(
    /#\s*webmihomo-monitor:\s*([a-z0-9_-]+)/i,
  );
  return marker?.[1]?.toLowerCase() === String(service || '').toLowerCase();
}

function hasManagedResourceMonitorRule(parts, service) {
  return getActiveRules().some((rule) => (
    isManagedResourceMonitorRule(rule, service)
    && resourceMonitorRuleMatches(rule, parts)
  ));
}

function resourceMonitorRulesNeedChanges(enabledKeys) {
  return Object.entries(RESOURCE_MONITOR_RULES).some(([service, rules]) => {
    const managedRules = getActiveRules().filter((rule) => isManagedResourceMonitorRule(rule, service));
    if (!enabledKeys.has(service)) return managedRules.length > 0;
    if (rules.some((parts) => !hasResourceMonitorRule(parts))) return true;
    return managedRules.some((rule) => !rules.some((parts) => resourceMonitorRuleMatches(rule, parts)));
  });
}

function getResourceMonitorRuleProviderMarkerService(line) {
  const marker = String(line || '').match(
    /#\s*webmihomo-monitor:\s*provider\s+([a-z0-9_-]+)\s*$/i,
  );
  return marker?.[1]?.toLowerCase() || '';
}

function getResourceMonitorRuleProviderKey(line) {
  return parseKeyValueLine(line, 2)?.key || '';
}

function getResourceMonitorRuleProviders(enabledKeys) {
  return [...enabledKeys].flatMap((service) => (
    (RESOURCE_MONITOR_RULE_PROVIDERS[service] || []).map((provider) => ({
      ...provider,
      service,
    }))
  ));
}

function formatResourceMonitorRuleProvider(provider) {
  return `  ${provider.name}: { type: http, format: mrs, behavior: domain, interval: 86400, url: ${JSON.stringify(provider.url)} } # webmihomo-monitor: provider ${provider.service}`;
}

function resourceMonitorRuleProvidersNeedChanges(enabledKeys, text) {
  const desired = getResourceMonitorRuleProviders(enabledKeys);
  const lines = splitLines(text);
  const section = findTopSection(lines, 'rule-providers');
  if (!section) return desired.length > 0;

  const providerLines = lines.slice(section.start + 1, section.end);
  const providerKeys = new Set(providerLines.map(getResourceMonitorRuleProviderKey).filter(Boolean));
  if (desired.some((provider) => !providerKeys.has(provider.name))) return true;

  const desiredByName = new Map(desired.map((provider) => [provider.name, provider]));
  return providerLines.some((line) => {
    const service = getResourceMonitorRuleProviderMarkerService(line);
    if (!service) return false;
    const provider = desiredByName.get(getResourceMonitorRuleProviderKey(line));
    return !provider || provider.service !== service || !line.includes(provider.url);
  });
}

function syncResourceMonitorRuleProviders(lines) {
  const enabledKeys = new Set(
    getActiveRules()
      .map((rule) => Object.keys(RESOURCE_MONITOR_RULES).find((service) => (
        isManagedResourceMonitorRule(rule, service)
      )))
      .filter(Boolean),
  );
  const desired = getResourceMonitorRuleProviders(enabledKeys);
  const desiredByName = new Map(desired.map((provider) => [provider.name, provider]));
  const nextLines = lines.slice();
  const section = findTopSection(nextLines, 'rule-providers');

  if (!section) {
    if (desired.length === 0) return nextLines;
    const rulesSection = findTopSection(nextLines, 'rules');
    const insertAt = rulesSection?.start ?? nextLines.length;
    const prefix = insertAt > 0 && nextLines[insertAt - 1].trim() ? [''] : [];
    nextLines.splice(
      insertAt,
      0,
      ...prefix,
      'rule-providers: # webmihomo-monitor: providers',
      ...desired.map(formatResourceMonitorRuleProvider),
      '',
    );
    return nextLines;
  }

  const header = parseTopLevelKeyValueLine(nextLines[section.start]);
  const headerValue = String(header?.value || '').trim();
  if (headerValue && headerValue !== '{}' && headerValue !== '[]') {
    throw new Error('Раздел rule-providers задан в одну строку и не может быть безопасно дополнен.');
  }
  if (headerValue) {
    const comment = splitYamlHighlightComment(nextLines[section.start]).comment;
    nextLines[section.start] = `rule-providers:${comment ? ` ${comment.trim()}` : ''}`;
  }

  const body = [];
  const presentKeys = new Set();
  nextLines.slice(section.start + 1, section.end).forEach((line) => {
    const service = getResourceMonitorRuleProviderMarkerService(line);
    const key = getResourceMonitorRuleProviderKey(line);
    if (!service) {
      if (key) presentKeys.add(key);
      body.push(line);
      return;
    }
    const provider = desiredByName.get(key);
    if (!provider || provider.service !== service) return;
    presentKeys.add(key);
    body.push(formatResourceMonitorRuleProvider(provider));
  });

  const missing = desired
    .filter((provider) => !presentKeys.has(provider.name))
    .map(formatResourceMonitorRuleProvider);
  let insertAt = body.length;
  while (insertAt > 0 && !body[insertAt - 1].trim()) insertAt -= 1;
  body.splice(insertAt, 0, ...missing);

  const managedHeader = /#\s*webmihomo-monitor:\s*providers\s*$/i.test(nextLines[section.start]);
  const hasProviderEntries = body.some((line) => Boolean(getResourceMonitorRuleProviderKey(line)));
  if (managedHeader && !hasProviderEntries) {
    nextLines.splice(section.start, section.end - section.start);
    return nextLines;
  }

  nextLines.splice(section.start + 1, section.end - section.start - 1, ...body);
  return nextLines;
}

function combineResourceMonitorSourceGroups(sourceNames, sourceGroups, knownGroupNames) {
  const selected = normalizeResourceMonitorSourceNames(sourceNames).map((name) => {
    const source = sourceGroups.get(name);
    if (!source) throw new Error(`Группа-источник ${name} больше не существует.`);
    return source;
  });
  if (selected.length === 0) throw new Error('Не выбрана группа-источник.');

  const expanded = [];
  const visited = new Set();
  const visit = (source) => {
    if (!source || visited.has(source.name)) return;
    visited.add(source.name);
    expanded.push(source);
    source.proxies.forEach((name) => {
      if (knownGroupNames.has(name)) visit(sourceGroups.get(name));
    });
  };
  selected.forEach(visit);

  const sharedValue = (key) => (
    expanded.every((source) => String(source[key] || '') === String(expanded[0][key] || ''))
      ? expanded[0][key] || ''
      : ''
  );
  return {
    names: selected.map((source) => source.name),
    proxies: [...new Set(expanded.flatMap((source) => (
      source.proxies.filter((name) => !isBuiltinProxyName(name) && !knownGroupNames.has(name))
    )))],
    use: [...new Set(expanded.flatMap((source) => source.use))],
    includeAll: expanded.some((source) => source.includeAll),
    includeAllProxies: expanded.some((source) => source.includeAllProxies),
    includeAllProviders: expanded.some((source) => source.includeAllProviders),
    filter: sharedValue('filter'),
    excludeFilter: sharedValue('excludeFilter'),
    excludeType: sharedValue('excludeType'),
  };
}

function prepareResourceMonitorConfig(sources, services = null) {
  const currentServices = services || state.resourceMonitor.config?.services || defaultResourceMonitorClientSettings().services;
  const issue = getResourceMonitorDialogIssue(sources, currentServices);
  if (issue) throw new Error(issue);
  const enabledEntries = getEnabledResourceMonitorEntries(services);
  const enabledKeys = new Set(enabledEntries.map(([key]) => key));
  Object.entries(RESOURCE_MONITOR_DEFINITIONS).forEach(([key, definition]) => {
    if (enabledKeys.has(key)) return;
    const managedGroup = state.groups.find((group) => group.name === definition.group && resourceMonitorCanChangeGroup(group));
    getActiveRules()
      .filter((rule) => resourceMonitorCanRemoveRule(rule, key, managedGroup))
      .forEach((rule) => {
        rule.deleted = true;
      });
    if (!managedGroup) return;
    state.groups.splice(state.groups.indexOf(managedGroup), 1);
  });

  enabledEntries.forEach(([key]) => {
    const currentRules = RESOURCE_MONITOR_RULES[key] || [];
    getActiveRules()
      .filter((rule) => (
        isManagedResourceMonitorRule(rule, key)
        && !currentRules.some((parts) => resourceMonitorRuleMatches(rule, parts))
      ))
      .forEach((rule) => {
        rule.deleted = true;
      });
  });

  const sourceGroups = new Map(getResourceMonitorSourceGroups().map((group) => [group.name, group]));
  const knownGroupNames = new Set(state.groups.map((group) => group.name));
  enabledEntries.forEach(([key, definition]) => {
    const existing = state.groups.find((group) => group.name === definition.group);
    const mode = getResourceMonitorMode(currentServices[key]);
    const resourceCheck = {
      testUrl: mode === 'prizrak' ? definition.testUrl : '',
      expectedStatus: mode === 'prizrak' ? definition.expectedStatus : '',
    };
    const types = mode === 'prizrak' ? ['smart'] : ['select', 'selector'];
    if (existing && !resourceMonitorCanChangeGroup(existing) && !types.includes(String(existing.type || '').toLowerCase())) {
      throw new Error(`Группа ${definition.group} уже существует и имеет другой тип.`);
    }
    if (existing) {
      const removeKeys = resourceMonitorRedundantCheckKeys(existing, mode);
      existing.removeResourceCheckKeys = mode === 'prizrak' ? [] : [...new Set([...(existing.removeResourceCheckKeys || []), ...removeKeys])];
      existing.resourceCheckKeys = (existing.resourceCheckKeys || []).filter((key) => !removeKeys.includes(key));
      Object.assign(existing, resourceCheck);
    }
    if (existing && !existing.managedMonitoring) {
      if (String(existing.type).toLowerCase() !== 'smart' || mode === 'prizrak') return;
      Object.assign(existing, { managedMonitoring: true, monitorDirectSources: true, monitorService: key });
    }
    if (existing?.monitorDirectSources) {
      Object.assign(existing, { type: mode === 'prizrak' ? 'smart' : 'select', useLightGBM: mode === 'prizrak',
        requiresSelectionPersistence: mode !== 'prizrak' });
      return;
    }

    const combined = combineResourceMonitorSourceGroups(sources[key], sourceGroups, knownGroupNames);
    const cloned = {
      type: mode === 'prizrak' ? 'smart' : 'select',
      useLightGBM: mode === 'prizrak',
      ...resourceCheck,
      proxies: combined.proxies,
      use: combined.use,
      includeAll: combined.includeAll,
      includeAllProxies: combined.includeAllProxies,
      includeAllProviders: combined.includeAllProviders,
      filter: combined.filter,
      excludeFilter: combined.excludeFilter,
      excludeType: combined.excludeType,
      managedMonitoring: true,
      monitorService: key,
      monitorSourceGroup: combined.names[0],
      monitorSourceGroups: combined.names,
      requiresSelectionPersistence: mode !== 'prizrak',
    };

    if (existing) {
      Object.assign(existing, cloned);
    } else {
      state.groups.push({
        name: definition.group,
        originalName: definition.group,
        ...cloned,
        start: -1,
        end: -1,
        proxiesStart: -1,
        proxiesEnd: -1,
        useStart: -1,
        useEnd: -1,
        isNew: true,
        deleted: false,
      });
    }
  });

  const resourceRuleAnchor = getActiveRules().find((rule) => (
    normalizeRuleType(rule.type) === 'MATCH'
    || (normalizeRuleType(rule.type) === 'GEOIP'
      && String(rule.value || '').trim().toUpperCase() === 'RU'
      && String(rule.target || '').trim().toUpperCase() === 'DIRECT')
  ));
  Object.entries(RESOURCE_MONITOR_RULES).forEach(([service, rules]) => {
    if (!enabledKeys.has(service)) return;
    rules.forEach((parts) => {
      if (hasResourceMonitorRule(parts)) return;
      const [type, value, target, ...options] = parts;
      state.rules.push({
        id: createRuleId(),
        originalIndex: -1,
        type,
        value,
        target,
        options,
        rawParts: [],
        rawLine: '',
        comment: `# webmihomo-monitor: ${service}`,
        indent: '  ',
        start: -1,
        insertBeforeRuleId: resourceRuleAnchor?.id || '',
        isNew: true,
        deleted: false,
      });
    });
  });

  generateOutput();
  render();
}

function getResourceMonitorDialogIssue(
  sources = null,
  services = null,
) {
  const currentServices = services || state.resourceMonitor.config?.services || defaultResourceMonitorClientSettings().services;
  const enabledEntries = getEnabledResourceMonitorEntries(services);
  const enabledDefinitions = enabledEntries.map(([, definition]) => definition);
  const smartEntry = enabledEntries.find(([key, definition]) => getResourceMonitorMode(currentServices[key]) === 'prizrak'
    && !state.groups.some((group) => group.name === definition.group && String(group.type).toLowerCase() === 'smart'));
  if (smartEntry && !state.resourceMonitor.smartSupport?.supported) return 'Поддержка Smart установленным ядром не подтверждена. Установите Prizrak и обновите состояние ресурсов.';
  const referenced = Object.entries(RESOURCE_MONITOR_DEFINITIONS).find(([key, definition]) => {
    if (getResourceMonitorMode(currentServices[key]) !== 'off') return false;
    const group = state.groups.find((item) => item.name === definition.group && resourceMonitorCanChangeGroup(item));
    return group && (getActiveRules().some((rule) => rule.target === definition.group && !resourceMonitorCanRemoveRule(rule, key, group))
      || state.groups.some((item) => item !== group && !item.deleted && item.proxies.includes(group.name)));
  });
  if (referenced) return `На группу ${referenced[1].group} ссылаются пользовательские правила или группы. Уберите ссылки перед выключением ресурса.`;
  const conflict = enabledEntries.find(([key, definition]) => {
    const group = state.groups.find((item) => item.name === definition.group);
    const types = getResourceMonitorMode(currentServices[key]) === 'prizrak' ? ['smart'] : ['select', 'selector'];
    return group && !resourceMonitorCanChangeGroup(group) && !types.includes(String(group.type || '').toLowerCase());
  });
  if (conflict) return `Группа ${conflict[1].group} уже существует, но имеет другой тип. MihUI не будет перезаписывать её автоматически.`;
  const empty = enabledDefinitions.find((definition) => {
    const group = state.groups.find((item) => item.name === definition.group);
    return group
      && !group.managedMonitoring
      && group.proxies.length === 0
      && group.use.length === 0
      && !group.includeAll
      && !group.includeAllProxies
      && !group.includeAllProviders;
  });
  if (empty) return `Группа ${empty.group} существует, но не содержит нод или подписок. MihUI не будет перезаписывать её автоматически.`;
  const needsSource = enabledDefinitions.some((definition) => {
    const group = state.groups.find((item) => item.name === definition.group);
    return !group || (group.managedMonitoring && !group.monitorDirectSources);
  });
  const sourceGroups = getResourceMonitorSourceGroups();
  if (needsSource && sourceGroups.length === 0) return 'Не найдена группа-источник с нодами или подписками.';
  const sourceNames = new Set(sourceGroups.map((group) => group.name));
  const missingSource = enabledEntries.find(([key, definition]) => {
    const group = state.groups.find((item) => item.name === definition.group);
    return (!group || (group.managedMonitoring && !group.monitorDirectSources))
      && normalizeResourceMonitorSourceNames(sources?.[key]).length === 0;
  });
  if (missingSource) return `Выберите хотя бы одну группу-источник для ${missingSource[1].title}.`;
  const unknownSource = enabledEntries.find(([key, definition]) => {
    const group = state.groups.find((item) => item.name === definition.group);
    return (!group || (group.managedMonitoring && !group.monitorDirectSources))
      && normalizeResourceMonitorSourceNames(sources?.[key]).some((name) => !sourceNames.has(name));
  });
  if (unknownSource) return `Одна из групп-источников для ${unknownSource[1].title} больше не существует.`;
  return '';
}

function collectResourceMonitorDialogSettings() {
  const services = collectResourceMonitorDialogServices();
  const enabled = Object.values(services).some((service) => service.enabled);
  const settings = {
    ...(state.resourceMonitor.config || defaultResourceMonitorClientSettings()),
    enabled,
    intervalSeconds: Number(els.resourceMonitorInterval.value),
    failureThreshold: Number(els.resourceMonitorFailures.value),
    latencyThresholdMs: Number(els.resourceMonitorLatencyThreshold.value),
    proactiveSwitchEnabled: els.resourceMonitorProactiveEnabled.checked,
    proactiveLatencyThresholdMs: Number(els.resourceMonitorProactiveThreshold.value),
    minimumLatencyImprovementMs: Number(els.resourceMonitorMinimumImprovement.value),
    quarantineSeconds: Number(els.resourceMonitorQuarantine.value),
    maxAlternatives: 3,
    timeoutMs: 8000,
    services,
  };
  const sources = collectResourceMonitorDialogSources();
  Object.entries(services).forEach(([key, item]) => {
    item.sources = normalizeResourceMonitorSourceNames(sources[key]);
  });
  return { settings, sources };
}

async function saveResourceMonitorDialog() {
  if (state.resourceMonitor.saving) return;
  const { settings, sources } = collectResourceMonitorDialogSettings();
  const disabling = settings.enabled === false;
  if (state.resourceMonitor.pendingSettings || resourceMonitorNeedsConfigChanges(sources, settings.services)) {
    try {
      prepareResourceMonitorConfig(sources, settings.services);
    } catch (error) {
      els.resourceMonitorDialogNotice.hidden = false;
      els.resourceMonitorDialogNotice.textContent = error?.message || String(error);
      return;
    }
    state.resourceMonitor.pendingSettings = { ...settings, sources };
    closeResourceMonitorDialog();
    setActiveSection('review');
    showMessage(disabling
      ? 'Группы и правила мониторинга удалены из черновика. Проверьте изменения и сохраните конфиг — после подтверждения Mihomo мониторинг выключится.'
      : 'Режимы ресурсов подготовлены в черновике. Проверьте изменения и сохраните конфиг — до сохранения действуют прежние режимы.', {
      severity: 'warning',
    });
    return;
  }

  const inputs = [...els.resourceMonitorDialog.querySelectorAll('input, select')].map((input) => [input, input.disabled]);
  let saveError = '';
  try {
    state.resourceMonitor.saving = true;
    inputs.forEach(([input]) => { input.disabled = true; });
    updateResourceMonitorDialogActions();
    renderResourceMonitor();
    await postResourceMonitorSettings(settings);
    state.resourceMonitor.pendingSettings = null;
    closeResourceMonitorDialog();
    showMessage('Настройки ресурсов сохранены.', { severity: 'success' });
  } catch (error) {
    saveError = error?.message || String(error);
  } finally {
    state.resourceMonitor.saving = false;
    inputs.forEach(([input, disabled]) => { input.disabled = disabled; });
    renderResourceMonitor();
    if (els.resourceMonitorDialog.open) {
      updateResourceMonitorDialogActions();
      if (saveError) {
        els.resourceMonitorDialogNotice.hidden = false;
        els.resourceMonitorDialogNotice.textContent = saveError;
      }
    }
  }
}

async function postResourceMonitorSettings(settings) {
  const data = await apiJson('/api/resource-monitor/settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Mihui-Action': 'resource-monitor',
    },
    body: JSON.stringify(settings),
  });
  state.resourceMonitor.loaded = true;
  state.resourceMonitor.config = data.config || settings;
  state.resourceMonitor.runtime = data.runtime || state.resourceMonitor.runtime;
  state.resourceMonitor.readiness = data.readiness || state.resourceMonitor.readiness;
  state.resourceMonitor.smartSupport = data.smartSupport || state.resourceMonitor.smartSupport;
  state.resourceMonitor.events = Array.isArray(data.events) ? data.events : state.resourceMonitor.events;
  renderResourceMonitor();
}

async function applyPendingResourceMonitorSettings() {
  const pending = state.resourceMonitor.pendingSettings;
  if (!pending) return;
  const settings = { ...pending };
  delete settings.sources;
  await postResourceMonitorSettings(settings);
  state.resourceMonitor.pendingSettings = null;
}

async function checkResourceMonitor(service, forceSwitch = false) {
  if (state.resourceMonitor.checking) return;
  state.resourceMonitor.checking = true;
  renderResourceMonitor();
  try {
    await apiJson(forceSwitch ? '/api/resource-monitor/switch' : '/api/resource-monitor/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'resource-monitor',
      },
      body: JSON.stringify(service ? { service } : {}),
    });
    await pollResourceMonitorCheck();
  } catch (error) {
    showMessage(`${forceSwitch ? 'Смена ноды' : 'Проверка'} не запущена: ${error?.message || error}`, { severity: 'error' });
    state.resourceMonitor.checking = false;
    renderResourceMonitor();
  }
}

async function pollResourceMonitorCheck(attempt = 0) {
  await new Promise((resolve) => window.setTimeout(resolve, 800));
  await loadResourceMonitor({ silent: true });
  if (state.resourceMonitor.checking && attempt < 40) {
    return pollResourceMonitorCheck(attempt + 1);
  }
  renderResourceMonitorDialog();
}

function defaultWhitelistMonitorClientSettings() {
  return {
    enabled: false,
    yandexRelayEnabled: false,
    actionMode: 'observe',
    intervalSeconds: 300,
    confirmationThreshold: 3,
    recoveryThreshold: 3,
    controlFailureThreshold: 2,
    timeoutMs: 5000,
    proxyGroup: 'PROXY',
    positiveEndpoints: [
      { id: 'allowed-ya', name: 'Яндекс', url: 'https://ya.ru/', enabled: true },
      { id: 'allowed-gosuslugi', name: 'Госуслуги', url: 'https://www.gosuslugi.ru/', enabled: true },
    ],
    controlEndpoints: [
      {
        id: 'control-truenetwork',
        name: 'TrueNetwork mirror',
        url: 'https://mirror.truenetwork.ru/robots.txt',
        enabled: true,
      },
      {
        id: 'control-neftm',
        name: 'Neftm mirror',
        url: 'https://mirror.neftm.ru/debian/project/trace/mirror.neftm.ru',
        enabled: true,
      },
      {
        id: 'control-selectel',
        name: 'Selectel Speedtest',
        url: 'https://speedtest.selectel.ru/robots.txt',
        enabled: true,
      },
    ],
  };
}

function cloneWhitelistMonitorSettings(settings) {
  return JSON.parse(JSON.stringify(settings || defaultWhitelistMonitorClientSettings()));
}

function getWhitelistMonitorDraft() {
  if (!state.whitelistMonitor.draft) {
    state.whitelistMonitor.draft = cloneWhitelistMonitorSettings(
      state.whitelistMonitor.config || defaultWhitelistMonitorClientSettings(),
    );
  }
  return state.whitelistMonitor.draft;
}

async function loadWhitelistMonitor(options = {}) {
  if (state.whitelistMonitor.loading) return;
  if (!state.routerApiAvailable || typeof fetch !== 'function') return;
  state.whitelistMonitor.loading = true;
  renderWhitelistMonitor();
  try {
    const data = await apiJson('/api/whitelist-monitor');
    state.whitelistMonitor.loaded = true;
    state.whitelistMonitor.config = data.config || defaultWhitelistMonitorClientSettings();
    state.whitelistMonitor.runtime = data.runtime || null;
    state.whitelistMonitor.domainList = data.domainList || null;
    state.whitelistMonitor.events = Array.isArray(data.events) ? data.events : [];
    state.whitelistMonitor.checking = Boolean(data.job?.running);
    state.whitelistMonitor.error = '';
    if (!state.whitelistMonitor.dirty) {
      state.whitelistMonitor.draft = cloneWhitelistMonitorSettings(state.whitelistMonitor.config);
    }
    return true;
  } catch (error) {
    state.whitelistMonitor.error = error?.message || String(error);
    if (!options.silent) {
      showMessage(`Не удалось получить состояние режима белых списков: ${state.whitelistMonitor.error}`, {
        severity: 'error',
      });
    }
    return false;
  } finally {
    state.whitelistMonitor.loading = false;
    renderWhitelistMonitor();
  }
}

function startWhitelistMonitorPolling() {
  if (typeof window.setInterval !== 'function') return;
  if (state.whitelistMonitor.pollTimer) window.clearInterval(state.whitelistMonitor.pollTimer);
  state.whitelistMonitor.pollTimer = window.setInterval(() => {
    const shouldRefresh = state.activeSection === 'whitelist' || state.whitelistMonitor.config?.enabled;
    if (!document.hidden && state.routerApiAvailable && shouldRefresh) {
      pollRouterStatus('whitelist', WHITELIST_MONITOR_REFRESH_MS, () => loadWhitelistMonitor({ silent: true }));
    }
  }, WHITELIST_MONITOR_REFRESH_MS);
}

function getProtectedDnsProfile() {
  return els.dnsProfileStrict?.checked ? 'strict' : 'resilient';
}

function getProtectedDnsConfirmations() {
  return {
    providerDns: Boolean(els.dnsStrictIgnoreProvider?.checked),
    transitDns: Boolean(els.dnsStrictInterceptTransit?.checked),
    wanReconnect: Boolean(els.dnsStrictWanConfirm?.checked),
  };
}

function normalizeProtectedDnsLanInterfaces(value) {
  return [...new Set((Array.isArray(value) ? value : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean))];
}

function normalizeProtectedDnsLanCandidates(capabilities = {}) {
  const candidates = Array.isArray(capabilities.lanCandidates) ? capabilities.lanCandidates : [];
  const seen = new Set();
  return candidates.reduce((result, candidate) => {
    const interfaceName = String(candidate?.interface || '').trim();
    if (!interfaceName || seen.has(interfaceName)) return result;
    seen.add(interfaceName);
    result.push({
      interface: interfaceName,
      ipv4: normalizeProtectedDnsLanInterfaces(candidate.ipv4),
      ipv6: normalizeProtectedDnsLanInterfaces(candidate.ipv6),
    });
    return result;
  }, []);
}

function getProtectedDnsLanSelectionState(capabilities = {}) {
  const candidates = normalizeProtectedDnsLanCandidates(capabilities);
  const candidateNames = new Set(candidates.map((candidate) => candidate.interface));
  const selected = normalizeProtectedDnsLanInterfaces(state.protectedDns.lanInterfaces);
  const missing = selected.filter((interfaceName) => !candidateNames.has(interfaceName));
  if (missing.length) {
    return {
      state: 'invalid',
      selected,
      missing,
      message: `Ранее выбранные интерфейсы сейчас не обнаружены: ${missing.join(', ')}. Снимите выбор или обновите состояние роутера.`,
    };
  }
  if (!candidates.length) {
    return {
      state: 'unavailable',
      selected,
      missing,
      message: 'Подходящие LAN-интерфейсы не обнаружены.',
    };
  }
  if (!selected.length) {
    return {
      state: 'required',
      selected,
      missing,
      message: candidates.length > 1
        ? 'Найдено несколько LAN-интерфейсов. Выберите нужные; MihUI не станет угадывать.'
        : 'Выберите LAN-интерфейс для DNS клиентов.',
    };
  }
  return {
    state: 'ready',
    selected,
    missing,
    message: `Выбрано: ${selected.join(', ')}. Изменение применится только после запуска тестового режима.`,
  };
}

function getProtectedDnsPayload(action = '') {
  const revision = String(state.protectedDns.data?.revision || '');
  if (action === 'switch') {
    return { action, proxyGroup: String(els.dnsProxyGroup?.value || ''), ...(revision ? { expectedRevision: revision } : {}) };
  }
  const payload = {
    profile: getProtectedDnsProfile(),
    proxyGroup: String(els.dnsProxyGroup?.value || 'PROXY'),
    whitelistDns: els.dnsWhitelistDns?.checked === true,
    confirmations: getProtectedDnsConfirmations(),
    lanInterfaces: normalizeProtectedDnsLanInterfaces(state.protectedDns.lanInterfaces),
  };
  if (action !== 'system' && els.dnsUpstreamServers) {
    payload.upstreams = getProtectedDnsUpstreamInput().servers;
  }
  if (revision) payload.expectedRevision = revision;
  if (action) payload.action = action;
  return payload;
}

function getProtectedDnsSavedUpstreams(data = state.protectedDns.data || {}) {
  return data.runtime?.upstreams || data.upstreams || ['https://1.1.1.1/dns-query', 'https://8.8.8.8/dns-query'];
}

function getProtectedDnsUpstreamInput() {
  const text = state.protectedDns.upstreamsDraft ?? getProtectedDnsSavedUpstreams().join('\n');
  const servers = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let error = '';
  if (servers.length < 1 || servers.length > 4) error = 'Укажите от одного до четырёх DNS-серверов, каждый с новой строки.';
  else if (new Set(servers).size !== servers.length) error = 'Удалите повторяющиеся DNS-серверы.';
  else {
    for (const server of servers) {
      try {
        const url = new URL(server);
        if (!['https:', 'tls:'].includes(url.protocol) || !url.hostname || url.username || url.password
          || /[\s#\\]/.test(server) || (url.protocol === 'tls:' && (url.pathname || url.search || server.includes('?')))
          || [...url.searchParams.keys()].some((key) => ['skip-cert-verify', 'insecure', 'allowinsecure', 'allow-insecure', 'proxy', 'interface', 'dialer-proxy'].includes(key.toLowerCase().replaceAll('_', '-')))) {
          throw new Error('invalid');
        }
      } catch {
        error = 'Используйте адрес DoH https://… или DoT tls://… без параметров маршрута и отключения проверки сертификата.';
        break;
      }
    }
  }
  return { servers, error };
}

function protectedDnsUpstreamsNeedTest() {
  const saved = getProtectedDnsSavedUpstreams();
  const selected = getProtectedDnsUpstreamInput().servers;
  return saved.length !== selected.length || saved.some((server, index) => server !== selected[index]);
}

function handleProtectedDnsUpstreamsInput() {
  state.protectedDns.upstreamsDraft = els.dnsUpstreamServers.value;
  handleProtectedDnsDraftChange();
}

function mergeProtectedDnsResponse(data, options = {}) {
  const previous = state.protectedDns.data || {};
  state.protectedDns.data = {
    ...previous,
    ...data,
    capabilities: data.capabilities || previous.capabilities || {},
    fallback: data.fallback || previous.fallback || {},
  };
  const events = Array.isArray(data.events) ? [...data.events] : [...state.protectedDns.events];
  if (data.event && !events.some((event) => JSON.stringify(event) === JSON.stringify(data.event))) events.push(data.event);
  state.protectedDns.events = events;
  if (options.preview) state.protectedDns.preview = data;
  if (options.syncProxyGroup) state.protectedDns.proxyGroupDraft = '';
  if (options.syncProfile && ['resilient', 'strict'].includes(data.profile)) {
    els.dnsProfileResilient.checked = data.profile === 'resilient';
    els.dnsProfileStrict.checked = data.profile === 'strict';
  }
  if (options.syncProfile && els.dnsWhitelistDns) {
    els.dnsWhitelistDns.checked = (data.whitelistDns ?? data.runtime?.whitelistDns) === true;
  }
  if (options.syncUpstreams && (Array.isArray(data.upstreams) || Array.isArray(data.runtime?.upstreams))) {
    state.protectedDns.upstreamsDraft = null;
  }
  if ((!state.protectedDns.lanSelectionInitialized || options.syncLanSelection)
      && Array.isArray(data.capabilities?.lanInterfaces)) {
    state.protectedDns.lanInterfaces = normalizeProtectedDnsLanInterfaces(data.capabilities.lanInterfaces);
    state.protectedDns.lanSelectionInitialized = true;
  }
  renderProtectedDnsProxyGroups(state.protectedDns.data);
}

async function loadProtectedDns(options = {}) {
  if (!state.routerApiAvailable || typeof fetch !== 'function') return;
  if (options.resetPreview === true) {
    state.protectedDns.preview = null;
    state.protectedDns.notice = '';
  }
  state.protectedDns.loading = true;
  state.protectedDns.error = '';
  renderProtectedDns();
  try {
    const data = await apiJson('/api/dns');
    state.protectedDns.loaded = true;
    state.protectedDns.preview = null;
    mergeProtectedDnsResponse(data, { syncProfile: options.preserveDraft !== true });
  } catch (error) {
    state.protectedDns.error = error?.message || String(error);
    if (!options.silent) {
      showMessage(`Не удалось получить состояние защищённого DNS: ${state.protectedDns.error}`, { severity: 'error' });
    }
  } finally {
    state.protectedDns.loading = false;
    renderProtectedDns();
  }
}

function handleProtectedDnsDraftChange() {
  state.protectedDns.proxyGroupDraft = els.dnsProxyGroup?.value || '';
  state.protectedDns.preview = null;
  state.protectedDns.error = '';
  state.protectedDns.notice = '';
  renderProtectedDns();
}

function handleProtectedDnsLanChange(event) {
  const control = event.target;
  if (!control?.matches?.('[data-dns-lan-interface]')) return;
  const selected = new Set(normalizeProtectedDnsLanInterfaces(state.protectedDns.lanInterfaces));
  if (control.checked) selected.add(control.value);
  else selected.delete(control.value);
  state.protectedDns.lanInterfaces = [...selected];
  state.protectedDns.lanSelectionInitialized = true;
  handleProtectedDnsDraftChange();
}

function renderProtectedDnsProxyGroups(data = {}) {
  if (!els.dnsProxyGroup) return;
  const source = data.proxyGroups || data.capabilities?.proxyGroups;
  const groups = Array.isArray(source)
    ? source.map((item) => typeof item === 'string' ? item : item?.name).filter(Boolean)
    : [];
  let preferred = String(state.protectedDns.proxyGroupDraft || data.proxyGroup || data.capabilities?.selectedProxyGroup || state.protectedDns.data?.proxyGroup || els.dnsProxyGroup.value || 'PROXY');
  const names = [...new Set(groups.length ? groups : [preferred, 'PROXY'])];
  const options = data.capabilities?.proxyGroupOptions || [];
  const compatible = (name) => options.find((item) => item.name === name)?.ok !== false;
  if (!state.protectedDns.proxyGroupDraft && !data.runtime?.managedBlockRevision && !compatible(preferred)) {
    preferred = ['DNS-SMART', 'FASTEST', 'FALLBACK', ...names].find((name) => names.includes(name) && compatible(name)) || preferred;
    state.protectedDns.proxyGroupDraft = preferred;
  }
  els.dnsProxyGroup.textContent = '';
  names.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.disabled = !compatible(name);
    option.textContent = compatible(name) ? name : `${name} — не подходит для DNS`;
    option.title = options.find((item) => item.name === name)?.message || '';
    els.dnsProxyGroup.append(option);
  });
  els.dnsProxyGroup.value = names.includes(preferred) ? preferred : names[0];
  if (state.protectedDns.proxyGroupDraft && !names.includes(state.protectedDns.proxyGroupDraft)) state.protectedDns.proxyGroupDraft = '';
}

function hasProtectedDnsConfigDraft() {
  return hasUnsavedWorkspaceChanges() || state.isEditingConfiguration || state.groupInspectorEditing
    || Boolean(state.providerEditDraft || state.providerCreateDraft || state.resourceMonitor.pendingSettings || state.whitelistMonitor.pendingSettings);
}

function getProtectedDnsGroupChangeState() {
  const data = state.protectedDns.data || {};
  const current = String(data.runtime?.proxyGroup || data.proxyGroup || '');
  const selected = String(els.dnsProxyGroup?.value || '');
  const active = state.routerMode === true && data.mode === 'active' && data.runtime?.requestedMode === 'active';
  const changed = Boolean(selected && selected !== current);
  const message = hasProtectedDnsConfigDraft() ? 'Сначала завершите редактирование и сохраните изменения конфигурации.' : '';
  return { active, changed, current, selected, message,
    disabled: !active || !changed || Boolean(message || data.fallback?.pending || state.routerBusy
      || state.protectedDns.loading || state.protectedDns.action || !state.routerApiAvailable) };
}

function adoptProtectedDnsConfigResult(data, previousRevision) {
  if (state.routerMode !== true || typeof data.text !== 'string' || !data.revision || hasProtectedDnsConfigDraft() || state.routerConfigRevision !== previousRevision) return false;
  state.originalText = data.text;
  state.routerSavedText = data.text;
  state.routerConfigRevision = data.revision;
  state.configLoadedAt = Date.now();
  state.lastConfigCheckText = data.text;
  state.lastConfigCheckOk = true;
  parseAndRender();
  return true;
}

function getProtectedDnsSmartGroupState() {
  const data = state.protectedDns.data || {};
  const smart = data.smartGroup || {};
  const sources = Array.isArray(smart.sources) ? smart.sources : [];
  let message = '';
  if (!state.routerMode || !state.routerApiAvailable) message = 'Откройте конфиг роутера, чтобы создать DNS Smart.';
  else if (smart.available !== true) message = smart.message || 'Создание доступно только с установленным Prizrak-Core.';
  else if (smart.exists) message = 'Группа DNS-SMART уже есть в конфиге. Повторное создание недоступно.';
  else if (!['system', 'active'].includes(data.mode) || data.fallback?.pending === true) message = 'Дождитесь восстановления защиты или вернитесь к системному DNS.';
  else if (hasProtectedDnsConfigDraft()) message = 'Сначала завершите редактирование и сохраните изменения конфигурации.';
  else if (!state.routerConfigRevision) message = 'Перезагрузите конфиг с роутера перед созданием группы.';
  else if (!sources.length) message = 'Нет подходящей группы-источника с прокси без прямого выхода.';
  const busy = state.routerBusy || state.protectedDns.loading || Boolean(state.protectedDns.action);
  return { sources, disabled: Boolean(message || busy), message: message || (data.mode === 'active'
    ? 'Создаст DNS-SMART с сохранением действующей DNS-группы. Во время применения возможен краткий переход на системный резерв; затем примените смену группы.'
    : 'Создаст DNS-SMART из нод и подписок выбранной группы. После создания проверьте и включите DNS обычным способом.') };
}

function renderProtectedDnsSmartGroup() {
  if (!els.dnsSmartGroupSource || !els.dnsSmartGroupCreate || !els.dnsSmartGroupStatus) return;
  const view = getProtectedDnsSmartGroupState();
  const preferred = els.dnsSmartGroupSource.value || els.dnsProxyGroup?.value;
  els.dnsSmartGroupSource.textContent = '';
  view.sources.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    els.dnsSmartGroupSource.append(option);
  });
  if (view.sources.includes(preferred)) els.dnsSmartGroupSource.value = preferred;
  els.dnsSmartGroupSource.disabled = view.disabled;
  els.dnsSmartGroupCreate.disabled = view.disabled;
  els.dnsSmartGroupCreate.textContent = state.protectedDns.action === 'smart-group' ? 'Создаём…' : 'Создать DNS Smart';
  els.dnsSmartGroupStatus.textContent = view.message;
}

async function createProtectedDnsSmartGroup() {
  const view = getProtectedDnsSmartGroupState();
  const sourceGroup = els.dnsSmartGroupSource?.value;
  if (view.disabled || !view.sources.includes(sourceGroup)) return;
  const previousRevision = state.routerConfigRevision;
  const wasActive = state.protectedDns.data?.mode === 'active';
  state.protectedDns.action = 'smart-group';
  state.protectedDns.preview = null;
  state.protectedDns.error = '';
  state.protectedDns.notice = '';
  setRouterBusy(true, 'Создание DNS Smart…');
  renderProtectedDns();
  try {
    const data = await apiJson('/api/dns/smart-group', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'dns' },
      body: JSON.stringify({ sourceGroup, expectedRevision: previousRevision }),
    });
    if (data.applied !== true || typeof data.text !== 'string') {
      const error = new Error(data.message || 'Применение DNS Smart не подтверждено. Обновите состояние роутера.');
      error.data = data;
      throw error;
    }
    const draftChanged = !adoptProtectedDnsConfigResult(data, previousRevision);
    await loadProtectedDns({ silent: true, preserveDraft: true });
    const dnsData = state.protectedDns.data || {};
    mergeProtectedDnsResponse({
      revision: data.revision,
      proxyGroups: [...new Set([...(dnsData.proxyGroups || []), data.group])],
      smartGroup: { ...dnsData.smartGroup, exists: true },
    });
    state.protectedDns.proxyGroupDraft = data.group;
    renderProtectedDnsProxyGroups(state.protectedDns.data);
    state.protectedDns.notice = draftChanged
      ? 'DNS-SMART создана на роутере. Ваш черновик сохранён; перезагрузите конфиг после завершения редактирования.'
      : state.protectedDns.data?.mode === 'active'
        ? 'DNS-SMART создана. Действующая защита сохранена; нажмите «Применить смену группы», чтобы использовать новую группу.'
        : 'DNS-SMART создана и выбрана для DNS. Проверьте настройки, запустите тест и включите защиту.';
    state.protectedDns.noticeTone = 'success';
    showMessage(state.protectedDns.notice, { severity: 'success' });
  } catch (error) {
    if (!error?.data && wasActive) {
      mergeProtectedDnsResponse({ mode: 'unknown' });
      error.message = 'Итог создания DNS-SMART и состояние защиты неизвестны. Обновите состояние роутера.';
    }
    if (error?.data?.saved || error?.data?.rolledBack) await loadProtectedDns({ silent: true, preserveDraft: true });
    if (error?.data?.restoration) {
      const outcome = { ...error.data, ...error.data.restoration };
      outcome.fallback = { ...state.protectedDns.data?.fallback, pending: outcome.runtime?.fallbackPending === true };
      adoptProtectedDnsConfigResult(outcome, previousRevision);
      mergeProtectedDnsResponse(outcome, { syncProfile: true, syncProxyGroup: true });
      state.protectedDns.preview = null;
    }
    state.protectedDns.error = error?.data?.message || error?.message || String(error);
    showMessage(state.protectedDns.error, { severity: 'error' });
  } finally {
    state.protectedDns.action = '';
    setRouterBusy(false, 'Перезагрузить с роутера');
    renderProtectedDns();
  }
}

function renderProtectedDnsLanSelector(capabilities = {}, busy = false) {
  if (!els.dnsLanInterfaces || !els.dnsLanSelectionMessage) return getProtectedDnsLanSelectionState(capabilities);
  const candidates = normalizeProtectedDnsLanCandidates(capabilities);
  const selection = getProtectedDnsLanSelectionState(capabilities);
  const selected = new Set(selection.selected);
  const focusedInterface = document.activeElement?.matches?.('[data-dns-lan-interface]')
    && els.dnsLanInterfaces.contains(document.activeElement) ? document.activeElement.value : null;
  els.dnsLanInterfaces.textContent = '';
  els.dnsLanInterfaces.className = 'dns-protection-lan-list';

  candidates.forEach((candidate) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    const addresses = document.createElement('em');
    const addressList = [...candidate.ipv4, ...candidate.ipv6];
    input.type = 'checkbox';
    input.value = candidate.interface;
    input.checked = selected.has(candidate.interface);
    input.disabled = busy;
    input.dataset.dnsLanInterface = '';
    name.textContent = candidate.interface;
    addresses.textContent = addressList.length ? addressList.join(' · ') : 'IP-адреса не обнаружены';
    copy.append(name, addresses);
    label.append(input, copy);
    els.dnsLanInterfaces.append(label);
  });

  selection.missing.forEach((interfaceName) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    const message = document.createElement('em');
    label.className = 'is-missing';
    input.type = 'checkbox';
    input.value = interfaceName;
    input.checked = true;
    input.disabled = busy;
    input.dataset.dnsLanInterface = '';
    name.textContent = interfaceName;
    message.textContent = 'Ранее выбран, но сейчас не обнаружен роутером';
    copy.append(name, message);
    label.append(input, copy);
    els.dnsLanInterfaces.append(label);
  });

  if (!candidates.length && !selection.missing.length) {
    els.dnsLanInterfaces.className = 'dns-protection-lan-list empty-state';
    els.dnsLanInterfaces.textContent = 'Подходящие интерфейсы не обнаружены.';
  }
  els.dnsLanSelectionMessage.className = `is-${selection.state}`;
  els.dnsLanSelectionMessage.textContent = selection.message;
  if (focusedInterface !== null) {
    [...els.dnsLanInterfaces.querySelectorAll('[data-dns-lan-interface]')]
      .find((input) => input.value === focusedInterface && !input.disabled)?.focus({ preventScroll: true });
  }
  return selection;
}

function getProtectedDnsConfigCheckOutput(configCheck = {}) {
  const details = configCheck.details ?? configCheck.output ?? configCheck.message ?? '';
  if (typeof details === 'string') return details;
  try {
    return JSON.stringify(details, null, 2);
  } catch (error) {
    return String(details);
  }
}

function renderProtectedDnsConfigCheck(configCheck) {
  if (!els.dnsConfigCheck || !els.dnsConfigCheckSummary || !els.dnsConfigCheckOutput) return;
  const available = configCheck?.available !== false;
  const tone = configCheck?.ok === true ? 'ok' : available ? 'error' : 'warning';
  els.dnsConfigCheck.hidden = !configCheck;
  if (!configCheck) return;
  if (configCheck.ok !== true) {
    if (els.dnsPreflightDetails) els.dnsPreflightDetails.open = true;
    els.dnsConfigCheck.open = true;
  }
  els.dnsConfigCheck.className = `dns-protection-config-check is-${tone}`;
  els.dnsConfigCheckSummary.textContent = configCheck.ok === true
    ? 'Конфигурация корректна'
    : available ? 'Проверка не пройдена' : 'Проверка недоступна';
  els.dnsConfigCheckOutput.textContent = getProtectedDnsConfigCheckOutput(configCheck);
}

function getProtectedDnsFallbackPresentation(capabilities = {}, fallback = {}) {
  const systemFallback = capabilities.systemFallback || {};
  const stateName = systemFallback.state
    || (systemFallback.ok === true ? 'ready' : systemFallback.ok === false ? 'failed' : 'not-tested');
  const base = {
    ready: { tone: 'is-ready', badge: 'Резерв проверен', state: 'Готов · автоматический' },
    failed: { tone: 'is-error', badge: 'Резерв недоступен', state: 'Системный DNS не ответил' },
    'not-tested': { tone: 'is-idle', badge: 'Резерв не проверен', state: 'Не проверен' },
  }[stateName] || { tone: 'is-idle', badge: 'Резерв не проверен', state: 'Не проверен' };
  const pending = fallback.pending === true;
  return {
    ...base,
    badge: pending ? 'Возврат к системному DNS' : base.badge,
    state: pending
      ? 'Ожидается подтверждение снятия перехвата'
      : stateName === 'ready' ? 'Готов · системный DNS отвечает по UDP'
        : stateName === 'failed' ? 'Не готов · системный DNS не ответил по UDP'
          : 'Не проверен · сначала выберите LAN-интерфейсы',
    message: systemFallback.message || '',
  };
}

function getProtectedDnsErrorMessage(error, action = 'preview') {
  const backendMessage = String(error?.data?.message || error?.message || '').trim();
  if (!error?.data && backendMessage && !/^HTTP\s+\d+$/i.test(backendMessage)) {
    return `Не удалось связаться с DNS API: ${backendMessage}`;
  }
  const configCheck = error?.data?.configCheck || error?.data?.preview?.configCheck;
  const hasConfigCheck = configCheck && configCheck.ok !== true;
  if (hasConfigCheck) {
    return action === 'preview'
      ? 'Проверка конфигурации Mihomo не пройдена. Раскройте блок «Проверка конфигурации Mihomo» для подробностей.'
      : 'Операция DNS остановлена предварительной проверкой. Подробности — в блоке «Проверка конфигурации Mihomo».';
  }
  if (backendMessage && !/^HTTP\s+\d+$/i.test(backendMessage)) return backendMessage;
  return {
    preview: 'Предварительная проверка DNS не пройдена. Проверьте выбранные LAN-интерфейсы и блок «Проверка готовности».',
    test: 'Тестовый режим DNS не запущен. Проверьте условия в блоке «Проверка готовности».',
    activate: 'Защищённый DNS не включён. Проверьте условия в блоке «Проверка готовности».',
    system: 'Не удалось подтвердить возврат к системному DNS.',
  }[action] || 'Операция DNS не выполнена.';
}

function mergeProtectedDnsErrorResponse(data) {
  if (!data || typeof data !== 'object') return;
  const preview = data.preview && typeof data.preview === 'object' ? data.preview : data;
  mergeProtectedDnsResponse({
    ...preview,
    capabilities: preview.capabilities || state.protectedDns.data?.capabilities || {},
    canTest: false,
    canActivate: false,
    message: data.message || preview.message,
    event: data.event || preview.event,
    events: Array.isArray(data.events) ? data.events : preview.events,
  }, { preview: true });
}

function getProtectedDnsModePresentation(mode) {
  return {
    system: {
      label: 'Системный DNS',
      title: 'Используется системный DNS роутера',
      message: 'Защита выключена. Доступность системного DNS показывается отдельно от выбранного режима.',
    },
    test: {
      label: 'Тестовый режим',
      title: 'Mihomo DNS проверяется без переключения клиентов',
      message: 'Слушатель Mihomo запущен отдельно, но устройства продолжают использовать системный DNS.',
    },
    active: {
      label: 'Защита включена',
      title: 'DNS клиентов проходит через Mihomo',
      message: 'Перехват поддерживается только пока Mihomo отвечает; при отказе запросы вернутся к ndnproxy.',
    },
    fallback: {
      label: 'Аварийный возврат',
      title: 'Защищённый путь отключён автоматически',
      message: 'Защищённый путь не подтверждён. После прекращения перехвата запросы обслуживает системный ndnproxy.',
    },
  }[mode] || {
    label: 'Нет данных',
    title: 'Состояние ещё не подтверждено',
    message: 'MihUI не будет считать DNS включённым до успешного ответа роутера.',
  };
}

function getProtectedDnsRoutePresentation(mode, fallback = {}) {
  const systemResolver = `ndnproxy :${fallback.ndnproxyPort || 53}`;
  if (mode === 'active') {
    return {
      resolver: 'Mihomo :1053', destination: 'DNS по правилам Mihomo',
      noteLabel: 'При отказе', note: `${systemResolver} → системные DNS`,
    };
  }
  if (['system', 'test', 'fallback'].includes(mode)) {
    const notes = {
      system: { noteLabel: 'Перехват', note: 'Отключён' },
      test: { noteLabel: 'Тестовый слушатель', note: 'Mihomo :1053 запущен отдельно, без переключения клиентов' },
      fallback: { noteLabel: 'Аварийный возврат', note: 'Перехват прекращён, используется системный DNS' },
    };
    return { resolver: systemResolver, destination: 'Системные DNS', ...notes[mode] };
  }
  return {
    resolver: 'Маршрут не подтверждён', destination: 'Ожидается проверка',
    noteLabel: 'Состояние', note: 'Нет подтверждённых данных роутера',
  };
}

function getProtectedDnsCapabilityLabel(id) {
  return {
    root: 'Права root',
    ndmc: 'Управление Netcraze/Keenetic',
    mihomo: 'Mihomo',
    config: 'Конфигурация Mihomo',
    configWritable: 'Запись конфигурации',
    listener: 'Порт Mihomo :1053',
    port1053: 'Порт Mihomo :1053',
    ndnproxy: 'Системный ndnproxy :53',
    iptables: 'Перехват IPv4',
    ip6tables: 'Перехват IPv6',
    ipset: 'Срок действия перехвата',
    ipsetTimeout: 'Автоматический возврат к системному DNS',
    dnsOverride: 'Конфликт dns-override',
    ipv4: 'DNS клиентов по IPv4',
    ipv6: 'DNS клиентов по IPv6',
    ipv6ClientDns: 'DNS клиентов по IPv6',
    'mihomo-binary': 'Исполняемый файл Mihomo',
    'mihomo-api': 'API Mihomo',
    'proxy-group': 'Выбранная прокси-группа',
    'proxy-route': 'Прокси-путь DNS без DIRECT',
    'config-ownership': 'DNS-блок конфигурации',
    'dns-override': 'Конфликт XKeen dns-override',
    'lan-ipv4': 'LAN-адрес IPv4',
    'port-1053': 'Порт Mihomo :1053',
    'ipset-timeout': 'Автоматический возврат к системному DNS',
    'firewall-chain4': 'Цепочка межсетевого экрана IPv4',
    'firewall-chain6': 'Цепочка межсетевого экрана IPv6',
    'local-resolver': 'Локальный резолвер :41100',
    'system-fallback': 'Системный резерв DNS',
    'lan-selection': 'LAN-интерфейсы DNS',
  }[id] || id;
}

function normalizeProtectedDnsChecks(capabilities = {}) {
  return Array.isArray(capabilities.checks) ? capabilities.checks : [];
}

function getProtectedDnsCheckState(check) {
  if (check.ok === true || check.ready === true || check.state === 'ok' || check.state === 'ready') return 'ok';
  if (check.required === false || check.state === 'warning' || check.state === 'not-tested' || check.warning === true) return 'warning';
  return 'error';
}

function getProtectedDnsCheckMessage(check, tone) {
  if (check.id === 'system-fallback') {
    if (check.state === 'not-tested') return 'Не проверен: сначала выберите LAN-интерфейсы';
    return tone === 'ok' ? 'Системный DNS отвечает по UDP' : 'Системный DNS не ответил по UDP';
  }
  if (check.id === 'lan-selection') {
    return tone === 'ok' ? 'LAN-интерфейсы выбраны' : 'Требуется явный выбор LAN-интерфейсов';
  }
  const localized = {
    root: ['MihUI запущен с правами root', 'Нужны права root'],
    'mihomo-binary': ['Mihomo найден', 'Mihomo не найден'],
    'mihomo-api': ['API Mihomo доступен', 'API Mihomo недоступен'],
    'proxy-group': ['Прокси-группа найдена', 'Прокси-группа не найдена'],
    'config-ownership': ['DNS-блок свободен или управляется MihUI', 'Обнаружен сторонний DNS-блок'],
    ndmc: ['Чтение настроек через ndmc доступно', 'ndmc недоступен'],
    'dns-override': ['XKeen dns-override выключен', 'XKeen dns-override конфликтует с режимом'],
    ndnproxy: ['ndnproxy занимает системный порт 53', 'Системный ndnproxy не подтверждён'],
    'lan-ipv4': ['LAN-адрес IPv4 найден', 'LAN-адрес IPv4 не найден'],
    'port-1053': ['Порт 1053 свободен или занят управляемым Mihomo', 'Порт 1053 занят другим процессом'],
    iptables: ['IPv4 NAT и ipset доступны', 'IPv4 NAT или ipset недоступны'],
    'ipset-timeout': ['Ядро поддерживает срок действия записей ipset', 'Ядро не поддерживает срок действия записей ipset'],
    'firewall-chain4': ['Имя цепочки IPv4 безопасно', 'Обнаружен конфликт цепочки IPv4'],
    ip6tables: ['Защищённый путь IPv6 доступен', 'Защищённый путь IPv6 недоступен'],
    'firewall-chain6': ['Имя цепочки IPv6 безопасно', 'Обнаружен конфликт цепочки IPv6'],
    'local-resolver': ['Локальный UDP-резолвер :41100 доступен', 'Локальный UDP-резолвер :41100 недоступен'],
  }[check.id];
  if (localized) return localized[tone === 'ok' ? 0 : 1];
  const detail = check.message ?? check.detail ?? check.value;
  if (detail !== undefined && detail !== null && detail !== '') {
    if (typeof detail === 'boolean') return detail ? 'Да' : 'Нет';
    if (Array.isArray(detail)) return detail.join(', ');
    return String(detail);
  }
  return tone === 'ok' ? 'Готово' : tone === 'warning' ? 'Нужно учесть' : 'Недоступно';
}

function renderProtectedDnsCapabilities(capabilities = {}) {
  if (!els.dnsCapabilities) return;
  const checks = normalizeProtectedDnsChecks(capabilities);
  els.dnsCapabilities.textContent = '';
  if (!checks.length) {
    els.dnsCapabilities.className = 'dns-protection-capability-list empty-state';
    els.dnsCapabilities.textContent = 'Нажмите «Проверить и показать план».';
    return;
  }
  els.dnsCapabilities.className = 'dns-protection-capability-list';
  checks.forEach((check) => {
    const item = document.createElement('div');
    const label = document.createElement('strong');
    const value = document.createElement('span');
    const stateName = check.id === 'system-fallback'
      ? capabilities.systemFallback?.state
      : check.id === 'lan-selection' ? capabilities.lanSelection?.state : check.state;
    const effectiveCheck = stateName ? { ...check, state: stateName } : check;
    const tone = getProtectedDnsCheckState(effectiveCheck);
    item.className = `dns-protection-capability is-${tone}`;
    label.textContent = check.label || getProtectedDnsCapabilityLabel(check.id || 'Проверка');
    value.textContent = getProtectedDnsCheckMessage(effectiveCheck, tone);
    item.append(label, value);
    els.dnsCapabilities.append(item);
  });
}

function normalizeProtectedDnsTextList(value) {
  if (!value) return [];
  if (!Array.isArray(value) && typeof value === 'object' && value.listener) {
    const lines = [
      `Подготовить DNS-слушатель Mihomo ${value.listener} (${value.enhancedMode || 'redir-host'}).`,
      `Направить запросы к защищённым DNS-серверам через группу ${value.upstreamRoute || 'PROXY'}.`,
    ];
    if (Array.isArray(value.localNames) && value.localNames.length) {
      lines.push(`Передавать локальному резолверу 127.0.0.1:41100 только имена: ${value.localNames.join(', ')}.`);
    }
    if (value.whitelistDns?.enabled) {
      lines.push(`Направить DNS ${value.whitelistDns.count} доменов белого списка и их поддоменов напрямую через Яндекс Safe DoT (TCP/853). Правила трафика сайтов не меняются.`);
    }
    if (value.providerDnsChange) lines.push('Подготовить изменение настройки DNS провайдера после отдельного подтверждения.');
    if (value.transitDnsChange) lines.push('Подготовить перехват транзитных DNS-запросов после отдельного подтверждения.');
    return lines;
  }
  const list = Array.isArray(value) ? value : value.steps || value.changes || value.items || [value];
  return list.map((item) => {
    if (typeof item === 'string') return item;
    return item?.message || item?.label || item?.title || item?.description || '';
  }).filter(Boolean);
}

function renderProtectedDnsPlan(plan) {
  if (!els.dnsPlan) return;
  const steps = normalizeProtectedDnsTextList(plan);
  els.dnsPlan.textContent = '';
  els.dnsPlan.hidden = !steps.length;
  if (!steps.length) return;
  const title = document.createElement('strong');
  const list = document.createElement('ol');
  title.textContent = 'План изменений';
  steps.forEach((step) => {
    const item = document.createElement('li');
    item.textContent = step;
    list.append(item);
  });
  els.dnsPlan.append(title, list);
}

function renderProtectedDnsWarnings(warnings, strictSelected) {
  if (!els.dnsWarnings) return;
  const items = normalizeProtectedDnsTextList(warnings);
  if (strictSelected) {
    items.unshift('Строгий профиль в этой версии можно только проверить: применение будет доступно после подтверждения безопасных команд ndmc.');
  }
  els.dnsWarnings.textContent = '';
  els.dnsWarnings.hidden = !items.length;
  items.forEach((message) => {
    const item = document.createElement('p');
    item.textContent = message;
    els.dnsWarnings.append(item);
  });
}

function getProtectedDnsBooleanText(value, enabledText = 'Включено', disabledText = 'Выключено') {
  if (value === true) return enabledText;
  if (value === false) return disabledText;
  return value === undefined || value === null || value === '' ? '—' : String(value);
}

function getProtectedDnsServerList(value) {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  const names = list.map((item) => typeof item === 'string'
    ? item
    : item?.address || item?.server || item?.host || item?.label).filter(Boolean);
  return names.length ? names.join(', ') : '—';
}

function getProtectedDnsProviderServers(provider = {}) {
  if (provider.serversState === 'unknown') return 'Неизвестно · сведения DHCP недоступны';
  if (provider.serversState === 'empty') return 'Через DHCP не обнаружены';
  const details = Array.isArray(provider.details) ? provider.details : [];
  if (details.length) return details.map((item) => `${item.address}${item.interface ? ` (${item.interface})` : ''}`).join(', ');
  const servers = getProtectedDnsServerList(provider.servers || []);
  return servers === '—' ? 'Не определены' : servers;
}

function getProtectedDnsUpstreamLabels(value) {
  const list = Array.isArray(value) ? value : [];
  const labels = list.map((item) => {
    const source = typeof item === 'string' ? item : item?.label || item?.url || '';
    try {
      const host = new URL(source).hostname.toLowerCase();
      if (['1.1.1.1', '1.0.0.1', 'cloudflare-dns.com', 'one.one.one.one'].includes(host)) return 'Cloudflare';
      if (['8.8.8.8', '8.8.4.4', 'dns.google'].includes(host)) return 'Google';
      return host || source;
    } catch (error) {
      return source;
    }
  }).filter(Boolean);
  return [...new Set(labels)];
}

function getProtectedDnsTime(value) {
  if (!value) return '—';
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return formatResourceMonitorTime(numeric > 1e12 ? numeric / 1000 : numeric);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function renderProtectedDnsExclusions(exclusions = []) {
  if (!els.dnsExclusions) return;
  const items = Array.isArray(exclusions) ? exclusions : exclusions.items || [];
  els.dnsExclusions.textContent = '';
  if (!items.length) {
    els.dnsExclusions.className = 'dns-protection-exclusion-list empty-state';
    els.dnsExclusions.textContent = 'Обходы не обнаружены или проверка ещё не выполнялась.';
    return;
  }
  els.dnsExclusions.className = 'dns-protection-exclusion-list';
  items.forEach((entry) => {
    const item = document.createElement('article');
    const title = document.createElement('strong');
    const message = document.createElement('span');
    const exclusionTitle = {
      'application-doh': 'DoH и Private DNS приложений',
      'tailscale-dns': 'DNS Tailscale',
      'external-dns': 'Внешний DNS на устройствах',
    }[entry?.id];
    const exclusionMessage = {
      'application-doh': 'DoH и Private DNS в приложениях не используют DNS роутера на порту 53 и остаются вне перехвата.',
      'tailscale-dns': 'Устройства, использующие DNS Tailscale, могут обходить DNS локальной сети.',
      'external-dns': 'Отказоустойчивый режим не перехватывает запросы к внешним DNS-серверам, заданным на устройствах. Для этого нужен строгий режим, пока доступный только как план.',
    }[entry?.id];
    title.textContent = typeof entry === 'string' ? entry : entry.label || entry.title || exclusionTitle || entry.type || 'Исключение';
    message.textContent = typeof entry === 'string' ? '' : exclusionMessage || entry.message || entry.description || entry.value || '';
    item.append(title);
    if (message.textContent) item.append(message);
    els.dnsExclusions.append(item);
  });
}

function getProtectedDnsEventLabel(event = {}) {
  return {
    preview: 'Проверка',
    preview_failed: 'Проверка не пройдена',
    test: 'Тестовый режим',
    activate: 'Включение',
    active: 'Включение',
    system: 'Системный DNS',
    preflight_failed: 'Предусловия не пройдены',
    fallback: 'Аварийный возврат',
    fallback_ready: 'Перехват прекращён',
    lease_recovered: 'Защита восстановлена',
    lease_degraded: 'Защита недоступна',
    whitelist_dns_synced: 'DNS белых списков',
  }[event.type || event.action || event.mode] || (event.ok === false ? 'Ошибка' : 'Событие DNS');
}

function getProtectedDnsEventMessage(event = {}) {
  const message = event.message || event.title || 'Событие DNS';
  // Older journal entries keep their original data; localize only known summaries.
  const translations = {
    'DNS capture lease expired; system fallback is fully available': 'Срок действия перехвата DNS истёк; запросы возвращаются к системному DNS.',
    'DNS lease восстановлен': 'Срок действия перехвата DNS продлён; защита восстановлена.',
    'DNS lease больше не обновляется; системный fallback включится автоматически': 'Срок действия перехвата DNS больше не продлевается; после его истечения запросы вернутся к системному DNS.',
  };
  return Object.hasOwn(translations, message) ? translations[message] : message;
}

function renderProtectedDnsEvents() {
  if (!els.dnsEvents || !els.dnsEventsCount) return;
  const events = Array.isArray(state.protectedDns.events) ? [...state.protectedDns.events].reverse() : [];
  els.dnsEventsCount.textContent = `${events.length} событий`;
  els.dnsEvents.textContent = '';
  if (!events.length) {
    const empty = document.createElement('span');
    empty.className = 'muted';
    empty.textContent = 'Событий пока нет';
    els.dnsEvents.append(empty);
    return;
  }
  events.forEach((event) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const badge = document.createElement('span');
    const heading = document.createElement('span');
    const time = document.createElement('time');
    const raw = document.createElement('pre');
    const ok = event.ok !== false && event.state !== 'error' && !/_failed$/.test(String(event.type || ''));
    details.className = 'dns-protection-event';
    badge.className = `dns-protection-state ${ok ? 'is-active' : 'is-error'}`;
    badge.textContent = getProtectedDnsEventLabel(event);
    heading.className = 'dns-protection-event-heading';
    heading.textContent = getProtectedDnsEventMessage(event);
    time.dateTime = event.at || '';
    time.textContent = getProtectedDnsTime(event.timestamp || event.at);
    raw.textContent = JSON.stringify(event, null, 2);
    summary.append(badge, heading, time);
    details.append(summary, raw);
    els.dnsEvents.append(details);
  });
}

function getProtectedDnsBlockers(preview) {
  if (!preview) return [];
  const blockers = (preview.capabilities?.checks || []).filter((item) => item.required && !item.ok)
    .map((item) => ({ label: getProtectedDnsCapabilityLabel(item.id), message: item.message || 'Проверка не пройдена' }));
  if (preview.configCheck?.ok === false) blockers.unshift({ label: 'Конфигурация', message: preview.configCheck.message || 'Конфигурация DNS не прошла проверку' });
  const failed = preview.capabilities?.systemFallback?.probes?.filter((item) => item.transport === 'udp' && !item.ok) || [];
  const fallback = blockers.find((item) => item.label === getProtectedDnsCapabilityLabel('system-fallback'));
  if (fallback && failed.length) {
    fallback.message = failed.map((item) => `${item.lanAddress || item.address}:53 — ${item.error?.category === 'timeout' ? 'тайм-аут' : item.rcode !== undefined ? `DNS-код ${item.rcode}` : item.error?.detail || 'нет ответа'} (UDP)`).join('; ');
  }
  return blockers;
}

function renderProtectedDnsBlockers(preview) {
  if (!els.dnsBlockers) return;
  const blockers = getProtectedDnsBlockers(preview);
  els.dnsBlockers.hidden = blockers.length === 0;
  els.dnsBlockers.textContent = '';
  if (!blockers.length) return;
  const title = document.createElement('strong');
  title.textContent = `Что мешает включению: ${blockers.length}`;
  const list = document.createElement('ul');
  for (const blocker of blockers) {
    const item = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = `${blocker.label}. `;
    item.append(label, document.createTextNode(blocker.message));
    list.append(item);
  }
  els.dnsBlockers.append(title, list);
}

function renderProtectedDns() {
  if (!els.dnsStateBadge) return;
  const apiAvailable = state.routerMode && state.routerApiAvailable;
  const data = state.protectedDns.data || {};
  const preview = state.protectedDns.preview;
  const visible = preview || data;
  const capabilities = visible.capabilities || {};
  const fallback = data.fallback || {};
  const runtime = data.runtime || {};
  const mode = data.mode || 'unknown';
  const presentation = getProtectedDnsModePresentation(mode);
  const strictSelected = getProtectedDnsProfile() === 'strict';
  const busy = state.protectedDns.loading || Boolean(state.protectedDns.action) || state.protectedDns.enabling === true;
  const settingsLocked = busy || runtime.requestedMode === 'active';
  const groupChange = getProtectedDnsGroupChangeState();
  const changingRoute = state.protectedDns.action === 'switch' || state.protectedDns.action === 'smart-group' && runtime.requestedMode === 'active';
  const canTest = preview?.canTest === true;
  const canActivate = preview?.canActivate === true && !protectedDnsUpstreamsNeedTest();
  const lanSelection = getProtectedDnsLanSelectionState(capabilities);
  const serverLanInterfaces = normalizeProtectedDnsLanInterfaces(capabilities.lanInterfaces);
  const lanDraftChanged = lanSelection.selected.length !== serverLanInterfaces.length
    || lanSelection.selected.some((interfaceName) => !serverLanInterfaces.includes(interfaceName));
  const routerDns = capabilities.routerDns || {};
  const providerDns = routerDns.provider || {};
  const transitDns = routerDns.transit || {};
  const fallbackPresentation = lanDraftChanged
    ? {
      tone: 'is-idle',
      badge: 'Резерв требует проверки',
      state: 'Не проверен после изменения LAN',
      message: 'Повторите предварительную проверку для выбранных LAN-интерфейсов.',
    }
    : getProtectedDnsFallbackPresentation(capabilities, fallback);

  els.dnsStateBadge.className = `dns-protection-state is-${mode === 'unknown' ? 'idle' : mode}`;
  els.dnsStateBadge.textContent = state.protectedDns.loading && !state.protectedDns.loaded ? 'Загрузка…' : presentation.label;
  els.dnsStateTitle.textContent = presentation.title;
  els.dnsStateMessage.textContent = presentation.message;
  els.dnsFallbackBadge.className = `dns-protection-context ${fallbackPresentation.tone}`;
  els.dnsFallbackBadge.textContent = fallbackPresentation.badge;
  els.dnsFallbackBadge.title = fallbackPresentation.message;
  const route = getProtectedDnsRoutePresentation(mode, fallback);
  els.dnsProtectedPath.textContent = route.resolver;
  els.dnsRouteDestination.textContent = route.destination;
  els.dnsRouteNoteLabel.textContent = route.noteLabel;
  els.dnsFallbackPath.textContent = route.note;
  els.dnsCurrentGroup.textContent = ['active', 'test'].includes(mode)
    ? data.effectiveProxyGroup || capabilities.effectiveProxyGroup || runtime.proxyGroup || data.proxyGroup || '—'
    : mode === 'system' ? 'Не используется' : 'Не подтверждена';
  els.dnsModeValue.textContent = presentation.label;
  const currentProfile = runtime.profile || data.profile;
  els.dnsProfileValue.textContent = currentProfile === 'strict' ? 'Строгий' : currentProfile === 'resilient' ? 'Отказоустойчивый' : '—';
  els.dnsListenerValue.textContent = mode === 'test' || mode === 'active' ? ':1053' : 'Не активен';
  const ipv4Addresses = capabilities.addresses?.ipv4 || [];
  const ipv6Addresses = capabilities.addresses?.ipv6 || [];
  const ipv6Path = normalizeProtectedDnsChecks(capabilities).find((item) => item.id === 'ip6tables');
  els.dnsIpv4Value.textContent = lanSelection.state !== 'ready'
    ? 'Не проверено: выберите LAN'
    : lanDraftChanged ? 'Не проверено после изменения LAN'
      : ipv4Addresses.length ? `Готово · ${ipv4Addresses.join(', ')}` : 'Не готово';
  els.dnsIpv6Value.textContent = lanSelection.state !== 'ready'
    ? 'Не проверено: выберите LAN'
    : lanDraftChanged ? 'Не проверено после изменения LAN'
      : capabilities.ipv6ClientDns === true
        ? `${getProtectedDnsCheckState(ipv6Path || {}) === 'ok' ? 'Готово' : 'Путь не готов'}${ipv6Addresses.length ? ` · ${ipv6Addresses.join(', ')}` : ''}`
        : capabilities.ipv6ClientDns === false ? 'Не обнаружен в выбранных LAN' : 'Не проверено';
  els.dnsCheckedAt.textContent = getProtectedDnsTime(data.health?.lastProbeAt || runtime.updatedAt);
  els.dnsSystemResolver.textContent = fallback.ndnproxyPort ? `ndnproxy :${fallback.ndnproxyPort}` : '—';
  els.dnsProviderServers.textContent = getProtectedDnsProviderServers(providerDns);
  els.dnsProviderServers.title = providerDns.error || '';
  els.dnsIgnoreProviderV4.textContent = getProtectedDnsBooleanText(
    providerDns.ignoreIpv4 ?? (providerDns.changed === false ? 'Не определено · без изменений' : undefined),
    'Да',
    'Нет',
  );
  els.dnsIgnoreProviderV6.textContent = getProtectedDnsBooleanText(
    providerDns.ignoreIpv6 ?? (providerDns.changed === false ? 'Не определено · без изменений' : undefined),
    'Да',
    'Нет',
  );
  els.dnsTransitState.textContent = transitDns.blocked === true
    ? 'Перехватываются'
    : transitDns.blocked === false
      ? 'Разрешены'
      : transitDns.changed === false ? 'Не определено · без изменений' : '—';
  els.dnsFallbackState.textContent = fallbackPresentation.state;
  els.dnsFallbackState.title = fallbackPresentation.message;
  const localNames = Array.isArray(preview?.plan?.localNames) ? preview.plan.localNames : [];
  els.dnsLocalResolver.textContent = capabilities.localResolver?.ok === true
    ? `127.0.0.1:41100 · ${localNames.length ? localNames.join(', ') : 'локальные имена из плана'}`
    : capabilities.ready === true ? 'Не используется: UDP-проверка не пройдена' : 'Не используется до успешной проверки';

  const upstreamInput = getProtectedDnsUpstreamInput();
  if (els.dnsUpstreamServers) {
    const text = state.protectedDns.upstreamsDraft ?? getProtectedDnsSavedUpstreams().join('\n');
    if (els.dnsUpstreamServers.value !== text) els.dnsUpstreamServers.value = text;
    els.dnsUpstreamServers.disabled = !apiAvailable || settingsLocked;
    els.dnsUpstreamServers.setAttribute('aria-invalid', upstreamInput.error ? 'true' : 'false');
    els.dnsUpstreamStatus.textContent = runtime.requestedMode === 'active'
      ? 'Для изменения серверов сначала вернитесь к системному DNS. Затем выполните проверку, тест и включение защиты.'
      : upstreamInput.error || 'Изменения применяются через проверку и тестовый режим. Все эти серверы используют выбранную прокси-группу.';
    els.dnsUpstreamStatus.classList.toggle('is-error', Boolean(upstreamInput.error));
  }
  const upstreams = getProtectedDnsUpstreamLabels(preview?.plan?.upstreams || getProtectedDnsSavedUpstreams());
  const whitelistRouting = capabilities.whitelistRouting === true;
  const upstreamRoute = whitelistRouting ? visible.effectiveProxyGroup || capabilities.effectiveProxyGroup
    : groupChange.active ? groupChange.current : els.dnsProxyGroup.value || 'PROXY';
  const upstreamState = changingRoute ? 'применение изменений' : ['unknown', 'fallback'].includes(mode) ? 'маршрут не подтверждён' : `через ${upstreamRoute}`;
  els.dnsUpstreams.textContent = `${upstreams.length ? upstreams.join(', ') : 'Cloudflare и Google'} · ${upstreamState}`;
  if (els.dnsRoutePolicy) {
    const normal = els.dnsProxyGroup.value || 'не выбрана';
    els.dnsRoutePolicy.textContent = whitelistRouting
      ? `Сейчас действуют белые списки: DNS через ${upstreamRoute}. После восстановления интернета автоматически вернётся ${normal}.`
      : `Обычный режим: ${normal}. При временных правилах белых списков DNS автоматически использует их прокси-группу (обычно WHITE-RU), затем вернётся к ${normal}.`;
  }
  els.dnsStrictOptions.hidden = !strictSelected;
  els.dnsStrictOptions.disabled = !strictSelected || settingsLocked;
  els.dnsProfileResilient.disabled = settingsLocked;
  els.dnsProfileStrict.disabled = settingsLocked;
  els.dnsProxyGroup.disabled = !apiAvailable || busy || fallback.pending === true || runtime.requestedMode === 'active' && mode !== 'active';
  if (els.dnsSwitchButton) {
    els.dnsSwitchButton.hidden = !groupChange.active;
    els.dnsSwitchButton.disabled = groupChange.disabled;
    els.dnsSwitchButton.title = groupChange.message || (!groupChange.changed ? 'Выберите другую DNS-группу.' : 'Новый маршрут будет проверен; при ошибке восстановим прежнюю защиту.');
    els.dnsSwitchButton.textContent = state.protectedDns.action === 'switch' ? 'Меняем группу…' : 'Применить смену группы';
  }
  renderProtectedDnsSmartGroup();
  if (els.dnsWhitelistDns) {
    els.dnsWhitelistDns.disabled = !apiAvailable || busy || runtime.requestedMode === 'active';
    const enabled = els.dnsWhitelistDns.checked;
    const planned = preview?.plan?.whitelistDns;
    els.dnsWhitelistDnsStatus.textContent = runtime.requestedMode === 'active'
      ? `${runtime.whitelistDns ? `Яндекс DoT настроен для ${runtime.whitelistDnsCount} доменов.` : 'Опция выключена.'} Для изменения сначала вернитесь к системному DNS.`
      : planned?.enabled ? `Проверен план для ${planned.count} доменов. Доступность Яндекс DoT этой проверкой не подтверждается.`
        : enabled ? 'Выбрано: Яндекс Safe DoT. Проверьте план и запустите тестовый режим; после обновления списка повторите применение DNS.'
          : 'Выключено. Применяется после проверки и тестового режима.';
  }
  renderProtectedDnsLanSelector(capabilities, settingsLocked);
  renderProtectedDnsCapabilities(capabilities);
  renderProtectedDnsConfigCheck(preview?.configCheck);
  renderProtectedDnsPlan(preview?.plan);
  renderProtectedDnsWarnings((visible.warnings || []).filter((item) => !preview || !['system-fallback', 'system-fallback-not-tested', 'upstreams-test-required'].includes(item.code)), strictSelected);
  renderProtectedDnsExclusions(data.exclusions || []);
  renderProtectedDnsEvents();
  renderProtectedDnsBlockers(preview);
  if (els.dnsEnableButton) {
    els.dnsEnableButton.hidden = mode === 'active';
    els.dnsEnableButton.disabled = !apiAvailable || busy || strictSelected || lanSelection.state !== 'ready' || Boolean(upstreamInput.error);
    els.dnsEnableButton.textContent = state.protectedDns.enabling ? 'Проверяем и включаем…' : getProtectedDnsBlockers(preview).length ? 'Повторить проверку и включить' : 'Проверить и включить защиту';
  }

  els.dnsRefreshButton.disabled = !apiAvailable || busy;
  els.dnsPreviewButton.disabled = !apiAvailable || busy || lanSelection.state !== 'ready' || Boolean(upstreamInput.error);
  els.dnsPreviewButton.textContent = state.protectedDns.action === 'preview' ? 'Проверяем…' : 'Проверить настройки';
  els.dnsSystemButton.disabled = !apiAvailable || busy || (mode === 'system' && fallback.pending !== true);
  els.dnsTestButton.disabled = !apiAvailable || busy || lanSelection.state !== 'ready' || Boolean(upstreamInput.error) || strictSelected || !canTest || mode === 'active';
  els.dnsActivateButton.disabled = !apiAvailable || busy || lanSelection.state !== 'ready' || Boolean(upstreamInput.error) || strictSelected || !canActivate || mode !== 'test';
  els.dnsTestButton.textContent = state.protectedDns.action === 'test' ? 'Запускаем тест…' : 'Запустить тестовый режим';
  els.dnsActivateButton.textContent = state.protectedDns.action === 'activate' ? 'Включаем…' : 'Включить защиту';
  els.dnsSystemButton.textContent = state.protectedDns.action === 'system' ? 'Возвращаем…' : 'Вернуться к системному DNS';
  els.dnsTestButton.title = strictSelected
    ? 'Строгий профиль в этой версии доступен только для предварительной проверки.'
    : !canTest ? 'Сначала выполните успешную проверку и изучите план.' : '';
  els.dnsActivateButton.title = strictSelected
    ? 'Активация строгого профиля пока недоступна.'
    : !canActivate ? 'Проверка не подтвердила готовность к безопасному перехвату.'
      : mode !== 'test' ? 'Сначала успешно запустите тестовый режим.' : '';
  const nextStep = mode === 'active' ? 'active'
    : !strictSelected && canTest && mode === 'test' && canActivate ? 'activate'
      : !strictSelected && canTest && (mode !== 'test' || protectedDnsUpstreamsNeedTest()) ? 'test' : 'preview';
  els.dnsFlowSteps.hidden = mode === 'active';
  els.dnsFlowHint.textContent = !apiAvailable
    ? 'Откройте MihUI на роутере, чтобы настроить защиту DNS.'
    : changingRoute ? 'Во время применения запросы могут кратковременно идти через системный DNS. Защита будет подтверждена после проверки DNS-ответов.'
      : busy ? 'Дождитесь завершения проверки роутера.'
      : mode === 'active' ? groupChange.message || (groupChange.changed
        ? `Выбрана группа ${groupChange.selected}. Нажмите «Применить смену группы»: приложение проверит новый маршрут и восстановит защиту.`
        : 'Защита включена. Смена прокси — в «Настройках защиты». Остальные настройки меняются через системный режим.')
        : lanSelection.state !== 'ready' ? lanSelection.message
          : upstreamInput.error ? upstreamInput.error
          : strictSelected ? 'Строгий профиль доступен только для просмотра плана. Для включения выберите отказоустойчивый профиль в дополнительных настройках.'
            : nextStep === 'activate' ? 'Тест пройден. Включите защиту, чтобы перевести устройства на защищённый DNS.'
              : nextStep === 'test' ? 'Настройки проверены. Запустите тест: устройства пока останутся на системном DNS.'
                : 'Выберите прокси и домашнюю сеть. MihUI проверит настройки, выполнит тест и включит защиту только после успешных проверок.';
  if (!busy && getProtectedDnsBlockers(preview).length) els.dnsFlowHint.textContent = 'Включение остановлено. Исправьте причины ниже и повторите проверку.';
  else if (!busy && mode !== 'active' && !strictSelected && lanSelection.state === 'ready' && !upstreamInput.error) {
    els.dnsFlowHint.textContent = 'Кнопка «Проверить и включить защиту» выполнит проверку настроек и DNS, затем переключит устройства. При ошибке включение остановится.';
  }
  for (const [step, button] of [['preview', els.dnsPreviewButton], ['test', els.dnsTestButton], ['activate', els.dnsActivateButton]]) {
    button.hidden = step !== 'preview' && step !== nextStep;
    button.classList.toggle('primary', step === nextStep);
    document.querySelector(`[data-dns-step="${step}"]`).setAttribute('aria-current', step === nextStep || nextStep === 'active' && step === 'activate' ? 'step' : 'false');
  }
  els.dnsPreviewButton.hidden = mode === 'active';
  els.dnsSystemButton.hidden = mode === 'system' && fallback.pending !== true || mode === 'unknown';
  els.dnsDownloadButton.disabled = !state.protectedDns.events.length;
  els.dnsActionNotice.hidden = !(state.protectedDns.error || state.protectedDns.notice || state.protectedDns.action);
  els.dnsActionNotice.className = state.protectedDns.error ? 'is-error' : state.protectedDns.noticeTone === 'success' ? 'is-success' : '';
  els.dnsActionNotice.textContent = state.protectedDns.error
    || state.protectedDns.notice
    || (changingRoute ? 'Применяем изменения DNS с временным системным резервом. При ошибке проверим и восстановим прежнюю защиту.'
      : state.protectedDns.action ? 'Операция выполняется. Текущее состояние изменится только после ответа роутера.' : '');
  if (changingRoute) {
    els.dnsStateBadge.className = 'dns-protection-state is-idle';
    els.dnsStateBadge.textContent = 'Применение изменений';
    els.dnsStateTitle.textContent = 'Проверяем маршрут DNS';
    els.dnsStateMessage.textContent = 'Во время применения возможен краткий переход на системный DNS. Итог появится после проверки нового маршрута или восстановления прежнего.';
  }
}

async function previewProtectedDns() {
  if (state.protectedDns.action || !state.routerApiAvailable) return;
  const upstreamError = getProtectedDnsUpstreamInput().error;
  if (upstreamError) {
    if (els.dnsSettings) els.dnsSettings.open = true;
    state.protectedDns.error = upstreamError;
    renderProtectedDns();
    return;
  }
  const lanSelection = getProtectedDnsLanSelectionState((state.protectedDns.preview || state.protectedDns.data)?.capabilities || {});
  if (lanSelection.state !== 'ready') {
    if (els.dnsSettings) els.dnsSettings.open = true;
    state.protectedDns.error = lanSelection.message;
    renderProtectedDns();
    return;
  }
  state.protectedDns.action = 'preview';
  state.protectedDns.error = '';
  state.protectedDns.notice = '';
  renderProtectedDns();
  try {
    const data = await apiJson('/api/dns/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'dns' },
      body: JSON.stringify(getProtectedDnsPayload()),
    });
    mergeProtectedDnsResponse(data, { preview: true });
    state.protectedDns.notice = data.message || 'Проверка завершена. Изучите план перед запуском тестового режима.';
    state.protectedDns.noticeTone = data.capabilities?.ready ? 'success' : 'warning';
  } catch (error) {
    if (error?.data && typeof error.data === 'object') {
      mergeProtectedDnsErrorResponse(error.data);
    }
    state.protectedDns.error = getProtectedDnsErrorMessage(error, 'preview');
  } finally {
    state.protectedDns.action = '';
    renderProtectedDns();
  }
}

async function enableProtectedDns() {
  if (state.protectedDns.enabling || state.protectedDns.action || !state.routerApiAvailable) return;
  state.protectedDns.enabling = true;
  try {
    await previewProtectedDns();
    const preview = state.protectedDns.preview;
    if (state.protectedDns.error || !preview?.canTest || !preview.capabilities?.activationReady) return;
    await runProtectedDnsAction('test');
    if (state.protectedDns.error || state.protectedDns.data?.mode !== 'test') return;
    await runProtectedDnsAction('activate');
  } finally {
    state.protectedDns.enabling = false;
    renderProtectedDns();
  }
}

async function requestProtectedDnsOperation(payload) {
  payload.operationId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
  const deadline = Date.now() + 150000;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  try {
    const result = await apiJson('/api/dns/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'dns' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!result.pending) return result;
  } catch (error) {
    if (error?.data) throw error;
  } finally {
    window.clearTimeout(timer);
  }
  state.protectedDns.notice = 'Ответ роутера задерживается. Операция может продолжаться — проверяем её итог…';
  state.protectedDns.noticeTone = 'warning';
  renderProtectedDns();
  while (Date.now() < deadline) {
    await new Promise((resolve) => window.setTimeout(resolve, 3000));
    const pollController = new AbortController();
    const pollTimer = window.setTimeout(() => pollController.abort(), 5000);
    let operation;
    try {
      const data = await apiJson(`/api/dns/operation?id=${encodeURIComponent(payload.operationId)}`, { signal: pollController.signal });
      operation = data.operation;
    } catch (error) {
      // A lost connection does not say whether the router applied the change.
    } finally {
      window.clearTimeout(pollTimer);
    }
    if (!operation || operation.id !== payload.operationId || operation.running || !operation.body) continue;
    if (operation.body.ok === true) return operation.body;
    const error = new Error(operation.body.message || 'Операция DNS не выполнена');
    error.data = operation.body;
    throw error;
  }
  const error = new Error('Итог операции DNS неизвестен. Обновите состояние после восстановления связи с роутером.');
  error.uncertain = true;
  throw error;
}

async function runProtectedDnsAction(action) {
  if (state.protectedDns.action || !state.routerApiAvailable) return;
  if (action === 'switch' && getProtectedDnsGroupChangeState().disabled) return;
  const previousRevision = state.routerConfigRevision;
  const lanSelection = getProtectedDnsLanSelectionState((state.protectedDns.preview || state.protectedDns.data)?.capabilities || {});
  if (action !== 'system' && action !== 'switch' && lanSelection.state !== 'ready') {
    state.protectedDns.error = lanSelection.message;
    renderProtectedDns();
    return;
  }
  state.protectedDns.action = action;
  state.protectedDns.error = '';
  state.protectedDns.notice = '';
  if (action === 'switch') setRouterBusy(true, 'Смена DNS-группы…');
  renderProtectedDns();
  try {
    const payload = getProtectedDnsPayload(action);
    if (action === 'system') {
      payload.profile = state.protectedDns.data?.profile || 'resilient';
      payload.confirmations = { providerDns: false, transitDns: false, wanReconnect: false };
    }
    const data = await requestProtectedDnsOperation(payload);
    const configAdopted = action === 'switch' ? adoptProtectedDnsConfigResult(data, previousRevision) : true;
    mergeProtectedDnsResponse(data, { syncProfile: true, syncLanSelection: true, syncProxyGroup: true, syncUpstreams: action === 'test' || action === 'activate' });
    state.protectedDns.preview = action === 'system' ? null : data;
    state.protectedDns.notice = data.message || {
      test: 'Тестовый режим подтверждён роутером. Клиенты ещё используют системный DNS.',
      activate: 'Роутер подтвердил включение защищённого DNS.',
      system: 'Роутер подтвердил возврат к системному DNS.',
      switch: 'Новая DNS-группа проверена. Защита восстановлена.',
    }[action];
    if (!configAdopted) state.protectedDns.notice += ' Ваш черновик сохранён; перезагрузите конфиг после завершения редактирования.';
    state.protectedDns.noticeTone = 'success';
    showMessage(state.protectedDns.notice, { severity: 'success' });
  } catch (error) {
    if (action === 'switch' && error.uncertain) mergeProtectedDnsResponse({ mode: 'unknown' });
    if (error?.data && typeof error.data === 'object') {
      if (action === 'switch') {
        const outcome = error.data.restoration ? { ...error.data, ...error.data.restoration } : error.data;
        if (error.data.restoration) outcome.fallback = { ...state.protectedDns.data?.fallback, pending: outcome.runtime?.fallbackPending === true };
        adoptProtectedDnsConfigResult(outcome, previousRevision);
        mergeProtectedDnsResponse(outcome, { syncProfile: true, syncLanSelection: true, syncProxyGroup: true });
        state.protectedDns.preview = null;
      } else if (error.data.preview && typeof error.data.preview === 'object') mergeProtectedDnsErrorResponse(error.data);
      else mergeProtectedDnsResponse(error.data);
    }
    state.protectedDns.error = error.uncertain ? error.message : getProtectedDnsErrorMessage(error, action);
    state.protectedDns.notice = '';
    showMessage(state.protectedDns.error, { severity: error.uncertain || error?.data?.uncertain ? 'warning' : 'error' });
  } finally {
    state.protectedDns.action = '';
    if (action === 'switch') setRouterBusy(false, 'Перезагрузить с роутера');
    renderProtectedDns();
  }
}

function downloadProtectedDnsLog() {
  if (!state.protectedDns.events.length) return;
  const payload = JSON.stringify({
    exportedAt: new Date().toISOString(),
    revision: state.protectedDns.data?.revision || '',
    events: state.protectedDns.events,
  }, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mihui-protected-dns-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function dnsObservationSettings() {
  const lines = String(els.dnsObservationNames.value || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return {
    localObservation: true,
    enabled: els.dnsObservationEnabled.checked,
    intervalSeconds: Number(els.dnsObservationInterval.value),
    timeoutMs: Number(els.dnsObservationTimeout.value),
    localNames: lines.map((line) => {
      const [name, ...addresses] = line.split(/\s+/);
      return { name, expectedAddresses: addresses.join(',').split(',').filter(Boolean) };
    }),
  };
}

function mergeDnsObservation(data) {
  const observation = state.dnsObservation;
  if (!observation.dirty) {
    const config = data.config || {};
    els.dnsObservationEnabled.checked = Boolean(config.enabled && config.localObservation);
    els.dnsObservationInterval.value = String(config.localObservation ? config.intervalSeconds : 300);
    els.dnsObservationTimeout.value = String(config.localObservation ? config.timeoutMs : 4000);
    els.dnsObservationNames.value = (config.localNames || [])
      .map((entry) => `${entry.name}${entry.expectedAddresses?.length ? ` ${entry.expectedAddresses.join(', ')}` : ''}`).join('\n');
  }
  observation.data = data;
}

async function loadDnsObservation() {
  if (!state.routerApiAvailable || state.dnsObservation.loading || state.dnsObservation.busy) return;
  state.dnsObservation.loading = true;
  try {
    mergeDnsObservation(await apiJson('/api/dns/observation?limit=12'));
    state.dnsObservation.error = '';
  } catch (error) {
    state.dnsObservation.error = `Не удалось загрузить наблюдение: ${error.message || error}`;
  } finally {
    state.dnsObservation.loading = false;
    renderDnsObservation();
  }
}

function observationProbeText(probe) {
  const comparison = { expected: 'Ожидаемый IP', same: 'Как у системного DNS', different: 'Ответ отличается',
    no_baseline: 'Нет подтверждённого эталона', incomplete: 'Ответ не получен полностью' };
  const errors = { timeout: 'Тайм-аут', refused: 'Соединение отклонено', no_route: 'Нет маршрута',
    reset: 'Соединение сброшено', network: 'Ошибка запроса', certificate: 'Ошибка сертификата', tls: 'Ошибка TLS' };
  const answer = probe.error ? (errors[probe.error.category] || 'Ошибка запроса')
    : probe.truncated ? 'Ответ обрезан'
      : probe.rcode === 3 ? 'Имя не найдено (NXDOMAIN)'
        : probe.rcode !== 0 ? `Ошибка DNS: ${probe.rcode}` : probe.addresses?.join(', ') || 'Нет записей этого типа';
  const resolver = probe.resolver === 'system' ? 'Системный DNS' : probe.resolver === 'mihomo' ? 'Mihomo' : 'Резолвер прошивки';
  return `${probe.name} · ${probe.type}/${String(probe.transport).toUpperCase()} · ${resolver} :${probe.port} — ${answer} · ${comparison[probe.comparison] || 'Не сравнивалось'} · ${probe.latencyMs} мс`;
}

function renderDnsObservation() {
  if (!els.dnsObservationNotice) return;
  const observation = state.dnsObservation;
  const data = observation.data || {};
  const running = Boolean(data.job?.running);
  const busy = observation.busy || observation.loading;
  const ready = state.routerApiAvailable && Boolean(observation.data);
  [els.dnsObservationEnabled, els.dnsObservationInterval, els.dnsObservationTimeout, els.dnsObservationNames]
    .forEach((control) => { control.disabled = observation.busy || !ready; });
  els.dnsObservationNotice.textContent = observation.error || (busy ? 'Операция выполняется…'
    : observation.dirty ? 'Есть несохранённые настройки наблюдения.'
      : running ? 'Замер выполняется. При выключении текущий замер завершится, новые запускаться не будут.'
        : data.config?.enabled && data.config?.localObservation ? 'Периодическое наблюдение включено.'
          : data.config?.localObservation ? 'Периодическое наблюдение выключено. Доступен разовый замер.'
            : 'Периодическое наблюдение выключено. Для первого замера сохраните настройки.');
  els.dnsObservationSave.disabled = !ready || busy;
  els.dnsObservationCheck.disabled = !ready || busy || running || observation.dirty || !data.config?.localObservation;
  els.dnsObservationRefresh.disabled = !state.routerApiAvailable || busy;
  els.dnsObservationDownload.disabled = !ready || busy;
  const latest = data.latest;
  const local = latest?.observation;
  if (!local) {
    els.dnsObservationSummary.textContent = latest?.type === 'internal_error'
      ? 'Последний замер завершился внутренней ошибкой. Подробности доступны в экспорте.'
      : 'Замеров домашних имён ещё нет.';
  } else {
    const ports = local.candidatePorts?.join(', ') || 'не найдены';
    const differences = local.probes.filter((probe) => probe.comparison === 'different').length;
    const confirmed = local.probes.filter((probe) => ['same', 'expected'].includes(probe.comparison)).length;
    const uncertain = local.probes.length - differences - confirmed;
    const external = [...(latest.probes?.plain || []), ...(latest.probes?.encrypted || [])];
    const externalOk = external.filter((probe) => probe.ok).length;
    els.dnsObservationSummary.textContent = `Последний замер: ${new Date(latest.timestamp * 1000).toLocaleString('ru-RU')}. `
      + `Порты-кандидаты: ${ports}; проверяются не более трёх. В управляемом DNS-блоке: ${local.appliedLocalPort || 'не указан'}. `
      + `${local.names.length ? `Совпадений с эталоном: ${confirmed}; расхождений: ${differences}; без подтверждения: ${uncertain}.` : 'Домашние имена не заданы — их работа не проверена.'} `
      + `${local.mihomoConfigured ? '' : 'Mihomo :1053 не настроен — сравнение с ним пропущено. '}`
      + `Ответы внешних контрольных DNS: ${externalOk}/${external.length}; это не доказательство DIRECT или обрыва WAN. `
      + `${local.rebootDetected ? 'Обнаружена перезагрузка. ' : ''}${local.candidatesChanged ? 'Список портов изменился. ' : ''}`
      + `${latest.contextChangedDuringMeasurement ? 'Во время замера изменились настройки или контекст белых списков. ' : ''}`
      + 'Путь LAN-клиента не проверен.';
  }
  els.dnsObservationResults.replaceChildren();
  for (const probe of local?.probes || []) {
    const row = document.createElement('p');
    row.textContent = observationProbeText(probe);
    els.dnsObservationResults.append(row);
  }
  els.dnsObservationEvents.replaceChildren();
  const whitelistLabels = { active: 'резервный режим активен', confirmed: 'признаки подтверждены',
    suspected: 'есть подозрение', normal: 'ограничения не обнаружены', disabled: 'монитор выключен' };
  for (const event of [...(data.events || [])].reverse().filter((item) => item.observation).slice(0, 8)) {
    const row = document.createElement('p');
    const failed = event.observation.probes.filter((probe) => probe.comparison === 'different' || probe.comparison === 'incomplete').length;
    row.textContent = `${new Date(event.timestamp * 1000).toLocaleString('ru-RU')} · Расхождения/неполные ответы: ${failed}`
      + ` · Белые списки: ${whitelistLabels[event.whitelist?.state] || 'нет данных'}`;
    els.dnsObservationEvents.append(row);
  }
}

async function runDnsObservationAction(action) {
  const observation = state.dnsObservation;
  if (!state.routerApiAvailable || observation.busy || observation.loading) return;
  if (action === 'check' && (observation.dirty || !observation.data?.config?.localObservation)) return;
  observation.busy = true;
  observation.error = '';
  renderDnsObservation();
  try {
    const data = await apiJson(`/api/dns/observation/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Mihui-Action': 'dns-observation' },
      body: JSON.stringify(action === 'settings' ? dnsObservationSettings() : {}),
    });
    if (action === 'settings') {
      observation.dirty = false;
      mergeDnsObservation(data);
    } else {
      observation.data = { ...observation.data, job: data.job };
    }
  } catch (error) {
    observation.error = `Наблюдение: ${error.message || error}`;
  } finally {
    observation.busy = false;
    renderDnsObservation();
  }
}

async function downloadDnsObservation() {
  if (!state.routerApiAvailable || state.dnsObservation.busy) return;
  state.dnsObservation.busy = true;
  renderDnsObservation();
  try {
    const data = await apiJson('/api/dns/observation?limit=576');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mihui-dns-observation-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    state.dnsObservation.error = `Не удалось скачать наблюдение: ${error.message || error}`;
  } finally {
    state.dnsObservation.busy = false;
    renderDnsObservation();
  }
}

function getWhitelistMonitorStatePresentation(value, evidenceState = '') {
  if (value === 'confirmed' && evidenceState === 'previous') {
    return {
      label: 'Ранее подтверждён',
      title: 'Ранее обнаружены признаки белых списков',
    };
  }
  return {
    normal: { label: 'Норма', title: 'Ограничения не обнаружены' },
    suspected: { label: 'Подозрение', title: 'Нужно повторное подтверждение' },
    confirmed: { label: 'Вероятно включён', title: 'Обнаружены признаки белых списков' },
    unknown: { label: 'Недостаточно данных', title: 'Результат нельзя классифицировать' },
    error: { label: 'Ошибка', title: 'Проверка не завершена' },
    idle: { label: 'Нет данных', title: 'Проверка ещё не выполнялась' },
  }[value] || { label: 'Нет данных', title: 'Проверка ещё не выполнялась' };
}

function getWhitelistMonitorHistoryTimestamp(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric > 1e12 ? numeric : numeric * 1000;
  }
  const parsed = Date.parse(String(value || ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeWhitelistMonitorHistoryState(value) {
  if (value === 'normal') return 'normal';
  if (value === 'confirmed') return 'confirmed';
  if (['suspected', 'unknown', 'error'].includes(value)) return 'disputed';
  if (value === 'idle') return 'idle';
  return null;
}

function buildWhitelistMonitorTimeline(events, runtime, nowMs = Date.now(), hours = 24) {
  const hourMs = 60 * 60 * 1000;
  const totalHours = Math.max(1, Number(hours) || 24);
  const windowEnd = Number(nowMs);
  const windowStart = windowEnd - totalHours * hourMs;
  const transitions = (Array.isArray(events) ? events : [])
    .map((event) => ({
      at: getWhitelistMonitorHistoryTimestamp(event.timestamp ?? event.at),
      state: normalizeWhitelistMonitorHistoryState(event.type),
    }))
    .filter((event) => event.state && Number.isFinite(event.at) && event.at <= windowEnd);
  const runtimeAt = getWhitelistMonitorHistoryTimestamp(runtime?.checkedAt);
  const runtimeState = normalizeWhitelistMonitorHistoryState(runtime?.state);
  if (runtimeState && Number.isFinite(runtimeAt) && runtimeAt <= windowEnd) {
    transitions.push({
      at: runtimeAt,
      state: runtimeState,
    });
  }
  transitions.sort((left, right) => left.at - right.at);

  let currentState = 'idle';
  let transitionIndex = 0;
  while (transitionIndex < transitions.length && transitions[transitionIndex].at <= windowStart) {
    currentState = transitions[transitionIndex].state;
    transitionIndex += 1;
  }

  const priority = { idle: 0, normal: 1, disputed: 2, confirmed: 3 };
  const result = [];
  for (let index = 0; index < totalHours; index += 1) {
    const start = windowStart + index * hourMs;
    const end = start + hourMs;
    while (transitionIndex < transitions.length && transitions[transitionIndex].at <= start) {
      currentState = transitions[transitionIndex].state;
      transitionIndex += 1;
    }
    const states = [currentState];
    while (transitionIndex < transitions.length && transitions[transitionIndex].at < end) {
      currentState = transitions[transitionIndex].state;
      states.push(currentState);
      transitionIndex += 1;
    }
    const state = states.reduce(
      (selected, candidate) => priority[candidate] > priority[selected] ? candidate : selected,
      'idle',
    );
    result.push({ start, end, state });
  }
  return result;
}

function getWhitelistMonitorHistoryStateLabel(value) {
  return {
    normal: 'Норма',
    disputed: 'Спорный результат',
    confirmed: 'Режим белых списков',
    idle: 'Нет данных',
  }[value] || 'Нет данных';
}

function renderWhitelistMonitorHistory(runtime) {
  if (!els.whitelistMonitorTimeline || !els.whitelistMonitorHistorySummary) return;
  const timeline = buildWhitelistMonitorTimeline(state.whitelistMonitor.events, runtime);
  const counts = { normal: 0, disputed: 0, confirmed: 0, idle: 0 };
  els.whitelistMonitorTimeline.textContent = '';
  timeline.forEach((item) => {
    const dot = document.createElement('span');
    const start = new Date(item.start).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const end = new Date(item.end).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const label = `${start}–${end} · ${getWhitelistMonitorHistoryStateLabel(item.state)}`;
    counts[item.state] += 1;
    dot.className = `whitelist-monitor-timeline-dot is-${item.state}`;
    dot.title = label;
    dot.setAttribute('role', 'listitem');
    dot.setAttribute('aria-label', label);
    els.whitelistMonitorTimeline.append(dot);
  });

  const knownCount = counts.normal + counts.disputed + counts.confirmed;
  els.whitelistMonitorHistorySummary.textContent = knownCount
    ? `Часовые интервалы: ${[
      `норма — ${counts.normal}`,
      `спорно — ${counts.disputed}`,
      `белые списки — ${counts.confirmed}`,
      counts.idle ? `нет данных — ${counts.idle}` : '',
    ].filter(Boolean).join(' · ')}`
    : 'За последние сутки данных пока нет.';
}

function renderOverviewWhitelistMonitor() {
  if (!els.overviewWhitelistMonitorStatus) return;
  const config = state.whitelistMonitor.config || defaultWhitelistMonitorClientSettings();
  const enabled = state.whitelistMonitor.loaded
    && state.routerMode
    && state.routerApiAvailable
    && Boolean(config.enabled);
  els.overviewWhitelistMonitorStatus.hidden = !enabled;
  if (!enabled) return;

  const runtime = state.whitelistMonitor.runtime || {};
  const runtimeState = runtime.state || 'idle';
  const presentation = getWhitelistMonitorStatePresentation(runtimeState, runtime.evidenceState);
  els.overviewWhitelistMonitorTitle.textContent = presentation.title;
  els.overviewWhitelistMonitorBadge.className = `whitelist-monitor-state is-${runtimeState}`;
  els.overviewWhitelistMonitorBadge.textContent = presentation.label;
  els.overviewWhitelistMonitorCheckedAt.textContent = runtime.checkedAt
    ? `Проверено ${formatResourceMonitorTime(runtime.checkedAt)}`
    : 'Ещё не проверено';
}

function renderWhitelistMonitor() {
  renderOverviewWhitelistMonitor();
  if (!els.whitelistMonitorEnabled) return;
  const apiAvailable = state.routerMode && state.routerApiAvailable;
  const config = state.whitelistMonitor.config || defaultWhitelistMonitorClientSettings();
  const enabled = apiAvailable && Boolean(config.enabled);
  const disabling = Boolean(state.whitelistMonitor.pendingSettings?.enabled === false);
  const runtime = state.whitelistMonitor.runtime || {};
  const runtimeState = runtime.state || 'idle';
  const presentation = getWhitelistMonitorStatePresentation(runtimeState, runtime.evidenceState);

  els.whitelistMonitorEnabled.checked = enabled;
  els.whitelistMonitorEnabled.disabled = !apiAvailable
    || state.whitelistMonitor.loading
    || state.whitelistMonitor.checking
    || disabling;
  els.whitelistMonitorEnabledLabel.textContent = apiAvailable
    ? disabling ? 'Отключится после сохранения' : enabled ? 'Включено' : 'Выключено'
    : 'Только в MihUI';
  renderWhitelistMonitorHistory(runtime);
  els.whitelistMonitorIntro.hidden = enabled;
  els.whitelistMonitorDetails.hidden = !enabled;
  renderWhitelistDomainList();
  if (!enabled) return;

  els.whitelistMonitorStateBadge.className = `whitelist-monitor-state is-${runtimeState}`;
  els.whitelistMonitorStateBadge.textContent = presentation.label;
  els.whitelistMonitorStateTitle.textContent = presentation.title;
  els.whitelistMonitorStateMessage.textContent = runtime.message
    || 'Запустите проверку вручную или дождитесь очередного цикла.';
  els.whitelistMonitorCheckedAt.textContent = runtime.checkedAt
    ? formatResourceMonitorTime(runtime.checkedAt)
    : '—';
  els.whitelistMonitorPositiveCount.textContent = String(runtime.positiveDirectSuccesses || 0);
  els.whitelistMonitorDirectFailures.textContent = String(runtime.controlDirectFailures || 0);
  els.whitelistMonitorProxyRecoveries.textContent = String(runtime.controlProxyRecoveries || 0);
  els.whitelistMonitorYandexRecoveries.textContent = String(runtime.controlYandexRecoveries || 0);
  els.whitelistMonitorCheckButton.disabled = state.whitelistMonitor.loading || state.whitelistMonitor.checking;
  els.whitelistMonitorCheckButton.textContent = state.whitelistMonitor.checking
    ? 'Проверяем…'
    : 'Проверить сейчас';
  renderWhitelistMonitorProposal(config, runtime);

  if (!state.whitelistMonitor.dirty || !els.whitelistMonitorPositiveEndpoints.childElementCount) {
    renderWhitelistMonitorForm();
  } else {
    updateWhitelistMonitorEndpointResults();
  }
  renderWhitelistMonitorEvents();
  els.whitelistMonitorNotice.hidden = !state.whitelistMonitor.error;
  els.whitelistMonitorNotice.textContent = state.whitelistMonitor.error;
  els.whitelistMonitorSaveButton.disabled = state.whitelistMonitor.loading || state.whitelistMonitor.checking;
}

function renderWhitelistDomainList() {
  if (!els.whitelistDomainListBadge) return;
  const status = state.whitelistMonitor.domainList || {};
  const running = Boolean(status.job?.running);
  const ready = Boolean(status.ready);
  const failed = Boolean(status.lastError);
  const stale = Boolean(status.stale);
  let badge = 'Нет данных';
  let tone = 'idle';
  let title = 'Локальный список разрешённых доменов';
  let message = 'MihUI загрузит и проверит список независимо от переключения режима.';
  if (running) {
    badge = 'Обновляется';
    tone = 'suspected';
    message = ready
      ? 'Текущий проверенный снимок остаётся доступен до завершения обновления.'
      : 'MihUI получает первый снимок. Переключение не будет обращаться к GitHub.';
  } else if (!ready) {
    badge = 'Не готов';
    tone = 'error';
    message = failed
      ? `Первый снимок не получен: ${status.lastError}`
      : 'Первый проверенный снимок ещё не получен. Автопереключение пока заблокировано.';
  } else if (stale) {
    badge = 'Устарел';
    tone = 'suspected';
    title = 'Используется last-known-good снимок';
    message = failed
      ? `Обновление не удалось: ${status.lastError}`
      : 'Снимок старше двух суток; MihUI продолжит использовать его и повторит обновление.';
  } else if (failed) {
    badge = 'Сохранённая копия';
    tone = 'suspected';
    title = 'Используется last-known-good снимок';
    message = `Последнее обновление не удалось: ${status.lastError}`;
  } else {
    badge = 'Актуален';
    tone = 'normal';
    title = 'Список готов к переключению';
    message = 'Снимок проверен и будет использован локально без запроса к GitHub в момент переключения.';
  }
  els.whitelistDomainListBadge.className = `whitelist-monitor-state is-${tone}`;
  els.whitelistDomainListBadge.textContent = badge;
  els.whitelistDomainListTitle.textContent = title;
  els.whitelistDomainListMessage.textContent = message;
  els.whitelistDomainListSource.textContent = status.source || 'hxehex/russia-mobile-internet-whitelist';
  if (status.sourceUrl) els.whitelistDomainListSource.href = status.sourceUrl;
  els.whitelistDomainListCount.textContent = String(status.count || 0);
  els.whitelistDomainListUpdatedAt.textContent = status.updatedAt
    ? formatResourceMonitorTime(status.updatedAt)
    : '—';
  els.whitelistDomainListNextAt.textContent = status.nextUpdateAt
    ? formatResourceMonitorTime(status.nextUpdateAt)
    : '—';
}

function getWhitelistFallbackRules() {
  return getActiveRules().filter((rule) => (
    String(rule.comment || '').toLowerCase().includes(WHITELIST_FALLBACK_MARKER)
  ));
}

function isWhitelistFallbackConfigActive() {
  return getWhitelistFallbackRules().some((rule) => normalizeRuleType(rule.type) === 'MATCH');
}

function renderWhitelistMonitorProposal(config, runtime) {
  if (state.whitelistMonitor.pendingSettings?.enabled === false) {
    els.whitelistMonitorProposal.hidden = true;
    return;
  }
  const automatic = config.actionMode === 'automatic';
  const fallbackActive = automatic
    ? Boolean(runtime.fallbackActive)
    : isWhitelistFallbackConfigActive();
  const proxyReady = Number(runtime.controlProxyRecoveries || 0) >= Number(config.controlFailureThreshold || 0);
  const shouldSuggest = config.actionMode === 'suggest' && runtime.state === 'confirmed' && proxyReady && !fallbackActive;
  const cannotSuggest = config.actionMode === 'suggest' && runtime.state === 'confirmed' && !proxyReady && !fallbackActive;
  const shouldRestore = fallbackActive && runtime.state === 'normal';
  if (automatic) {
    const pending = runtime.automaticActionPending || '';
    const failed = runtime.lastConfigActionOk === false && Boolean(pending);
    const cannotActivate = runtime.state === 'confirmed' && !proxyReady && !fallbackActive;
    els.whitelistMonitorProposal.hidden = !fallbackActive && !pending && !failed && !cannotActivate;
    if (els.whitelistMonitorProposal.hidden) return;
    els.whitelistMonitorProposal.classList.toggle('is-active', fallbackActive);
    els.whitelistMonitorProposalButton.hidden = true;
    if (failed) {
      els.whitelistMonitorProposalBadge.textContent = 'Ошибка автозамены';
      els.whitelistMonitorProposalTitle.textContent = 'Конфиг не переключён';
      els.whitelistMonitorProposalMessage.textContent = runtime.lastConfigActionMessage || 'MihUI повторит попытку после защитной паузы.';
    } else if (pending === 'restore') {
      els.whitelistMonitorProposalBadge.textContent = 'Ожидает восстановления';
      els.whitelistMonitorProposalTitle.textContent = 'Нормальный доступ подтверждён';
      els.whitelistMonitorProposalMessage.textContent = 'Исходная маршрутизация будет восстановлена после 15-минутной защитной паузы между заменами.';
    } else if (pending === 'activate') {
      els.whitelistMonitorProposalBadge.textContent = 'Ожидает замены';
      els.whitelistMonitorProposalTitle.textContent = 'Режим белых списков подтверждён';
      els.whitelistMonitorProposalMessage.textContent = 'MihUI применит временную маршрутизацию после 15-минутной защитной паузы между заменами.';
    } else if (cannotActivate) {
      els.whitelistMonitorProposalBadge.textContent = 'PROXY не подтверждён';
      els.whitelistMonitorProposalTitle.textContent = 'Автозамена приостановлена';
      els.whitelistMonitorProposalMessage.textContent = 'Выбранная PROXY-группа не восстановила достаточно контрольных ресурсов.';
    } else {
      els.whitelistMonitorProposalBadge.textContent = 'Применено автоматически';
      els.whitelistMonitorProposalTitle.textContent = 'Временная маршрутизация активна';
      els.whitelistMonitorProposalMessage.textContent = `Остальной трафик направляется в ${config.proxyGroup}. Исходные правила вернутся после устойчивого восстановления DIRECT.`;
    }
    return;
  }
  els.whitelistMonitorProposal.hidden = !shouldSuggest && !cannotSuggest && !shouldRestore && !fallbackActive;
  if (els.whitelistMonitorProposal.hidden) return;

  els.whitelistMonitorProposal.classList.toggle('is-active', fallbackActive);
  els.whitelistMonitorProposalButton.hidden = fallbackActive && !shouldRestore;
  if (cannotSuggest) {
    els.whitelistMonitorProposalBadge.textContent = 'PROXY не подтверждён';
    els.whitelistMonitorProposalTitle.textContent = 'Черновик маршрутизации пока недоступен';
    els.whitelistMonitorProposalMessage.textContent = 'Признаки белых списков сохраняются, но выбранная PROXY-группа не восстановила достаточно контрольных ресурсов. MihUI не предложит направлять в неё остальной трафик.';
    els.whitelistMonitorProposalButton.hidden = true;
  } else if (shouldSuggest) {
    els.whitelistMonitorProposalBadge.textContent = 'Требуется решение';
    els.whitelistMonitorProposalTitle.textContent = 'Подготовить временную маршрутизацию';
    els.whitelistMonitorProposalMessage.textContent = `Разрешённые адреса останутся в DIRECT, локальные и узкие исключения сохранятся, остальной трафик будет направлен в ${config.proxyGroup}. Изменения сначала откроются на проверке.`;
    els.whitelistMonitorProposalButton.textContent = 'Подготовить черновик';
  } else if (shouldRestore) {
    els.whitelistMonitorProposalBadge.textContent = 'Можно восстановить';
    els.whitelistMonitorProposalTitle.textContent = 'Ограничения больше не обнаруживаются';
    els.whitelistMonitorProposalMessage.textContent = 'MihUI может удалить только временные правила с собственной меткой и вернуть исходную маршрутизацию.';
    els.whitelistMonitorProposalButton.hidden = false;
    els.whitelistMonitorProposalButton.textContent = 'Подготовить восстановление';
  } else {
    els.whitelistMonitorProposalBadge.textContent = 'В конфигурации';
    els.whitelistMonitorProposalTitle.textContent = 'Временная маршрутизация активна';
    els.whitelistMonitorProposalMessage.textContent = `Трафик после разрешённых и локальных исключений направляется в ${config.proxyGroup}. При выключении режима MihUI подготовит восстановление исходной маршрутизации.`;
  }
}

function getWhitelistAllowedHosts(settings) {
  return [...new Set(
    settings.positiveEndpoints
      .filter((endpoint) => endpoint.enabled)
      .map((endpoint) => {
        try {
          return new URL(endpoint.url).hostname.toLowerCase().replace(/\.$/, '');
        } catch {
          return '';
        }
      })
      .filter(Boolean),
  )];
}

function isWhitelistFallbackSafetyRule(rule) {
  if (String(rule.target || '').toUpperCase() !== 'DIRECT') return false;
  const type = normalizeRuleType(rule.type);
  const value = String(rule.value || '').trim().toLowerCase().replace(/^\./, '');
  if (type === 'DOMAIN') return true;
  if (type === 'DOMAIN-SUFFIX') return value.includes('.');
  if (['IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR'].includes(type)) {
    return /^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|::1\/|f[cd][0-9a-f]{2}:|fe80:)/i.test(value);
  }
  if (['GEOIP', 'GEOSITE'].includes(type)) return ['lan', 'private'].includes(value);
  if (type === 'RULE-SET') return /(^|[-_])(lan|local|private)([-_]|$)/i.test(value);
  return false;
}

function createWhitelistFallbackRule(type, value, target, comment, insertBeforeRuleId) {
  return {
    id: createRuleId(),
    originalIndex: -1,
    type,
    value,
    target,
    options: [],
    rawParts: [],
    rawLine: '',
    comment,
    indent: '  ',
    start: -1,
    insertBeforeRuleId,
    isNew: true,
    deleted: false,
  };
}

function prepareWhitelistFallbackConfig(settings, domainList) {
  if (isWhitelistFallbackConfigActive()) return;
  const hosts = [...new Set([
    ...(Array.isArray(domainList) ? domainList : []),
    ...getWhitelistAllowedHosts(settings),
  ])];
  if (!hosts.length) throw new Error('Не найдены включённые разрешённые адреса.');
  if (!state.groups.some((group) => group.name === settings.proxyGroup)) {
    throw new Error(`Прокси-группа ${settings.proxyGroup} отсутствует в конфигурации.`);
  }
  const anchor = getActiveRules().find((rule) => !isWhitelistFallbackSafetyRule(rule));
  const insertBeforeRuleId = anchor?.id || '';
  hosts.forEach((host) => {
    state.rules.push(createWhitelistFallbackRule(
      'DOMAIN-SUFFIX',
      host,
      'DIRECT',
      `# ${WHITELIST_FALLBACK_MARKER} direct ${host}`,
      insertBeforeRuleId,
    ));
  });
  state.rules.push(createWhitelistFallbackRule(
    'MATCH',
    '',
    settings.proxyGroup,
    `# ${WHITELIST_FALLBACK_MARKER} catch-all`,
    insertBeforeRuleId,
  ));
  generateOutput();
}

function removeWhitelistFallbackConfig() {
  getWhitelistFallbackRules().forEach((rule) => {
    rule.deleted = true;
  });
  generateOutput();
}

function prepareWhitelistMonitorDisable(settings) {
  state.whitelistMonitor.proposalSnapshot = null;
  state.whitelistMonitor.pendingSettings = {
    ...cloneWhitelistMonitorSettings(settings),
    enabled: false,
  };
  removeWhitelistFallbackConfig();
}

async function handleWhitelistMonitorProposal() {
  if (hasUnsavedRouterChanges()) {
    state.whitelistMonitor.error = 'Сначала сохраните или отмените текущие изменения конфигурации.';
    renderWhitelistMonitor();
    return;
  }
  const config = state.whitelistMonitor.config || defaultWhitelistMonitorClientSettings();
  const fallbackActive = isWhitelistFallbackConfigActive();
  try {
    if (fallbackActive) {
      removeWhitelistFallbackConfig();
      showMessage('Временные правила удалены из черновика. Проверьте и сохраните восстановленную конфигурацию.', {
        severity: 'warning',
      });
    } else {
      const domainList = await loadWhitelistDomainListDomains();
      prepareWhitelistFallbackConfig(config, domainList);
      showMessage('Временные правила добавлены в черновик. Проверьте их перед сохранением.', {
        severity: 'warning',
      });
    }
    state.whitelistMonitor.proposalSnapshot = {
      action: fallbackActive ? 'restore' : 'activate',
    };
    state.whitelistMonitor.error = '';
    render();
    setActiveSection('review');
  } catch (error) {
    state.whitelistMonitor.error = error?.message || String(error);
    renderWhitelistMonitor();
  }
}

function renderWhitelistMonitorForm() {
  const settings = getWhitelistMonitorDraft();
  els.whitelistMonitorInterval.value = String(settings.intervalSeconds);
  els.whitelistMonitorConfirmations.value = String(settings.confirmationThreshold);
  els.whitelistMonitorRecoveryConfirmations.value = String(settings.recoveryThreshold || 3);
  els.whitelistMonitorTimeout.value = String(settings.timeoutMs);
  els.whitelistMonitorProxyGroup.value = settings.proxyGroup || 'PROXY';
  els.whitelistMonitorActionMode.value = settings.actionMode || 'observe';
  els.whitelistMonitorYandexRelayEnabled.value = String(Boolean(settings.yandexRelayEnabled));
  renderWhitelistMonitorEndpointList('positive');
  renderWhitelistMonitorEndpointList('control');
}

function renderWhitelistMonitorEndpointList(kind) {
  const settings = getWhitelistMonitorDraft();
  const key = kind === 'positive' ? 'positiveEndpoints' : 'controlEndpoints';
  const container = kind === 'positive'
    ? els.whitelistMonitorPositiveEndpoints
    : els.whitelistMonitorControlEndpoints;
  container.textContent = '';
  settings[key].forEach((endpoint) => {
    const row = document.createElement('article');
    const enabledLabel = document.createElement('label');
    const enabledInput = document.createElement('input');
    const fields = document.createElement('div');
    const nameInput = document.createElement('input');
    const urlInput = document.createElement('input');
    const results = document.createElement('div');
    const direct = document.createElement('span');
    const remove = document.createElement('button');
    row.className = `whitelist-monitor-endpoint${endpoint.enabled ? '' : ' is-disabled'}`;
    row.dataset.whitelistEndpointId = endpoint.id;
    row.dataset.whitelistEndpointKind = kind;
    enabledLabel.className = 'whitelist-monitor-endpoint-enabled';
    enabledLabel.title = endpoint.enabled ? 'Адрес участвует в проверке' : 'Адрес выключен';
    enabledInput.type = 'checkbox';
    enabledInput.checked = endpoint.enabled;
    enabledInput.dataset.whitelistField = 'enabled';
    enabledInput.setAttribute('aria-label', `Использовать адрес ${endpoint.name}`);
    enabledLabel.append(enabledInput);
    fields.className = 'whitelist-monitor-endpoint-fields';
    nameInput.type = 'text';
    nameInput.value = endpoint.name;
    nameInput.maxLength = 80;
    nameInput.dataset.whitelistField = 'name';
    nameInput.setAttribute('aria-label', 'Название адреса');
    urlInput.type = 'url';
    urlInput.value = endpoint.url;
    urlInput.maxLength = 2048;
    urlInput.dataset.whitelistField = 'url';
    urlInput.setAttribute('aria-label', `HTTPS-адрес ${endpoint.name}`);
    fields.append(nameInput, urlInput);
    results.className = 'whitelist-monitor-endpoint-results';
    direct.className = 'whitelist-monitor-result';
    direct.dataset.whitelistResult = 'direct';
    results.append(direct);
    if (kind === 'control') {
      const proxy = document.createElement('span');
      const proxyCheck = document.createElement('button');
      proxy.className = 'whitelist-monitor-result';
      proxy.dataset.whitelistResult = 'proxy';
      proxyCheck.className = 'button ghost compact whitelist-monitor-proxy-check';
      proxyCheck.type = 'button';
      proxyCheck.textContent = 'Проверить PROXY';
      proxyCheck.dataset.whitelistProxyCheck = endpoint.id;
      proxyCheck.setAttribute('aria-label', `Проверить ${endpoint.name} через PROXY`);
      results.append(proxy, proxyCheck);
      if (settings.yandexRelayEnabled) {
        const yandex = document.createElement('span');
        yandex.className = 'whitelist-monitor-result';
        yandex.dataset.whitelistResult = 'yandex';
        results.append(yandex);
      }
    }
    remove.className = 'button ghost compact whitelist-monitor-remove';
    remove.type = 'button';
    remove.textContent = '×';
    remove.title = 'Удалить адрес';
    remove.setAttribute('aria-label', `Удалить адрес ${endpoint.name}`);
    remove.dataset.whitelistRemove = endpoint.id;
    row.append(enabledLabel, fields, results, remove);
    container.append(row);
  });
  updateWhitelistMonitorEndpointResults();
}

function updateWhitelistMonitorEndpointResults() {
  const runtime = state.whitelistMonitor.runtime?.endpoints || {};
  document.querySelectorAll('[data-whitelist-endpoint-id]').forEach((row) => {
    const result = runtime[row.dataset.whitelistEndpointId] || {};
    const manual = state.whitelistMonitor.manualProxyResults[row.dataset.whitelistEndpointId];
    const manualIsCurrent = manual
      && manual.runtimeCheckedAt === Number(state.whitelistMonitor.runtime?.checkedAt || 0);
    const proxyResult = manualIsCurrent ? manual.result : result.proxy;
    updateWhitelistMonitorResult(row.querySelector('[data-whitelist-result="direct"]'), result.direct, 'DIRECT');
    updateWhitelistMonitorResult(
      row.querySelector('[data-whitelist-result="proxy"]'),
      proxyResult,
      'PROXY',
      { notRequired: !manualIsCurrent && Boolean(result.checkedAt) && result.proxy == null },
    );
    updateWhitelistMonitorResult(
      row.querySelector('[data-whitelist-result="yandex"]'),
      result.yandex,
      'Яндекс',
      {
        notRequired: Boolean(result.checkedAt) && result.yandex == null,
        notRequiredMessage: 'Проверка через Яндекс запускается только когда DIRECT и PROXY не дают достаточного подтверждения.',
      },
    );
    const proxyCheck = row.querySelector('[data-whitelist-proxy-check]');
    if (proxyCheck) {
      const checking = state.whitelistMonitor.proxyCheckingId === row.dataset.whitelistEndpointId;
      proxyCheck.disabled = checking || row.classList.contains('is-disabled');
      proxyCheck.textContent = checking ? 'Проверяем…' : 'Проверить PROXY';
    }
  });
}

function updateWhitelistMonitorResult(element, result, label, options = {}) {
  if (!element) return;
  element.className = 'whitelist-monitor-result';
  element.title = result?.message || '';
  if (result?.ok === true) {
    element.classList.add('is-success');
    element.textContent = `${label}: ${Number(result.delay)} мс`;
  } else if (result?.ok === false) {
    element.classList.add('is-error');
    element.textContent = `${label}: сбой`;
  } else if (options.notRequired) {
    element.textContent = `${label}: не требовалось`;
    element.title = options.notRequiredMessage
      || 'Проверка через прокси запускается только при признаках режима белых списков.';
  } else {
    element.textContent = `${label}: не проверен`;
  }
}

function renderWhitelistMonitorEvents() {
  const events = state.whitelistMonitor.events.slice().reverse();
  els.whitelistMonitorEventsCount.textContent = formatRouteCount(events.length, 'событие', 'события', 'событий');
  els.whitelistMonitorEvents.textContent = '';
  if (!events.length) {
    const empty = document.createElement('span');
    empty.className = 'muted';
    empty.textContent = 'Событий пока нет';
    els.whitelistMonitorEvents.append(empty);
    return;
  }
  events.slice(0, 20).forEach((event) => {
    const item = document.createElement('article');
    const dot = document.createElement('span');
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    const details = document.createElement('span');
    const date = document.createElement('time');
    const tone = ['confirmed', 'config_failed'].includes(event.type)
      ? 'error'
      : ['suspected', 'unknown'].includes(event.type)
        ? 'warning'
        : event.type === 'disabled' ? '' : 'success';
    item.className = 'whitelist-monitor-event';
    dot.className = `resource-monitor-event-dot${tone ? ` is-${tone}` : ''}`;
    copy.className = 'whitelist-monitor-event-copy';
    title.textContent = event.message || 'Событие наблюдения';
    details.textContent = formatWhitelistMonitorEventDetails(event);
    date.dateTime = event.at || '';
    date.textContent = formatResourceMonitorTime(event.timestamp);
    copy.append(title);
    if (details.textContent) copy.append(details);
    item.append(dot, copy, date);
    els.whitelistMonitorEvents.append(item);
  });
}

function formatWhitelistMonitorEventDetails(event) {
  if (!['normal', 'suspected', 'confirmed', 'unknown'].includes(event.type)) return '';
  return `DIRECT: ${Number(event.positiveDirectSuccesses || 0)} доступно, ${Number(event.controlDirectFailures || 0)} сбоев · PROXY: ${Number(event.controlProxyRecoveries || 0)} восстановлено · Яндекс: ${Number(event.controlYandexRecoveries || 0)} восстановлено`;
}

async function validateWhitelistProposalSnapshot() {
  const snapshot = state.whitelistMonitor.proposalSnapshot;
  if (!snapshot) return true;
  try {
    const data = await apiJson('/api/whitelist-monitor');
    const config = data.config || defaultWhitelistMonitorClientSettings();
    const runtime = data.runtime || {};
    const proxyReady = Number(runtime.controlProxyRecoveries || 0) >= Number(config.controlFailureThreshold || 0);
    const stillValid = snapshot.action === 'activate'
      ? config.actionMode === 'suggest' && runtime.state === 'confirmed' && proxyReady && !runtime.fallbackActive
      : runtime.state === 'normal' && Boolean(runtime.fallbackActive);
    if (stillValid) return true;
    showMessage('Состояние сети изменилось после подготовки черновика. Конфиг не сохранён — подготовьте переключение заново.', {
      severity: 'warning',
    });
    return false;
  } catch (error) {
    showMessage(`Не удалось повторно проверить режим белых списков: ${error?.message || error}`, {
      severity: 'error',
    });
    return false;
  }
}

async function loadWhitelistDomainListDomains() {
  const data = await apiJson('/api/whitelist-monitor/domain-list');
  state.whitelistMonitor.domainList = data;
  renderWhitelistDomainList();
  if (!data.ready || !Array.isArray(data.domains) || !data.domains.length) {
    throw new Error(data.lastError || 'Локальный список разрешённых доменов ещё не готов.');
  }
  return data.domains;
}

function handleWhitelistMonitorPolicyInput(event) {
  const draft = getWhitelistMonitorDraft();
  draft.intervalSeconds = Number(els.whitelistMonitorInterval.value);
  draft.confirmationThreshold = Number(els.whitelistMonitorConfirmations.value);
  draft.recoveryThreshold = Number(els.whitelistMonitorRecoveryConfirmations.value);
  draft.timeoutMs = Number(els.whitelistMonitorTimeout.value);
  draft.proxyGroup = els.whitelistMonitorProxyGroup.value;
  draft.actionMode = els.whitelistMonitorActionMode.value;
  draft.yandexRelayEnabled = els.whitelistMonitorYandexRelayEnabled.value === 'true';
  state.whitelistMonitor.dirty = true;
  state.whitelistMonitor.error = '';
  if (event?.target === els.whitelistMonitorYandexRelayEnabled) {
    renderWhitelistMonitorEndpointList('control');
  }
}

function handleWhitelistMonitorEndpointInput(event) {
  const field = event.target.dataset.whitelistField;
  const row = event.target.closest('[data-whitelist-endpoint-id]');
  if (!field || !row) return;
  const draft = getWhitelistMonitorDraft();
  const key = row.dataset.whitelistEndpointKind === 'positive'
    ? 'positiveEndpoints'
    : 'controlEndpoints';
  const endpoint = draft[key].find((item) => item.id === row.dataset.whitelistEndpointId);
  if (!endpoint) return;
  endpoint[field] = field === 'enabled' ? event.target.checked : event.target.value;
  row.classList.toggle('is-disabled', !endpoint.enabled);
  state.whitelistMonitor.dirty = true;
  state.whitelistMonitor.error = '';
}

function handleWhitelistMonitorEndpointClick(event) {
  const proxyCheckId = event.target.dataset.whitelistProxyCheck;
  if (proxyCheckId) {
    checkWhitelistMonitorProxyEndpoint(proxyCheckId);
    return;
  }
  const endpointId = event.target.dataset.whitelistRemove;
  if (!endpointId) return;
  const row = event.target.closest('[data-whitelist-endpoint-kind]');
  const key = row?.dataset.whitelistEndpointKind === 'positive'
    ? 'positiveEndpoints'
    : 'controlEndpoints';
  const draft = getWhitelistMonitorDraft();
  if (draft[key].length <= 1) {
    state.whitelistMonitor.error = 'В каждой группе должен остаться хотя бы один адрес.';
    renderWhitelistMonitor();
    return;
  }
  draft[key] = draft[key].filter((item) => item.id !== endpointId);
  state.whitelistMonitor.dirty = true;
  state.whitelistMonitor.error = '';
  renderWhitelistMonitorEndpointList(row.dataset.whitelistEndpointKind);
}

function addWhitelistMonitorEndpoint(event) {
  const kind = event.currentTarget.dataset.whitelistAdd;
  const key = kind === 'positive' ? 'positiveEndpoints' : 'controlEndpoints';
  const draft = getWhitelistMonitorDraft();
  if (draft[key].length >= 10) {
    state.whitelistMonitor.error = 'В одной группе можно указать не более 10 адресов.';
    renderWhitelistMonitor();
    return;
  }
  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  draft[key].push({ id, name: 'Новый адрес', url: 'https://', enabled: true });
  state.whitelistMonitor.dirty = true;
  state.whitelistMonitor.error = '';
  renderWhitelistMonitorEndpointList(kind);
  const row = document.querySelector(`[data-whitelist-endpoint-id="${id}"]`);
  row?.querySelector('[data-whitelist-field="name"]')?.select();
}

async function checkWhitelistMonitorProxyEndpoint(endpointId) {
  if (state.whitelistMonitor.proxyCheckingId) return;
  if (state.whitelistMonitor.dirty) {
    showMessage('Сначала сохраните изменения настроек наблюдения.', { severity: 'warning' });
    return;
  }
  state.whitelistMonitor.proxyCheckingId = endpointId;
  delete state.whitelistMonitor.manualProxyResults[endpointId];
  updateWhitelistMonitorEndpointResults();
  try {
    const data = await apiJson('/api/whitelist-monitor/proxy-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'whitelist-monitor',
      },
      body: JSON.stringify({ endpointId }),
    });
    state.whitelistMonitor.manualProxyResults[endpointId] = {
      result: data.result,
      runtimeCheckedAt: Number(state.whitelistMonitor.runtime?.checkedAt || 0),
    };
    if (data.result?.ok === true) {
      showMessage(`Проверка через ${data.proxyGroup}: ${Number(data.result.delay)} мс.`, { severity: 'success' });
    } else {
      showMessage(`Проверка через ${data.proxyGroup} не пройдена: ${data.result?.message || 'нет ответа'}`, { severity: 'error' });
    }
  } catch (error) {
    showMessage(`Проверка через PROXY не запущена: ${error?.message || String(error)}`, { severity: 'error' });
  } finally {
    state.whitelistMonitor.proxyCheckingId = '';
    updateWhitelistMonitorEndpointResults();
  }
}

function restoreWhitelistMonitorDefaults() {
  const enabled = Boolean(state.whitelistMonitor.config?.enabled);
  state.whitelistMonitor.draft = { ...defaultWhitelistMonitorClientSettings(), enabled };
  state.whitelistMonitor.dirty = true;
  state.whitelistMonitor.error = '';
  renderWhitelistMonitorForm();
}

function validateWhitelistMonitorDraft(settings) {
  if (!settings.proxyGroup.trim()) return 'Укажите прокси-группу.';
  if (!['observe', 'suggest', 'automatic'].includes(settings.actionMode || 'observe')) {
    return 'Выберите действие после подтверждения.';
  }
  if (!settings.positiveEndpoints.some((item) => item.enabled)) {
    return 'Включите хотя бы один предположительно разрешённый адрес.';
  }
  if (settings.controlEndpoints.filter((item) => item.enabled).length < settings.controlFailureThreshold) {
    return 'Для сравнения должны быть включены хотя бы два контрольных адреса.';
  }
  const endpoints = [...settings.positiveEndpoints, ...settings.controlEndpoints];
  for (const endpoint of endpoints) {
    if (!endpoint.name.trim()) return 'У каждого адреса должно быть название.';
    try {
      const parsed = new URL(endpoint.url);
      if (parsed.protocol !== 'https:' || !parsed.hostname) throw new Error('invalid URL');
    } catch {
      return `Укажите корректный HTTPS-адрес для «${endpoint.name || 'Без названия'}».`;
    }
  }
  return '';
}

async function postWhitelistMonitorSettings(settings) {
  const data = await apiJson('/api/whitelist-monitor/settings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Mihui-Action': 'whitelist-monitor',
    },
    body: JSON.stringify(settings),
  });
  state.whitelistMonitor.loaded = true;
  state.whitelistMonitor.config = data.config || settings;
  state.whitelistMonitor.runtime = data.runtime || state.whitelistMonitor.runtime;
  state.whitelistMonitor.events = Array.isArray(data.events) ? data.events : state.whitelistMonitor.events;
  state.whitelistMonitor.checking = Boolean(data.job?.running);
  state.whitelistMonitor.draft = cloneWhitelistMonitorSettings(state.whitelistMonitor.config);
  state.whitelistMonitor.dirty = false;
  state.whitelistMonitor.error = '';
  renderWhitelistMonitor();
}

async function applyPendingWhitelistMonitorSettings() {
  const pending = state.whitelistMonitor.pendingSettings;
  if (!pending) return;
  await postWhitelistMonitorSettings(pending);
  state.whitelistMonitor.pendingSettings = null;
  renderWhitelistMonitor();
}

async function toggleWhitelistMonitor() {
  const enabled = els.whitelistMonitorEnabled.checked;
  const settings = cloneWhitelistMonitorSettings(
    state.whitelistMonitor.dirty
      ? getWhitelistMonitorDraft()
      : state.whitelistMonitor.config || defaultWhitelistMonitorClientSettings(),
  );
  settings.enabled = enabled;
  const issue = validateWhitelistMonitorDraft(settings);
  if (issue) {
    els.whitelistMonitorEnabled.checked = !enabled;
    state.whitelistMonitor.error = issue;
    renderWhitelistMonitor();
    return;
  }
  if (!enabled && getWhitelistFallbackRules().length > 0) {
    if (hasUnsavedRouterChanges()) {
      els.whitelistMonitorEnabled.checked = true;
      state.whitelistMonitor.error = 'Сначала сохраните или отмените текущие изменения конфигурации.';
      renderWhitelistMonitor();
      return;
    }
    prepareWhitelistMonitorDisable(settings);
    state.whitelistMonitor.error = '';
    render();
    setActiveSection('review');
    showMessage('Временные правила удалены из черновика. Проверьте и сохраните восстановленный конфиг — после подтверждения Mihomo наблюдение выключится.', {
      severity: 'warning',
    });
    return;
  }
  try {
    await postWhitelistMonitorSettings(settings);
    state.whitelistMonitor.pendingSettings = null;
    showMessage(enabled ? 'Наблюдение за белыми списками включено.' : 'Наблюдение выключено.', {
      severity: 'success',
    });
    if (enabled) await checkWhitelistMonitor({ silent: true });
  } catch (error) {
    els.whitelistMonitorEnabled.checked = !enabled;
    state.whitelistMonitor.error = error?.message || String(error);
    renderWhitelistMonitor();
  }
}

async function saveWhitelistMonitorSettings() {
  const settings = cloneWhitelistMonitorSettings(getWhitelistMonitorDraft());
  settings.enabled = true;
  const issue = validateWhitelistMonitorDraft(settings);
  if (issue) {
    state.whitelistMonitor.error = issue;
    renderWhitelistMonitor();
    return;
  }
  try {
    await postWhitelistMonitorSettings(settings);
    showMessage('Настройки наблюдения сохранены.', { severity: 'success' });
  } catch (error) {
    state.whitelistMonitor.error = error?.message || String(error);
    renderWhitelistMonitor();
  }
}

async function checkWhitelistMonitor(options = {}) {
  if (state.whitelistMonitor.checking || !state.whitelistMonitor.config?.enabled) return;
  state.whitelistMonitor.checking = true;
  state.whitelistMonitor.error = '';
  renderWhitelistMonitor();
  try {
    await apiJson('/api/whitelist-monitor/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Mihui-Action': 'whitelist-monitor',
      },
      body: '{}',
    });
    await pollWhitelistMonitorCheck();
  } catch (error) {
    state.whitelistMonitor.checking = false;
    state.whitelistMonitor.error = error?.message || String(error);
    renderWhitelistMonitor();
    if (!options.silent) {
      showMessage(`Проверка не запущена: ${state.whitelistMonitor.error}`, { severity: 'error' });
    }
  }
}

async function pollWhitelistMonitorCheck(attempt = 0) {
  await new Promise((resolve) => window.setTimeout(resolve, 800));
  await loadWhitelistMonitor({ silent: true });
  if (state.whitelistMonitor.checking && attempt < 40) {
    return pollWhitelistMonitorCheck(attempt + 1);
  }
}

async function loadNodeInventory(options = {}) {
  if (!state.routerApiAvailable || typeof fetch !== 'function') return;
  state.nodeInventoryLoading = true;
  state.nodeInventoryError = '';
  state.nodeInventoryErrorDetail = '';
  state.nodeGroupSelectionsError = '';
  renderNodeInventory();

  try {
    const data = await apiJson('/api/nodes');
    state.mihomoNodes = Array.isArray(data.nodes) ? data.nodes : [];
    state.mihomoGroupSelections = Array.isArray(data.groups) ? data.groups : [];
    state.nodeGroupSelectionsError = data.groupsError || '';
    state.nodeInventoryUpdatedAt = Math.floor(Date.now() / 1000);
  } catch (error) {
    state.mihomoNodes = [];
    state.mihomoGroupSelections = [];
    state.nodeInventoryErrorDetail = error?.message || String(error);
    state.nodeInventoryError = formatNodeInventoryError(state.nodeInventoryErrorDetail);
    state.nodeGroupSelectionsError = state.nodeInventoryError;
  } finally {
    state.nodeInventoryLoading = false;
    render();
  }
}

function formatNodeInventoryError(detail) {
  const text = String(detail || '');
  if (/HTTP\s+404/i.test(text)) return 'Список нод недоступен в текущем сервисе MihUI.';
  if (/failed to fetch|network|connection|ECONN/i.test(text)) return 'Не удалось связаться с Mihomo.';
  return 'Mihomo не ответил на запрос списка нод.';
}

function handleNodeFilterChange() {
  hideMessage();
  state.nodeFilters.search = els.nodeSearchInput.value || '';
  state.nodeFilters.provider = els.nodeProviderFilter.value || '';
  state.nodeFilters.group = els.nodeGroupFilter.value || '';
  state.nodeFilters.protocol = els.nodeProtocolFilter.value || '';
  state.nodeFilters.status = els.nodeStatusFilter.value || '';
  renderNodeInventory();
}

function resetNodeFilters() {
  hideMessage();
  state.nodeFilters = {
    search: '',
    provider: '',
    group: '',
    protocol: '',
    status: '',
  };
  renderNodeInventory();
}

function toggleNodeFilters() {
  state.nodeFiltersCollapsed = !getNodeFiltersCollapsed();
  renderNodeInventory();
  els.nodeFiltersToggleButton.focus();
}

function getNodeFiltersCollapsed() {
  if (state.nodeFiltersCollapsed === null) {
    state.nodeFiltersCollapsed = Boolean(window.matchMedia?.('(max-width: 560px)').matches);
  }
  return state.nodeFiltersCollapsed;
}

function getNodeGroupSelectionsCollapsed() {
  if (state.nodeGroupSelectionsCollapsed === null) {
    state.nodeGroupSelectionsCollapsed = Boolean(window.matchMedia?.('(max-width: 560px)').matches);
  }
  return state.nodeGroupSelectionsCollapsed;
}

async function updateProviderNow(provider) {
  if (!provider?.name || !state.routerApiAvailable || typeof fetch !== 'function') return;
  state.providerUpdatingName = provider.name;
  render();

  try {
    const result = await apiJson('/api/providers/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: provider.name }),
    });
    if (provider.sourceFormat === 'xray-json' && result.adapter?.state === 'partial') {
      showMessage(`Подписка ${provider.name} обновлена частично: ${formatProviderAdapterStatus(result.adapter)}.`, { severity: 'warning' });
    } else {
      showMessage(`Подписка ${provider.name} отправлена на обновление.`);
    }
  } catch (error) {
    const cached = Number(getProviderStatus(provider.name)?.proxyCount) > 0;
    if (provider.sourceFormat === 'xray-json' && error?.data?.adapter?.state === 'error' && cached) {
      showMessage(`Не удалось обновить подписку ${provider.name}. Используется предыдущая версия.`, { severity: 'warning' });
    } else {
      showMessage(`Не удалось обновить подписку ${provider.name}: ${error?.message || error}`, { severity: 'error' });
    }
  } finally {
    await loadProviderStatuses({ silent: true });
    await loadNodeInventory({ silent: true });
    state.providerUpdatingName = '';
    render();
  }
}

async function decodeHappProvider(provider) {
  if (!provider?.url || typeof fetch !== 'function') return;
  state.happDecodeProviderName = provider.name;
  state.happDecodeFeedback = null;
  render();

  try {
    const data = await decodeHappProviderUrl(provider);
    const previousName = provider.name;
    provider.url = data.decryptedUrl || provider.url;
    provider.sourceKind = 'happ';
    provider.hasUrl = true;
    if (data.wrapped && canUseXrayProviderAdapter(provider)) provider.sourceFormat = 'xray-json';
    if (provider.autoName) applyGeneratedProviderName(provider, provider.url, previousName);
    state.happDecodeFeedback = {
      provider,
      severity: 'success',
      message: data.wrapped && provider.sourceFormat === 'xray-json'
        ? 'Happ-ссылка расшифрована. Xray JSON будет преобразован локально.'
        : 'Happ-ссылка расшифрована. Прямой URL подставлен.',
    };
    generateOutput();
    render();
  } catch (error) {
    state.happDecodeFeedback = {
      provider,
      severity: 'error',
      message: `Не удалось расшифровать Happ-ссылку: ${error?.message || error}`,
    };
    showMessage(
      `Не удалось расшифровать Happ ссылку ${provider.name}: ${error?.message || error}. Можно вручную расшифровать на ресурсе`,
      { href: 'https://leeeet.dev/happ-decryptor/', label: 'Happ decryptor' },
    );
  } finally {
    state.happDecodeProviderName = '';
    render();
  }
}

function normalizeHappCryptUrl(value) {
  const source = String(value || '').trim().replace(/^happ\\*:(?:\\?\/){2}/i, 'happ://');
  return /^happ:\/\/crypt\d*\//i.test(source) ? source : '';
}

function extractHappCryptUrl(value) {
  const source = String(value || '').trim();
  const direct = normalizeHappCryptUrl(source);
  if (direct) return direct;
  try {
    const parsed = new URL(source);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    const supportedKeys = new Set(['link', 'uri', 'url', 'target', 'import', 'sub', 'subscription']);
    for (const [key, value] of parsed.searchParams) {
      if (!supportedKeys.has(String(key || '').toLowerCase())) continue;
      let candidate = String(value || '').trim();
      let normalized = normalizeHappCryptUrl(candidate);
      if (normalized) return normalized;
      try {
        candidate = decodeURIComponent(candidate);
      } catch {
        continue;
      }
      normalized = normalizeHappCryptUrl(candidate);
      if (normalized) return normalized;
    }
  } catch {
    return '';
  }
  return '';
}

async function decodeHappProviderUrl(provider) {
  if (!canUseBrowserHappDecryptor()) throw new Error('Расшифровка Happ в браузере недоступна.');
  const sourceUrl = String(provider?.url || '').trim();
  const happUrl = extractHappCryptUrl(sourceUrl);
  if (!happUrl) throw new Error('В ссылке не найден полный адрес happ://crypt*.');
  const result = await decodeHappProviderUrlInBrowser(happUrl);
  return { ...result, wrapped: happUrl !== sourceUrl };
}

async function decodeHappProviderUrlInBrowser(sourceUrl) {
  const decryptor = await loadHappBrowserDecryptor();
  if (typeof decryptor.decryptLink !== 'function') {
    throw new Error('В модуле расшифровки Happ отсутствует функция decryptLink.');
  }
  const decryptedUrl = normalizeBrowserDecodedHappUrl(await decryptor.decryptLink(sourceUrl));
  if (!/^https?:\/\//i.test(decryptedUrl)) {
    throw new Error('Модуль расшифровки Happ не вернул прямую ссылку HTTP/HTTPS.');
  }
  return {
    ok: true,
    decryptedUrl,
    source: 'browser-decryptor',
  };
}

function loadHappBrowserDecryptor() {
  if (!happBrowserDecryptorPromise) {
    happBrowserDecryptorPromise = import(`${HAPP_BROWSER_DECRYPTOR_MODULE}?v=${HAPP_BROWSER_DECRYPTOR_VERSION}`);
  }
  return happBrowserDecryptorPromise;
}

function canUseBrowserHappDecryptor() {
  return typeof fetch === 'function' && window.location?.protocol !== 'file:';
}

function normalizeBrowserDecodedHappUrl(value) {
  const text = String(value || '').trim();
  const addPrefix = 'happ://add/';
  if (text.toLowerCase().startsWith(addPrefix)) {
    return decodeURIComponent(text.slice(addPrefix.length)).trim();
  }
  return text;
}

function parseAndRender() {
  const lines = splitLines(state.originalText);
  const providersSection = findTopSection(lines, 'proxy-providers');
  const groupsSection = findTopSection(lines, 'proxy-groups');
  const rulesSection = findTopSection(lines, 'rules');
  state.hasProvidersSection = Boolean(providersSection);
  state.hasGroupsSection = Boolean(groupsSection);
  state.hasRulesSection = Boolean(rulesSection);
  state.originalConnectionSettings = readConnectionSettings(lines);
  state.connectionSettings = cloneConnectionSettings(state.originalConnectionSettings);

  if (!groupsSection) {
    showMessage('Добавьте раздел proxy-groups на верхнем уровне конфигурации.', {
      severity: 'error',
      actions: [{ label: 'Открыть другой файл', onClick: () => els.fileInput.click() }],
    });
    state.providers = [];
    state.groups = [];
    state.rules = [];
    state.originalProviders = [];
    state.originalGroups = [];
    state.originalRules = [];
    state.originalConnectionSettings = {};
    state.connectionSettings = {};
    state.hasProvidersSection = false;
    state.hasGroupsSection = false;
    state.hasRulesSection = false;
    state.intervalToolsOpen = false;
    state.selectedGroupName = '';
    state.selectedRouteScenarioId = '';
    setOutputText(state.originalText);
    render();
    return;
  }

  state.providers = providersSection ? parseProviders(lines, providersSection) : [];
  state.groups = parseGroups(lines, groupsSection);
  state.rules = rulesSection ? parseRules(lines, rulesSection) : [];
  state.originalProviders = state.providers.map(snapshotProvider);
  state.originalGroups = state.groups.map(snapshotGroup);
  state.originalRules = state.rules.map(snapshotRule);
  syncBulkIntervalInputs();
  hideMessage();
  setOutputText(state.originalText);
  render();
}

function render() {
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  const groupsWithUse = state.groups.filter((group) => group.useStart !== -1);
  const changes = collectChanges(activeProviders);
  const diagnostics = collectDiagnostics(activeProviders);
  state.changeCount = countChanges(changes);

  syncSelectedProvider(activeProviders);
  const fileLabel = getDisplayFileName(state.fileName);
  els.fileMeta.textContent = fileLabel || 'Конфигурация не загружена';
  els.fileMeta.title = state.fileName || '';
  els.providerCount.textContent = String(activeProviders.length);
  renderGroupMetric();
  renderSectionTabs();
  renderInterfaceSettings();
  els.downloadButton.disabled = !state.outputText;
  renderRouterControls();
  els.addProviderButton.disabled = !state.originalText || !state.hasGroupsSection;
  els.addProviderButton.title = state.originalText && state.hasGroupsSection ? 'Добавить подписку' : 'Сначала загрузите конфигурацию с proxy-groups';
  els.addGroupButton.disabled = !state.originalText || !state.hasGroupsSection;
  els.addGroupButton.title = state.originalText && state.hasGroupsSection ? 'Добавить группу' : 'Сначала загрузите конфигурацию с proxy-groups';
  if (els.addRuleButton) {
    els.addRuleButton.disabled = !state.originalText || !state.hasGroupsSection;
    els.addRuleButton.title = state.originalText && state.hasGroupsSection ? 'Добавить правило' : 'Сначала загрузите конфигурацию с proxy-groups';
  }
  els.intervalToolsButton.disabled = !state.originalText || !state.hasGroupsSection;
  els.intervalToolsButton.title = state.originalText && state.hasGroupsSection
    ? 'Массово изменить интервалы подписок'
    : 'Сначала загрузите конфигурацию с proxy-groups';
  renderConfigurationEditorControls();
  renderOutputPreview();

  renderIntervalTools(activeProviders);
  renderOverview(activeProviders, groupsWithUse, changes, diagnostics);
  renderShellStatus(diagnostics);
  renderDiagnostics(diagnostics);
  renderReviewSummary(changes, diagnostics);
  renderConnectionSettings();
  renderChanges(changes);
  renderChangesJumpButton(changes);
  renderProviders(activeProviders);
  renderRulesEditor();
  renderMainGroup(state.groups, activeProviders);
  renderGroups(activeProviders, groupsWithUse);
  renderRuleSetSelector();
  renderNodeInventory();
  renderWhitelistMonitor();
  renderProtectedDns();
}

function renderShellStatus(diagnostics) {
  const errorCount = diagnostics.filter((text) => getDiagnosticSeverity(text) === 'error').length;
  const warningCount = diagnostics.length - errorCount;
  const hasStructuralError = Boolean(state.originalText && !state.hasGroupsSection);
  let validation = 'Проверка недоступна';
  let variant = '';
  let shortLabel = '—';

  if (state.originalText) {
    if (hasStructuralError || errorCount > 0) {
      validation = hasStructuralError ? 'Локальная проверка: ошибка структуры' : `Локальная проверка: ${formatErrorCount(errorCount)}`;
      variant = 'is-danger';
      shortLabel = 'Ошибка';
    } else if (warningCount > 0) {
      validation = `Локальная проверка: ${formatWarningCount(warningCount)}`;
      variant = 'is-warning';
      shortLabel = String(warningCount);
    } else {
      validation = 'Локальная проверка: OK';
      variant = 'is-ok';
      shortLabel = 'OK';
    }
  }

  els.topbarValidation.textContent = validation;
  els.topbarValidation.dataset.shortLabel = shortLabel;
  els.topbarValidation.className = `topbar-validation ${variant}`.trim();
}

function renderOverview(activeProviders, groupsWithUse, changes, diagnostics) {
  const missingConnectionCount = state.originalText ? getMissingConnectionSettings().length : 0;
  const changeCount = countChanges(changes);
  const errors = diagnostics.filter((text) => getDiagnosticSeverity(text) === 'error');
  const warnings = diagnostics.length - errors.length;
  const nodeCount = state.mihomoNodes.length;
  const availableNodeCount = state.mihomoNodes.filter((node) => node.alive === true).length;
  const hasStructuralError = Boolean(state.originalText && !state.hasGroupsSection);
  const attentionItems = [];
  const knownProviderStatuses = activeProviders
    .map((provider) => getProviderStatus(provider.name))
    .filter((status) => status?.proxyCount !== null && status?.proxyCount !== undefined);
  const providersWithNodesCount = knownProviderStatuses.filter((status) => Number(status.proxyCount) > 0).length;
  const providerAttentionItems = state.routerApiAvailable
    ? activeProviders.map((provider) => getProviderAttentionItem(provider)).filter(Boolean)
    : [];

  state.overviewDiagnostics = diagnostics;
  state.overviewProviderAttentionItems = providerAttentionItems;
  renderOverviewHealth();

  els.providerCount.textContent = !state.originalText
    ? 'Нет данных'
    : state.providerStatusLoading
      ? 'Обновляем статусы'
      : knownProviderStatuses.length > 0
        ? `${providersWithNodesCount} из ${activeProviders.length} с нодами`
        : formatConfiguredProviderCount(activeProviders.length);

  els.overviewProvidersSummary.textContent = state.originalText
    ? knownProviderStatuses.length > 0
      ? `${formatProxyCount(knownProviderStatuses.reduce((total, status) => total + (Number(status.proxyCount) || 0), 0))} получено от Mihomo`
      : formatProviderFilterSummary(activeProviders)
    : 'Источники нод';
  els.groupCount.textContent = state.originalText
    ? formatRouteCount(state.groups.length, 'группа', 'группы', 'групп')
    : 'Нет данных';
  els.overviewRoutingSummary.textContent = state.originalText
    ? `${formatRouteCount(groupsWithUse.length, 'группа использует', 'группы используют', 'групп используют')} подписки`
    : 'Распределение трафика';
  els.overviewNodesStatus.textContent = state.routerApiAvailable
    ? state.nodeInventoryLoading
      ? 'Загружаем список'
      : state.nodeInventoryError
        ? 'Статус недоступен'
        : nodeCount > 0
          ? availableNodeCount > 0
            ? `${availableNodeCount} из ${nodeCount} доступны`
            : `${formatProxyCount(nodeCount)} получено`
          : 'Ноды не получены'
    : 'Доступно в MihUI';
  els.overviewNodesStatus.classList.remove('metric-warning', 'metric-danger');
  if (state.routerApiAvailable && state.nodeInventoryError) {
    els.overviewNodesStatus.classList.add('metric-danger');
  } else if (state.routerApiAvailable && !state.nodeInventoryLoading && nodeCount === 0) {
    els.overviewNodesStatus.classList.add('metric-warning');
  }
  els.overviewNodesSummary.textContent = state.routerApiAvailable
    ? state.nodeInventoryLoading
      ? 'Mihomo обновляет данные'
      : state.nodeInventoryError
        ? state.nodeInventoryError
        : nodeCount > 0
          ? 'Список получен от Mihomo'
          : 'Mihomo не вернул ноды'
    : 'Доступно при работе через локальный сервис';
  els.overviewReviewSummary.textContent = hasStructuralError
    ? 'Сначала исправьте структуру конфигурации'
    : errors.length > 0
      ? 'Исправьте ошибки перед сохранением'
      : warnings > 0
        ? `${formatWarningCount(warnings)} перед сохранением`
        : changeCount > 0
          ? `${formatChangeCount(changeCount)} · можно проверять`
          : 'Изменений нет';

  els.overviewConfigSource.textContent = state.originalText ? (state.routerMode ? 'Роутер' : 'Локальный YAML') : '—';
  els.overviewConfigPath.textContent = state.fileName || 'Не открыт';
  els.overviewConfigPath.title = state.fileName || '';
  els.overviewConfigChanges.textContent = state.originalText
    ? changeCount > 0
      ? formatChangeCount(changeCount)
      : 'Без локальных изменений'
    : '—';
  els.overviewConfigChanges.classList.toggle('metric-warning', changeCount > 0);
  els.overviewConfigLoadedLabel.textContent = state.routerMode ? 'Получена с роутера' : 'Открыта в редакторе';
  els.overviewConfigLoadedAt.textContent = state.configLoadedAt ? formatOverviewLoadedAt(state.configLoadedAt) : '—';

  if (state.components.updateCount > 0) {
    attentionItems.push({
      title: 'Доступны обновления компонентов',
      text: getComponentUpdateSummary(),
      severity: 'neutral',
      onClick: openComponentManager,
    });
  }

  providerAttentionItems.forEach((item) => {
    attentionItems.push({
      ...item,
      onClick: () => focusDiagnosticTarget({ type: 'provider', name: item.providerName }),
    });
  });

  if (!state.originalText) {
    attentionItems.push({ section: 'overview', title: 'Конфигурация не загружена', text: 'Откройте файл или конфиг из ядра, чтобы начать.', severity: 'neutral' });
  } else if (hasStructuralError) {
    attentionItems.push({
      title: 'Ошибка структуры конфигурации',
      text: 'Добавьте proxy-groups или откройте другой файл.',
      severity: 'danger',
      onClick: () => els.fileInput.click(),
    });
  } else {
    if (errors.length > 0) {
      attentionItems.push({ section: 'review', title: formatErrorCount(errors.length), text: 'Проверьте маршрутизацию и отсутствующие связи.', severity: 'danger' });
    } else if (warnings > 0) {
      attentionItems.push({ section: 'review', title: formatWarningCount(warnings), text: 'Есть предупреждения по группам или подпискам.', severity: 'warning' });
    }
    if (missingConnectionCount > 0) {
      attentionItems.push({ section: 'review', title: `Рекомендаций: ${missingConnectionCount}`, text: 'Можно включить недостающие настройки подключения.', severity: 'neutral', onClick: focusConnectionSettingsPanel });
    }
    if (changeCount > 0) {
      attentionItems.push({ section: 'review', title: formatChangeCount(changeCount), text: 'Перед сохранением проверьте итоговые изменения.', severity: 'neutral' });
    }
    if (state.routerApiAvailable && state.nodeInventoryError) {
      attentionItems.push({ section: 'nodes', title: 'Серверы недоступны', text: state.nodeInventoryError, severity: 'danger' });
    }
  }

  const attentionOrder = { danger: 0, warning: 1, neutral: 2 };
  attentionItems.sort((left, right) => attentionOrder[left.severity] - attentionOrder[right.severity]);
  els.overviewAttentionList.textContent = '';
  if (attentionItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'overview-attention-empty';
    empty.textContent = 'Сейчас нет срочных действий.';
    els.overviewAttentionList.append(empty);
    return;
  }

  attentionItems.forEach((item) => {
    const button = document.createElement('button');
    const title = document.createElement('strong');
    const text = document.createElement('span');
    const action = document.createElement('span');
    const severityLabel = item.severity === 'danger'
      ? 'Критично'
      : item.severity === 'warning' ? 'Предупреждение' : '';
    button.className = `overview-attention-item is-${item.severity}`;
    button.type = 'button';
    if (item.section) button.setAttribute('data-section-target', item.section);
    button.addEventListener('click', item.onClick || (() => setActiveSection(item.section)));
    if (severityLabel) {
      const severity = document.createElement('span');
      severity.className = 'overview-attention-severity';
      severity.textContent = severityLabel;
      title.append(severity, document.createTextNode(` ${item.title}`));
    } else {
      title.textContent = item.title;
    }
    text.textContent = item.text;
    action.className = 'overview-attention-action';
    action.textContent = 'Посмотреть →';
    button.append(title, text, action);
    els.overviewAttentionList.append(button);
  });
}

function formatConfiguredProviderCount(count) {
  const value = Number(count) || 0;
  const noun = formatRouteCount(value, 'подписка', 'подписки', 'подписок');
  return `${noun} ${value === 1 ? 'настроена' : 'настроены'}`;
}

function renderOverviewHealth() {
  if (!els.overviewHealth) return;
  const diagnostics = state.overviewDiagnostics || [];
  const errorCount = diagnostics.filter((text) => getDiagnosticSeverity(text) === 'error').length;
  const warningCount = diagnostics.length - errorCount;
  const providerAttentionItems = state.overviewProviderAttentionItems || [];
  const providerDangerCount = providerAttentionItems.filter((item) => item.severity === 'danger').length;
  const hasStructuralError = Boolean(state.originalText && !state.hasGroupsSection);
  const services = Object.values(state.serviceHealth.services || {});
  const serviceProblem = state.routerApiAvailable && state.serviceHealth.checkedAt > 0
    && services.some((service) => service.state === 'error' || service.state === 'unavailable');
  const nodesProblem = state.routerApiAvailable && !state.nodeInventoryLoading
    && (Boolean(state.nodeInventoryError) || state.mihomoNodes.length === 0);
  const recommendationCount = state.originalText ? getMissingConnectionSettings().length : 0;
  const summaryParts = [];
  let title = 'Конфигурация готова к работе';
  let variant = '';
  let actionTarget = 'review';
  let actionLabel = 'Открыть проверку';
  let actionProviderName = '';

  if (!state.originalText) {
    title = 'Конфигурация не загружена';
    variant = 'is-muted';
    summaryParts.push('Откройте конфигурацию, чтобы проверить её состояние');
  } else if (hasStructuralError || errorCount > 0) {
    title = 'Конфигурацию нужно исправить';
    variant = 'is-danger';
    summaryParts.push(hasStructuralError ? 'Ошибка структуры' : formatErrorCount(errorCount));
  } else {
    if (state.routerApiAvailable) {
      summaryParts.push(state.serviceHealth.loading && !state.serviceHealth.checkedAt
        ? 'Проверяем сервисы'
        : serviceProblem ? 'Не все сервисы доступны' : 'Сервисы доступны');
    } else {
      summaryParts.push('Структура проверена');
    }
    summaryParts.push(warningCount > 0 ? formatWarningCount(warningCount) : 'ошибок нет');
    if (providerAttentionItems.length > 0) {
      summaryParts.push(formatRouteCount(
        providerAttentionItems.length,
        'подписка требует внимания',
        'подписки требуют внимания',
        'подписок требуют внимания',
      ));
    }
    summaryParts.push(state.changeCount > 0
      ? formatChangeCount(state.changeCount)
      : hasUnsavedRouterChanges() ? 'YAML изменён вручную' : 'изменений нет');
    if (nodesProblem) summaryParts.push(state.nodeInventoryError ? 'ноды недоступны' : 'ноды не получены');
    if (recommendationCount > 0) summaryParts.push(formatRouteCount(recommendationCount, 'рекомендация', 'рекомендации', 'рекомендаций'));
    if (providerDangerCount > 0) {
      title = 'Подписки требуют внимания';
      variant = 'is-danger';
      actionTarget = 'provider';
      actionLabel = 'Открыть подписку';
      actionProviderName = providerAttentionItems.find((item) => item.severity === 'danger')?.providerName || '';
    } else if (serviceProblem || nodesProblem || providerAttentionItems.length > 0) {
      title = serviceProblem ? 'Проверьте состояние сервисов' : 'Система работает, но требуется внимание';
      variant = 'is-warning';
      if (serviceProblem) {
        actionTarget = 'services';
        actionLabel = 'Открыть сервисы';
      } else if (nodesProblem) {
        actionTarget = 'nodes';
        actionLabel = 'Открыть серверы';
      } else {
        actionTarget = 'provider';
        actionLabel = 'Открыть подписку';
        actionProviderName = providerAttentionItems[0]?.providerName || '';
      }
    }
  }

  els.overviewHealth.classList.remove('is-muted', 'is-warning', 'is-danger');
  if (variant) els.overviewHealth.classList.add(variant);
  els.overviewHealthIconUse.setAttribute('href', variant === 'is-warning' || variant === 'is-danger' ? '#icon-warning' : '#icon-check');
  els.overviewHealthTitle.textContent = title;
  els.overviewHealthSummary.textContent = summaryParts.join(' · ');
  els.overviewHealthAction.textContent = actionLabel;
  els.overviewHealthAction.dataset.healthTarget = actionTarget;
  els.overviewHealthAction.dataset.providerName = actionProviderName;
}

function openOverviewHealthTarget() {
  const target = els.overviewHealthAction.dataset.healthTarget;
  if (target === 'provider' && els.overviewHealthAction.dataset.providerName) {
    focusDiagnosticTarget({ type: 'provider', name: els.overviewHealthAction.dataset.providerName });
    return;
  }
  if (target === 'services') {
    openComponentManager();
    return;
  }
  setActiveSection(target === 'nodes' ? 'nodes' : 'review');
}

function formatOverviewLoadedAt(value) {
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderReviewSummary(changes, diagnostics) {
  const changeCount = countChanges(changes);
  const missingConnectionCount = state.originalText ? getMissingConnectionSettings().length : 0;
  const errorCount = diagnostics.filter((text) => getDiagnosticSeverity(text) === 'error').length;
  const warningCount = diagnostics.length - errorCount;
  const kernelCheck = getKernelCheckSummary();
  const hasStructuralError = Boolean(state.originalText && !state.hasGroupsSection);
  const hasRawDraft = state.isEditingConfiguration && getCurrentConfigurationText() !== state.outputText;

  els.reviewWorkflow.classList.toggle('has-review-side', Boolean(state.originalText));
  els.reviewChecklist.textContent = '';
  els.reviewSummaryStatus.textContent = getReviewSummaryStatus(changeCount, missingConnectionCount, errorCount, warningCount);
  renderReviewYamlSummary(changeCount);

  [
    {
      title: 'Локальная проверка',
      value: hasRawDraft ? 'Черновик не разобран' : !state.originalText
        ? 'Нет конфигурации'
        : errorCount > 0
          ? formatErrorCount(errorCount)
          : warningCount > 0
            ? formatWarningCount(warningCount)
            : 'Без ошибок',
      note: hasRawDraft ? 'Локальная проверка обновится после принятия черновика.' : !state.originalText
        ? 'Откройте YAML, чтобы запустить проверку.'
        : errorCount > 0
          ? 'Исправьте блокирующие ошибки перед сохранением.'
          : warningCount > 0
            ? 'Проверьте предупреждения перед сохранением.'
            : 'Синтаксис и обязательные поля корректны.',
      variant: hasRawDraft || !state.originalText ? 'is-muted' : errorCount > 0 ? 'is-danger' : warningCount > 0 ? 'is-warning' : 'is-ok',
      icon: 'review',
    },
    {
      title: 'Структура и связи',
      value: hasRawDraft || !state.originalText ? 'Не проверены' : hasStructuralError ? 'Ошибка структуры' : errorCount > 0 ? 'Требуют внимания' : 'Корректны',
      note: hasRawDraft ? 'Для текущего черновика используйте проверку Mihomo.' : !state.originalText
        ? 'Связи появятся после загрузки конфигурации.'
        : hasStructuralError
          ? 'Отсутствует обязательный раздел proxy-groups.'
          : errorCount > 0
            ? 'Проверьте ссылки между подписками, группами и правилами.'
            : 'Подписки, группы и правила связаны корректно.',
      variant: hasRawDraft || !state.originalText ? 'is-muted' : hasStructuralError || errorCount > 0 ? 'is-danger' : 'is-ok',
      action: diagnostics.length > 0 ? focusDiagnosticsPanel : null,
      icon: 'routing',
    },
    {
      title: 'Проверка Mihomo',
      value: kernelCheck.value,
      note: kernelCheck.note,
      variant: kernelCheck.variant,
      icon: 'nodes',
    },
    {
      title: 'Рекомендации',
      value: missingConnectionCount > 0 ? formatRouteCount(missingConnectionCount, 'настройка', 'настройки', 'настроек') : 'Нет',
      note: missingConnectionCount > 0 ? 'Можно улучшить параметры подключения.' : 'Дополнительных настроек не требуется.',
      variant: missingConnectionCount > 0 ? 'is-warning' : 'is-ok',
      action: missingConnectionCount > 0 ? focusConnectionSettingsPanel : null,
      icon: 'warning',
    },
  ].forEach((item) => {
    els.reviewChecklist.append(createReviewChecklistItem(item));
  });
}

function getReviewSummaryStatus(changeCount, missingConnectionCount, errorCount, warningCount) {
  if (!state.originalText) return 'Конфигурация не загружена';
  const diagnosticsSummary = errorCount > 0 ? formatErrorCount(errorCount) : warningCount > 0 ? formatWarningCount(warningCount) : 'Ошибок нет';
  const recommendationsSummary = missingConnectionCount > 0
    ? formatRouteCount(missingConnectionCount, 'рекомендация', 'рекомендации', 'рекомендаций')
    : 'рекомендаций нет';
  const changesSummary = changeCount > 0
    ? formatChangeCount(changeCount)
    : hasUnsavedRouterChanges() ? 'YAML изменён вручную' : 'изменений нет';
  return `${diagnosticsSummary} · ${recommendationsSummary} · ${changesSummary}`;
}

function renderReviewYamlSummary(changeCount) {
  const text = getCurrentConfigurationText();
  const lineCount = text ? text.split(/\r?\n/).length : 0;
  const size = getUtf8ByteLength(text);
  const hasUnsavedChanges = changeCount > 0 || hasUnsavedRouterChanges();

  els.reviewChangeStatus.textContent = !state.originalText
    ? 'Нет конфигурации'
    : changeCount > 0
      ? formatChangeCount(changeCount)
      : hasUnsavedChanges ? 'YAML изменён вручную' : 'Без локальных изменений';
  els.reviewChangeStatus.classList.toggle('is-warning', hasUnsavedChanges);

  els.reviewYamlStatus.classList.remove('is-ok', 'is-warning', 'is-danger');
  if (!text) {
    els.reviewYamlStatus.textContent = 'Нет YAML для проверки';
  } else if (state.lastConfigCheckText === text && state.lastConfigCheckOk) {
    els.reviewYamlStatus.textContent = 'YAML проверен в Mihomo';
    els.reviewYamlStatus.classList.add('is-ok');
  } else if (state.lastConfigCheckText === text) {
    els.reviewYamlStatus.textContent = 'Mihomo отклонил текущий YAML';
    els.reviewYamlStatus.classList.add('is-danger');
  } else if (!state.routerApiAvailable) {
    els.reviewYamlStatus.textContent = 'Проверка Mihomo недоступна';
  } else {
    els.reviewYamlStatus.textContent = 'YAML ещё не проверен в Mihomo';
    els.reviewYamlStatus.classList.add('is-warning');
  }

  els.reviewYamlMeta.textContent = `Строк: ${lineCount} · Размер: ${formatBackupSize(size) || '0 Б'}`;
}

function getUtf8ByteLength(value) {
  let length = 0;
  for (const char of String(value || '')) {
    const code = char.codePointAt(0);
    length += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return length;
}

function getKernelCheckSummary() {
  const text = getCurrentConfigurationText();
  if (!text) {
    return { value: 'нет данных', note: 'Итоговый YAML пустой', variant: 'is-muted' };
  }
  if (!state.isEditingConfiguration && state.originalText && !state.hasGroupsSection) {
    return { value: 'заблокирована', note: 'Исправьте proxy-groups', variant: 'is-danger' };
  }
  if (!state.routerApiAvailable) {
    return { value: 'недоступна', note: 'Только рядом с Mihomo', variant: 'is-muted' };
  }
  if (state.lastConfigCheckText === text && state.lastConfigCheckOk) {
    return { value: 'YAML принят', note: 'Текущий YAML принят Mihomo', variant: 'is-ok' };
  }
  if (state.lastConfigCheckText === text) {
    return { value: 'не пройдена', note: 'Проверьте сообщение выше', variant: 'is-danger' };
  }
  return { value: 'не проверено', note: 'Нажмите основную кнопку ниже', variant: 'is-warning' };
}

function createReviewChecklistItem(item) {
  const card = document.createElement(item.action ? 'button' : 'div');
  const icon = document.createElement('span');
  const iconSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const iconUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  const copy = document.createElement('span');
  const title = document.createElement('span');
  const value = document.createElement('strong');
  const note = document.createElement('span');

  card.className = `review-check-card review-check-row ${item.variant || ''}`.trim();
  icon.className = 'review-check-icon';
  iconSvg.setAttribute('aria-hidden', 'true');
  iconUse.setAttribute('href', `#icon-${item.icon || 'check'}`);
  iconSvg.append(iconUse);
  icon.append(iconSvg);
  copy.className = 'review-check-copy';
  title.className = 'review-check-title';
  value.className = 'review-check-value';
  note.className = 'review-check-note';
  title.textContent = item.title;
  value.textContent = item.value;
  note.textContent = item.note;
  copy.append(title, value, note);
  card.append(icon, copy);

  if (item.action) {
    card.type = 'button';
    card.addEventListener('click', item.action);
  }

  return card;
}

function formatProviderFilterSummary(providers) {
  const withFilter = providers.filter((provider) => hasOutputValue(provider.filter)).length;
  const withExclude = providers.filter((provider) => hasOutputValue(provider.excludeFilter) || hasOutputValue(provider.excludeType)).length;
  if (withFilter === 0 && withExclude === 0) return 'без фильтров';
  const parts = [];
  if (withFilter > 0) parts.push(`фильтруются: ${withFilter}`);
  if (withExclude > 0) parts.push(`исключения: ${withExclude}`);
  return parts.join(' · ');
}

function renderGroupMetric() {
  els.groupCount.textContent = state.originalText
    ? formatRouteCount(state.groups.length, 'группа', 'группы', 'групп')
    : 'Нет данных';
}

function renderDiagnostics(diagnostics) {
  els.diagnosticsPanel.textContent = '';
  els.rulesStatus.classList.remove('metric-ok', 'metric-warning', 'metric-danger');
  setRulesMetricActionable(false);
  setDownloadWarning('', '');

  if (!state.originalText) {
    els.rulesStatus.textContent = 'нет конфигурации';
    els.diagnosticsPanel.classList.add('hidden');
    return;
  }

  if (diagnostics.length === 0) {
    els.rulesStatus.textContent = 'OK';
    els.rulesStatus.classList.add('metric-ok');
    els.diagnosticsPanel.classList.add('hidden');
    return;
  }

  const errors = diagnostics.filter((text) => getDiagnosticSeverity(text) === 'error');
  const title = document.createElement('strong');
  const body = document.createElement('div');
  const severity = errors.length > 0 ? 'error' : 'warning';
  const statusText = errors.length > 0 ? formatErrorCount(errors.length) : formatWarningCount(diagnostics.length);

  els.rulesStatus.textContent = statusText;
  els.rulesStatus.classList.add(errors.length > 0 ? 'metric-danger' : 'metric-warning');
  setRulesMetricActionable(true);
  setDownloadWarning(statusText, severity);
  title.textContent = state.hasGroupsSection ? 'Проверка связей' : 'Проверка структуры';
  body.className = 'diagnostics-sections';
  getDiagnosticGroups(diagnostics).forEach((group) => {
    const section = document.createElement('section');
    const sectionTitle = document.createElement('div');
    const list = document.createElement('ul');

    section.className = `diagnostics-section is-${group.severity}`;
    sectionTitle.className = 'diagnostics-section-title';
    sectionTitle.textContent = group.title;
    list.className = 'diagnostics-list';
    group.items.forEach((text) => {
      const item = document.createElement('li');
      const target = getDiagnosticTarget(text);
      const action = getDiagnosticAction(text);
      item.className = getDiagnosticSeverity(text) === 'error' ? 'is-error' : 'is-warning';
      item.classList.add('diagnostic-item');
      if (target) {
        const button = document.createElement('button');
        button.className = 'diagnostic-link';
        button.type = 'button';
        appendDiagnosticContent(button, text);
        button.addEventListener('click', () => focusDiagnosticTarget(target));
        item.append(button);
      } else {
        appendDiagnosticContent(item, text);
      }
      if (action) {
        const actionButton = document.createElement('button');
        actionButton.className = 'button compact diagnostic-action';
        actionButton.type = 'button';
        actionButton.textContent = action.label;
        actionButton.addEventListener('click', () => applyDiagnosticFix(action));
        item.append(actionButton);
      }
      list.append(item);
    });
    section.append(sectionTitle, list);
    body.append(section);
  });

  els.diagnosticsPanel.append(title, body);
  els.diagnosticsPanel.classList.remove('hidden');
}

function setDownloadWarning(text, severity) {
  els.downloadWarning.hidden = !text;
  els.downloadWarning.textContent = text ? `Проверьте: ${text}` : '';
  els.downloadWarning.classList.remove('is-warning', 'is-error');
  if (text) els.downloadWarning.classList.add(`is-${severity}`);
}

function appendDiagnosticContent(element, text) {
  getDiagnosticContentParts(text).forEach((part) => {
    const span = document.createElement('span');
    span.textContent = part.text;
    if (part.isName) span.className = 'diagnostic-name';
    element.append(span);
  });
}

function getDiagnosticContentParts(text) {
  const value = String(text || '');
  let match = value.match(/^Подписка (.+?): ссылка совпадает с (.+)\.$/);
  if (match) {
    return [
      { text: 'Подписка ' },
      { text: match[1], isName: true },
      { text: ': ссылка совпадает с ' },
      { text: match[2], isName: true },
      { text: '.' },
    ];
  }

  match = value.match(/^Подписка (.+?): (.+)$/);
  if (match) return [{ text: 'Подписка ' }, { text: match[1], isName: true }, { text: `: ${match[2]}` }];

  match = value.match(/^Группа (.+?): provider (.+?) из use не найден\.$/);
  if (match) {
    return [
      { text: 'Группа ' },
      { text: match[1], isName: true },
      { text: ': provider ' },
      { text: match[2], isName: true },
      { text: ' из use не найден.' },
    ];
  }

  match = value.match(/^Группа (.+?): (.+)$/);
  if (match) return [{ text: 'Группа ' }, { text: match[1], isName: true }, { text: `: ${match[2]}` }];

  match = value.match(/^Rules: цель (.+?) не найдена (.+)$/);
  if (match) return [{ text: 'Rules: цель ' }, { text: match[1], isName: true }, { text: ` не найдена ${match[2]}` }];

  return [{ text: value }];
}

function setRulesMetricActionable(isActionable) {
  els.rulesMetric.classList.toggle('metric-actionable', isActionable);
  els.rulesMetric.setAttribute('data-diagnostics-action', String(isActionable));
  els.rulesMetric.setAttribute('aria-disabled', 'false');
  els.rulesMetric.title = isActionable ? 'Открыть список предупреждений и ошибок' : 'Открыть итоговую проверку';
  els.rulesHint.hidden = false;
  els.rulesHint.textContent = isActionable ? 'Открыть замечания →' : 'Открыть →';
}

function handleRulesMetricKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  focusDiagnosticsPanel();
}

function openOverviewCheck() {
  if (els.rulesMetric.getAttribute('data-diagnostics-action') === 'true') {
    focusDiagnosticsPanel();
    return;
  }
  setActiveSection('review');
}

function focusDiagnosticsPanel() {
  setActiveSection('review', { scroll: false });
  if (els.diagnosticsPanel.classList.contains('hidden')) return;

  els.diagnosticsPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  els.diagnosticsPanel.classList.remove('target-highlight');
  window.setTimeout(() => {
    els.diagnosticsPanel.classList.add('target-highlight');
    els.diagnosticsPanel.querySelector('.diagnostic-link')?.focus();
  }, 0);
}

function focusChangesPanel() {
  setActiveSection('review', { scroll: false });
  if (els.changesPanel.classList.contains('hidden')) return;

  els.changesPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  els.changesPanel.classList.remove('target-highlight');
  window.setTimeout(() => {
    els.changesPanel.classList.add('target-highlight');
  }, 0);
}

function focusReviewSummary() {
  setActiveSection('review', { scroll: false });
  els.reviewSummaryPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  els.reviewSummaryPanel.classList.remove('target-highlight');
  window.setTimeout(() => {
    els.reviewSummaryPanel.classList.add('target-highlight');
    els.reviewSummaryPanel.focus({ preventScroll: true });
  }, 0);
}

function focusConnectionSettingsPanel() {
  setActiveSection('review', { scroll: false });
  if (els.connectionSettingsPanel.classList.contains('hidden')) return;

  els.connectionSettingsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  els.connectionSettingsPanel.classList.remove('target-highlight');
  window.setTimeout(() => {
    els.connectionSettingsPanel.classList.add('target-highlight');
    const toggle = els.connectionSettingsPanel.querySelector('.connection-settings-toggle');
    if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click();
    toggle?.focus({ preventScroll: true });
  }, 200);
}

function renderChangesJumpButton(changes) {
  const count = countChanges(changes);
  state.changeCount = count;

  els.changesJumpButton.hidden = count === 0;
  els.changesJumpButton.disabled = count === 0;
  els.changesJumpButton.textContent = count > 0 ? `Изменения (${count})` : 'Изменения';
  renderMobileFlowActions();
}

function renderMobileFlowActions() {
  const hasValidConfig = Boolean(state.originalText && state.hasGroupsSection);
  const isEditing = state.isEditingConfiguration;
  const saveState = getRouterSaveState();
  els.mobileFlowActions.hidden = !hasValidConfig;
  els.mobileChangesButton.disabled = !hasValidConfig || isEditing || state.changeCount === 0;
  els.mobileChangesButton.querySelector('span').textContent = formatChangeCount(state.changeCount);
  els.mobileReviewButton.disabled = !hasValidConfig || saveState.disabled;
  els.mobileReviewButton.querySelector('span').textContent = saveState.label;
  els.mobileReviewButton.classList.toggle('danger', saveState.tone === 'danger');
  els.mobileDownloadButton.disabled = !hasValidConfig || isEditing || !state.outputText;
  els.mobileReviewButton.title = state.routerMode ? 'Сохранить конфигурацию на роутере' : saveState.label;
}

function renderRecommendationsJumpButton(count) {
  state.recommendationCount = count;
  els.recommendationsJumpButton.hidden = !shouldShowRecommendations(count, state.activeSection);
  els.recommendationsJumpButton.disabled = count === 0;
  els.recommendationsJumpButton.textContent = count > 0 ? `Рекомендации (${count})` : 'Рекомендации';
}

function shouldShowRecommendations(count, activeSection) {
  return count > 0 && activeSection !== 'overview';
}

function getDisplayFileName(fileName) {
  return String(fileName || '').split(/[\\/]/).filter(Boolean).pop() || '';
}

function getDiagnosticGroups(diagnostics) {
  const groups = new Map();
  diagnostics.forEach((text) => {
    const title = getDiagnosticGroupTitle(text);
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(text);
  });

  return [...groups].map(([title, items]) => ({
    title,
    items,
    severity: items.some((text) => getDiagnosticSeverity(text) === 'error') ? 'error' : 'warning',
  }));
}

function getDiagnosticGroupTitle(text) {
  const target = getDiagnosticTarget(text);
  if (target?.type === 'provider') return 'Подписки';
  if (target?.type === 'group' || target?.type === 'groups') return 'Группы';
  if (target?.type === 'rules') return 'Rules';
  return 'Файл';
}

function getDiagnosticSeverity(text) {
  if (String(text) === MISSING_GROUPS_DIAGNOSTIC) return 'error';
  if (String(text).startsWith('Rules:')) return 'error';
  if (/^Группа .+?: provider .+ из use не найден\./.test(String(text))) return 'error';
  if (/^Группа .+?: (?:цикл групп |ссылается на себя в proxies\.|имя совпадает с узлом из proxies\.|имя зарезервировано для встроенного выхода\.)/.test(String(text))) return 'error';
  if (/^proxies: узел .+?: имя зарезервировано для встроенного выхода\.$/.test(String(text))) return 'error';
  if (String(text).includes('имя дублируется')) return 'error';
  if (String(text).includes('группа без имени')) return 'error';
  if (String(text).startsWith('proxy-groups: нет групп')) return 'error';
  return 'warning';
}

function getDiagnosticTarget(text) {
  const providerMatch = String(text).match(/^Подписка (.+?):/);
  if (providerMatch) return { type: 'provider', name: providerMatch[1] };

  const groupMatch = String(text).match(/^Группа (.+?):/);
  if (groupMatch) return { type: 'group', name: groupMatch[1] };

  if (String(text).startsWith('proxy-groups:')) return { type: 'groups' };
  if (String(text).startsWith('Rules:')) return { type: 'rules' };
  return null;
}

function getDiagnosticAction(text) {
  const value = String(text || '');
  if (value === MISSING_GROUPS_DIAGNOSTIC) {
    return { type: 'open-config-file', label: 'Открыть другой файл' };
  }
  let match = value.match(/^Группа (.+?): provider (.+?) из use не найден\.$/);
  if (match) {
    return {
      type: 'remove-missing-provider-use',
      label: 'Убрать из группы',
      groupName: match[1],
      providerName: match[2],
    };
  }

  match = value.match(/^Подписка (.+?): не подключена ни к одной группе use\.$/);
  if (match && state.groups.some((group) => group.useStart !== -1)) {
    return {
      type: 'connect-provider-to-use-groups',
      label: 'Подключить к группам',
      providerName: match[1],
    };
  }

  return null;
}

function applyDiagnosticFix(action) {
  if (!action) return false;

  if (action.type === 'open-config-file') {
    els.fileInput.click();
    return true;
  }

  if (action.type === 'remove-missing-provider-use') {
    const group = findGroupByName(state.groups, action.groupName);
    if (!group) return false;
    const previousLength = group.use.length;
    group.use = group.use.filter((name) => name !== action.providerName);
    if (group.use.length === previousLength) return false;
    generateOutput();
    render();
    return true;
  }

  if (action.type === 'connect-provider-to-use-groups') {
    const provider = state.providers.find((item) => !item.deleted && item.name === action.providerName);
    if (!provider) return false;
    const previousCount = state.groups.reduce((count, group) => count + (group.use.includes(provider.name) ? 1 : 0), 0);
    connectProviderToUseGroups(provider.name);
    const nextCount = state.groups.reduce((count, group) => count + (group.use.includes(provider.name) ? 1 : 0), 0);
    if (nextCount === previousCount) return false;
    state.selectedProviderName = provider.name;
    generateOutput();
    render();
    return true;
  }

  return false;
}

function focusDiagnosticTarget(target) {
  if (target.type === 'provider') {
    setActiveSection('providers', { scroll: false });
    setProviderView('editor');
    const provider = state.providers.find((item) => !item.deleted && item.name === target.name);
    if (provider && state.selectedProviderName !== provider.name) {
      state.selectedProviderName = provider.name;
      render();
    }
  }

  if (target.type === 'groups') {
    setActiveSection('providers', { scroll: false });
    setProviderView('relations');
  }

  if (target.type === 'group') {
    setActiveSection('providers', { scroll: false });
    setProviderView('relations');
  }

  if (target.type === 'rules') {
    setActiveSection('review', { scroll: false });
    els.configurationPreview.open = true;
  }

  const element = findDiagnosticTargetElement(target);
  if (!element) return;

  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  element.classList.remove('target-highlight');
  window.setTimeout(() => {
    element.classList.add('target-highlight');
  }, 0);
}

function findDiagnosticTargetElement(target) {
  if (target.type === 'provider') {
    return [...els.providersList.querySelectorAll('.provider-list-item')]
      .find((item) => item.querySelector('strong')?.textContent === target.name) ||
      [...els.providersList.querySelectorAll('.provider-row')]
      .find((row) => row.querySelector('.provider-card-title')?.textContent === target.name);
  }

  if (target.type === 'group') {
    return els.groupsMatrix;
  }

  if (target.type === 'rules') return els.outputViewer;
  if (target.type === 'groups') return els.groupsMatrix;
  return null;
}

function collectDiagnostics(activeProviders) {
  const diagnostics = [];
  if (!state.originalText) return diagnostics;
  if (!state.hasGroupsSection) return [MISSING_GROUPS_DIAGNOSTIC];

  const providerNames = new Set(activeProviders.map((provider) => normalizeLookupName(provider.name)));
  const groupNames = new Set();
  const exactGroupNames = new Set();
  const exactDirectProxyNames = new Set(getDirectProxyNames());
  const directProxyNames = new Set([...exactDirectProxyNames].map(normalizeLookupName));
  const reservedNames = new Set([...BUILT_IN_OUTBOUNDS].filter((name) => name !== 'GLOBAL'));
  const usedProviders = new Set();

  if (state.groups.length === 0) {
    diagnostics.push('proxy-groups: нет групп маршрутизации.');
  }

  state.groups.forEach((group) => {
    const groupName = normalizeLookupName(group.name);
    if (!group.name) {
      addUniqueDiagnostic(diagnostics, 'proxy-groups: найдена группа без имени.');
    } else if (exactGroupNames.has(group.name)) {
      addUniqueDiagnostic(diagnostics, `Группа ${group.name}: имя дублируется.`);
    } else {
      groupNames.add(groupName);
      exactGroupNames.add(group.name);
    }
    if (reservedNames.has(group.name)) {
      addUniqueDiagnostic(diagnostics, `Группа ${group.name}: имя зарезервировано для встроенного выхода.`);
    }
    if (exactDirectProxyNames.has(group.name)) {
      addUniqueDiagnostic(diagnostics, `Группа ${group.name}: имя совпадает с узлом из proxies.`);
    }
  });

  exactDirectProxyNames.forEach((name) => {
    if (reservedNames.has(name)) {
      addUniqueDiagnostic(diagnostics, `proxies: узел ${name}: имя зарезервировано для встроенного выхода.`);
    }
  });
  collectGroupCycleDiagnostics().forEach((text) => addUniqueDiagnostic(diagnostics, text));

  getRuleTargets().forEach((target) => {
    if (!isKnownOutboundName(target, groupNames, directProxyNames)) {
      addUniqueDiagnostic(diagnostics, `Rules: цель ${target} не найдена среди групп, обычных proxies или встроенных выходов.`);
    }
  });

  state.groups.forEach((group) => {
    group.proxies.forEach((proxyName) => {
      if (!isKnownOutboundName(proxyName, groupNames, directProxyNames)) {
        addUniqueDiagnostic(diagnostics, `Группа ${group.name}: вариант ${proxyName} из proxies не найден.`);
      }
    });

    group.use.forEach((providerName) => {
      const normalizedProviderName = normalizeLookupName(providerName);
      if (providerNames.has(normalizedProviderName)) {
        usedProviders.add(normalizedProviderName);
      } else {
        addUniqueDiagnostic(diagnostics, `Группа ${group.name}: provider ${providerName} из use не найден.`);
      }
    });

    if (isProxyModeGroup(group) && getGroupSource(group) === 'none') {
      addUniqueDiagnostic(diagnostics, `Группа ${group.name}: прокси-режим пустой.`);
    }
  });

  const usesAllProviders = state.groups.some((group) => group.includeAll || group.includeAllProviders);
  if (!usesAllProviders) {
    activeProviders.forEach((provider) => {
      const providerName = normalizeLookupName(provider.name);
      if (providerName && !usedProviders.has(providerName)) {
        addUniqueDiagnostic(diagnostics, `Подписка ${provider.name}: не подключена ни к одной группе use.`);
      }
    });
  }

  collectDuplicateProviderUrls(activeProviders).forEach((text) => {
    addUniqueDiagnostic(diagnostics, text);
  });
  collectProviderUrlDiagnostics(activeProviders).forEach((text) => {
    addUniqueDiagnostic(diagnostics, text);
  });

  return diagnostics;
}

function collectGroupCycleDiagnostics() {
  const diagnostics = [];
  const groupsByName = new Map(state.groups.map((group) => [group.name, group]));
  const visited = new Set();
  const stack = [];
  const visiting = new Map();

  function visit(group) {
    if (visited.has(group.name)) return;
    visiting.set(group.name, stack.length);
    stack.push(group.name);
    group.proxies.forEach((name) => {
      if (name === group.name) {
        addUniqueDiagnostic(diagnostics, `Группа ${group.name}: ссылается на себя в proxies.`);
      } else if (visiting.has(name)) {
        const cycle = [...stack.slice(visiting.get(name)), name];
        addUniqueDiagnostic(diagnostics, `Группа ${name}: цикл групп ${cycle.join(' → ')}.`);
      } else if (groupsByName.has(name)) {
        visit(groupsByName.get(name));
      }
    });
    stack.pop();
    visiting.delete(group.name);
    visited.add(group.name);
  }

  groupsByName.forEach(visit);
  return diagnostics;
}

function collectProviderUrlDiagnostics(activeProviders) {
  const diagnostics = [];

  activeProviders.forEach((provider) => {
    const url = String(provider.url || '').trim();
    if (!url) return;

    const scheme = getUrlScheme(url);
    if (isHappDeepLink(url)) {
      diagnostics.push(`Подписка ${provider.name}: happ://crypt* не является прямой подпиской Mihomo; расшифруйте ссылку кнопкой в редакторе.`);
      return;
    }

    if (scheme === 'incy') {
      diagnostics.push(`Подписка ${provider.name}: incy://import не является прямой подпиской Mihomo; нужен helper или локальный adapter.`);
      return;
    }

    if (PROXY_SHARE_SCHEMES.has(scheme)) {
      diagnostics.push(`Подписка ${provider.name}: ${scheme}:// — это ссылка узла, а не URL proxy-provider; нужен локальный adapter или добавление в proxies.`);
      return;
    }

    const type = String(provider.type || 'http').toLowerCase();
    if (type === 'http' && scheme && scheme !== 'http' && scheme !== 'https') {
      diagnostics.push(`Подписка ${provider.name}: type http требует http/https URL; Mihomo не скачает схему ${scheme}://.`);
    }
  });

  return diagnostics;
}

function getUrlScheme(value) {
  const match = String(value || '').trim().match(/^([A-Za-z][A-Za-z0-9+.-]*):\/\//);
  return match ? match[1].toLowerCase() : '';
}

function isHappDeepLink(value) {
  return Boolean(extractHappCryptUrl(value));
}

function collectDuplicateProviderUrls(activeProviders) {
  const diagnostics = [];
  const providersByUrl = new Map();

  activeProviders.forEach((provider) => {
    const key = normalizeProviderUrl(provider.url);
    if (!key) return;
    if (!providersByUrl.has(key)) providersByUrl.set(key, []);
    providersByUrl.get(key).push(provider);
  });

  providersByUrl.forEach((providers, url) => {
    if (providers.length < 2) return;
    const reference = getDuplicateUrlReferenceProvider(providers, url);
    providers.forEach((provider) => {
      if (provider !== reference) {
        diagnostics.push(`Подписка ${provider.name}: ссылка совпадает с ${reference.name}.`);
      }
    });
  });

  return diagnostics;
}

function getDuplicateUrlReferenceProvider(providers, url) {
  return providers
    .map((provider, index) => ({ provider, index, score: getDuplicateUrlReferenceScore(provider, url) }))
    .sort((left, right) => left.score - right.score || left.index - right.index)[0].provider;
}

function getDuplicateUrlReferenceScore(provider, url) {
  const original = state.originalProviders.find((item) => item.name === provider.originalName || item.name === provider.name);
  if (!provider.isNew && original && normalizeProviderUrl(original.url) === url) return 0;
  if (!provider.isNew && original) return 1;
  if (!provider.isNew) return 2;
  return 3;
}

function normalizeProviderUrl(url) {
  return String(url || '').trim().toLowerCase();
}

function addUniqueDiagnostic(diagnostics, text) {
  if (!diagnostics.includes(text)) diagnostics.push(text);
}

function formatWarningCount(count) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} предупреждение`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${count} предупреждения`;
  return `${count} предупреждений`;
}

function formatErrorCount(count) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} ошибка`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${count} ошибки`;
  return `${count} ошибок`;
}

function getDirectProxyNames() {
  const lines = splitLines(state.originalText);
  const proxiesSection = findTopSection(lines, 'proxies');
  const names = [];
  let proxyIndent = null;
  if (!proxiesSection) return names;

  for (let index = proxiesSection.start + 1; index < proxiesSection.end; index += 1) {
    const itemMatch = lines[index].match(/^(\s*)-\s+/);
    if (itemMatch && proxyIndent === null) proxyIndent = itemMatch[1].length;
    if (itemMatch && itemMatch[1].length !== proxyIndent) continue;
    const blockMatch = lines[index].match(/^\s*-\s+name\s*:\s*(.*)$/);
    if (blockMatch) {
      names.push(cleanScalar(splitYamlScalarProperties(stripYamlComment(blockMatch[1])).value));
      continue;
    }

    const inlineMatch = lines[index].match(/^\s*-\s+(\{.*\})\s*(?:#.*)?$/);
    const inlineMap = inlineMatch ? parseInlineMap(stripYamlComment(inlineMatch[1])) : null;
    if (inlineMap?.has('name')) names.push(cleanScalar(splitYamlScalarProperties(inlineMap.get('name')).value));
    const nameEntry = proxyIndent === null ? null : parseKeyValueLine(lines[index], proxyIndent + 2);
    if (nameEntry?.key === 'name') names.push(cleanScalar(splitYamlScalarProperties(stripYamlComment(nameEntry.value)).value));
  }

  return names.filter((name, index) => name && names.indexOf(name) === index);
}

function isKnownOutboundName(name, groupNames, directProxyNames) {
  const normalizedName = normalizeLookupName(name);
  if (!normalizedName) return true;
  return BUILT_IN_OUTBOUNDS.has(String(name).toUpperCase()) || groupNames.has(normalizedName) || directProxyNames.has(normalizedName);
}

function normalizeLookupName(value) {
  return String(value || '').trim().toLowerCase();
}

function renderConnectionSettings() {
  const expanded = els.connectionSettingsPanel.querySelector('.connection-settings-toggle')?.getAttribute?.('aria-expanded') === 'true';
  els.connectionSettingsPanel.textContent = '';

  if (!state.originalText) {
    renderRecommendationsJumpButton(0);
    els.connectionSettingsPanel.classList.add('hidden');
    return;
  }

  const missing = getMissingConnectionSettings();
  renderRecommendationsJumpButton(missing.length);
  if (missing.length === 0) {
    els.connectionSettingsPanel.classList.add('hidden');
    return;
  }

  const head = document.createElement('div');
  const title = document.createElement('h2');
  const actions = document.createElement('div');
  const summary = document.createElement('span');
  const button = document.createElement('button');
  const toggleButton = document.createElement('button');
  const body = document.createElement('div');
  const grid = document.createElement('div');

  head.className = 'panel-head';
  title.textContent = 'Рекомендации';
  actions.className = 'panel-actions';
  summary.className = 'connection-settings-summary';
  summary.textContent = String(missing.length);
  button.className = 'button primary compact connection-settings-primary';
  button.type = 'button';
  button.textContent = missing.length === 1 ? 'Включить настройку' : 'Включить настройки';
  button.addEventListener('click', addRecommendedConnectionSettings);
  toggleButton.className = 'button compact connection-settings-toggle';
  toggleButton.type = 'button';
  toggleButton.textContent = expanded ? 'Скрыть' : 'Подробнее';
  toggleButton.setAttribute('aria-expanded', String(expanded));
  body.className = 'connection-settings-body';
  body.hidden = !expanded;
  grid.className = 'connection-settings-grid';

  missing.forEach((definition) => {
    const card = document.createElement('article');
    const name = document.createElement('strong');
    const key = document.createElement('span');
    const value = document.createElement('div');
    const explanation = document.createElement('p');
    const recommendation = document.createElement('div');
    const addButton = document.createElement('button');

    card.className = 'connection-setting-card is-missing';
    name.textContent = definition.title;
    key.className = 'connection-setting-key';
    key.textContent = definition.key;
    value.className = 'connection-setting-value';
    value.textContent = 'Не включено';
    explanation.className = 'connection-setting-explanation';
    explanation.textContent = definition.explanation;
    recommendation.className = 'connection-setting-recommendation';
    recommendation.textContent = formatConnectionSettingRecommendation(definition.recommended);

    card.append(name, key, value, explanation, recommendation);
    if (missing.length > 1) {
      addButton.className = 'button compact connection-setting-action';
      addButton.type = 'button';
      addButton.textContent = 'Включить';
      addButton.addEventListener('click', () => addConnectionSetting(definition.key));
      card.append(addButton);
    }
    grid.append(card);
  });

  toggleButton.addEventListener('click', () => {
    const expanded = body.hidden;
    body.hidden = !expanded;
    toggleButton.textContent = expanded ? 'Скрыть' : 'Подробнее';
    toggleButton.setAttribute('aria-expanded', String(expanded));
  });

  actions.append(summary, toggleButton);
  head.append(title, actions);
  body.append(grid, button);
  els.connectionSettingsPanel.append(head, body);
  els.connectionSettingsPanel.classList.remove('hidden');
}

function addConnectionSetting(key) {
  const definition = CONNECTION_SETTING_DEFS.find((setting) => setting.key === key);
  if (!definition || state.connectionSettings[definition.key]?.exists) return;

  state.connectionSettings[definition.key] = {
    exists: true,
    value: definition.recommended,
  };

  generateOutput();
  render();
}

function addRecommendedConnectionSettings() {
  getMissingConnectionSettings().forEach((definition) => {
    state.connectionSettings[definition.key] = {
      exists: true,
      value: definition.recommended,
    };
  });

  generateOutput();
  render();
}

function getMissingConnectionSettings() {
  if (!state.originalText || !state.hasGroupsSection) return [];
  return CONNECTION_SETTING_DEFS.filter((definition) => !state.connectionSettings[definition.key]?.exists);
}

function readConnectionSettings(lines) {
  const result = {};
  lines.forEach((line) => {
    const entry = parseTopLevelKeyValueLine(line);
    if (!entry || !CONNECTION_SETTING_KEYS.has(entry.key)) return;
    result[entry.key] = {
      exists: true,
      value: cleanScalar(entry.value),
    };
  });
  return result;
}

function cloneConnectionSettings(settings) {
  const result = {};
  Object.entries(settings).forEach(([key, setting]) => {
    result[key] = { ...setting };
  });
  return result;
}

function formatConnectionSettingValue(value) {
  const text = String(value ?? '').trim();
  if (text.toLowerCase() === 'true') return 'включено';
  if (text.toLowerCase() === 'false') return 'выключено';
  return text || '(пусто)';
}

function formatConnectionSettingRecommendation(value) {
  const text = String(value ?? '').trim();
  if (text.toLowerCase() === 'true') return 'Рекомендуется включить.';
  if (text.toLowerCase() === 'false') return 'Рекомендуется выключить.';
  return `Рекомендуемое значение: ${formatConnectionSettingValue(value)}.`;
}

function renderChanges(changes) {
  els.changesPanel.textContent = '';

  if (!state.originalText || changes.length === 0) {
    els.changesPanel.classList.add('hidden');
    return;
  }

  const title = document.createElement('h2');
  const summary = document.createElement('span');
  const head = document.createElement('div');
  const body = document.createElement('div');

  title.textContent = 'Что изменится';
  summary.className = 'changes-summary';
  summary.textContent = formatChangeCount(countChanges(changes));
  head.className = 'panel-head';
  head.append(title, summary);
  body.className = 'changes-body';

  changes.forEach((section) => {
    const wrap = document.createElement('div');
    const sectionTitle = document.createElement('div');
    const list = document.createElement('ul');

    wrap.className = 'change-section';
    sectionTitle.className = 'change-section-title';
    sectionTitle.textContent = section.title;
    list.className = 'change-list';
    section.items.forEach((text) => {
      const item = document.createElement('li');
      item.className = getChangeItemClass(text);
      item.textContent = text;
      list.append(item);
    });

    wrap.append(sectionTitle, list);
    body.append(wrap);
  });

  els.changesPanel.append(head, body);
  els.changesPanel.classList.remove('hidden');
}

function getChangeItemClass(text) {
  const value = String(text || '').toLowerCase();
  const classes = ['change-item'];

  if (value.startsWith('удалена ') || value.includes(': отключена ') || value.includes(' отключена подписка ')) {
    classes.push('change-item-remove');
  } else if (
    value.startsWith('добавлена ') ||
    value.startsWith('добавлен ') ||
    value.startsWith('будет добавлен ') ||
    value.includes(': подключена ') ||
    value.includes(' подключена подписка ')
  ) {
    classes.push('change-item-add');
  }

  return classes.join(' ');
}

function collectChanges(activeProviders) {
  if (!state.originalText) return [];

  const sections = [];
  const structuralChanges = [];
  const modelChanges = [];
  ['lgbm-auto-update', 'lgbm-update-interval'].forEach((key) => {
    if (!state.outputText) return;
    const before = splitLines(state.originalText).find((line) => parseTopLevelKeyValueLine(line)?.key === key);
    const after = splitLines(state.outputText).find((line) => parseTopLevelKeyValueLine(line)?.key === key);
    if (before === after) return;
    modelChanges.push(after ? `Будет добавлен параметр ${after.trim()}.` : `Будет удалён параметр ${key}.`);
  });
  const connectionSettingChanges = collectConnectionSettingChanges();
  const providerChanges = collectProviderChanges(activeProviders);
  const ruleChanges = collectRuleChanges();
  const groupUseChanges = collectGroupUseChanges();

  if (!state.hasProvidersSection && activeProviders.length > 0) {
    structuralChanges.push('Будет добавлен раздел подписок.');
  }
  if (!state.hasRulesSection && getActiveRules().length > 0) {
    structuralChanges.push('Будет добавлен раздел rules.');
  }

  if (structuralChanges.length > 0) sections.push({ title: 'Структура конфигурации', items: structuralChanges });
  if (modelChanges.length > 0) sections.push({ title: 'Модель LightGBM', items: modelChanges });
  if (connectionSettingChanges.length > 0) sections.push({ title: 'Параметры подключения', items: connectionSettingChanges });
  if (providerChanges.length > 0) sections.push({ title: 'Подписки', items: providerChanges });
  if (ruleChanges.length > 0) sections.push({ title: 'Правила', items: ruleChanges });
  if (groupUseChanges.length > 0) sections.push({ title: 'Группы', items: groupUseChanges });

  return sections;
}

function collectPendingBulkIntervalChanges(activeProviders) {
  return getPendingBulkIntervalSummaries(activeProviders).map(formatPendingBulkIntervalSummary);
}

function getPendingBulkIntervalSummaries(activeProviders) {
  if (!state.intervalToolsOpen || activeProviders.length === 0) return [];

  const interval = normalizeIntervalInput(els.bulkIntervalInput.value, 60);
  const healthInterval = normalizeIntervalInput(els.bulkHealthIntervalInput.value, 30);
  if (!interval || !healthInterval) return [];

  return [
    createPendingBulkIntervalSummary(
      'обновление подписок',
      interval,
      activeProviders.filter((provider) => !provider.hasInterval || provider.interval !== interval),
      (provider) => provider.interval,
      (provider) => provider.hasInterval,
    ),
    createPendingBulkIntervalSummary(
      'проверка нод',
      healthInterval,
      activeProviders.filter((provider) => !provider.hasHealthCheck || provider.healthInterval !== healthInterval),
      (provider) => provider.healthInterval,
      (provider) => provider.hasHealthCheck,
    ),
  ].filter(Boolean);
}

function createPendingBulkIntervalSummary(label, nextValue, providers, getCurrentValue, hasCurrentValue) {
  if (providers.length === 0) return null;

  return {
    label,
    current: formatPendingBulkCurrentValue(providers, getCurrentValue, hasCurrentValue),
    next: formatDurationValue(nextValue),
    count: providers.length,
  };
}

function formatPendingBulkCurrentValue(providers, getCurrentValue, hasCurrentValue) {
  const values = providers.map((provider) => (hasCurrentValue(provider) ? getCurrentValue(provider) : ''));
  const uniqueValues = [...new Set(values)];

  if (uniqueValues.length === 1) return uniqueValues[0] ? formatDurationValue(uniqueValues[0]) : 'не задано';
  return 'разные значения';
}

function formatPendingBulkIntervalSummary(summary) {
  return `После «Применить ко всем подпискам»: ${summary.label} ${summary.current} → ${summary.next} для ${formatSubscriptionCount(summary.count)}.`;
}

function formatSubscriptionCount(count) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} подписки`;
  return `${count} подписок`;
}

function collectConnectionSettingChanges() {
  const changes = [];

  CONNECTION_SETTING_DEFS.forEach((definition) => {
    const original = state.originalConnectionSettings[definition.key];
    const current = state.connectionSettings[definition.key];
    if (!original?.exists && current?.exists) {
      changes.push(`Добавлена настройка «${definition.title}»: ${formatConnectionSettingValue(current.value)}.`);
    }
  });

  return changes;
}

function collectProviderChanges(activeProviders) {
  const changes = [];
  const originalByName = new Map(state.originalProviders.map((provider) => [provider.name, provider]));
  const activeOriginalNames = new Set();

  activeProviders.forEach((provider) => {
    const original = findOriginalProvider(provider, originalByName);
    if (!original) {
      const groupNames = getProviderUseGroupNames(provider.name);
      const groupText = groupNames.length > 0 ? ` Подключена к группам ${groupNames.join(', ')}.` : '';
      changes.push(`Добавлена подписка ${provider.name}.${groupText}`);
      return;
    }

    activeOriginalNames.add(original.name);

    if (provider.name !== original.name) {
      changes.push(`Подписка ${original.name}: переименована в ${provider.name}.`);
    }

    const current = snapshotProvider(provider, { output: true });
    const changedFields = [
      ...new Set(
        PROVIDER_DIFF_FIELDS
          .filter((field) => current[field.key] !== original[field.key])
          .map((field) => field.label),
      ),
    ];

    if (changedFields.length > 0) {
      changes.push(formatProviderFieldsChange(provider.name, changedFields));
    }
  });

  state.originalProviders.forEach((provider) => {
    if (!activeOriginalNames.has(provider.name)) {
      changes.push(`Удалена подписка ${provider.name}.`);
    }
  });

  return changes;
}

function formatProviderFieldsChange(providerName, changedFields) {
  const verb = changedFields.length === 1 ? 'изменится' : 'изменятся';
  return `У подписки ${providerName} ${verb}: ${changedFields.join(', ')}.`;
}

function findOriginalProvider(provider, originalByName) {
  return originalByName.get(provider.originalName) || originalByName.get(provider.name) || null;
}

function collectGroupUseChanges() {
  const changes = [];
  const originalByName = new Map(state.originalGroups.map((group) => [group.name, group]));
  const originalProviderNames = new Set(state.originalProviders.map((provider) => provider.name));
  const activeOriginalNames = new Set();

  state.groups.forEach((group) => {
    const original = originalByName.get(group.originalName || group.name);
    if (!original) {
      changes.push(`Добавлена группа ${group.name}.`);
      return;
    }
    activeOriginalNames.add(original.name);

    if (group.name !== original.name) {
      changes.push(`Группа ${original.name}: переименована в ${group.name}.`);
    }

    if (group.managedMonitoring && Boolean(group.useLightGBM) !== Boolean(original.useLightGBM)) {
      changes.push(`Группа ${group.name}: LightGBM будет ${group.useLightGBM ? 'включён' : 'выключен'}.`);
    }
    if (group.type !== original.type) {
      changes.push(`Группа ${group.name}: тип изменится с ${original.type || 'не задан'} на ${group.type || 'не задан'}.`);
    }
    if (group.removeResourceCheckKeys?.length) {
      changes.push(`Группа ${group.name}: будут удалены дополнительные проверки ядра (${group.removeResourceCheckKeys.join(', ')}).`);
    }
    if (group.type === 'smart' && (group.testUrl !== original.testUrl || group.expectedStatus !== original.expectedStatus)) {
      changes.push(`Группа ${group.name}: проверка Smart — ${group.testUrl}, HTTP ${group.expectedStatus}.`);
    }

    collectListDiff(original.proxies, group.proxies).added.forEach((name) => {
      changes.push(`В группе ${group.name} добавлен вариант ${name} в proxies.`);
    });

    collectListDiff(original.proxies, group.proxies).removed.forEach((name) => {
      changes.push(`В группе ${group.name} удален вариант ${name} из proxies.`);
    });

    const originalUse = new Set(original.use);
    const currentUse = new Set(group.use);

    group.use.forEach((providerName) => {
      if (!originalUse.has(providerName)) {
        if (!originalProviderNames.has(providerName)) return;
        changes.push(`В группе ${group.name} подключена подписка ${providerName}.`);
      }
    });

    original.use.forEach((providerName) => {
      if (!currentUse.has(providerName)) {
        changes.push(`В группе ${group.name} отключена подписка ${providerName}.`);
      }
    });

    if (
      group.managedMonitoring
      && (
        group.includeAll !== original.includeAll
        || group.includeAllProxies !== original.includeAllProxies
        || group.includeAllProviders !== original.includeAllProviders
        || group.filter !== original.filter
        || group.excludeFilter !== original.excludeFilter
        || group.excludeType !== original.excludeType
        || !resourceMonitorSourceNamesEqual(
          getResourceMonitorGroupSourceNames(group),
          getResourceMonitorGroupSourceNames(original),
        )
      )
    ) {
      changes.push(`Группа ${group.name}: обновлены условия отбора для мониторинга.`);
    }
  });

  state.originalGroups.forEach((group) => {
    if (!activeOriginalNames.has(group.name)) {
      changes.push(`Удалена группа ${group.name}.`);
    }
  });

  return changes;
}

function collectRuleChanges() {
  const changes = [];
  const activeRules = getActiveRules();
  const originalByIndex = new Map(state.originalRules.map((rule) => [rule.originalIndex, rule]));
  const activeOriginalIndexes = new Set();

  activeRules.forEach((rule) => {
    if (rule.isNew || rule.originalIndex === -1) {
      changes.push(`Добавлено правило ${formatRuleSummary(rule)}.`);
      return;
    }

    const original = originalByIndex.get(rule.originalIndex);
    if (!original) return;
    activeOriginalIndexes.add(original.originalIndex);

    const current = snapshotRule(rule);
    if (!rulesAreEqual(current, original)) {
      changes.push(`Правило ${original.originalIndex + 1}: ${formatRuleSummary(original)} → ${formatRuleSummary(current)}.`);
    }
  });

  state.originalRules.forEach((rule) => {
    if (!activeOriginalIndexes.has(rule.originalIndex)) {
      changes.push(`Удалено правило ${rule.originalIndex + 1}: ${formatRuleSummary(rule)}.`);
    }
  });

  if (haveRuleOrderChanged() && !changes.includes('Изменен порядок правил.')) {
    changes.push('Изменен порядок правил.');
  }

  return changes;
}

function haveRulesChanged() {
  return collectRuleChanges().length > 0;
}

function haveRuleOrderChanged() {
  const originalOrder = state.originalRules.map((rule) => rule.originalIndex).filter((index) => index !== -1);
  const currentOrder = getActiveRules().map((rule) => rule.originalIndex).filter((index) => index !== -1);
  if (originalOrder.length !== currentOrder.length) return false;
  return currentOrder.some((value, index) => value !== originalOrder[index]);
}

function rulesAreEqual(left, right) {
  return left.type === right.type
    && left.value === right.value
    && left.target === right.target
    && left.options.join('|') === right.options.join('|');
}

function formatRuleSummary(rule) {
  const type = normalizeRuleType(rule.type);
  const target = rule.target || 'без цели';
  if (type === 'MATCH') return `MATCH → ${target}`;
  return `${type || 'RULE'} ${rule.value || 'без условия'} → ${target}`;
}

function collectListDiff(previous, current) {
  const previousSet = new Set(previous || []);
  const currentSet = new Set(current || []);
  return {
    added: [...currentSet].filter((name) => !previousSet.has(name)),
    removed: [...previousSet].filter((name) => !currentSet.has(name)),
  };
}

function getProviderUseGroupNames(providerName) {
  return state.groups
    .filter((group) => group.useStart !== -1 && group.use.includes(providerName))
    .map((group) => group.name);
}

function parseXrayProviderAdapterUrl(value) {
  const rawUrl = String(value || '').trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isLoopback = host === 'localhost' || host === '::1' || host === '[::1]' || host === '127.0.0.1' || host.startsWith('127.');
    const sourceUrl = parsed.searchParams.get('url') || '';
    const providerName = parsed.searchParams.get('provider') || '';
    if (parsed.protocol !== 'http:' || !isLoopback || parsed.pathname !== '/mihomo/xray/provider.yaml') return null;
    if (!providerName || !/^https?:\/\/\S+$/i.test(sourceUrl)) return null;
    return {
      rawUrl,
      sourceUrl,
      providerName,
      adapterUrl: `${parsed.origin}${parsed.pathname}`,
      sourceKind: parsed.searchParams.get('source') === 'happ' ? 'happ' : 'direct',
    };
  } catch {
    return null;
  }
}

function normalizeXrayProviderAdapterEndpoint(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  try {
    const parsed = new URL(source);
    const host = parsed.hostname.toLowerCase();
    const isLoopback = host === 'localhost' || host === '::1' || host === '[::1]' || host === '127.0.0.1' || host.startsWith('127.');
    if (parsed.protocol !== 'http:' || !isLoopback || parsed.pathname !== '/mihomo/xray/provider.yaml') return '';
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '';
  }
}

function canUseXrayProviderAdapter(provider = null) {
  return Boolean(
    normalizeXrayProviderAdapterEndpoint(state.xrayProviderAdapterUrl)
    || normalizeXrayProviderAdapterEndpoint(provider?.xrayAdapterUrl),
  );
}

function buildXrayProviderAdapterUrl(provider) {
  const endpoint = normalizeXrayProviderAdapterEndpoint(state.xrayProviderAdapterUrl)
    || normalizeXrayProviderAdapterEndpoint(provider?.xrayAdapterUrl);
  if (!endpoint) return '';
  const output = new URL(endpoint);
  output.searchParams.set('provider', String(provider?.name || '').trim());
  output.searchParams.set('url', String(provider?.url || '').trim());
  if (provider?.sourceKind === 'happ') output.searchParams.set('source', 'happ');
  return output.toString();
}

function getProviderOutputUrl(provider) {
  if (provider?.sourceFormat !== 'xray-json') return String(provider?.url || '');
  const currentEndpoint = normalizeXrayProviderAdapterEndpoint(state.xrayProviderAdapterUrl);
  const originalEndpoint = normalizeXrayProviderAdapterEndpoint(provider.xrayAdapterUrl);
  const unchanged = !provider.isNew
    && provider.rawUrl
    && provider.originalSourceFormat === 'xray-json'
    && provider.url === provider.originalSourceUrl
    && (provider.sourceKind || 'direct') === (provider.originalSourceKind || 'direct')
    && provider.name === provider.originalName
    && (!currentEndpoint || currentEndpoint === originalEndpoint);
  if (unchanged) return provider.rawUrl;
  return buildXrayProviderAdapterUrl(provider) || provider.rawUrl || String(provider.url || '');
}

function snapshotProvider(provider, options = {}) {
  const output = Boolean(options.output);
  const type = String(provider.type || 'http').toLowerCase();
  const outputUrl = getProviderOutputUrl(provider);
  const writesUrl = output
    ? provider.isNew
      ? (type === 'http' || provider.hasUrl) && hasOutputValue(outputUrl)
      : provider.hasUrl
    : provider.hasUrl;
  const writesFilter = output && provider.isNew ? hasOutputValue(provider.filter) : provider.hasFilter;
  const writesExcludeFilter = output && provider.isNew ? hasOutputValue(provider.excludeFilter) : provider.hasExcludeFilter;
  const writesExcludeType = output && provider.isNew ? hasOutputValue(provider.excludeType) : provider.hasExcludeType;
  const writesUserAgent = output && provider.isNew ? hasOutputValue(provider.userAgent) : provider.hasUserAgent;
  const writesXHwid = output && provider.isNew ? hasOutputValue(provider.xHwid) : provider.hasXHwid;
  const writesUdp = output && provider.isNew ? provider.udp === true : provider.hasUdp;
  const writesTfo = output && provider.isNew ? provider.tfo === true : provider.hasTfo;
  const writesPath = output
    ? provider.isNew
      ? (type === 'http' || provider.hasPath) && hasOutputValue(provider.path)
      : provider.hasPath
    : provider.hasPath;
  const writesInterval = output ? provider.isNew || provider.hasInterval : provider.hasInterval;

  return {
    name: provider.name || '',
    hasType: Boolean(provider.isNew || provider.hasType),
    type: provider.type || '',
    hasUrl: Boolean(writesUrl),
    url: output ? outputUrl : provider.rawUrl ?? provider.url ?? '',
    hasFilter: Boolean(writesFilter),
    filter: provider.filter || '',
    hasExcludeFilter: Boolean(writesExcludeFilter),
    excludeFilter: provider.excludeFilter || '',
    hasExcludeType: Boolean(writesExcludeType),
    excludeType: provider.excludeType || '',
    hasUserAgent: Boolean(writesUserAgent),
    userAgent: provider.userAgent || '',
    hasXHwid: Boolean(writesXHwid),
    xHwid: provider.xHwid || '',
    customHeaders: normalizeCustomHeaderText(provider.customHeaders),
    hasUdp: Boolean(writesUdp),
    udp: Boolean(provider.udp),
    hasTfo: Boolean(writesTfo),
    tfo: Boolean(provider.tfo),
    hasPath: Boolean(writesPath),
    path: provider.path || '',
    hasInterval: Boolean(writesInterval),
    interval: provider.interval || '',
    hasHealthCheck: Boolean(provider.isNew || provider.hasHealthCheck),
    hasHealthUrl: Boolean(output ? provider.isNew || provider.hasHealthUrl : provider.hasHealthUrl),
    healthUrl: provider.healthUrl || '',
    hasHealthInterval: Boolean(output ? provider.isNew || provider.hasHealthInterval : provider.hasHealthInterval),
    healthInterval: provider.healthInterval || '',
  };
}

function hasOutputValue(value) {
  return String(value || '').trim() !== '';
}

function snapshotGroup(group) {
  return {
    name: group.name || '',
    originalName: group.originalName || group.name || '',
    type: group.type || '',
    useLightGBM: Boolean(group.useLightGBM),
    testUrl: group.testUrl || '',
    expectedStatus: group.expectedStatus || '',
    proxies: group.proxies.slice(),
    use: group.use.slice(),
    includeAll: Boolean(group.includeAll),
    includeAllProxies: Boolean(group.includeAllProxies),
    includeAllProviders: Boolean(group.includeAllProviders),
    filter: group.filter || '',
    excludeFilter: group.excludeFilter || '',
    excludeType: group.excludeType || '',
    managedMonitoring: Boolean(group.managedMonitoring),
    monitorDirectSources: Boolean(group.monitorDirectSources),
    monitorService: group.monitorService || '',
    monitorSourceGroup: getResourceMonitorGroupSourceNames(group)[0] || '',
    monitorSourceGroups: getResourceMonitorGroupSourceNames(group),
  };
}

function snapshotRule(rule) {
  return {
    originalIndex: rule.originalIndex ?? -1,
    type: normalizeRuleType(rule.type),
    value: rule.value || '',
    target: rule.target || '',
    options: (rule.options || []).slice(),
  };
}

function countChanges(changes) {
  return changes.reduce((total, section) => total + section.items.length, 0);
}

function formatChangeCount(count) {
  if (count === 0) return 'Изменений нет';
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} изменение`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${count} изменения`;
  return `${count} изменений`;
}

function renderProviders(activeProviders) {
  els.providerListActionHome.append(els.addProviderButton, els.providerStatusRefreshButton);
  els.providerSearchInput.value = state.providerSearch;
  els.providersList.innerHTML = '';
  els.providersList.classList.toggle('empty-state', activeProviders.length === 0);
  els.providersList.classList.toggle('providers-workbench', activeProviders.length > 0);

  if (!state.originalText) {
    setEmptyState(els.providersList, 'Конфигурация не загружена', 'Загрузите конфигурацию, чтобы увидеть и отредактировать подписки.');
    return;
  }

  if (activeProviders.length === 0) {
    if (state.hasProvidersSection) {
      setEmptyState(els.providersList, 'Нет подписок', 'Добавьте первую подписку.');
    } else {
      setEmptyState(els.providersList, 'Нет раздела proxy-providers', 'Добавьте первую подписку — раздел появится автоматически.');
    }
    return;
  }

  const selectedProvider = getSelectedProvider(activeProviders);
  const providerSearch = state.providerSearch.trim().toLocaleLowerCase('ru-RU');
  const visibleProviders = providerSearch
    ? activeProviders.filter((provider) => {
      const groupNames = getProviderUseGroupNames(provider.name).join(' ');
      return `${provider.name} ${provider.type || ''} ${groupNames}`.toLocaleLowerCase('ru-RU').includes(providerSearch);
    })
    : activeProviders;
  const displayedProvider = visibleProviders.includes(selectedProvider) ? selectedProvider : visibleProviders[0] || selectedProvider;
  els.providersList.classList.toggle('providers-editing', state.providerInspectorEditing);
  const registry = document.createElement('div');
  const tableWrap = document.createElement('div');
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const tbody = document.createElement('tbody');
  const detail = document.createElement('div');

  registry.className = 'providers-registry';
  tableWrap.className = 'providers-table-wrap';
  table.className = 'providers-table';
  thead.innerHTML = '<tr><th>Подписка</th><th>Состояние</th><th>Ноды</th><th>Используется в группах</th><th>Обновлена</th></tr>';

  visibleProviders.forEach((provider) => {
    const index = activeProviders.indexOf(provider);
    tbody.append(createProviderListItem(provider, index, provider === displayedProvider));
  });
  if (visibleProviders.length === 0) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 5;
    emptyCell.className = 'providers-table-empty';
    emptyCell.textContent = 'Подписки по этому запросу не найдены.';
    emptyRow.append(emptyCell);
    tbody.append(emptyRow);
  }
  table.append(thead, tbody);
  tableWrap.append(table);
  registry.append(tableWrap);

  detail.className = 'provider-detail';
  if (state.providerInspectorEditing) {
    detail.classList.add('is-editing');
    detail.append(createProviderEditorHeader(displayedProvider), createProviderEditor(displayedProvider, activeProviders.indexOf(displayedProvider)));
  } else {
    detail.append(createProviderInspector(displayedProvider));
  }
  els.providersList.append(registry, detail);
}

function syncSelectedProvider(activeProviders) {
  const selectedExists = activeProviders.some((provider) => provider.name === state.selectedProviderName);
  state.selectedProviderName = selectedExists ? state.selectedProviderName : activeProviders[0]?.name || '';
}

function getSelectedProvider(activeProviders) {
  return activeProviders.find((provider) => provider.name === state.selectedProviderName) || activeProviders[0] || null;
}

function createProviderListItem(provider, index, isSelected) {
  const row = document.createElement('tr');
  const nameCell = document.createElement('td');
  const nameButton = document.createElement('button');
  const statusCell = document.createElement('td');
  const nodeCell = document.createElement('td');
  const groupsCell = document.createElement('td');
  const updatedCell = document.createElement('td');
  const status = getProviderStatus(provider.name);
  const groups = getProviderUseGroupNames(provider.name);

  row.className = 'provider-list-item';
  row.classList.toggle('is-selected', isSelected);
  row.setAttribute('aria-selected', String(isSelected));
  nameButton.type = 'button';
  nameButton.className = 'provider-name-button';
  nameButton.innerHTML = `<strong></strong><span>${provider.type || 'http'}</span>`;
  nameButton.querySelector('strong').textContent = provider.name || 'Без названия';
  nameButton.setAttribute('aria-label', `Открыть подписку ${index + 1}: ${provider.name || 'Без названия'}`);
  nameCell.append(nameButton);
  statusCell.append(createProviderStatusPill(provider));
  nodeCell.textContent = status?.proxyCount ?? '—';
  groupsCell.textContent = groups.length > 0 ? groups.join(', ') : 'Не используется';
  groupsCell.title = groups.join(', ');
  updatedCell.textContent = formatProviderUpdatedAt(status?.updatedAt) || '—';

  row.append(nameCell, statusCell, nodeCell, groupsCell, updatedCell);
  row.addEventListener('click', () => {
    state.selectedProviderName = provider.name;
    state.providerInspectorEditing = false;
    render();
  });
  return row;
}

function createProviderStatusPill(provider) {
  const pill = document.createElement('span');
  const displayState = getProviderDisplayState(provider);
  const isUpdating = state.providerUpdatingName === provider.name;
  const className = isUpdating || state.providerStatusLoading ? 'is-loading' : displayState.className;
  pill.className = 'provider-status-pill';
  if (className) pill.classList.add(className);
  pill.textContent = isUpdating
    ? 'Обновляется'
    : state.providerStatusLoading
      ? 'Проверяется'
      : displayState.label;
  pill.title = isUpdating || state.providerStatusLoading ? '' : displayState.detail;
  return pill;
}

function createProviderEditorHeader(provider) {
  const header = document.createElement('div');
  const title = document.createElement('div');
  const close = document.createElement('button');
  header.className = 'provider-editor-mode-head';
  title.innerHTML = '<span>Редактирование подписки</span><strong></strong>';
  title.querySelector('strong').textContent = provider?.name || 'Без названия';
  close.className = 'button compact';
  close.type = 'button';
  close.textContent = 'Закрыть редактор';
  close.hidden = Boolean(provider?.isNew);
  close.addEventListener('click', () => {
    state.providerInspectorEditing = false;
    render();
  });
  header.append(title, close);
  return header;
}

function createProviderInspector(provider) {
  const inspector = document.createElement('article');
  if (!provider) return inspector;

  const status = getProviderStatus(provider.name);
  const displayState = getProviderDisplayState(provider);
  const groups = getProviderUseGroupNames(provider.name);
  const head = document.createElement('div');
  const title = document.createElement('div');
  const content = document.createElement('div');
  const actions = document.createElement('div');
  const editButton = document.createElement('button');
  const updateButton = document.createElement('button');
  const removeButton = document.createElement('button');
  const sourceValues = [state.hideProviderUrls ? maskSensitiveUrl(provider.url) || 'Не указан' : provider.url || 'Не указан'];
  if (provider.sourceFormat === 'xray-json') sourceValues.push('Формат: Xray JSON · локальная обработка');
  const updateValues = [
    provider.interval ? `Каждые ${formatDuration(provider.interval)}` : 'Интервал не задан',
    status?.updatedAt ? `Последнее: ${formatProviderUpdatedAt(status.updatedAt)}` : 'Время обновления неизвестно',
  ];
  const adapterSummary = provider.sourceFormat === 'xray-json'
    ? formatProviderAdapterStatus(status?.adapter, status?.proxyCount)
    : '';
  if (adapterSummary) updateValues.push(adapterSummary);

  inspector.className = 'provider-inspector';
  head.className = 'provider-inspector-head';
  title.className = 'provider-inspector-title';
  title.innerHTML = '<strong></strong><span></span>';
  title.querySelector('strong').textContent = provider.name || 'Без названия';
  title.querySelector('span').textContent = provider.type || 'http';
  head.append(title, createProviderStatusPill(provider));

  content.className = 'provider-inspector-content';
  if (displayState.attention) content.append(createProviderAttentionSection(displayState.attention));
  content.append(
    createProviderInspectorSection('Используется в группах', groups.length ? groups : ['Не используется'], 'chips'),
    createProviderInspectorSection('Источник подписки', sourceValues, 'value'),
    createProviderFilterInspectorSection(provider),
    createProviderInspectorSection('Обновление', updateValues, 'list'),
  );

  actions.className = 'provider-inspector-actions';
  editButton.className = 'button primary compact';
  editButton.type = 'button';
  editButton.textContent = 'Редактировать';
  editButton.addEventListener('click', () => openProviderEditDialog(provider));
  updateButton.className = 'button compact';
  updateButton.type = 'button';
  updateButton.textContent = state.providerUpdatingName === provider.name ? 'Обновление...' : 'Обновить';
  updateButton.hidden = !state.routerApiAvailable;
  updateButton.disabled = !state.routerApiAvailable || provider.isNew || state.providerUpdatingName === provider.name;
  updateButton.addEventListener('click', () => updateProviderNow(provider));
  removeButton.className = 'button compact danger';
  removeButton.type = 'button';
  removeButton.textContent = 'Удалить';
  removeButton.addEventListener('click', () => removeProvider(provider));
  actions.append(editButton, updateButton, removeButton);
  inspector.append(head, content, actions);
  return inspector;
}

function createProviderAttentionSection(attention) {
  const section = document.createElement('section');
  const title = document.createElement('span');
  const text = document.createElement('p');
  section.className = `provider-inspector-section provider-inspector-attention is-${attention.severity}`;
  title.textContent = attention.severity === 'danger' ? 'Критично' : 'Предупреждение';
  text.textContent = attention.text;
  section.append(title, text);
  return section;
}

function createProviderInspectorSection(label, values, variant) {
  const section = document.createElement('section');
  const title = document.createElement('span');
  const body = document.createElement('div');
  section.className = 'provider-inspector-section';
  title.textContent = label;
  body.className = `provider-inspector-${variant}`;
  values.forEach((value) => {
    const item = document.createElement(variant === 'list' ? 'span' : variant === 'chips' ? 'span' : 'p');
    item.textContent = value;
    body.append(item);
  });
  section.append(title, body);
  return section;
}

function createProviderFilterInspectorSection(provider) {
  const rules = [
    { label: 'Включать', value: String(provider.filter || '').trim() },
    { label: 'Исключать', value: String(provider.excludeFilter || '').trim() },
  ].filter((rule) => rule.value);

  if (!rules.length) {
    return createProviderInspectorSection('Фильтрация нод', ['Не настроено'], 'list');
  }

  const section = document.createElement('details');
  const summary = document.createElement('summary');
  const title = document.createElement('strong');
  const meta = document.createElement('span');
  const count = document.createElement('span');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const iconUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  const body = document.createElement('div');

  section.className = 'provider-inspector-section provider-inspector-filters';
  section.open = window.matchMedia('(min-width: 981px)').matches;
  summary.className = 'provider-inspector-filter-head';
  title.textContent = 'Фильтрация нод';
  count.textContent = `${rules.length} ${rules.length === 1 ? 'правило' : 'правила'}`;
  icon.classList.add('provider-disclosure-icon');
  icon.setAttribute('aria-hidden', 'true');
  iconUse.setAttribute('href', '#icon-chevron-down');
  icon.append(iconUse);
  meta.append(count, icon);
  summary.append(title, meta);
  body.className = 'provider-inspector-filter-rules';
  rules.forEach((rule) => body.append(createProviderFilterRule(rule)));
  section.append(summary, body);
  return section;
}

function createProviderFilterRule(rule) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const label = document.createElement('span');
  const preview = document.createElement('code');
  const toggle = document.createElement('span');
  const show = document.createElement('span');
  const hide = document.createElement('span');
  const full = document.createElement('code');

  details.className = 'provider-inspector-filter-rule';
  summary.className = 'provider-inspector-filter-rule-head';
  label.className = 'provider-inspector-filter-label';
  label.textContent = rule.label;
  preview.className = 'provider-inspector-filter-preview';
  preview.textContent = rule.value;
  toggle.className = 'provider-inspector-filter-toggle';
  show.className = 'provider-inspector-filter-toggle-show';
  show.textContent = 'Полностью';
  hide.className = 'provider-inspector-filter-toggle-hide';
  hide.textContent = 'Свернуть';
  toggle.append(show, hide);
  summary.append(label, preview, toggle);
  full.className = 'provider-inspector-filter-full';
  full.textContent = rule.value;
  details.append(summary, full);
  return details;
}

function formatDuration(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return `${value} сек`;
  if (seconds % 86400 === 0) return `${seconds / 86400} дн.`;
  if (seconds % 3600 === 0) return `${seconds / 3600} ч`;
  if (seconds % 60 === 0) return `${seconds / 60} мин`;
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} ч ${Math.floor((seconds % 3600) / 60)} мин`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)} мин ${seconds % 60} сек`;
  return `${seconds} сек`;
}

function createProviderEditor(provider, index, options = {}) {
  const row = els.providerTemplate.content.firstElementChild.cloneNode(true);

  if (!provider) return row;

  row.classList.toggle('is-dialog-editor', Boolean(options.dialog));
  row.classList.toggle('is-new', Boolean(provider.highlight));
  row.querySelector('.provider-card-number').textContent = String(index + 1);
  row.querySelector('.provider-card-title').textContent = provider.name || 'Без названия';
  row.querySelector('.provider-card-new').hidden = !provider.isNew;
  renderProviderRuntimeStatus(row, provider);
  bindProviderUrl(row, provider);
  bindProviderSourceFormat(row, provider);
  bindHappDecodeButton(row, provider, options);
  bindProviderName(row, provider, options);
  bindInput(row, '.provider-filter', provider.filter, (value) => updateProvider(provider, 'filter', value));
  bindInput(row, '.provider-exclude-filter', provider.excludeFilter, (value) => updateProvider(provider, 'excludeFilter', value));
  bindExcludeTypeOptions(row, provider, index);
  markExcludeTypeValidity(row, provider);
  bindInput(row, '.provider-user-agent', provider.userAgent, (value) => updateProvider(provider, 'userAgent', value));
  bindInput(row, '.provider-x-hwid', provider.xHwid, (value) => updateProvider(provider, 'xHwid', value));
  bindInput(row, '.provider-custom-headers', provider.customHeaders, (value) => updateProvider(provider, 'customHeaders', value));
  bindHeaderGenerator(row, provider);
  bindCheckbox(row, '.provider-udp', provider.udp, (checked) => updateProvider(provider, 'udp', checked));
  bindCheckbox(row, '.provider-tfo', provider.tfo, (checked) => updateProvider(provider, 'tfo', checked));
  bindInput(row, '.provider-path', provider.path, (value) => updateProvider(provider, 'path', value));
  bindInput(row, '.provider-interval', provider.interval, (value) => updateProvider(provider, 'interval', value));
  bindInput(row, '.provider-health-url', provider.healthUrl, (value) => updateProvider(provider, 'healthUrl', value));
  bindInput(row, '.provider-health-interval', provider.healthInterval, (value) => updateProvider(provider, 'healthInterval', value));
  bindProviderUpdateButton(row, provider);
  const removeButton = row.querySelector('.remove-provider');
  removeButton.setAttribute('aria-label', `Удалить подписку ${provider.name || 'без названия'}`);
  removeButton.addEventListener('click', () => removeProvider(provider));
  return row;
}

function getProviderStatus(providerName) {
  return state.providerStatuses?.[providerName] || null;
}

function formatProviderListMeta(provider) {
  const status = getProviderStatus(provider.name);
  if (state.providerStatusLoading) return 'Статусы загружаются';
  if (status?.proxyCount !== null && status?.proxyCount !== undefined) {
    const format = provider.sourceFormat === 'xray-json' ? ' · Xray JSON' : '';
    return `${formatProxyCount(status.proxyCount)}${format} · ${formatProviderUpdatedAt(status.updatedAt) || 'время неизвестно'}`;
  }
  if (state.routerApiAvailable) return 'Статус не получен';
  return provider.url ? 'URL' : 'Нет ссылки';
}

function bindProviderUrl(root, provider) {
  const input = root.querySelector('.provider-url');
  const revealButton = root.querySelector('.provider-url-reveal-button');
  const decodeStatus = root.querySelector('.provider-url-status');
  let revealed = !state.hideProviderUrls || !provider.url || provider.isNew;
  const renderValue = () => {
    const shouldMask = state.hideProviderUrls && Boolean(provider.url) && !revealed;
    input.type = shouldMask ? 'text' : 'url';
    input.value = shouldMask ? maskSensitiveUrl(provider.url) : provider.url || '';
    input.readOnly = shouldMask;
    input.classList.toggle('is-masked', shouldMask);
    revealButton.hidden = !state.hideProviderUrls || !provider.url;
    revealButton.setAttribute('aria-pressed', String(revealed));
    revealButton.querySelector('span').textContent = revealed ? 'Скрыть' : 'Показать';
  };

  renderValue();
  input.addEventListener('input', () => {
    if (state.happDecodeFeedback?.provider === provider) {
      state.happDecodeFeedback = null;
      decodeStatus.hidden = true;
    }
    updateProvider(provider, 'url', input.value);
  });
  revealButton.addEventListener('click', () => {
    revealed = !revealed;
    renderValue();
    if (revealed) input.focus();
  });
}

function maskSensitiveUrl(value) {
  const source = String(value || '').trim();
  if (!source) return '';
  try {
    const url = new URL(source);
    const segments = url.pathname.split('/').filter(Boolean);
    const visiblePrefix = segments.length > 1 && segments[0].length <= 3 ? `/${segments[0]}` : '';
    return `${url.protocol}//${url.host}${visiblePrefix}/••••••`;
  } catch {
    return '••••••';
  }
}

function formatProviderListBadge(provider) {
  const status = getProviderStatus(provider.name);
  if (state.providerUpdatingName === provider.name) return 'Обновление';
  if (status?.proxyCount !== null && status?.proxyCount !== undefined) return `${status.proxyCount} нод`;
  if (provider.sourceFormat === 'xray-json') return 'Xray JSON';
  return provider.isNew ? 'Новая' : provider.type || 'http';
}

function formatProviderAdapterStatus(adapter, proxyCount = null) {
  if (!adapter || adapter.mode !== 'xray-json') return '';
  if (adapter.state === 'partial') {
    return `${adapter.convertedCount || 0} из ${adapter.sourceCount || 0} · пропущено ${adapter.skippedCount || 0}`;
  }
  if (adapter.state === 'error') {
    return Number(proxyCount) > 0 ? 'Используется предыдущая версия' : 'Преобразование не выполнено';
  }
  if (adapter.state === 'ok') return 'Xray JSON преобразован локально';
  return '';
}

function renderProviderRuntimeStatus(root, provider) {
  const box = root.querySelector('.provider-runtime-status');
  const status = getProviderStatus(provider.name);
  const parts = [];

  if (!state.routerApiAvailable) {
    box.hidden = true;
    return;
  }

  box.hidden = false;
  box.className = 'provider-runtime-status';
  if (state.providerStatusLoading) {
    box.textContent = 'Статус подписки загружается.';
    return;
  }
  if (!status) {
    box.classList.add('is-muted');
    box.textContent = 'Mihomo пока не вернул статус этой подписки.';
    return;
  }

  if (status.proxyCount !== null && status.proxyCount !== undefined) parts.push(formatProxyCount(status.proxyCount));
  if (provider.sourceFormat === 'xray-json') parts.push('Xray JSON');
  if (status.vehicleType || status.type) parts.push(status.vehicleType || status.type);
  const updatedAt = formatProviderUpdatedAt(status.updatedAt);
  if (updatedAt) parts.push(`обновлено ${updatedAt}`);
  const adapter = provider.sourceFormat === 'xray-json' ? status.adapter : null;
  const adapterSummary = formatProviderAdapterStatus(adapter, status.proxyCount);
  if (adapter?.state === 'partial') box.classList.add('is-warning');
  if (adapter?.state === 'error') {
    box.classList.add(Number(status.proxyCount) > 0 ? 'is-warning' : 'is-danger');
  }
  if (adapterSummary) parts.push(adapterSummary);
  box.textContent = parts.join(' · ') || 'Статус получен.';
}

function bindProviderUpdateButton(root, provider) {
  const button = root.querySelector('.provider-update-button');
  const label = button.querySelector('.button-label');
  const isUpdating = state.providerUpdatingName === provider.name;

  button.hidden = !state.routerApiAvailable;
  button.disabled = !state.routerApiAvailable || !provider.name || provider.isNew || isUpdating;
  button.title = state.routerApiAvailable
    ? 'Обновить эту подписку через Mihomo API'
    : 'Доступно только в MihUI на роутере рядом с Mihomo';
  if (label) label.textContent = isUpdating ? 'Обновление...' : 'Обновить подписку';
  button.addEventListener('click', () => updateProviderNow(provider));
}

function bindHappDecodeButton(root, provider, options = {}) {
  const button = root.querySelector('.happ-decode-button');
  const label = button.querySelector('span');
  const status = root.querySelector('.provider-url-status');
  const isVisible = isHappDeepLink(provider.url);
  const isDecoding = state.happDecodeProviderName === provider.name;
  const canDecode = canUseBrowserHappDecryptor();
  const feedback = state.happDecodeFeedback?.provider === provider ? state.happDecodeFeedback : null;

  button.hidden = !isVisible;
  button.disabled = !isVisible || !canDecode || isDecoding;
  button.classList.toggle('is-loading', isDecoding);
  button.setAttribute('aria-busy', isDecoding ? 'true' : 'false');
  button.title = canUseBrowserHappDecryptor()
    ? 'Расшифровать локально в браузере и заменить URL провайдера'
    : 'Браузерный decryptor недоступен';
  if (label) label.textContent = isDecoding ? 'Расшифровка...' : 'Расшифровать Happ';
  status.hidden = !feedback;
  status.className = `provider-url-status${feedback ? ` is-${feedback.severity}` : ''}`;
  status.textContent = feedback?.message || '';
  status.setAttribute('role', feedback?.severity === 'error' ? 'alert' : 'status');
  button.addEventListener('click', async () => {
    await decodeHappProvider(provider);
    if (options.dialog && state.providerEditDraft?.provider === provider) renderProviderEditDialogBody();
  });
}

function formatProxyCount(count) {
  const value = Number(count);
  if (!Number.isFinite(value)) return 'нод неизвестно';
  const lastDigit = value % 10;
  const lastTwoDigits = value % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${value} нода`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${value} ноды`;
  return `${value} нод`;
}

function formatProviderUpdatedAt(value) {
  if (value === null || value === undefined || value === '') return '';
  const date = parseProviderUpdatedAt(value);
  if (!date) return String(value);
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseProviderUpdatedAt(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = typeof value === 'number' ? new Date(value > 100000000000 ? value : value * 1000) : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function getStaleProviderInfo(provider, now = Date.now()) {
  if (!provider?.hasInterval) return null;
  const intervalSeconds = Number(provider.interval);
  if (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0) return null;

  const status = getProviderStatus(provider.name);
  const updatedAt = parseProviderUpdatedAt(status?.updatedAt);
  if (!updatedAt) return null;

  const intervalMs = intervalSeconds * 1000;
  const elapsedMs = Number(now) - updatedAt.getTime();
  if (!Number.isFinite(elapsedMs) || elapsedMs <= intervalMs + PROVIDER_STALE_GRACE_MS) return null;

  return {
    updatedAt: status.updatedAt,
    intervalCount: Math.floor(elapsedMs / intervalMs),
  };
}

function getProviderRuntimeWarnings(provider, now = Date.now()) {
  const status = getProviderStatus(provider?.name);
  if (!status) return [];

  const warnings = [];
  const subscriptionInfo = status.subscriptionInfo || {};
  const expireSeconds = Number(subscriptionInfo.Expire ?? subscriptionInfo.expire);
  const nowMs = Number(now);

  if (Number.isFinite(expireSeconds) && expireSeconds > 0 && Number.isFinite(nowMs)) {
    const expireMs = expireSeconds * 1000;
    const remainingMs = expireMs - nowMs;
    if (remainingMs <= SUBSCRIPTION_EXPIRY_WARNING_MS) {
      warnings.push({
        severity: remainingMs <= 0 ? 'danger' : 'warning',
        title: remainingMs <= 0
          ? `Подписка «${provider.name}» закончилась`
          : `Подписка «${provider.name}» скоро закончится`,
        text: remainingMs <= 0
          ? `Срок действия истёк ${formatSubscriptionDate(expireMs)}.`
          : `Истекает ${formatSubscriptionDate(expireMs)} · осталось ${formatRouteCount(Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))), 'день', 'дня', 'дней')}.`,
      });
    }
  }

  const upload = Math.max(0, Number(subscriptionInfo.Upload ?? subscriptionInfo.upload ?? 0));
  const download = Math.max(0, Number(subscriptionInfo.Download ?? subscriptionInfo.download ?? 0));
  const total = Number(subscriptionInfo.Total ?? subscriptionInfo.total);
  const used = upload + download;
  if (Number.isFinite(total) && total > 0 && Number.isFinite(used) && used / total >= SUBSCRIPTION_TRAFFIC_WARNING_RATIO) {
    const exhausted = used >= total;
    warnings.push({
      severity: exhausted ? 'danger' : 'warning',
      title: exhausted
        ? `Лимит трафика подписки «${provider.name}» исчерпан`
        : `У подписки «${provider.name}» заканчивается трафик`,
      text: exhausted
        ? `Использовано ${Math.round((used / total) * 100)}% · ${formatDataSize(used)} из ${formatDataSize(total)}.`
        : `Использовано ${Math.round((used / total) * 100)}% · осталось ${formatDataSize(total - used)} из ${formatDataSize(total)}.`,
    });
  }

  const groups = getProviderUseGroupNames(provider.name);
  if (status.proxyCount !== null && status.proxyCount !== undefined && Number(status.proxyCount) === 0 && groups.length > 0) {
    warnings.push({
      severity: 'danger',
      title: `Подписка «${provider.name}» не содержит нод`,
      text: `Используется в группах ${formatNameList(groups)}.`,
    });
  }

  return warnings;
}

function getProviderAttentionItem(provider, now = Date.now()) {
  const warnings = getProviderRuntimeWarnings(provider, now);
  const stale = getStaleProviderInfo(provider, now);
  if (stale) {
    warnings.push({
      severity: 'warning',
      text: `Последнее успешное обновление: ${formatProviderUpdatedAt(stale.updatedAt)} · без успешного обновления: ${formatRouteCount(stale.intervalCount, 'интервал', 'интервала', 'интервалов')}.`,
    });
  }
  if (warnings.length === 0) return null;

  return {
    providerName: provider.name,
    title: `Подписка «${provider.name}» требует внимания`,
    text: warnings.map((warning) => warning.text).join(' '),
    severity: warnings.some((warning) => warning.severity === 'danger') ? 'danger' : 'warning',
  };
}

function getProviderDisplayState(provider, now = Date.now()) {
  const status = getProviderStatus(provider?.name);
  const hasNodeCount = status?.proxyCount !== null && status?.proxyCount !== undefined;
  if (provider?.sourceFormat === 'xray-json' && status?.adapter?.state === 'error' && (!hasNodeCount || Number(status.proxyCount) <= 0)) {
    return {
      attention: null,
      className: 'is-danger',
      detail: status.adapter.message || 'Преобразование Xray JSON не выполнено',
      label: 'Не работает',
    };
  }
  const attention = getProviderAttentionItem(provider, now);
  if (attention) {
    return {
      attention,
      className: attention.severity === 'danger' ? 'is-danger' : 'is-warning',
      detail: attention.text,
      label: attention.severity === 'danger' ? 'Критично' : 'Внимание',
    };
  }

  if (hasNodeCount && Number(status.proxyCount) > 0) {
    return { attention: null, className: 'is-live', detail: '', label: 'Работает' };
  }
  if (hasNodeCount) {
    return { attention: null, className: 'is-empty', detail: '', label: 'Нет нод' };
  }
  return { attention: null, className: '', detail: '', label: 'Нет данных' };
}

function formatSubscriptionDate(value) {
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDataSize(value) {
  const bytes = Math.max(0, Number(value));
  if (!Number.isFinite(bytes)) return '—';
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toLocaleString('ru-RU', { maximumFractionDigits: size < 10 && unitIndex > 0 ? 1 : 0 })} ${units[unitIndex]}`;
}

function renderNodeInventory() {
  const isVisible = state.routerMode && state.routerApiAvailable;
  els.nodeInventoryPanel.classList.toggle('hidden', !isVisible);
  els.connectionPanel.classList.toggle('hidden', !isVisible);
  if (!isVisible) {
    if (els.nodeGroupSelections) els.nodeGroupSelections.hidden = true;
    if (els.resourceMonitorPanel) els.resourceMonitorPanel.hidden = true;
    return;
  }

  const nodes = state.mihomoNodes.map(enrichNodeInventoryItem);
  const filtered = nodes.filter(matchesNodeFilters);
  const providerOptions = [...new Set(nodes.map((node) => node.provider).filter(Boolean))].sort(compareText);
  const groupOptions = [...new Set(nodes.flatMap((node) => node.groups).filter(Boolean))].sort(compareText);
  const protocolOptions = [...new Set(nodes.map((node) => node.protocol).filter(Boolean))].sort(compareText);

  replaceFilterOptions(els.nodeProviderFilter, 'Все подписки', providerOptions, state.nodeFilters.provider);
  replaceFilterOptions(els.nodeGroupFilter, 'Все группы', groupOptions, state.nodeFilters.group);
  replaceFilterOptions(els.nodeProtocolFilter, 'Все протоколы', protocolOptions, state.nodeFilters.protocol);
  els.nodeSearchInput.value = state.nodeFilters.search;
  els.nodeStatusFilter.value = state.nodeFilters.status;
  const controlsDisabled = state.nodeInventoryLoading || Boolean(state.nodeInventoryError) || nodes.length === 0;
  const activeFilterCount = Object.values(state.nodeFilters).filter(Boolean).length;
  els.nodeInventoryControls.hidden = Boolean(state.nodeInventoryError) || nodes.length === 0;
  [els.nodeSearchInput, els.nodeProviderFilter, els.nodeGroupFilter, els.nodeProtocolFilter, els.nodeStatusFilter]
    .forEach((control) => { control.disabled = controlsDisabled; });
  els.nodeResetFiltersButton.hidden = controlsDisabled || activeFilterCount === 0;
  els.nodeResetFiltersButton.querySelector('span').textContent = `Сбросить (${activeFilterCount})`;
  const filtersCollapsed = getNodeFiltersCollapsed();
  els.nodeInventoryControls.classList.toggle('is-collapsed', filtersCollapsed);
  els.nodeFiltersToggleButton.setAttribute('aria-expanded', String(!filtersCollapsed));
  els.nodeFiltersToggleSummary.textContent = activeFilterCount > 0
    ? `${activeFilterCount} ${activeFilterCount === 1 ? 'активен' : 'активны'}`
    : 'Все серверы';
  [els.nodeInventoryRefreshButton, els.connectionRefreshButton].forEach((button) => {
    button.hidden = false;
    button.disabled = state.nodeInventoryLoading;
    button.querySelector('span').textContent = state.nodeInventoryLoading
      ? 'Загрузка...'
      : state.nodeInventoryError
        ? 'Повторить'
        : 'Обновить';
  });

  renderNodeInventoryStatus(nodes);
  els.connectionStatus.textContent = els.nodeInventoryStatus.textContent;
  els.connectionStatus.className = els.nodeInventoryStatus.className;

  renderNodeGroupSelections(nodes);
  renderResourceMonitor();
  renderNodeInventorySummary(nodes, filtered);
  els.nodeInventoryList.innerHTML = '';

  if (state.nodeInventoryLoading) {
    els.nodeInventoryList.classList.add('empty-state');
    setEmptyState(els.nodeInventoryList, 'Загрузка нод', 'Mihomo отдает текущий список подписок и нод.');
    return;
  }

  if (state.nodeInventoryError) {
    els.nodeInventoryList.classList.add('empty-state');
    setEmptyState(els.nodeInventoryList, 'Ноды недоступны', state.nodeInventoryError);
    const retry = document.createElement('button');
    retry.className = 'button compact';
    retry.type = 'button';
    retry.textContent = 'Повторить загрузку';
    retry.addEventListener('click', () => loadNodeInventory({ silent: false }));
    els.nodeInventoryList.querySelector('.empty-state-content')?.append(retry);
    return;
  }

  if (nodes.length === 0) {
    els.nodeInventoryList.classList.add('empty-state');
    setEmptyState(els.nodeInventoryList, 'Ноды не найдены', 'Mihomo не вернул текущий список нод.');
    return;
  }

  if (filtered.length === 0) {
    els.nodeInventoryList.classList.add('empty-state');
    setEmptyState(els.nodeInventoryList, 'Ничего не найдено', 'Измените поиск или фильтры.');
    return;
  }

  els.nodeInventoryList.classList.remove('empty-state');
  filtered.forEach((node) => {
    els.nodeInventoryList.append(createNodeInventoryCard(node));
  });
}

function renderNodeGroupSelections(nodes) {
  const panel = els.nodeGroupSelections;
  if (!panel) return;

  if (state.nodeInventoryError || state.nodeInventoryLoading || nodes.length === 0) {
    panel.hidden = true;
    panel.textContent = '';
    return;
  }

  panel.hidden = false;
  panel.textContent = '';

  if (state.nodeGroupSelectionsError) {
    panel.classList.add('empty-state');
    setEmptyState(panel, 'Выбор групп недоступен', state.nodeGroupSelectionsError);
    return;
  }

  const items = getNodeGroupSelectionItems(nodes);
  if (items.length === 0) {
    panel.classList.add('empty-state');
    setEmptyState(panel, 'Выбор в группах', 'Группы появятся после загрузки конфига и ответа Mihomo.');
    return;
  }

  const head = document.createElement('div');
  const title = document.createElement('strong');
  const meta = document.createElement('span');
  const headActions = document.createElement('div');
  const toggle = document.createElement('button');
  const list = document.createElement('div');
  const knownCount = items.filter((item) => item.isKnown).length;
  const collapsed = getNodeGroupSelectionsCollapsed();

  panel.classList.remove('empty-state');
  head.className = 'node-group-selection-head';
  title.textContent = 'Текущий выбор в группах';
  meta.textContent = `${knownCount} из ${items.length}`;
  headActions.className = 'node-group-selection-head-actions';
  toggle.className = 'button ghost compact node-group-selection-toggle';
  toggle.type = 'button';
  toggle.textContent = collapsed ? 'Показать' : 'Скрыть';
  toggle.setAttribute('aria-expanded', String(!collapsed));
  toggle.addEventListener('click', () => {
    state.nodeGroupSelectionsCollapsed = !state.nodeGroupSelectionsCollapsed;
    renderNodeGroupSelections(nodes);
    els.nodeGroupSelections.querySelector('.node-group-selection-toggle')?.focus();
  });
  list.className = 'node-group-selection-list';
  list.hidden = collapsed;
  items.forEach((item) => list.append(createNodeGroupSelectionCard(item)));
  headActions.append(meta, toggle);
  head.append(title, headActions);
  panel.append(head, list);
}

function getNodeGroupSelectionItems(nodes) {
  const selectionByName = new Map(
    state.mihomoGroupSelections
      .filter((item) => item?.name)
      .map((item) => [normalizeLookupName(item.name), item]),
  );
  const nodeByName = new Map(nodes.map((node) => [normalizeLookupName(node.name), node]));
  const configGroups = state.groups.filter((group) => group.name);
  const groups = configGroups.length > 0
    ? configGroups.map((group) => ({ name: group.name, type: group.type }))
    : state.mihomoGroupSelections.map((group) => ({ name: group.name, type: group.type }));

  return orderNodeGroupSelectionGroups(groups).map((group) => {
    const selection = selectionByName.get(normalizeLookupName(group.name));
    const isSmart = String(selection?.type || '').trim().toLowerCase() === 'smart';
    const selectedName = String(selection?.now || '');
    const selectedNode = nodeByName.get(normalizeLookupName(selectedName));
    const selected = selection?.selected || {};
    const selectedType = selectedNode?.protocol || formatNodeProtocol(selected.type);
    const selectedStatusSource = selectedNode || selected;
    const selectedDelay = selectedNode?.delay ?? normalizeNodeDelay(selected.delay);

    return {
      groupName: group.name,
      groupType: group.type || selection?.type || 'group',
      smartFixed: isSmart && typeof selection?.fixed === 'string'
        ? selection.fixed
        : '',
      selectedName,
      selectedDisplayName: isSmart && selection?.fixed === '' && selectedName === 'Smart - Select'
        ? 'Автоматический выбор'
        : selectedNode?.displayName || stripNodeFlagEmoji(selectedName) || 'не выбрано',
      selectedType,
      statusKey: getNodeStatusKey(selectedStatusSource),
      statusText: formatNodeStatus(selectedStatusSource),
      delay: selectedDelay,
      optionCount: Array.isArray(selection?.all) ? selection.all.length : null,
      options: Array.isArray(selection?.all) ? selection.all.map((name) => String(name || '')).filter(Boolean) : [],
      isKnown: Boolean(selection),
    };
  });
}

function orderNodeGroupSelectionGroups(groups) {
  const mainGroup = findMainGroup(state.groups);
  if (!mainGroup?.name) return groups;

  const mainName = normalizeLookupName(mainGroup.name);
  const childOrder = new Map(
    getExplicitGroupOptions(mainGroup).map((name, index) => [normalizeLookupName(name), index + 1]),
  );

  return groups
    .map((group, index) => ({ group, index }))
    .sort((left, right) => {
      const leftName = normalizeLookupName(left.group.name);
      const rightName = normalizeLookupName(right.group.name);
      const leftOrder = leftName === mainName ? 0 : childOrder.get(leftName) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = rightName === mainName ? 0 : childOrder.get(rightName) ?? Number.MAX_SAFE_INTEGER;

      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return left.index - right.index;
    })
    .map((item) => item.group);
}

function createNodeGroupSelectionCard(item) {
  const card = document.createElement('article');
  const titleRow = document.createElement('div');
  const title = document.createElement('strong');
  const meta = document.createElement('span');
  const current = document.createElement('div');
  const label = document.createElement('span');
  const name = document.createElement('span');
  const badges = document.createElement('div');

  card.className = 'node-group-selection-card';
  card.classList.toggle('is-missing', !item.isKnown);
  titleRow.className = 'node-group-selection-title';
  title.textContent = item.groupName || 'Без названия';
  meta.textContent = formatNodeGroupSelectionMeta(item);
  current.className = 'node-group-selection-current';
  label.className = 'node-group-selection-label';
  label.textContent = item.smartFixed ? 'Закреплено' : 'Сейчас';
  name.className = 'node-group-selection-name';
  name.textContent = item.isKnown ? item.selectedDisplayName : 'нет данных Mihomo';
  badges.className = 'node-badges';

  if (item.isKnown && item.selectedName) {
    badges.append(createNodeBadge(formatNodeGroupChoiceType(item), 'is-protocol'));
    if (item.statusKey !== 'unknown') badges.append(createNodeBadge(item.statusText, `is-${item.statusKey}`));
    if (item.delay !== null) badges.append(createNodeBadge(`${item.delay} ms`, ''));
  } else {
    badges.append(createNodeBadge(item.isKnown ? 'не выбрано' : 'нет в API', item.isKnown ? '' : 'is-dead'));
  }

  titleRow.append(title, meta);
  current.append(label, name);
  card.append(titleRow, current, badges);
  if (item.smartFixed) {
    const actions = document.createElement('div');
    const button = document.createElement('button');
    const isBusy = state.nodeGroupSelectingName === item.groupName;
    actions.className = 'node-group-selection-actions';
    button.className = 'button compact';
    button.type = 'button';
    button.textContent = isBusy ? 'Включение…' : 'Включить автовыбор';
    button.disabled = Boolean(state.nodeGroupSelectingName);
    button.addEventListener('click', () => enableSmartGroupAuto(item.groupName));
    actions.append(button);
    card.append(actions);
  } else if (isSelectableNodeGroup(item)) {
    const actions = document.createElement('div');
    const choiceLabel = document.createElement('label');
    const choiceText = document.createElement('span');
    const select = document.createElement('select');
    const button = document.createElement('button');
    const isBusy = state.nodeGroupSelectingName === item.groupName;

    actions.className = 'node-group-selection-actions';
    choiceLabel.className = 'node-group-selection-choice';
    choiceText.textContent = 'Активный вариант';
    select.setAttribute('aria-label', `Активный вариант группы ${item.groupName}`);
    item.options.forEach((optionName) => {
      const option = document.createElement('option');
      option.value = optionName;
      option.textContent = stripNodeFlagEmoji(optionName) || optionName;
      select.append(option);
    });
    select.value = item.selectedName;
    select.disabled = isBusy;
    button.className = 'button compact';
    button.type = 'button';
    button.textContent = isBusy ? 'Переключение…' : 'Сменить';
    const syncButton = () => {
      button.disabled = isBusy || !select.value || select.value === item.selectedName;
    };
    select.addEventListener('change', syncButton);
    button.addEventListener('click', () => selectNodeGroup(item.groupName, select.value));
    syncButton();
    choiceLabel.append(choiceText, select);
    actions.append(choiceLabel, button);
    card.append(actions);
  }
  return card;
}

function isSelectableNodeGroup(item) {
  const type = String(item?.groupType || '').trim().toLowerCase();
  return item?.isKnown && ['select', 'selector'].includes(type) && Array.isArray(item.options) && item.options.length > 0;
}

async function selectNodeGroup(groupName, proxyName) {
  if (!groupName || !proxyName || state.nodeGroupSelectingName) return;
  state.nodeGroupSelectingName = groupName;
  renderNodeInventory();
  try {
    const data = await apiJson('/api/groups/select', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group: groupName, name: proxyName }),
    });
    await loadNodeInventory({ silent: true });
    showMessage(`Группа ${groupName}: активен ${data.now || proxyName}.`, { severity: 'success' });
  } catch (error) {
    await loadNodeInventory({ silent: true });
    showMessage(
      error?.data?.uncertain
        ? `Mihomo не подтвердил переключение группы ${groupName}.`
        : `Не удалось переключить группу ${groupName}.`,
      { severity: 'error', details: error?.message || String(error) },
    );
  } finally {
    state.nodeGroupSelectingName = '';
    renderNodeInventory();
  }
}

async function enableSmartGroupAuto(groupName) {
  if (!groupName || state.nodeGroupSelectingName) return;
  state.nodeGroupSelectingName = groupName;
  renderNodeInventory();
  try {
    await apiJson('/api/groups/auto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group: groupName }),
    });
    await loadNodeInventory({ silent: true });
    showMessage(`Группа ${groupName}: автовыбор Smart включён.`, { severity: 'success' });
  } catch (error) {
    await loadNodeInventory({ silent: true });
    showMessage(`Не удалось включить автовыбор группы ${groupName}.`, {
      severity: 'error',
      details: error?.message || String(error),
    });
  } finally {
    state.nodeGroupSelectingName = '';
    renderNodeInventory();
  }
}

function formatNodeGroupSelectionMeta(item) {
  const parts = [item.groupType || 'group'];
  if (item.optionCount !== null) parts.push(formatRouteCount(item.optionCount, 'вариант', 'варианта', 'вариантов'));
  return parts.join(' · ');
}

function formatNodeGroupChoiceType(item) {
  if (BUILT_IN_OUTBOUNDS.has(String(item.selectedName || '').toUpperCase())) return 'встроенный выход';
  return item.selectedType && item.selectedType !== 'UNKNOWN' ? item.selectedType : 'вариант';
}

function enrichNodeInventoryItem(node) {
  const name = String(node.name || '');
  const provider = String(node.provider || '');
  const protocol = formatNodeProtocol(node.type);
  const flagCode = getNodeFlagCode(name);
  const flagEmoji = getNodeFlagEmoji(name);
  const useNativeFlagEmoji = Boolean(flagEmoji && shouldUseNativeFlagEmoji());
  return {
    name,
    displayName: flagCode ? stripNodeFlagEmoji(name) : name,
    provider,
    protocol,
    groups: getProviderUseGroupNames(provider),
    alive: node.alive,
    udp: node.udp,
    delay: normalizeNodeDelay(node.delay),
    flagCode,
    flagEmoji: useNativeFlagEmoji ? flagEmoji : '',
    flagImage: !useNativeFlagEmoji && flagCode ? getNodeFlagDataUri(flagCode) : '',
  };
}

function matchesNodeFilters(node) {
  const query = normalizeNodeSearch(state.nodeFilters.search);
  if (state.nodeFilters.provider && node.provider !== state.nodeFilters.provider) return false;
  if (state.nodeFilters.group && !node.groups.includes(state.nodeFilters.group)) return false;
  if (state.nodeFilters.protocol && node.protocol !== state.nodeFilters.protocol) return false;
  if (state.nodeFilters.status && getNodeStatusKey(node) !== state.nodeFilters.status) return false;
  if (!query) return true;

  return normalizeNodeSearch([node.name, node.provider, node.protocol, node.groups.join(' ')].join(' ')).includes(query);
}

function renderNodeInventorySummary(nodes, filtered) {
  const summary = els.nodeInventorySummary.closest('.node-inventory-summary');

  if (state.nodeInventoryLoading || state.nodeInventoryError || nodes.length === 0) {
    summary.hidden = true;
    return;
  }

  summary.hidden = false;
  els.nodeInventorySummary.textContent = getNodeInventorySummaryText(nodes, filtered);
}

function getNodeInventorySummaryText(nodes, filtered) {
  const providerCount = new Set(nodes.map((node) => node.provider).filter(Boolean)).size;
  const filteredProviderCount = new Set(filtered.map((node) => node.provider).filter(Boolean)).size;
  const protocolCount = new Set(nodes.map((node) => node.protocol).filter(Boolean)).size;
  const filteredProtocolCount = new Set(filtered.map((node) => node.protocol).filter(Boolean)).size;
  return [
    `Серверы: ${filtered.length} из ${nodes.length}`,
    `Подписки: ${filteredProviderCount} из ${providerCount}`,
    `Протоколы: ${filteredProtocolCount} из ${protocolCount}`,
  ].join(' · ');
}

function renderNodeInventoryStatus(nodes) {
  const { availableCount, unavailableCount, unknownCount } = getNodeInventoryStatusCounts(nodes);
  const updatedAt = state.nodeInventoryUpdatedAt ? formatServiceHealthTime(state.nodeInventoryUpdatedAt) : '';
  els.nodeInventoryStatus.classList.remove('is-success', 'is-warning', 'is-danger');

  if (state.nodeInventoryLoading) {
    els.nodeInventoryStatus.textContent = 'Получаем актуальный список из Mihomo...';
    return;
  }

  if (state.nodeInventoryError) {
    els.nodeInventoryStatus.textContent = state.nodeInventoryError;
    els.nodeInventoryStatus.classList.add('is-danger');
    return;
  }

  if (nodes.length === 0) {
    els.nodeInventoryStatus.textContent = 'Mihomo не вернул текущий список нод';
    els.nodeInventoryStatus.classList.add('is-warning');
    return;
  }

  const parts = [`${availableCount} из ${nodes.length} доступны`];
  if (unavailableCount > 0) parts.push(`${unavailableCount} без ответа`);
  if (unknownCount > 0) parts.push(`${unknownCount} без статуса`);
  if (updatedAt) parts.push(`обновлено ${updatedAt}`);
  els.nodeInventoryStatus.textContent = parts.join(' · ');
  els.nodeInventoryStatus.classList.add(unavailableCount > 0 || unknownCount > 0 ? 'is-warning' : 'is-success');
}

function getNodeInventoryStatusCounts(nodes) {
  const availableCount = nodes.filter((node) => node.alive === true).length;
  const unavailableCount = nodes.filter((node) => node.alive === false).length;
  return {
    availableCount,
    unavailableCount,
    unknownCount: nodes.length - availableCount - unavailableCount,
  };
}

function replaceFilterOptions(select, allLabel, values, selected) {
  select.textContent = '';
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = allLabel;
  select.append(allOption);

  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.append(option);
  });

  select.value = values.includes(selected) ? selected : '';
  if (select.value !== selected) {
    if (select === els.nodeProviderFilter) state.nodeFilters.provider = '';
    if (select === els.nodeGroupFilter) state.nodeFilters.group = '';
    if (select === els.nodeProtocolFilter) state.nodeFilters.protocol = '';
  }
}

function createNodeInventoryCard(node) {
  const card = document.createElement('article');
  const flag = document.createElement('button');
  const body = document.createElement('div');
  const titleRow = document.createElement('div');
  const title = document.createElement('button');
  const badges = document.createElement('div');
  const meta = document.createElement('div');
  const groups = document.createElement('div');
  const protocolBadge = createNodeProtocolBadge(node);
  const hasFlag = Boolean(node.flagEmoji || node.flagImage);

  card.className = 'node-card';
  card.classList.toggle('has-inline-flag', !hasFlag);
  card.dataset.nodeName = node.name;
  card.dataset.nodeProvider = node.provider;
  body.className = 'node-card-body';
  titleRow.className = 'node-card-title';
  title.type = 'button';
  title.className = 'node-name-button';
  title.textContent = node.displayName || 'Без названия';
  title.title = 'Настроить filter или exclude-filter по имени ноды';
  title.setAttribute('aria-label', `Настроить filter или exclude-filter по имени ноды ${node.displayName || node.name}`);
  title.addEventListener('click', () => showNodeNameAction(card, node, title));
  badges.className = 'node-badges';
  badges.append(
    protocolBadge,
    createNodeBadge(formatNodeStatus(node), `is-${getNodeStatusKey(node)}`),
  );
  if (node.delay !== null) badges.append(createNodeBadge(`${node.delay} ms`, ''));
  if (node.udp === true) badges.append(createNodeBadge('UDP', ''));
  meta.className = 'node-card-meta';
  meta.textContent = node.provider || 'Без подписки';
  groups.className = 'node-card-groups';
  groups.textContent = node.groups.length ? `Группы: ${node.groups.join(', ')}` : 'Не подключена к use-группе';

  titleRow.append(title, badges);
  body.append(titleRow, meta, groups);
  if (hasFlag) {
    flag.className = node.flagEmoji ? 'node-flag is-emoji' : 'node-flag';
    flag.type = 'button';
    flag.title = 'Настроить filter или exclude-filter по имени ноды';
    flag.setAttribute('aria-label', `Настроить filter или exclude-filter для ноды ${node.displayName || node.name}`);
    if (node.flagEmoji) {
      flag.textContent = node.flagEmoji;
    } else if (flag.style) {
      flag.style.backgroundImage = `url("${node.flagImage}")`;
    }
    flag.addEventListener('click', () => showNodeNameAction(card, node, flag));
    card.append(flag, body);
  } else {
    card.append(body);
  }
  return card;
}

function createNodeProtocolBadge(node) {
  const badge = document.createElement('button');
  badge.type = 'button';
  badge.className = 'node-badge node-badge-button is-protocol';
  badge.textContent = node.protocol || 'UNKNOWN';
  badge.title = 'Фильтровать список или добавить exclude-type';
  badge.setAttribute(
    'aria-label',
    `Настроить действия для протокола ${node.protocol || 'UNKNOWN'} у ноды ${node.displayName || node.name}`,
  );
  badge.addEventListener('click', () => showNodeProtocolAction(badge.closest('.node-card'), node, badge));
  return badge;
}

function createNodeBadge(text, className) {
  const badge = document.createElement('span');
  badge.className = className ? `node-badge ${className}` : 'node-badge';
  badge.textContent = text;
  return badge;
}

function showNodeNameAction(card, node, trigger) {
  if (!card) return;
  closeNodeActionForms();

  const provider = getNodeActionProvider(node);
  if (!provider) {
    showMessage(`Подписка ${node.provider || 'без имени'} не найдена в текущем конфиге.`);
    return;
  }

  const panel = createNodeActionPanel('Настройка по названию', provider.name);
  const label = document.createElement('label');
  const labelText = document.createElement('span');
  const input = document.createElement('input');
  const impact = document.createElement('p');
  const actions = document.createElement('div');
  const keepButton = document.createElement('button');
  const excludeButton = document.createElement('button');
  const cancelButton = document.createElement('button');

  label.className = 'node-action-field';
  labelText.textContent = 'Текст для правила';
  input.type = 'text';
  input.value = suggestNodeNameFilter(node);
  input.autocomplete = 'off';
  impact.className = 'node-action-impact';
  actions.className = 'node-action-buttons';
  keepButton.type = 'button';
  keepButton.className = 'button compact';
  keepButton.textContent = 'Добавить в filter';
  excludeButton.type = 'button';
  excludeButton.className = 'button compact';
  excludeButton.textContent = 'Добавить в exclude-filter';
  cancelButton.type = 'button';
  cancelButton.className = 'button compact ghost';
  cancelButton.textContent = 'Отмена';

  const updateImpact = () => {
    impact.textContent = formatNodeNameRuleImpact(provider.name, input.value);
  };
  input.addEventListener('input', updateImpact);
  keepButton.addEventListener('click', () => applyNodeNameFilter(provider, 'filter', input.value, node));
  excludeButton.addEventListener('click', () => applyNodeNameFilter(provider, 'excludeFilter', input.value, node));
  cancelButton.addEventListener('click', () => {
    closeNodeActionForms();
    trigger?.focus();
  });
  label.append(labelText, input);
  actions.append(keepButton, excludeButton, cancelButton);
  panel.append(label, impact, actions);
  card.append(panel);
  updateImpact();
  input.focus();
  input.select();
}

function showNodeProtocolAction(card, node, trigger) {
  if (!card) return;
  closeNodeActionForms();

  const provider = getNodeActionProvider(node);
  if (!provider) {
    showMessage(`Подписка ${node.provider || 'без имени'} не найдена в текущем конфиге.`);
    return;
  }

  const protocol = String(node.protocol || '').trim();
  const excludeType = protocol.toLowerCase();
  const panel = createNodeActionPanel(`Протокол ${protocol || 'UNKNOWN'}`, provider.name);
  const impact = document.createElement('p');
  const actions = document.createElement('div');
  const filterButton = document.createElement('button');
  const excludeButton = document.createElement('button');
  const cancelButton = document.createElement('button');

  actions.className = 'node-action-buttons';
  impact.className = 'node-action-impact';
  impact.textContent = formatNodeProtocolImpact(provider.name, protocol);
  filterButton.type = 'button';
  filterButton.className = 'button compact';
  filterButton.textContent = `Показать ${protocol || 'UNKNOWN'} в списке`;
  excludeButton.type = 'button';
  excludeButton.className = 'button compact';
  excludeButton.textContent = `Добавить exclude-type: ${excludeType || 'unknown'}`;
  cancelButton.type = 'button';
  cancelButton.className = 'button compact ghost';
  cancelButton.textContent = 'Отмена';

  filterButton.addEventListener('click', () => applyNodeProtocolScreenFilter(protocol, node));
  excludeButton.addEventListener('click', () => applyNodeProtocolExclude(provider, excludeType, node));
  cancelButton.addEventListener('click', () => {
    closeNodeActionForms();
    trigger?.focus();
  });
  actions.append(filterButton, excludeButton, cancelButton);
  panel.append(impact, actions);
  card.append(panel);
}

function createNodeActionPanel(title, providerName) {
  const panel = document.createElement('form');
  const head = document.createElement('div');
  const titleEl = document.createElement('strong');
  const providerEl = document.createElement('span');

  panel.className = 'node-card-action';
  panel.addEventListener('submit', (event) => event.preventDefault());
  head.className = 'node-action-head';
  titleEl.textContent = title;
  providerEl.textContent = `Подписка: ${providerName}`;
  head.append(titleEl, providerEl);
  panel.append(head);
  return panel;
}

function closeNodeActionForms() {
  els.nodeInventoryList.querySelectorAll('.node-card-action').forEach((panel) => panel.remove());
}

function getNodeActionProvider(node) {
  return state.providers.find((provider) => !provider.deleted && provider.name === node.provider) || null;
}

function applyNodeNameFilter(provider, key, rawValue, node) {
  const value = String(rawValue || '').trim();
  if (!value) {
    showMessage('Введите текст для правила.');
    return;
  }

  const impact = getNodeNameRuleImpact(provider.name, value);
  if (impact.valid === false) {
    showMessage('Проверьте выражение: оно не распознаётся.', { severity: 'error' });
    return;
  }
  if (applyNodeProviderRule(provider, key, value) === null) return;
  state.selectedProviderName = provider.name;
  render();
  focusNodeActionTrigger(node, 'name');
  showMessage(
    `Подписка ${provider.name}: в ${key === 'filter' ? 'filter' : 'exclude-filter'} добавлено «${value}» · ${impact.valid === null ? 'совпадения проверит Mihomo' : `совпадений: ${impact.matches.length}`}.`,
    { severity: 'success' },
  );
}

function applyNodeProtocolScreenFilter(protocol, node) {
  state.nodeFilters.protocol = protocol;
  renderNodeInventory();
  focusNodeActionTrigger(node, 'protocol');
  showMessage(`Список нод отфильтрован по протоколу ${protocol}. Конфиг не изменён.`);
}

function applyNodeProtocolExclude(provider, protocol, node) {
  if (!ALLOWED_EXCLUDE_TYPES.has(protocol)) {
    showMessage(`Протокол ${protocol || 'unknown'} нельзя добавить в исключения.`);
    return;
  }

  const impact = getNodeProtocolImpact(provider.name, protocol);
  if (applyNodeProviderRule(provider, 'excludeType', protocol) === null) return;
  state.selectedProviderName = provider.name;
  render();
  focusNodeActionTrigger(node, 'protocol');
  showMessage(
    `Подписка ${provider.name}: добавлено exclude-type: ${protocol} · совпадений: ${impact.matches.length}.`,
    { severity: 'success' },
  );
}

function applyNodeProviderRule(provider, key, value) {
  const nextValue = key === 'excludeType'
    ? appendPipeValue(provider[key], value)
    : appendNodeNamePattern(provider[key], value);
  const text = state.outputText;
  if (!text) {
    showMessage(validateModel()[0] || 'Нет итогового YAML для изменения фильтра.', { severity: 'error' });
    return null;
  }
  const newline = text.match(/\r\n?|\n/)?.[0] || '\n';
  const lines = text.split(newline);
  const section = findTopSection(lines, 'proxy-providers');
  const headers = [];
  for (let i = section?.start + 1; i < section?.end; i++) {
    if (isProviderHeaderLine(lines[i]) && parseKeyValueLine(lines[i], 2).key === provider.name) headers.push(i);
  }
  if (headers.length !== 1) {
    showMessage(`Не удалось однозначно найти подписку ${provider.name} в YAML.`, { severity: 'error' });
    return null;
  }
  const [yamlKey, flag] = {
    filter: ['filter', 'hasFilter'],
    excludeFilter: ['exclude-filter', 'hasExcludeFilter'],
    excludeType: ['exclude-type', 'hasExcludeType'],
  }[key];
  const start = headers[0] + 1;
  let i = start;
  while (i < section.end && !isProviderHeaderLine(lines[i]) && parseKeyValueLine(lines[i], 4)?.key !== yamlKey) i++;
  if (i < section.end && !isProviderHeaderLine(lines[i])) {
    lines[i] = replaceYamlLineValue(lines[i], formatScalar(nextValue));
  } else {
    lines.splice(start, 0, `    ${yamlKey}: ${formatScalar(nextValue)}`);
  }
  provider[key] = nextValue;
  provider[flag] = true;
  setOutputText(lines.join(newline));
  return nextValue;
}

function getNodeNameRuleImpact(providerName, rawPattern) {
  const pattern = String(rawPattern || '').trim();
  const nodes = state.mihomoNodes.filter((node) => String(node.provider || '') === providerName);
  if (!pattern) return { matches: [], total: nodes.length, valid: true };

  try {
    const expressions = pattern.split('`').map(compileNodeNamePattern);
    if (expressions.some((expression) => expression === null)) {
      return { matches: [], total: nodes.length, valid: null };
    }
    return {
      matches: nodes.filter((node) => expressions.some((expression) => expression.test(String(node.name || '')))),
      total: nodes.length,
      valid: true,
    };
  } catch {
    return { matches: [], total: nodes.length, valid: false };
  }
}

function compileNodeNamePattern(pattern) {
  let source = pattern;
  const flags = new Set();
  let modifier;
  while ((modifier = source.match(/^\(\?([ims]*)(?:-([ims]+))?\)/)) && (modifier[1] || modifier[2])) {
    for (const flag of modifier[1]) flags.add(flag);
    for (const flag of modifier[2] || '') flags.delete(flag);
    source = source.slice(modifier[0].length);
  }
  // Leave .NET-specific syntax and character classes to Mihomo's regexp2 engine.
  if (/\\[a-z0-9]|\(\?(?![:=!])|-\[|\[\^?\]/i.test(source)) return null;
  return new RegExp(source, [...flags].join(''));
}

function formatNodeNameRuleImpact(providerName, pattern) {
  const impact = getNodeNameRuleImpact(providerName, pattern);
  if (impact.valid === false) return 'Не удалось посчитать совпадения: проверьте выражение.';
  if (impact.valid === null) return 'Предпросмотр этого выражения недоступен. При сохранении конфигурацию проверит Mihomo.';
  const examples = impact.matches.slice(0, 3).map((node) => stripNodeFlagEmoji(node.name)).join(', ');
  return `Совпадения: ${impact.matches.length} из ${impact.total}${examples ? ` · ${examples}` : ''}`;
}

function getNodeProtocolImpact(providerName, protocol) {
  const normalized = formatNodeProtocol(protocol);
  const nodes = state.mihomoNodes.filter((node) => String(node.provider || '') === providerName);
  return {
    matches: nodes.filter((node) => formatNodeProtocol(node.type) === normalized),
    total: nodes.length,
  };
}

function formatNodeProtocolImpact(providerName, protocol) {
  const impact = getNodeProtocolImpact(providerName, protocol);
  return `Совпадения: ${impact.matches.length} из ${impact.total} нод подписки`;
}

function focusNodeActionTrigger(node, action) {
  if (!node) return;
  const card = [...els.nodeInventoryList.querySelectorAll('.node-card')].find(
    (item) => item.dataset.nodeName === node.name && item.dataset.nodeProvider === node.provider,
  );
  card?.querySelector(action === 'protocol' ? '.node-badge-button' : '.node-name-button')?.focus();
}

function appendPipeValue(current, value) {
  const parts = String(current || '')
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
  const exists = parts.some((part) => part.toLowerCase() === value.toLowerCase());
  return exists ? parts.join('|') : [...parts, value].join('|');
}

function appendNodeNamePattern(current, value) {
  const existing = String(current || '');
  if (!existing) return value;
  const patterns = existing.split('`');
  const additions = value.split('`').filter((pattern) => {
    if (patterns.includes(pattern)) return false;
    patterns.push(pattern);
    return true;
  });
  return additions.length ? `${existing}\`${additions.join('`')}` : existing;
}

function suggestNodeNameFilter(node) {
  const value = stripNodeVisualPrefix(node.displayName || node.name);
  const firstPart = value.split(/[-–—|,;/()[\]{}]+/u)[0]?.trim() || value;
  const word = firstPart.match(/[a-zа-яё]+/iu)?.[0] || firstPart;
  return word.trim() || value.trim();
}

function stripNodeVisualPrefix(value) {
  return stripNodeFlagEmoji(value).replace(/^[^a-zа-яё0-9]+/iu, '').trim();
}

function formatNodeProtocol(type) {
  return String(type || 'unknown').trim().toUpperCase();
}

function getNodeStatusKey(node) {
  if (node.alive === true) return 'alive';
  if (node.alive === false) return 'dead';
  return 'unknown';
}

function formatNodeStatus(node) {
  const status = getNodeStatusKey(node);
  if (status === 'alive') return 'доступна';
  if (status === 'dead') return 'нет ответа';
  return 'без статуса';
}

function normalizeNodeDelay(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeNodeSearch(value) {
  return String(value || '').trim().toLowerCase();
}

function compareText(left, right) {
  return String(left).localeCompare(String(right), 'ru');
}

function getNodeFlagCode(name) {
  return getFlagEmojiCountryCode(name) || getNodeCountryCode(name);
}

function getNodeFlagEmoji(value) {
  const match = String(value || '').match(FLAG_EMOJI_PATTERN);
  return match ? match[0] : '';
}

function getFlagEmojiCountryCode(value) {
  const match = String(value || '').match(FLAG_EMOJI_PATTERN);
  if (!match) return '';

  const code = Array.from(match[0])
    .map((letter) => String.fromCharCode(letter.codePointAt(0) - 127397))
    .join('');
  return /^[A-Z]{2}$/.test(code) ? code : '';
}

function stripNodeFlagEmoji(value) {
  return String(value || '').replace(FLAG_EMOJI_PATTERN, '').replace(/\s+/g, ' ').trim();
}

function shouldUseNativeFlagEmoji() {
  if (flagEmojiSupportCache !== null) return flagEmojiSupportCache;
  flagEmojiSupportCache = detectNativeFlagEmojiSupport();
  return flagEmojiSupportCache;
}

function detectNativeFlagEmojiSupport() {
  if (typeof document === 'undefined') return false;

  const canvas = document.createElement('canvas');
  const context = canvas?.getContext?.('2d');
  if (!context) return false;

  canvas.width = 32;
  canvas.height = 32;
  context.clearRect(0, 0, 32, 32);
  context.font = '24px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  context.fillText(NATIVE_FLAG_TEST_EMOJI, 0, 24);

  let data;
  try {
    data = context.getImageData(0, 0, 32, 32).data;
  } catch (error) {
    return false;
  }

  const colors = new Set();
  for (let index = 0; index < data.length; index += 16) {
    if (data[index + 3] < 16) continue;
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    if (Math.max(red, green, blue) - Math.min(red, green, blue) < 8) continue;
    colors.add(`${red >> 4}-${green >> 4}-${blue >> 4}`);
    if (colors.size >= 3) return true;
  }

  return false;
}

function getNodeCountryCode(value) {
  const normalized = String(value || '').toLowerCase().replace(/[^a-zа-я0-9]+/giu, ' ');
  const tokens = normalized.split(/\s+/).filter(Boolean);

  for (const token of tokens) {
    const code = NODE_COUNTRY_CODES.get(token);
    if (code) return code;
  }

  const compact = tokens.join('');
  for (const [key, code] of NODE_COUNTRY_CODES) {
    if (key.length > 2 && compact.includes(key)) return code;
  }

  return '';
}

function getNodeFlagDataUri(code) {
  return `data:image/svg+xml,${encodeURIComponent(createNodeFlagSvg(code))}`;
}

function createNodeFlagSvg(code) {
  const flagCode = String(code || '').toUpperCase().slice(0, 2);
  const pattern = NODE_FLAG_PATTERNS[flagCode] || { type: 'code', colors: ['#f8fafc', '#dbeafe'] };
  const content = renderNodeFlagPattern(flagCode, pattern);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 26">${content}<rect x=".5" y=".5" width="35" height="25" rx="3" fill="none" stroke="rgba(15,23,42,.16)"/></svg>`;
}

function renderNodeFlagPattern(code, pattern) {
  if (pattern.type === 'h') return renderFlagStripes(pattern.colors, false);
  if (pattern.type === 'v') return renderFlagStripes(pattern.colors, true);
  if (pattern.type === 'nordic') {
    return `<rect width="36" height="26" fill="${pattern.background}"/><rect x="10" width="5" height="26" fill="${pattern.cross}"/><rect y="10" width="36" height="5" fill="${pattern.cross}"/>`;
  }
  if (pattern.type === 'swiss') {
    return '<rect width="36" height="26" fill="#d52b1e"/><rect x="15" y="6" width="6" height="14" fill="#fff"/><rect x="11" y="10" width="14" height="6" fill="#fff"/>';
  }
  if (pattern.type === 'circle') {
    return `<rect width="36" height="26" fill="${pattern.background}"/><circle cx="18" cy="13" r="6.5" fill="${pattern.circle}"/>`;
  }
  if (pattern.type === 'gb') return renderGbFlag();
  if (pattern.type === 'us') return renderUsFlag();
  if (pattern.type === 'au') return renderAuFlag();
  if (pattern.type === 'br') return renderBrFlag();
  if (pattern.type === 'cn') return renderCnFlag();
  if (pattern.type === 'hk') return renderHkFlag();
  if (pattern.type === 'hr') return renderHrFlag();
  if (pattern.type === 'il') return renderIlFlag();
  if (pattern.type === 'kr') return renderKrFlag();
  if (pattern.type === 'kz') return renderKzFlag();
  if (pattern.type === 'md') return renderMdFlag();
  if (pattern.type === 'mx') return renderMxFlag();
  if (pattern.type === 'my') return renderMyFlag();
  if (pattern.type === 'no') return renderNoFlag();
  if (pattern.type === 'pt') return renderPtFlag();
  if (pattern.type === 'sk') return renderSkFlag();
  if (pattern.type === 'tr') return renderTrFlag();
  if (pattern.type === 'vn') return renderVnFlag();
  if (pattern.type === 'za') return renderZaFlag();
  if (pattern.type === 'ae') {
    return '<rect width="36" height="26" fill="#fff"/><rect y="0" width="36" height="8.667" fill="#009a44"/><rect y="17.333" width="36" height="8.667" fill="#000"/><rect width="10" height="26" fill="#ce1126"/>';
  }
  if (pattern.type === 'plain') return `<rect width="36" height="26" fill="${pattern.color}"/>`;
  return `<rect width="36" height="26" fill="${pattern.colors[0]}"/><path d="M0 0H36V26H0Z" fill="${pattern.colors[1]}" opacity=".55"/><text x="18" y="17" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#0f172a">${code}</text>`;
}

function renderFlagStripes(colors, vertical) {
  return colors.map((color, index) => {
    const size = 100 / colors.length;
    const x = vertical ? `${index * size}%` : '0';
    const y = vertical ? '0' : `${index * size}%`;
    const width = vertical ? `${size}%` : '36';
    const height = vertical ? '26' : `${size}%`;
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}"/>`;
  }).join('');
}

function renderGbFlag() {
  return '<rect width="36" height="26" fill="#012169"/><path d="M0 0L36 26M36 0L0 26" stroke="#fff" stroke-width="6"/><path d="M0 0L36 26M36 0L0 26" stroke="#c8102e" stroke-width="3"/><path d="M18 0V26M0 13H36" stroke="#fff" stroke-width="9"/><path d="M18 0V26M0 13H36" stroke="#c8102e" stroke-width="5"/>';
}

function renderUsFlag() {
  const stripes = Array.from({ length: 13 }, (_, index) => `<rect y="${index * 2}" width="36" height="2" fill="${index % 2 === 0 ? '#b22234' : '#fff'}"/>`).join('');
  return `${stripes}<rect width="16" height="14" fill="#3c3b6e"/>`;
}

function renderAuFlag() {
  return `<rect width="36" height="26" fill="#012169"/><g transform="scale(.46 .5)">${renderGbFlag()}</g>${renderStar(27, 7, 3.2, 1.3, '#fff')}${renderStar(23, 16, 2.4, 1, '#fff')}${renderStar(30, 14, 2.1, .9, '#fff')}${renderStar(27, 21, 2.1, .9, '#fff')}`;
}

function renderBrFlag() {
  return '<rect width="36" height="26" fill="#009c3b"/><path d="M18 3L33 13L18 23L3 13Z" fill="#ffdf00"/><circle cx="18" cy="13" r="5.7" fill="#002776"/><path d="M12.7 11.5c3.8-1.2 7.6-.8 11 1.3" fill="none" stroke="#fff" stroke-width="1.1"/>';
}

function renderCnFlag() {
  return `<rect width="36" height="26" fill="#de2910"/>${renderStar(8, 7, 4, 1.7, '#ffde00')}${renderStar(15, 4, 1.6, 0.7, '#ffde00')}${renderStar(18, 8, 1.6, 0.7, '#ffde00')}`;
}

function renderHkFlag() {
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = (index * 72 - 90) * Math.PI / 180;
    const x = 18 + Math.cos(angle) * 4.2;
    const y = 13 + Math.sin(angle) * 4.2;
    return `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="2" ry="4" fill="#fff" transform="rotate(${index * 72} ${x.toFixed(2)} ${y.toFixed(2)})"/>`;
  }).join('');
  return `<rect width="36" height="26" fill="#de2910"/>${petals}`;
}

function renderHrFlag() {
  return '<rect width="36" height="8.667" fill="#f00"/><rect y="8.667" width="36" height="8.667" fill="#fff"/><rect y="17.333" width="36" height="8.667" fill="#171796"/><rect x="14" y="7" width="8" height="10" fill="#fff"/><rect x="14" y="7" width="2.67" height="2.5" fill="#f00"/><rect x="19.33" y="7" width="2.67" height="2.5" fill="#f00"/><rect x="16.67" y="9.5" width="2.67" height="2.5" fill="#f00"/><rect x="14" y="12" width="2.67" height="2.5" fill="#f00"/><rect x="19.33" y="12" width="2.67" height="2.5" fill="#f00"/><rect x="16.67" y="14.5" width="2.67" height="2.5" fill="#f00"/>';
}

function renderIlFlag() {
  return '<rect width="36" height="26" fill="#fff"/><rect y="4" width="36" height="3" fill="#0038b8"/><rect y="19" width="36" height="3" fill="#0038b8"/><path d="M18 8L23 17H13Z" fill="none" stroke="#0038b8" stroke-width="1.4"/><path d="M18 18L13 9H23Z" fill="none" stroke="#0038b8" stroke-width="1.4"/>';
}

function renderKrFlag() {
  return '<rect width="36" height="26" fill="#fff"/><circle cx="18" cy="13" r="6" fill="#c60c30"/><path d="M12 13a6 6 0 0 0 12 0a3 3 0 0 0-6 0a3 3 0 0 1-6 0Z" fill="#003478"/><path d="M7 6l5 2M6 9l5 2M25 6l5-2M24 9l5-2M7 20l5-2M6 17l5-2M25 20l5 2M24 17l5 2" stroke="#111" stroke-width="1.5"/>';
}

function renderKzFlag() {
  return `<rect width="36" height="26" fill="#00afca"/><rect x="3" y="3" width="2" height="20" fill="#f6c344"/><circle cx="20" cy="12" r="4" fill="#f6c344"/>${renderStar(20, 18, 4, 1.8, '#f6c344')}`;
}

function renderMdFlag() {
  return '<rect width="12" height="26" fill="#0033a0"/><rect x="12" width="12" height="26" fill="#ffd200"/><rect x="24" width="12" height="26" fill="#cc092f"/><rect x="16" y="9" width="4" height="7" fill="#8b4513"/>';
}

function renderMxFlag() {
  return '<rect width="12" height="26" fill="#006847"/><rect x="12" width="12" height="26" fill="#fff"/><rect x="24" width="12" height="26" fill="#ce1126"/><circle cx="18" cy="13" r="2.7" fill="#8c6b2f"/>';
}

function renderMyFlag() {
  const stripes = Array.from({ length: 7 }, (_, index) => `<rect y="${index * 4}" width="36" height="2" fill="#cc0001"/>`).join('');
  return `<rect width="36" height="26" fill="#fff"/>${stripes}<rect width="18" height="14" fill="#010066"/><circle cx="8" cy="7" r="5" fill="#ffcc00"/><circle cx="10" cy="7" r="4" fill="#010066"/>${renderStar(14, 7, 3, 1.2, '#ffcc00')}`;
}

function renderNoFlag() {
  return '<rect width="36" height="26" fill="#ba0c2f"/><rect x="10" width="7" height="26" fill="#fff"/><rect y="9" width="36" height="8" fill="#fff"/><rect x="12" width="3" height="26" fill="#00205b"/><rect y="11" width="36" height="4" fill="#00205b"/>';
}

function renderPtFlag() {
  return '<rect width="14" height="26" fill="#006600"/><rect x="14" width="22" height="26" fill="#ff0000"/><circle cx="14" cy="13" r="4" fill="#ffcc00"/><circle cx="14" cy="13" r="2.4" fill="#fff"/>';
}

function renderSkFlag() {
  return '<rect width="36" height="8.667" fill="#fff"/><rect y="8.667" width="36" height="8.667" fill="#0b4ea2"/><rect y="17.333" width="36" height="8.667" fill="#ee1c25"/><path d="M10 8h8v7c0 4-4 6-4 6s-4-2-4-6Z" fill="#ee1c25" stroke="#fff" stroke-width="1"/><path d="M12 12h4M14 10v7" stroke="#fff" stroke-width="1.2"/>';
}

function renderTrFlag() {
  return `<rect width="36" height="26" fill="#e30a17"/><circle cx="15" cy="13" r="6" fill="#fff"/><circle cx="17.5" cy="13" r="4.8" fill="#e30a17"/>${renderStar(24, 13, 3.3, 1.4, '#fff')}`;
}

function renderVnFlag() {
  return `<rect width="36" height="26" fill="#da251d"/>${renderStar(18, 13, 7, 3, '#ffde00')}`;
}

function renderZaFlag() {
  return '<rect width="36" height="13" fill="#de3831"/><rect y="13" width="36" height="13" fill="#002395"/><path d="M0 0L18 13L0 26Z" fill="#000"/><path d="M0 0L19 13L0 26" fill="none" stroke="#ffb612" stroke-width="8"/><path d="M0 0L19 13L0 26" fill="none" stroke="#fff" stroke-width="5"/><path d="M0 0L19 13L36 13M19 13L0 26" fill="none" stroke="#007a4d" stroke-width="4"/>';
}

function renderStar(cx, cy, outerRadius, innerRadius, fill) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    const angle = (-90 + index * 36) * Math.PI / 180;
    return `${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`;
  }).join(' ');
  return `<polygon points="${points}" fill="${fill}"/>`;
}

function setEmptyState(element, title, text) {
  const wrap = document.createElement('div');
  const titleEl = document.createElement('strong');
  const textEl = document.createElement('span');

  wrap.className = 'empty-state-content';
  titleEl.textContent = title;
  textEl.textContent = text;
  wrap.append(titleEl, textEl);
  element.textContent = '';
  element.append(wrap);
}

function bindProviderName(root, provider, options = {}) {
  const input = root.querySelector('.provider-name');
  const manualButton = root.querySelector('.manual-name-button');

  input.value = provider.name ?? '';
  input.disabled = provider.nameLocked !== false;
  manualButton.hidden = !input.disabled;
  manualButton.addEventListener('click', () => {
    provider.nameLocked = false;
    provider.autoName = false;
    if (options.dialog) {
      input.disabled = false;
      manualButton.hidden = true;
      input.focus();
      input.select();
      return;
    }
    render();
    const scheduleFocus = window.requestAnimationFrame || window.setTimeout;
    scheduleFocus(() => {
      const editableInput = els.providersList.querySelector('.provider-detail .provider-name:not(:disabled)');
      if (editableInput) {
        editableInput.focus();
        editableInput.select();
      }
    });
  });
  input.addEventListener('input', () => updateProviderNameDraft(provider, input.value, root));
  input.addEventListener('blur', () => {
    if (!options.dialog) render();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') input.blur();
  });
}

function bindHeaderGenerator(root, provider) {
  root.querySelector('.generate-headers-button').addEventListener('click', () => {
    applyGeneratedHeaders(provider);
    root.querySelector('.provider-user-agent').value = provider.userAgent;
    root.querySelector('.provider-x-hwid').value = provider.xHwid;
    if (provider.isEditDraft) return;
    generateOutput();
    renderOutputOnly();
  });
}

function applyGeneratedHeaders(provider) {
  provider.userAgent = DEFAULT_GENERATED_USER_AGENT;
  provider.xHwid = generateHwid();
}

function generateHwid() {
  const bytes = new Uint8Array(6);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function bindInput(root, selector, value, onChange) {
  const input = root.querySelector(selector);
  input.value = value ?? '';
  input.addEventListener('input', () => onChange(input.value));
}

function bindExcludeTypeOptions(root, provider, index) {
  const input = root.querySelector('.provider-exclude-type');
  const toggle = root.querySelector('.exclude-type-toggle');
  const popover = root.querySelector('.exclude-type-popover');
  const options = root.querySelector('.exclude-type-options');
  const error = root.querySelector('.provider-exclude-type-error');
  const selected = new Set(parseExcludeTypes(provider.excludeType).map((item) => item.toLowerCase()));
  const popoverId = `exclude-type-options-${index + 1}`;
  const errorId = `exclude-type-error-${index + 1}`;

  input.value = provider.excludeType || '';
  input.setAttribute('aria-describedby', errorId);
  popover.id = popoverId;
  error.id = errorId;
  toggle.setAttribute('aria-controls', popoverId);
  toggle.setAttribute('aria-expanded', 'false');
  options.innerHTML = '';
  input.addEventListener('input', () => {
    updateProvider(provider, 'excludeType', input.value);
    syncExcludeTypeCheckboxes(root, provider);
    markExcludeTypeValidity(root, provider);
  });

  toggle.addEventListener('click', () => {
    const isOpen = popover.hidden;
    popover.hidden = !isOpen;
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  EXCLUDE_TYPE_OPTIONS.forEach((type) => {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const text = document.createElement('span');

    checkbox.type = 'checkbox';
    checkbox.value = type;
    checkbox.checked = selected.has(type);
    checkbox.addEventListener('change', () => {
      const next = new Set(parseExcludeTypes(provider.excludeType).map((item) => item.toLowerCase()));
      if (checkbox.checked) {
        next.add(type);
      } else {
        next.delete(type);
      }
      const nextValue = EXCLUDE_TYPE_OPTIONS.filter((item) => next.has(item)).join('|');
      input.value = nextValue;
      updateProvider(provider, 'excludeType', nextValue);
      markExcludeTypeValidity(root, provider);
    });

    text.textContent = type;
    label.append(checkbox, text);
    options.append(label);
  });
}

function syncExcludeTypeCheckboxes(root, provider) {
  const selected = new Set(parseExcludeTypes(provider.excludeType).map((item) => item.toLowerCase()));
  root.querySelectorAll('.exclude-type-options input').forEach((checkbox) => {
    checkbox.checked = selected.has(checkbox.value);
  });
}

function markExcludeTypeValidity(root, provider) {
  const input = root.querySelector('.provider-exclude-type');
  const error = root.querySelector('.provider-exclude-type-error');
  const invalidTypes = getInvalidExcludeTypes(provider.excludeType);
  const message =
    invalidTypes.length > 0
      ? `Неизвестные типы: ${invalidTypes.join(', ')}. Пример: ss|http|vless`
      : '';
  input.classList.toggle('is-invalid', invalidTypes.length > 0);
  input.setAttribute('aria-invalid', String(invalidTypes.length > 0));
  input.title = message || root.querySelector('.exclude-type-field').title;
  error.textContent = message;
  error.hidden = !message;
}

function bindCheckbox(root, selector, value, onChange) {
  const input = root.querySelector(selector);
  input.checked = Boolean(value);
  input.addEventListener('change', () => onChange(input.checked));
}

function renderRulesEditor() {
  if (!els.rulesEditorList) return;

  const activeRules = getActiveRules();
  const visibleRules = activeRules.filter(matchesRuleFilters);
  const typeOptions = [...new Set(activeRules.map((rule) => normalizeRuleType(rule.type)).filter(Boolean))].sort(compareText);
  const targetOptions = [...new Set(activeRules.map((rule) => String(rule.target || '').trim()).filter(Boolean))].sort(compareText);

  replaceRuleFilterOptions(els.ruleTypeFilter, 'Все типы', typeOptions, state.ruleFilters.type);
  replaceRuleFilterOptions(els.ruleTargetFilter, 'Все цели', targetOptions, state.ruleFilters.target);
  els.ruleSearchInput.value = state.ruleFilters.search;
  els.rulesViewCount.textContent = String(activeRules.length);
  const rulesViewTab = [...els.routingViewTabs].find((button) => button.dataset.routingView === 'rules');
  if (rulesViewTab) rulesViewTab.setAttribute('aria-label', `Правила, ${activeRules.length}`);
  els.rulesFilterSummary.textContent = `Показано ${visibleRules.length} из ${activeRules.length}`;
  renderRulesSummary(activeRules);
  els.rulesEditorList.innerHTML = '';
  els.rulesEditorList.classList.toggle('empty-state', !state.originalText || activeRules.length === 0);

  if (!state.originalText) {
    setEmptyState(els.rulesEditorList, 'Правила появятся после загрузки', 'Загрузите конфигурацию, чтобы редактировать rules.');
    setEmptyState(els.ruleInspector, 'Выберите правило', 'Справа появится его роль в маршрутизации.');
    return;
  }

  if (activeRules.length === 0) {
    setEmptyState(els.rulesEditorList, 'Нет правил маршрутизации', 'Добавьте правило, чтобы направить трафик в группу или встроенный выход.');
    setEmptyState(els.ruleInspector, 'Нет выбранного правила', 'Добавьте первое правило маршрутизации.');
    return;
  }

  if (visibleRules.length === 0) {
    els.rulesEditorList.classList.add('empty-state');
    setEmptyState(els.rulesEditorList, 'Правила не найдены', 'Измените поиск или фильтры. Порядок YAML не изменен.');
    setEmptyState(els.ruleInspector, 'Правила не найдены', 'Измените поиск или фильтры, чтобы выбрать правило.');
    return;
  }

  els.rulesEditorList.classList.remove('empty-state');
  const selectedRule = ensureSelectedRule(visibleRules);
  visibleRules.forEach((rule) => {
    const index = activeRules.indexOf(rule);
    els.rulesEditorList.append(createRuleRegistryRow(rule, index, activeRules));
  });
  renderRuleInspector(selectedRule, activeRules);
}

function ensureSelectedRule(visibleRules) {
  const selected = visibleRules.find((rule) => rule.id === state.selectedRuleId) || visibleRules[0] || null;
  state.selectedRuleId = selected?.id || '';
  return selected;
}

function renderRulesSummary(activeRules) {
  if (!els.rulesOrderSummary || !els.rulesTargetSummary) return;
  const orderState = getRulesOrderState(activeRules);
  els.rulesOrderSummary.textContent = activeRules.length > 0
    ? `${formatRouteCount(activeRules.length, 'правило', 'правила', 'правил')} · ${orderState.label}`
    : 'Правила не настроены';
  els.rulesOrderSummary.className = `rules-order-summary is-${orderState.status}`;

  const targetCounts = new Map();
  activeRules.forEach((rule) => {
    const target = String(rule.target || 'Без цели').trim() || 'Без цели';
    targetCounts.set(target, (targetCounts.get(target) || 0) + 1);
  });
  els.rulesTargetSummary.textContent = '';
  [...targetCounts.entries()]
    .sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))
    .slice(0, 4)
    .forEach(([target, count]) => {
      const item = document.createElement('span');
      const dot = document.createElement('span');
      const text = document.createElement('span');
      item.className = `rules-target-summary-item ${getRuleTargetTone(target)}`;
      dot.className = 'rules-target-summary-dot';
      text.textContent = `${count} ${target}`;
      item.append(dot, text);
      els.rulesTargetSummary.append(item);
    });
}

function getRulesOrderState(rules) {
  if (rules.length === 0) return { status: 'neutral', label: 'порядок не задан' };
  const matchIndexes = rules
    .map((rule, index) => (normalizeRuleType(rule.type) === 'MATCH' ? index : -1))
    .filter((index) => index !== -1);
  if (matchIndexes.length === 0) return { status: 'warning', label: 'MATCH отсутствует' };
  if (matchIndexes.length > 1) return { status: 'warning', label: 'несколько правил MATCH' };
  if (matchIndexes[0] !== rules.length - 1) return { status: 'warning', label: 'MATCH должен быть последним' };
  return { status: 'ok', label: 'порядок корректен · MATCH на последнем месте' };
}

function handleRuleFilterChange() {
  state.ruleFilters.search = els.ruleSearchInput.value || '';
  state.ruleFilters.type = els.ruleTypeFilter.value || '';
  state.ruleFilters.target = els.ruleTargetFilter.value || '';
  renderRulesEditor();
}

function matchesRuleFilters(rule) {
  const query = String(state.ruleFilters.search || '').trim().toLocaleLowerCase('ru-RU');
  const type = normalizeRuleType(rule.type);
  const target = String(rule.target || '').trim();

  if (state.ruleFilters.type && type !== state.ruleFilters.type) return false;
  if (state.ruleFilters.target && target !== state.ruleFilters.target) return false;
  if (!query) return true;
  return [type, rule.value, target].join(' ').toLocaleLowerCase('ru-RU').includes(query);
}

function replaceRuleFilterOptions(select, allLabel, values, selected) {
  select.textContent = '';
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = allLabel;
  select.append(allOption);
  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
  select.value = values.includes(selected) ? selected : '';
  if (select.value !== selected) {
    if (select === els.ruleTypeFilter) state.ruleFilters.type = '';
    if (select === els.ruleTargetFilter) state.ruleFilters.target = '';
  }
}

function createRuleRegistryRow(rule, index, activeRules) {
  const row = document.createElement('button');
  const number = document.createElement('span');
  const identity = document.createElement('span');
  const condition = document.createElement('strong');
  const type = document.createElement('span');
  const target = document.createElement('span');
  const status = getRuleStatus(rule, index, activeRules);
  const statusMarker = createRuleStatusMarker(status);

  row.className = 'rule-registry-row';
  row.type = 'button';
  row.setAttribute('data-rule-id', rule.id);
  row.classList.toggle('is-selected', rule.id === state.selectedRuleId);
  row.classList.toggle('is-new', Boolean(rule.isNew));
  row.setAttribute('aria-pressed', String(rule.id === state.selectedRuleId));
  row.setAttribute('aria-label', `Правило ${index + 1}: ${formatRuleCondition(rule)}, цель ${rule.target || 'не задана'}, ${status.label}`);
  row.addEventListener('click', () => {
    state.selectedRuleId = rule.id;
    state.ruleInspectorEditing = false;
    renderRulesEditor();
  });

  number.className = 'rule-registry-number';
  number.textContent = String(index + 1);
  identity.className = 'rule-registry-identity';
  condition.textContent = formatRuleCondition(rule);
  type.textContent = normalizeRuleType(rule.type) || 'Тип не задан';
  identity.append(condition, type);
  target.className = `rule-target-pill ${getRuleTargetTone(rule.target)}`;
  target.textContent = rule.target || 'Без цели';
  row.append(number, identity, target, statusMarker);
  return row;
}

function renderRuleInspector(rule, activeRules) {
  if (!els.ruleInspector) return;
  els.ruleInspector.textContent = '';
  els.ruleInspector.classList.toggle('empty-state', !rule);
  if (!rule) {
    setEmptyState(els.ruleInspector, 'Выберите правило', 'Справа появится его роль в маршрутизации.');
    return;
  }
  const index = activeRules.indexOf(rule);
  els.ruleInspector.append(
    state.ruleInspectorEditing
      ? createRuleInspectorEditor(rule, index, activeRules.length)
      : createRuleInspectorSummary(rule, index, activeRules),
  );
}

function createRuleInspectorSummary(rule, index, activeRules) {
  const wrap = document.createElement('div');
  const head = document.createElement('div');
  const title = document.createElement('h3');
  const type = document.createElement('span');
  const status = getRuleStatus(rule, index, activeRules);
  const statusLine = document.createElement('div');
  const explanation = document.createElement('p');
  const actions = document.createElement('div');
  const editButton = document.createElement('button');
  const removeButton = document.createElement('button');

  wrap.className = 'rule-inspector-summary';
  head.className = 'rule-inspector-head';
  title.textContent = `Правило ${index + 1}`;
  type.className = 'rule-type-pill';
  type.textContent = normalizeRuleType(rule.type) || 'RULE';
  head.append(title, type);

  statusLine.className = `rule-inspector-status is-${status.status}`;
  statusLine.append(createRuleStatusMarker(status), document.createTextNode(formatRuleInspectorStatus(rule, index, activeRules, status)));
  explanation.className = 'rule-inspector-explanation';
  explanation.textContent = describeRuleRouting(rule);

  wrap.append(
    head,
    statusLine,
    explanation,
    createRuleInspectorSection('Позиция в маршрутизации', `${index + 1} из ${activeRules.length}${index === activeRules.length - 1 ? ' (последнее)' : ''}`, [
      createRuleOrderButton(rule, index, activeRules.length, -1),
      createRuleOrderButton(rule, index, activeRules.length, 1),
    ]),
    createRuleInspectorSection('Условие', formatRuleCondition(rule), [], getRuleConditionDescription(rule)),
    createRuleInspectorSection('Цель', rule.target || 'Не задана', [], describeRuleTarget(rule.target), getRuleTargetTone(rule.target)),
  );

  actions.className = 'rule-inspector-actions';
  editButton.className = 'button primary compact';
  editButton.type = 'button';
  editButton.innerHTML = '<svg class="button-icon" aria-hidden="true"><use href="#icon-edit"></use></svg><span>Редактировать</span>';
  editButton.addEventListener('click', () => {
    state.ruleInspectorEditing = true;
    renderRulesEditor();
  });
  removeButton.className = 'button danger compact';
  removeButton.type = 'button';
  removeButton.textContent = 'Удалить';
  removeButton.addEventListener('click', () => removeRule(rule));
  actions.append(editButton, removeButton);
  wrap.append(actions);
  return wrap;
}

function renderRuleSetSelector() {
  if (!els.ruleSetSelect) return;
  const selected = els.ruleSetSelect.value;
  const names = [...new Set(getActiveRules()
    .filter((rule) => normalizeRuleType(rule.type) === 'RULE-SET')
    .map((rule) => rule.value).filter(Boolean))];
  els.ruleSetSelect.textContent = '';
  (names.length ? names : ['Нет наборов RULE-SET']).forEach((name) => {
    const option = document.createElement('option');
    option.value = names.length ? name : '';
    option.textContent = name;
    els.ruleSetSelect.append(option);
  });
  if (names.includes(selected)) els.ruleSetSelect.value = selected;
  els.ruleSetSelect.disabled = names.length === 0;
  els.ruleSetOpen.disabled = names.length === 0 || !state.routerApiAvailable;
  els.ruleSetOpen.title = state.routerApiAvailable ? '' : 'Нужно подключение к роутеру';
}

function openRuleSetInspector(name) {
  const inspector = state.ruleSetInspector;
  inspector.name = String(name || '');
  inspector.query = '';
  inspector.data = null;
  inspector.error = '';
  els.ruleSetTitle.textContent = `Набор правил: ${inspector.name}`;
  els.ruleSetQuery.value = '';
  els.ruleSetDialog.showModal();
  return loadRuleSetPage(0);
}

function closeRuleSetInspector() {
  state.ruleSetInspector.requestId += 1;
  state.ruleSetInspector.loading = false;
}

async function loadRuleSetPage(offset = 0) {
  const inspector = state.ruleSetInspector;
  const requestId = ++inspector.requestId;
  inspector.loading = true;
  inspector.error = '';
  inspector.data = null;
  inspector.offset = offset;
  renderRuleSetInspector();
  try {
    const data = await apiJson(`/api/rule-providers/inspect?name=${encodeURIComponent(inspector.name)}&query=${encodeURIComponent(inspector.query)}&offset=${offset}&limit=50`);
    if (requestId !== inspector.requestId) return;
    inspector.data = data;
    inspector.offset = data.offset;
  } catch (error) {
    if (requestId !== inspector.requestId) return;
    inspector.error = error.message || 'Не удалось прочитать набор правил.';
  } finally {
    if (requestId === inspector.requestId) {
      inspector.loading = false;
      renderRuleSetInspector();
    }
  }
}

function renderRuleSetInspector() {
  const inspector = state.ruleSetInspector;
  const data = inspector.data;
  const entries = data?.entries || [];
  const behaviors = { domain: 'домены', ipcidr: 'IP-сети', classical: 'правила' };
  els.ruleSetQuery.disabled = inspector.loading;
  els.ruleSetSearch.disabled = inspector.loading;
  els.ruleSetStatus.classList.toggle('is-error', Boolean(inspector.error));
  els.ruleSetStatus.textContent = inspector.error || (inspector.loading ? 'Читаем набор на роутере…'
    : data ? `Формат: ${String(data.format).toUpperCase()} · Тип: ${behaviors[data.behavior] || data.behavior} · Всего${data.truncated ? ' в пределах лимита' : ''}: ${data.total} · Найдено: ${data.matched}${data.truncated ? '. Набор показан частично; поиск выполнен только в показанной части.' : ''}` : '');
  els.ruleSetEntries.textContent = entries.join('\n');
  els.ruleSetEntries.hidden = entries.length === 0;
  els.ruleSetEntries.setAttribute('aria-busy', String(inspector.loading));
  els.ruleSetPage.textContent = data ? (entries.length
    ? `${inspector.offset + 1}–${inspector.offset + entries.length} из ${data.matched}` : 'Совпадений нет') : '';
  els.ruleSetPrevious.disabled = inspector.loading || !data || inspector.offset === 0;
  els.ruleSetNext.disabled = inspector.loading || !data || inspector.offset + entries.length >= data.matched;
}

function createRuleInspectorEditor(rule, index, count) {
  const wrap = document.createElement('div');
  const head = document.createElement('div');
  const title = document.createElement('h3');
  const number = document.createElement('span');
  const fields = document.createElement('div');
  const typeLabel = document.createElement('label');
  const typeTitle = document.createElement('span');
  const typeSelect = document.createElement('select');
  const valueLabel = document.createElement('label');
  const valueTitle = document.createElement('span');
  const valueInput = document.createElement('input');
  const targetLabel = document.createElement('label');
  const targetTitle = document.createElement('span');
  const targetInput = document.createElement('input');
  const targetOptions = document.createElement('datalist');
  const order = document.createElement('div');
  const doneButton = document.createElement('button');
  const removeButton = document.createElement('button');
  const type = normalizeRuleType(rule.type);

  wrap.className = 'rule-inspector-editor';
  head.className = 'rule-inspector-head';
  title.textContent = 'Редактирование правила';
  number.className = 'rule-number-pill';
  number.textContent = String(index + 1);
  head.append(title, number);

  fields.className = 'rule-inspector-fields';
  typeLabel.className = 'rule-field';
  typeTitle.textContent = 'Тип правила';
  getRuleTypeOptions(type).forEach((optionValue) => {
    const option = document.createElement('option');
    option.value = optionValue;
    option.textContent = optionValue;
    typeSelect.append(option);
  });
  typeSelect.value = type;
  typeSelect.addEventListener('change', () => updateRule(rule, 'type', typeSelect.value));
  typeLabel.append(typeTitle, typeSelect);

  valueLabel.className = 'rule-field';
  valueTitle.textContent = 'Условие';
  valueInput.type = 'text';
  valueInput.value = rule.value || '';
  valueInput.placeholder = getRuleValuePlaceholder(type);
  valueInput.addEventListener('input', () => updateRule(rule, 'value', valueInput.value, { partial: true }));
  valueInput.addEventListener('change', () => updateRule(rule, 'value', valueInput.value));
  valueLabel.hidden = !ruleRequiresValue(type);
  valueLabel.append(valueTitle, valueInput);

  targetLabel.className = 'rule-field';
  targetTitle.textContent = 'Цель';
  targetInput.type = 'text';
  targetInput.value = rule.target || '';
  targetInput.placeholder = 'Proxy или DIRECT';
  targetOptions.id = `rule-target-options-${rule.id}`;
  getRuleTargetOptions().forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    targetOptions.append(option);
  });
  targetInput.setAttribute('list', targetOptions.id);
  targetInput.addEventListener('input', () => updateRule(rule, 'target', targetInput.value, { partial: true }));
  targetInput.addEventListener('change', () => updateRule(rule, 'target', targetInput.value));
  targetLabel.append(targetTitle, targetInput, targetOptions);
  fields.append(typeLabel, valueLabel, targetLabel);

  order.className = 'rule-inspector-order';
  order.append(
    createRuleOrderButton(rule, index, count, -1),
    createRuleOrderButton(rule, index, count, 1),
    document.createTextNode(`Позиция: ${index + 1} из ${count}`),
  );

  doneButton.className = 'button primary compact';
  doneButton.type = 'button';
  doneButton.textContent = 'Готово';
  doneButton.addEventListener('click', () => {
    state.ruleInspectorEditing = false;
    renderRulesEditor();
  });
  removeButton.className = 'button danger compact';
  removeButton.type = 'button';
  removeButton.textContent = 'Удалить';
  removeButton.addEventListener('click', () => removeRule(rule));

  const actions = document.createElement('div');
  actions.className = 'rule-inspector-actions';
  actions.append(doneButton, removeButton);
  wrap.append(head, fields, order, actions);
  return wrap;
}

function createRuleInspectorSection(label, value, controls = [], description = '', tone = '') {
  const section = document.createElement('section');
  const title = document.createElement('span');
  const row = document.createElement('div');
  const strong = document.createElement('strong');
  section.className = 'rule-inspector-section';
  title.textContent = label;
  row.className = 'rule-inspector-section-row';
  strong.textContent = value;
  if (tone) strong.className = `rule-target-pill ${tone}`;
  row.append(strong, ...controls);
  section.append(title, row);
  if (description) {
    const text = document.createElement('p');
    text.textContent = description;
    section.append(text);
  }
  return section;
}

function createRuleOrderButton(rule, index, count, direction) {
  const button = document.createElement('button');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  button.className = `rule-order-button${direction < 0 ? ' is-up' : ''}`;
  button.type = 'button';
  button.disabled = direction < 0 ? index === 0 : index === count - 1;
  button.setAttribute('aria-label', `${direction < 0 ? 'Поднять' : 'Опустить'} правило ${index + 1}`);
  use.setAttribute('href', '#icon-chevron-down');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  button.append(icon);
  button.addEventListener('click', () => moveRule(rule, direction));
  return button;
}

function createRuleStatusMarker(status) {
  const marker = document.createElement('span');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  marker.className = `rule-status-marker is-${status.status}`;
  marker.title = status.label;
  marker.setAttribute('aria-label', status.label);
  use.setAttribute('href', status.status === 'ok' ? '#icon-check' : '#icon-warning');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  marker.append(icon);
  return marker;
}

function getRuleStatus(rule, index, activeRules) {
  const type = normalizeRuleType(rule.type);
  const target = String(rule.target || '').trim();
  if (!type) return { status: 'error', label: 'Тип правила не задан' };
  if (ruleRequiresValue(type) && !String(rule.value || '').trim()) return { status: 'error', label: 'Условие правила не задано' };
  if (!target) return { status: 'error', label: 'Цель правила не задана' };
  if (!getRuleTargetOptions().includes(target)) return { status: 'error', label: `Цель ${target} не найдена` };
  if (type === 'MATCH' && index !== activeRules.length - 1) return { status: 'warning', label: 'MATCH должен быть последним правилом' };
  return { status: 'ok', label: 'Структура правила корректна' };
}

function formatRuleCondition(rule) {
  return normalizeRuleType(rule.type) === 'MATCH' ? 'Остальной трафик' : String(rule.value || 'Условие не задано');
}

function describeRuleRouting(rule) {
  const type = normalizeRuleType(rule.type);
  const target = rule.target || 'не заданную цель';
  if (type === 'MATCH') return `Весь трафик, который не совпал с правилами выше, будет направлен в ${formatRuleTargetName(target)}.`;
  if (type === 'IP-CIDR') return `Трафик к адресам сети ${rule.value || 'без адреса'} будет направлен в ${formatRuleTargetName(target)}.`;
  if (type === 'GEOIP') return `Трафик к IP-адресам региона ${rule.value || 'без региона'} будет направлен в ${formatRuleTargetName(target)}.`;
  if (type === 'RULE-SET') return `Набор правил ${rule.value || 'без имени'} направляет совпавший трафик в ${formatRuleTargetName(target)}.`;
  return `Если сработает ${type || 'это правило'} для ${rule.value || 'заданного условия'}, трафик будет направлен в ${formatRuleTargetName(target)}.`;
}

function formatRuleTargetName(target) {
  return ['DIRECT', 'REJECT', 'GLOBAL', 'PASS'].includes(String(target || '').toUpperCase())
    ? String(target || '').toUpperCase()
    : `группу ${target}`;
}

function getRuleConditionDescription(rule) {
  const type = normalizeRuleType(rule.type);
  if (type === 'MATCH') return 'Совпадает с любым оставшимся трафиком.';
  return `Тип правила: ${type || 'не задан'}.`;
}

function describeRuleTarget(target) {
  const value = String(target || '').trim();
  if (value === 'DIRECT') return 'Соединение выполняется напрямую.';
  if (value === 'REJECT') return 'Соединение будет заблокировано.';
  return value ? `Маршрутизация через группу ${value}.` : 'Цель маршрутизации не задана.';
}

function getRuleTargetTone(target) {
  const value = String(target || '').trim().toUpperCase();
  if (value === 'DIRECT') return 'is-direct';
  if (value === 'REJECT') return 'is-reject';
  if (value === 'PROXY') return 'is-proxy';
  return 'is-group';
}

function formatRuleInspectorStatus(rule, index, activeRules, status) {
  if (status.status !== 'ok') return status.label;
  if (normalizeRuleType(rule.type) === 'MATCH' && index === activeRules.length - 1) return 'Последнее правило · корректно';
  return 'Структура правила корректна';
}

function getRuleTypeOptions(currentType) {
  return RULE_TYPE_OPTIONS.includes(currentType)
    ? RULE_TYPE_OPTIONS
    : [currentType || 'RULE', ...RULE_TYPE_OPTIONS];
}

function getRuleValuePlaceholder(type) {
  if (type === 'DOMAIN-SUFFIX') return 'example.com';
  if (type === 'DOMAIN-KEYWORD') return 'youtube';
  if (type === 'GEOSITE') return 'youtube';
  if (type === 'GEOIP') return 'RU';
  if (type === 'IP-CIDR') return '1.1.1.0/24';
  return 'значение правила';
}

function getRuleTargetOptions() {
  const names = [
    ...state.groups.map((group) => group.name),
    'DIRECT',
    'REJECT',
    'GLOBAL',
    'PASS',
    ...getDirectProxyNames(),
  ];
  return names.filter((name, index) => name && names.indexOf(name) === index);
}

function updateRule(rule, key, value, options = {}) {
  if (key === 'type') {
    rule.type = normalizeRuleType(value);
    if (!ruleRequiresValue(rule.type)) rule.value = '';
    generateOutput();
    render();
    return;
  }

  rule[key] = String(value || '').trim();
  generateOutput();
  if (options.partial) {
    renderOutputOnly();
    renderMainGroup(state.groups, state.providers.filter((provider) => !provider.deleted));
    return;
  }
  render();
}

function addRule() {
  if (!state.originalText || !state.hasGroupsSection) return;

  const target = state.groups[0]?.name || 'DIRECT';
  const rule = {
    id: createRuleId(),
    originalIndex: -1,
    type: 'DOMAIN-SUFFIX',
    value: '',
    target,
    options: [],
    rawParts: [],
    rawLine: '',
    comment: '',
    indent: '  ',
    start: -1,
    isNew: true,
    deleted: false,
  };

  state.rules.push(rule);
  state.selectedRuleId = rule.id;
  state.ruleInspectorEditing = true;
  generateOutput();
  render();
}

function removeRule(rule) {
  const confirmed = window.confirm(`Удалить правило ${formatRuleSummary(rule)}? Изменение попадет в итоговый YAML.`);
  if (!confirmed) return;

  state.lastUndo = {
    type: 'rule',
    rule,
    selectedRuleId: state.selectedRuleId,
  };
  rule.deleted = true;
  if (state.selectedRuleId === rule.id) state.selectedRuleId = '';
  state.ruleInspectorEditing = false;
  generateOutput();
  render();
  showUndoMessage(`Правило ${formatRuleSummary(rule)} будет удалено.`);
}

function moveRule(rule, direction) {
  const activeRules = getActiveRules();
  const activeIndex = activeRules.indexOf(rule);
  const nextActiveIndex = activeIndex + direction;
  if (activeIndex === -1 || nextActiveIndex < 0 || nextActiveIndex >= activeRules.length) return;

  const currentIndex = state.rules.indexOf(rule);
  const nextIndex = state.rules.indexOf(activeRules[nextActiveIndex]);
  state.rules.splice(currentIndex, 1);
  state.rules.splice(nextIndex, 0, rule);
  generateOutput();
  render();
}

function getActiveRules() {
  return state.rules.filter((rule) => !rule.deleted);
}

function normalizeRuleType(value) {
  return String(value || '').trim().toUpperCase();
}

function ruleRequiresValue(type) {
  const normalized = normalizeRuleType(type);
  return normalized !== 'MATCH';
}

function renderMainGroup(groups, activeProviders) {
  if (!els.groupOrderList) return;
  els.groupOrderList.innerHTML = '';
  els.groupOrderList.classList.toggle('empty-state', !state.originalText);

  if (!state.originalText) {
    setEmptyState(els.groupOrderList, 'Схема появится после загрузки', 'Она покажет, куда правила отправляют трафик.');
    return;
  }

  const scenarios = getRuleScenarios();
  if (scenarios.length === 0) {
    setEmptyState(els.groupOrderList, 'Нет правил маршрутизации', 'Добавьте rules, чтобы увидеть путь трафика по конфигурации.');
    return;
  }

  const selectedScenario = getSelectedRouteScenario(scenarios);
  els.groupOrderList.classList.remove('empty-state');
  els.groupOrderList.append(createRouteMap(scenarios, selectedScenario, groups, activeProviders));
}

function createRouteMap(scenarios, selectedScenario, groups, activeProviders) {
  const map = document.createElement('div');
  const scenarioPanel = document.createElement('div');
  const scenarioTitle = document.createElement('div');
  const scenarioControls = document.createElement('div');
  const scenarioSearch = document.createElement('input');
  const scenarioTarget = document.createElement('select');
  const scenarioList = document.createElement('div');
  const flow = document.createElement('div');
  const flowHead = document.createElement('div');
  const flowTitle = document.createElement('strong');
  const flowMeta = document.createElement('span');
  const chain = document.createElement('div');
  const targetNode = buildRouteNodeModel(selectedScenario.target, groups, activeProviders);
  const inspector = createRouteInspector(selectedScenario, targetNode, scenarios.indexOf(selectedScenario) + 1);

  map.className = 'route-map';
  scenarioPanel.className = 'route-scenarios';
  scenarioTitle.className = 'route-map-title';
  scenarioTitle.textContent = 'Сценарии';
  scenarioControls.className = 'route-scenario-controls';
  scenarioSearch.type = 'search';
  scenarioSearch.placeholder = 'Поиск сценария';
  scenarioSearch.setAttribute('aria-label', 'Поиск сценария маршрутизации');
  scenarioTarget.setAttribute('aria-label', 'Фильтр по цели маршрутизации');
  const allTargets = document.createElement('option');
  allTargets.value = '';
  allTargets.textContent = 'Все цели';
  scenarioTarget.append(allTargets);
  [...new Set(scenarios.map((scenario) => scenario.target))]
    .sort((a, b) => a.localeCompare(b, 'ru'))
    .forEach((target) => {
      const option = document.createElement('option');
      option.value = target;
      option.textContent = target;
      scenarioTarget.append(option);
    });
  scenarioControls.append(scenarioSearch, scenarioTarget);
  scenarioList.className = 'route-scenario-list';
  scenarios.forEach((scenario, index) => {
    const button = createRouteScenarioButton(scenario, selectedScenario.id, index + 1);
    button.setAttribute('data-search', `${scenario.label} ${scenario.matcher} ${scenario.target}`.toLowerCase());
    button.setAttribute('data-target', scenario.target);
    scenarioList.append(button);
  });
  const filterScenarios = () => {
    const query = scenarioSearch.value.trim().toLowerCase();
    const target = scenarioTarget.value;
    scenarioList.querySelectorAll('.route-scenario').forEach((button) => {
      const searchText = button.getAttribute('data-search') || '';
      const buttonTarget = button.getAttribute('data-target') || '';
      button.hidden = Boolean((query && !searchText.includes(query)) || (target && buttonTarget !== target));
    });
  };
  scenarioSearch.addEventListener('input', filterScenarios);
  scenarioTarget.addEventListener('change', filterScenarios);

  flow.className = 'route-flow';
  flowHead.className = 'route-flow-head';
  flowTitle.textContent = 'Маршрутизация';
  flowMeta.textContent = 'сверху вниз';
  flowHead.append(flowTitle, flowMeta);
  chain.className = 'route-visualization';
  chain.append(createRouteVisualization(selectedScenario, targetNode, scenarios.indexOf(selectedScenario) + 1));

  scenarioPanel.append(scenarioTitle, scenarioControls, scenarioList);
  flow.append(flowHead, chain);
  map.append(scenarioPanel, flow, inspector);
  return map;
}

function createRouteScenarioButton(scenario, selectedId, index) {
  const button = document.createElement('button');
  const number = document.createElement('span');
  const copy = document.createElement('span');
  const name = document.createElement('strong');
  const meta = document.createElement('span');
  const selected = scenario.id === selectedId;

  button.className = 'route-scenario';
  button.type = 'button';
  button.setAttribute('aria-pressed', String(selected));
  if (selected) button.classList.add('is-active');
  number.className = 'route-scenario-index';
  number.textContent = String(index);
  copy.className = 'route-scenario-copy';
  name.textContent = scenario.label;
  meta.textContent = formatRouteScenarioMeta(scenario);
  copy.append(name, meta);
  button.append(number, copy);
  button.addEventListener('click', () => {
    state.selectedRouteScenarioId = scenario.id;
    renderMainGroup(state.groups, state.providers.filter((provider) => !provider.deleted));
  });

  return button;
}

function createRouteVisualization(scenario, targetNode, index) {
  const diagram = document.createElement('div');
  const entry = createRouteVisualNode('entry', 'Входящий трафик', 'Все запросы');
  const rule = createRouteVisualNode(
    'rule',
    scenario.label,
    scenario.isDefault ? 'Правило по умолчанию' : formatRouteRuleDescription(scenario),
    String(index),
    formatRouteRuleBadge(scenario),
  );
  const target = createRouteVisualNode(
    targetNode.kind,
    targetNode.title,
    targetNode.description,
    '',
    targetNode.badge,
  );

  diagram.className = 'route-visual-stack';
  diagram.append(
    entry,
    createRouteVisualConnector(''),
    rule,
    createRouteVisualConnector(scenario.matcher),
    target,
  );
  return diagram;
}

function createRouteVisualNode(kind, titleText, descriptionText, numberText = '', badgeText = '') {
  const node = document.createElement('div');
  const head = document.createElement('div');
  const titleWrap = document.createElement('div');
  const title = document.createElement('strong');
  const description = document.createElement('span');

  node.className = `route-visual-node is-${kind}`;
  head.className = 'route-visual-node-head';
  titleWrap.className = 'route-visual-node-title';
  const iconId = kind === 'entry' ? 'icon-nodes' : ['direct', 'built-in'].includes(kind) ? 'icon-direct' : '';
  if (iconId) {
    const icon = typeof document.createElementNS === 'function'
      ? document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      : document.createElement('svg');
    const use = typeof document.createElementNS === 'function'
      ? document.createElementNS('http://www.w3.org/2000/svg', 'use')
      : document.createElement('use');
    icon.classList.add('route-visual-node-icon');
    icon.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#${iconId}`);
    icon.append(use);
    titleWrap.append(icon);
  }
  if (numberText) {
    const number = document.createElement('span');
    number.className = 'route-visual-number';
    number.textContent = numberText;
    titleWrap.append(number);
  }
  title.textContent = titleText;
  titleWrap.append(title);
  head.append(titleWrap);
  if (badgeText) {
    const badge = document.createElement('span');
    badge.className = 'route-visual-badge';
    badge.textContent = badgeText;
    head.append(badge);
  }
  description.textContent = descriptionText;
  node.append(head, description);
  return node;
}

function createRouteVisualConnector(labelText) {
  const connector = document.createElement('div');
  const line = document.createElement('span');
  connector.className = 'route-visual-connector';
  line.className = 'route-visual-line';
  connector.append(line);
  if (labelText) {
    const label = document.createElement('span');
    label.className = 'route-visual-label';
    label.textContent = labelText;
    connector.append(label);
  }
  return connector;
}

function createRouteInspector(scenario, targetNode, index) {
  const inspector = document.createElement('aside');
  const heading = document.createElement('div');
  const title = document.createElement('strong');
  const identity = document.createElement('div');
  const number = document.createElement('span');
  const name = document.createElement('strong');
  const badge = document.createElement('span');
  const main = document.createElement('section');
  const mainTitle = document.createElement('strong');
  const description = document.createElement('p');

  inspector.className = 'route-inspector';
  heading.className = 'route-inspector-heading';
  title.textContent = 'Подробности сценария';
  heading.append(title);
  identity.className = 'route-inspector-identity';
  number.className = 'route-inspector-number';
  number.textContent = String(index);
  name.textContent = scenario.label;
  badge.className = 'route-inspector-badge';
  badge.textContent = formatRouteRuleBadge(scenario);
  identity.append(number, name, badge);
  main.className = 'route-inspector-main';
  mainTitle.textContent = 'Основные';
  description.textContent = formatRouteRuleDescription(scenario);
  main.append(
    mainTitle,
    createRouteInspectorField('Условие', scenario.matcher),
    createRouteInspectorField('Цель', `${scenario.target} (${targetNode.badge})`),
    createRouteInspectorField('Описание', description.textContent, true),
  );
  inspector.append(
    heading,
    identity,
    main,
    createRouteInspectorSection(`Правила сценария (${scenario.ruleCount})`, scenario.examples.join(' · ')),
    createRouteInspectorSection('Фильтрация узлов', getRouteInspectorFilterSummary(targetNode)),
    createRouteInspectorSection('Протоколы', 'Наследуются от выбранной цели'),
    createRouteInspectorSection('Дополнительно', 'Редактирование доступно во вкладке «Правила»'),
  );
  return inspector;
}

function createRouteInspectorField(labelText, valueText, multiline = false) {
  const field = document.createElement('div');
  const label = document.createElement('span');
  const value = document.createElement(multiline ? 'p' : 'strong');
  field.className = `route-inspector-field${multiline ? ' is-multiline' : ''}`;
  label.textContent = labelText;
  value.textContent = valueText;
  field.append(label, value);
  return field;
}

function createRouteInspectorSection(titleText, metaText) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const title = document.createElement('strong');
  const meta = document.createElement('span');
  details.className = 'route-inspector-section';
  title.textContent = titleText;
  meta.textContent = metaText;
  summary.append(title, meta);
  details.append(summary);
  return details;
}

function getRouteInspectorFilterSummary(targetNode) {
  if (targetNode.kind === 'provider') return 'Фильтры берутся из подписки';
  if (targetNode.kind === 'group' || targetNode.kind === 'mode') return 'Определяется составом группы';
  return 'Не применяется';
}

function getSelectedRouteScenario(scenarios) {
  const selected = scenarios.find((scenario) => scenario.id === state.selectedRouteScenarioId)
    || scenarios.find((scenario) => scenario.isDefault)
    || scenarios[0];
  state.selectedRouteScenarioId = selected?.id || '';
  return selected;
}

function getRuleScenarios() {
  const rules = getRulesForAnalysis();
  const scenarios = [];
  const scenarioByKey = new Map();
  if (rules.length === 0) return scenarios;

  rules.forEach((rule) => {
    const parts = getRulePartsForAnalysis(rule);
    const target = getRuleTargetFromParts(parts);
    if (!parts.length || !target) return;

    const type = String(parts[0] || '').toUpperCase();
    const isDefault = type === 'MATCH';
    const key = `${isDefault ? 'match' : 'target'}:${target.toLowerCase()}`;
    const matcher = formatRuleMatcher(parts);
    const existing = scenarioByKey.get(key);

    if (existing) {
      existing.ruleCount += 1;
      if (!existing.examples.includes(matcher) && existing.examples.length < 3) {
        existing.examples.push(matcher);
      }
      return;
    }

    const scenario = {
      id: key,
      type,
      target,
      matcher,
      examples: [matcher],
      label: isDefault ? 'Остальной трафик' : formatRouteScenarioLabel(target, matcher),
      ruleCount: 1,
      isDefault,
    };

    scenarios.push(scenario);
    scenarioByKey.set(key, scenario);
  });

  return scenarios;
}

function formatRouteScenarioMeta(scenario) {
  return `${formatRuleCount(scenario.ruleCount)} · цель: ${scenario.target}`;
}

function formatRouteRuleTitle(scenario) {
  if (scenario.ruleCount === 1) return scenario.matcher;
  return `${formatRuleCount(scenario.ruleCount)} → ${scenario.target}`;
}

function formatRouteRuleBadge(scenario) {
  return scenario.ruleCount === 1 ? scenario.type : 'rules';
}

function formatRouteRuleDescription(scenario) {
  if (scenario.ruleCount === 1) {
    return `Если сработает ${scenario.matcher}, трафик пойдет в ${scenario.target}.`;
  }

  const examples = scenario.examples.join('; ');
  const hiddenCount = scenario.ruleCount - scenario.examples.length;
  const tail = hiddenCount > 0 ? `; и еще ${formatRuleCount(hiddenCount)}` : '';
  return `${formatRuleCount(scenario.ruleCount)} ведут в ${scenario.target}. Примеры: ${examples}${tail}.`;
}

function formatRouteScenarioLabel(target, matcher) {
  if (BUILT_IN_OUTBOUNDS.has(String(target).toUpperCase())) return String(target).toUpperCase();
  return String(target || matcher || 'Правило');
}

function formatRuleMatcher(parts) {
  const type = String(parts[0] || '').toUpperCase();
  const value = parts[1] || '';

  if (type === 'MATCH') return 'MATCH';
  if (type === 'RULE-SET') return value ? `Набор правил ${value}` : 'Набор правил';
  if (type === 'GEOSITE') return value ? `Категория сайтов ${value}` : 'Категория сайтов';
  if (type === 'GEOIP') return value ? `География IP ${value}` : 'География IP';
  if (type === 'DOMAIN') return value ? `Домен ${value}` : 'Домен';
  if (type === 'DOMAIN-SUFFIX') return value ? `Доменная зона ${value}` : 'Доменная зона';
  if (type === 'DOMAIN-KEYWORD') return value ? `Домен содержит ${value}` : 'Домен содержит';
  if (type === 'IP-CIDR' || type === 'IP-CIDR6') return value ? `IP-сеть ${value}` : 'IP-сеть';
  if (type === 'PROCESS-NAME') return value ? `Процесс ${value}` : 'Процесс';
  if (type === 'PROCESS-PATH') return value ? `Путь процесса ${value}` : 'Путь процесса';
  if (type === 'AND' || type === 'OR' || type === 'NOT') return `${type}: составное условие`;
  if (type === 'SUB-RULE') return value ? `Подправило ${value}` : 'Подправило';

  return value ? `${type} ${value}` : type || 'Правило';
}

function formatRuleCount(count) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} правило`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${count} правила`;
  return `${count} правил`;
}

function buildRouteNodeModel(target, groups, activeProviders, visited = new Set()) {
  const name = String(target || '').trim();
  const upper = name.toUpperCase();
  if (!name) return createRouteLeaf('unknown', 'Не указано', 'нет цели', 'Правило не указывает конечную цель.');

  if (name === ROUTE_AUTO_PROXIES_TARGET) {
    return createRouteLeaf(
      'external',
      'Обычные proxies',
      'include-all-proxies',
      'Группа берет обычные прокси из раздела proxies. Этот редактор пока не раскрывает их поштучно.',
    );
  }

  if (BUILT_IN_OUTBOUNDS.has(upper)) {
    return createRouteLeaf(getBuiltInRouteKind(upper), upper, getBuiltInRouteBadge(upper), describeBuiltInOutbound(upper));
  }

  const group = findGroupByName(groups, name);
  if (group) {
    const key = `group:${group.name.toLowerCase()}`;
    const source = getGroupSource(group);
    const options = getRouteGroupOptions(group, activeProviders);
    const nextVisited = new Set(visited);

    if (visited.has(key)) {
      return createRouteLeaf('cycle', group.name, 'цикл', 'Эта группа уже встречалась выше по маршруту.');
    }

    nextVisited.add(key);
    return {
      kind: isProxyModeGroup(group) ? 'mode' : 'group',
      title: group.name,
      badge: formatRouteGroupBadge(group, source, options.length),
      description: describeRouteGroup(group, source, options.length),
      children: options.slice(0, ROUTE_CHILD_LIMIT).map((option) => buildRouteNodeModel(option, groups, activeProviders, nextVisited)),
      omittedCount: Math.max(0, options.length - ROUTE_CHILD_LIMIT),
    };
  }

  const provider = activeProviders.find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (provider) {
    return createRouteLeaf(
      'provider',
      provider.name,
      provider.type || 'подписка',
      describeRouteProvider(provider),
      describeRouteProviderDetails(provider),
    );
  }

  return createRouteLeaf('external', name, 'внешний узел', 'Имя есть в маршруте, но не найдено среди групп и подписок редактора.');
}

function createRouteLeaf(kind, title, badge, description, details = '') {
  return { kind, title, badge, description, details, children: [], omittedCount: 0 };
}

function getBuiltInRouteKind(name) {
  if (name === 'DIRECT' || name === 'COMPATIBLE') return 'direct';
  if (name === 'REJECT' || name === 'REJECT-DROP') return 'reject';
  if (name === 'PASS' || name === 'PASS-RULE') return 'pass';
  return 'built-in';
}

function getBuiltInRouteBadge(name) {
  if (name === 'DIRECT') return 'прямой выход';
  if (name === 'COMPATIBLE') return 'как DIRECT';
  if (name === 'REJECT' || name === 'REJECT-DROP') return 'блокировка';
  if (name === 'PASS' || name === 'PASS-RULE') return 'пропустить дальше';
  if (name === 'GLOBAL') return 'глобальный режим';
  return 'встроенный выход';
}

function getRouteGroupOptions(group, activeProviders) {
  const source = getGroupSource(group);
  if (source === 'proxies') return group.proxies;
  if (source === 'use') return group.use;
  if (source === 'include-all') return [ROUTE_AUTO_PROXIES_TARGET, ...activeProviders.map((provider) => provider.name)];
  if (source === 'include-all-providers') return activeProviders.map((provider) => provider.name);
  if (source === 'include-all-proxies') return [ROUTE_AUTO_PROXIES_TARGET];
  return [];
}

function formatRouteGroupBadge(group, source, count) {
  const type = group.type || 'группа';
  if (source === 'proxies') return `${type} · ${formatRouteCount(count, 'вариант', 'варианта', 'вариантов')}`;
  if (source === 'use') return `${type} · ${formatRouteCount(count, 'подписка', 'подписки', 'подписок')}`;
  if (source === 'include-all') return `${type} · все узлы`;
  if (source === 'include-all-providers') return `${type} · все подписки`;
  if (source === 'include-all-proxies') return `${type} · все proxies`;
  return type;
}

function formatRouteCount(count, one, few, many) {
  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) return `${count} ${one}`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return `${count} ${few}`;
  return `${count} ${many}`;
}

function describeRouteGroup(group, source, count) {
  const type = String(group.type || '').toLowerCase();
  let behavior = `${group.name} передает трафик в варианты ниже.`;

  if (type === 'select') behavior = `${group.name} дает выбрать один из вариантов вручную.`;
  if (type === 'url-test') behavior = `${group.name} выбирает самый быстрый доступный вариант.`;
  if (type === 'fallback') behavior = `${group.name} проверяет варианты по порядку и берет первый доступный.`;
  if (type === 'load-balance') behavior = `${group.name} распределяет трафик между вариантами.`;
  if (type === 'relay') behavior = `${group.name} строит цепочку через варианты по порядку.`;

  return `${behavior} ${describeRouteGroupSource(source, count)}`;
}

function describeRouteGroupSource(source, count) {
  if (source === 'proxies') return `Наполнение: ${formatRouteCount(count, 'вариант', 'варианта', 'вариантов')} из proxies.`;
  if (source === 'use') return `Наполнение: ${formatRouteCount(count, 'подписка', 'подписки', 'подписок')} из proxy-providers.`;
  if (source === 'include-all') return 'Наполнение собирается автоматически из обычных proxies и подписок.';
  if (source === 'include-all-providers') return 'Наполнение собирается автоматически из всех подписок.';
  if (source === 'include-all-proxies') return 'Наполнение собирается автоматически из обычных proxies.';
  return 'Явное наполнение не найдено.';
}

function describeRouteProvider(provider) {
  const parts = [`Подписка поставляет узлы для группы.`];
  if (provider.filter) parts.push(`Фильтр: ${summarizeRoutePattern(provider.filter)}.`);
  if (provider.excludeFilter) parts.push(`Исключения: ${summarizeRoutePattern(provider.excludeFilter)}.`);
  return parts.join(' ');
}

function describeRouteProviderDetails(provider) {
  const hasTruncatedPattern = [provider.filter, provider.excludeFilter]
    .some((value) => splitRoutePattern(value).length > 3);
  if (!hasTruncatedPattern) return '';
  const parts = [];
  if (provider.filter) parts.push(`Полный фильтр: ${provider.filter}.`);
  if (provider.excludeFilter) parts.push(`Полные исключения: ${provider.excludeFilter}.`);
  return parts.join(' ');
}

function summarizeRoutePattern(value, limit = 3) {
  const items = splitRoutePattern(value);
  if (items.length <= limit) return items.join(' · ');
  return `${items.slice(0, limit).join(' · ')} · еще ${items.length - limit}`;
}

function splitRoutePattern(value) {
  const items = [];
  let current = '';
  let escaped = false;

  for (const char of String(value || '')) {
    if (char === '|' && !escaped) {
      if (current.trim()) items.push(current.trim());
      current = '';
      continue;
    }
    current += char;
    escaped = char === '\\' && !escaped;
    if (char !== '\\') escaped = false;
  }

  if (current.trim()) items.push(current.trim());
  return items;
}

function createRouteFlowArrow() {
  const arrow = document.createElement('div');
  arrow.className = 'route-flow-arrow';
  arrow.textContent = '↓';
  return arrow;
}

function createRouteNodeTree(node) {
  const wrap = document.createElement('div');
  wrap.className = 'route-node-wrap';
  wrap.append(createRouteNodeCard(node));

  if (node.children?.length || node.omittedCount > 0) {
    const children = document.createElement('div');
    children.className = 'route-node-children';
    node.children.forEach((child) => children.append(createRouteNodeTree(child)));
    if (node.omittedCount > 0) {
      children.append(createRouteNodeCard(createRouteLeaf('more', `Еще ${node.omittedCount}`, 'скрыто', 'Остальные варианты есть в конфигурации, но свернуты в схеме.')));
    }
    wrap.append(children);
  }

  return wrap;
}

function createRouteNodeCard(node) {
  const card = document.createElement('div');
  const head = document.createElement('div');
  const title = document.createElement('strong');
  const badge = document.createElement('span');
  const text = document.createElement('p');

  card.className = `route-node is-${node.kind}`;
  head.className = 'route-node-head';
  title.textContent = node.title;
  title.title = node.title;
  badge.textContent = node.badge;
  text.textContent = node.description;
  head.append(title, badge);
  card.append(head, text);
  if (node.details && node.details !== node.description) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const fullText = document.createElement('p');
    details.className = 'route-node-details';
    summary.textContent = 'Подробнее';
    fullText.textContent = node.details;
    details.append(summary, fullText);
    card.append(details);
  }
  return card;
}

function renderRouteSections(groups, activeProviders, ruleTargets, mainGroup, mainSource, mainItems) {
  const ruleGroupTargets = ruleTargets
    .map((target) => findGroupByName(groups, target))
    .filter(Boolean)
    .filter((group, index, list) => list.findIndex((item) => item.name === group.name) === index);

  const serviceCandidates = [mainGroup, ...ruleGroupTargets].filter(Boolean);
  const serviceGroups = serviceCandidates
    .filter((group, index, list) => list.findIndex((item) => item.name === group.name) === index)
    .filter((group) => !isProxyModeGroup(group));
  const proxyModeGroups = collectProxyModeGroups(groups, serviceGroups, ruleGroupTargets, mainGroup);
  const builtIns = collectBuiltInOutbounds(serviceGroups, mainGroup, mainItems);

  if (serviceGroups.length > 0) {
    renderRouteSection(
      'Сервисные группы',
      'Это категории ресурсов из rules: YouTube, Steam, AI и т.п. Они не являются прокси-узлами.',
      serviceGroups.map((group) => createRouteCard(group.name, describeServiceGroup(group))),
    );
  }

  if (proxyModeGroups.length > 0 || builtIns.length > 0) {
    renderRouteSection(
      'Прокси-режимы и прямые выходы',
      'Сюда сервисные группы передают трафик, когда нужно выбрать конкретный способ выхода.',
      [
        ...proxyModeGroups.map((group) => createRouteCard(group.name, describeMainGroupBehavior(group, getGroupSource(group)), 'mode')),
        ...builtIns.map((name) => createRouteCard(name, describeBuiltInOutbound(name), name === 'DIRECT' ? 'direct' : 'mode')),
      ],
    );
  }

  if (serviceGroups.length === 0 && proxyModeGroups.length === 0 && builtIns.length === 0 && mainGroup) {
    const fallbackText = mainItems.length > 0
      ? mainItems.map((item, index) => `${index + 1}. ${item}`).join(' / ')
      : describeImplicitGroupSource(mainGroup);
    renderRouteSection(
      'Текущая группа',
      'Отдельные сервисные группы не найдены, поэтому показана основная группа.',
      [createRouteCard(mainGroup.name, `${describeMainGroupBehavior(mainGroup, mainSource)} ${fallbackText}`)],
    );
  }
}

function renderRouteSection(titleText, noteText, cards) {
  const title = document.createElement('div');
  const note = document.createElement('p');
  const grid = document.createElement('div');

  title.className = 'route-section-title';
  title.textContent = titleText;
  note.className = 'route-section-note';
  note.textContent = noteText;
  grid.className = 'route-card-grid';
  cards.forEach((card) => grid.append(card));

  els.groupOrderList.append(title, note, grid);
}

function createRouteCard(title, text, variant = '') {
  const item = document.createElement('div');
  item.className = 'route-choice route-card';
  if (variant === 'direct') item.classList.add('is-direct');
  if (variant === 'mode') item.classList.add('is-mode');
  item.append(createRouteItemInfo(title, text));
  return item;
}

function createRouteItemInfo(title, text) {
  const info = document.createElement('div');
  const name = document.createElement('strong');
  const kind = document.createElement('span');

  info.className = 'group-order-info';
  name.textContent = title;
  kind.className = 'group-order-type';
  kind.textContent = text;
  info.append(name, kind);
  return info;
}

function describeServiceGroup(group) {
  const options = getExplicitGroupOptions(group);
  const optionsText = options.length > 0
    ? `Варианты внутри: ${options.slice(0, 5).join(', ')}${options.length > 5 ? ` и еще ${options.length - 5}` : ''}.`
    : describeImplicitGroupSource(group);
  return `${group.name} получает трафик из rules и дает выбрать политику для этого ресурса. ${optionsText}`;
}

function collectProxyModeGroups(groups, serviceGroups, ruleGroupTargets, mainGroup) {
  const referenced = new Set();
  [...serviceGroups, mainGroup].filter(Boolean).forEach((group) => {
    getExplicitGroupOptions(group).forEach((name) => referenced.add(name));
  });

  return groups
    .filter((group) => isProxyModeGroup(group))
    .filter((group) => referenced.has(group.name) || ruleGroupTargets.some((target) => target.name === group.name))
    .filter((group, index, list) => list.findIndex((item) => item.name === group.name) === index);
}

function collectBuiltInOutbounds(serviceGroups, mainGroup, mainItems) {
  const names = new Set();
  [...serviceGroups, mainGroup].filter(Boolean).forEach((group) => {
    getExplicitGroupOptions(group).forEach((name) => {
      if (BUILT_IN_OUTBOUNDS.has(name.toUpperCase())) names.add(name.toUpperCase());
    });
  });
  mainItems.forEach((name) => {
    if (BUILT_IN_OUTBOUNDS.has(String(name).toUpperCase())) names.add(String(name).toUpperCase());
  });
  return [...names];
}

function getExplicitGroupOptions(group) {
  if (!group) return [];
  if (group.proxies?.length) return group.proxies;
  if (group.use?.length) return group.use;
  return [];
}

function isProxyModeGroup(group) {
  return PROXY_MODE_TYPES.has(String(group?.type || '').toLowerCase());
}

function describeBuiltInOutbound(name) {
  const upper = String(name).toUpperCase();
  if (upper === 'DIRECT') return 'Прямое подключение без прокси. Для чувствительных правил это важно проверять отдельно.';
  if (upper === 'PASS') return 'Передать трафик дальше без окончательного выбора на этом уровне.';
  if (upper === 'REJECT') return 'Заблокировать трафик.';
  if (upper === 'GLOBAL') return 'Использовать глобально выбранный режим клиента.';
  return 'Встроенный выход Mihomo.';
}

function createRouteArrow() {
  const arrow = document.createElement('div');
  arrow.className = 'route-arrow';
  arrow.textContent = '↓';
  return arrow;
}

function createRouteStage(title, text) {
  const stage = document.createElement('div');
  const body = document.createElement('div');
  const heading = document.createElement('strong');
  const description = document.createElement('span');

  stage.className = 'route-stage';
  heading.textContent = title;
  description.textContent = text;
  body.append(heading, description);
  stage.append(body);
  return stage;
}

function createRouteBranch(title, text) {
  const branch = document.createElement('div');
  const heading = document.createElement('strong');
  const description = document.createElement('span');

  branch.className = 'route-branch';
  heading.textContent = title;
  description.textContent = text;
  branch.append(heading, description);
  return branch;
}

function findMainGroup(groups) {
  return groups.find((group) => group.name.toLowerCase() === 'proxy') || null;
}

function findGroupByName(groups, name) {
  return groups.find((group) => group.name.toLowerCase() === String(name || '').toLowerCase()) || null;
}

function getGroupSource(group) {
  if (!group) return '';
  if (group.proxies?.length) return 'proxies';
  if (group.use?.length) return 'use';
  if (group.includeAll) return 'include-all';
  if (group.includeAllProviders) return 'include-all-providers';
  if (group.includeAllProxies) return 'include-all-proxies';
  return 'none';
}

function describeMainGroupBehavior(group, source) {
  const type = String(group.type || 'group').toLowerCase();
  if (source === 'include-all') return `${group.name} автоматически берет все доступные узлы через include-all.`;
  if (type === 'fallback') return `${group.name} проверяет ${source} по порядку и берет первый доступный вариант.`;
  if (type === 'url-test') return `${group.name} выбирает самый быстрый вариант из ${source}.`;
  if (type === 'select') return `${group.name} дает выбрать вариант вручную в клиенте.`;
  if (type === 'load-balance') return `${group.name} распределяет трафик между вариантами из ${source}.`;
  if (type === 'relay') return `${group.name} строит цепочку по порядку из ${source}.`;
  return `${group.name} использует список ${source}.`;
}

function describeImplicitGroupSource(group) {
  if (group.includeAll) return 'include-all: все доступные узлы';
  if (group.includeAllProviders) return 'include-all-providers: все proxy-providers';
  if (group.includeAllProxies) return 'include-all-proxies: все обычные proxies';
  return 'нет proxies/use';
}

function getDefaultRuleTarget() {
  const rules = getRulesForAnalysis();
  if (rules.length === 0) return '';

  for (let index = rules.length - 1; index >= 0; index -= 1) {
    const parts = getRulePartsForAnalysis(rules[index]);
    if (parts[0]?.toUpperCase() === 'MATCH') return getRuleTargetFromParts(parts);
  }

  return '';
}

function getRuleTargets() {
  const targets = [];
  const rules = getRulesForAnalysis();
  if (rules.length === 0) return targets;

  rules.forEach((rule) => {
    const parts = getRulePartsForAnalysis(rule);
    const target = getRuleTargetFromParts(parts);
    if (target) targets.push(target);
  });

  return targets.filter((target, index) => targets.indexOf(target) === index);
}

function getRulesForAnalysis() {
  if (state.rules.length > 0 || state.hasRulesSection) return getActiveRules();

  const lines = splitLines(state.originalText);
  const rulesSection = findTopSection(lines, 'rules');
  return rulesSection ? parseRules(lines, rulesSection).filter((rule) => !rule.deleted) : [];
}

function getRulePartsForAnalysis(rule) {
  return buildRuleParts(rule).map((part) => cleanScalar(part)).filter(Boolean);
}

function getRuleTargetFromParts(parts) {
  const index = getRuleTargetIndexFromParts(parts);
  return index === -1 ? '' : parts[index];
}

function getRuleTargetIndexFromParts(parts) {
  for (let index = parts.length - 1; index > 0; index -= 1) {
    const part = cleanScalar(parts[index]);
    if (!RULE_OPTIONS.has(String(part).toLowerCase())) return index;
  }

  return -1;
}

function splitRuleParts(value) {
  const result = [];
  let depth = 0;
  let current = '';

  for (const char of String(value || '')) {
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if (char === ')' || char === ']' || char === '}') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim()) result.push(current.trim());
  return result;
}

function renderGroups(activeProviders, groupsWithUse) {
  els.groupListActionHome.append(els.addGroupButton);
  els.groupsMatrix.innerHTML = '';
  els.groupsMatrix.classList.toggle('empty-state', !state.originalText);

  if (!state.originalText) {
    setEmptyState(els.groupsMatrix, 'Связи появятся после загрузки', 'После загрузки управляйте подключением подписок к группам.');
    return;
  }

  syncSelectedGroup();
  renderGroupEditor(activeProviders);

  if (groupsWithUse.length === 0) {
    renderIncludeAllExplanation(activeProviders);
    return;
  }

  if (activeProviders.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    setEmptyState(empty, 'Нет подписок', 'Добавьте подписку, чтобы подключать ее к группам use.');
    els.groupsMatrix.append(empty);
    return;
  }

  const orderedGroupsWithUse = orderGroupsByProxySequence(groupsWithUse);
  const table = document.createElement('table');
  table.className = 'matrix';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headRow.append(createCell('th', 'Подписка (provider key)'));
  orderedGroupsWithUse.forEach((group) => {
    const cell = createCell('th', group.name);
    const type = document.createElement('span');
    type.className = 'group-type';
    type.textContent = group.type || 'group';
    cell.append(type);
    headRow.append(cell);
  });
  thead.append(headRow);

  const tbody = document.createElement('tbody');
  activeProviders.forEach((provider, index) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const nameWrap = document.createElement('div');
    const number = document.createElement('span');
    const name = document.createElement('span');

    nameWrap.className = 'matrix-provider-name';
    number.className = 'matrix-provider-number';
    number.textContent = String(index + 1);
    name.textContent = provider.name;
    nameWrap.append(number, name);
    nameCell.append(nameWrap);
    row.append(nameCell);

    orderedGroupsWithUse.forEach((group) => {
      const cell = document.createElement('td');
      cell.className = 'check-cell';
      cell.setAttribute('data-label', group.name);
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = group.use.includes(provider.name);
      checkbox.setAttribute('aria-label', `${provider.name}: ${group.name}`);
      checkbox.addEventListener('change', () => toggleGroupUse(group, provider.name, checkbox.checked));
      cell.append(checkbox);
      row.append(cell);
    });

    tbody.append(row);
  });

  table.append(thead, tbody);
  els.groupsMatrix.append(table);
}

function syncSelectedGroup() {
  const selectedExists = state.groups.some((group) => group.name === state.selectedGroupName);
  state.selectedGroupName = selectedExists ? state.selectedGroupName : state.groups[0]?.name || '';
}

function getSelectedGroup() {
  return state.groups.find((group) => group.name === state.selectedGroupName) || state.groups[0] || null;
}

function renderGroupEditor(activeProviders) {
  els.groupSearchInput.value = state.groupSearch;
  els.groupTypeFilters.forEach((button) => {
    button.classList.toggle('is-active', button.dataset.groupTypeFilter === state.groupTypeFilter);
  });
  const search = state.groupSearch.trim().toLocaleLowerCase('ru-RU');
  const visibleGroups = state.groups.filter((group) => {
    const isProxy = isProxyModeGroup(group);
    if (state.groupTypeFilter === 'service') return !isProxy;
    if (state.groupTypeFilter === 'proxy') return isProxy;
    return true;
  }).filter((group) => {
    if (!search) return true;
    return `${group.name} ${group.type}`
      .toLocaleLowerCase('ru-RU')
      .includes(search);
  });
  const selectedGroup = visibleGroups.find((group) => group.name === state.selectedGroupName) || visibleGroups[0] || null;
  const wrap = document.createElement('div');
  const registry = document.createElement('div');
  const tableWrap = document.createElement('div');
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const tbody = document.createElement('tbody');
  const detail = document.createElement('div');

  wrap.className = 'group-registry-workbench';
  wrap.classList.toggle('is-editing', state.groupInspectorEditing || Boolean(selectedGroup?.isNew));
  registry.className = 'group-registry';
  tableWrap.className = 'group-registry-table-wrap';
  table.className = 'group-registry-table';
  thead.innerHTML = '<tr><th>Группа</th><th>Тип</th><th>Источники</th><th>Варианты</th><th>Используется в правилах</th></tr>';

  state.groups.forEach((group, index) => {
    if (!visibleGroups.includes(group)) return;
    tbody.append(createGroupListItem(group, index, group === selectedGroup));
  });
  if (visibleGroups.length === 0) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');
    emptyCell.colSpan = 5;
    emptyCell.className = 'group-registry-empty';
    emptyCell.textContent = 'Группы по этому запросу не найдены.';
    emptyRow.append(emptyCell);
    tbody.append(emptyRow);
  }
  table.append(thead, tbody);
  tableWrap.append(table);
  registry.append(tableWrap);

  if (selectedGroup) {
    if (state.groupInspectorEditing || selectedGroup.isNew) {
      detail.className = 'group-registry-detail is-editing';
      detail.append(createGroupEditorModeHeader(selectedGroup), createGroupEditorDetail(selectedGroup, activeProviders));
    } else {
      detail.className = 'group-registry-detail';
      detail.append(createGroupInspector(selectedGroup));
    }
  } else {
    detail.className = 'group-registry-detail';
    setEmptyState(detail, 'Нет групп', 'Добавьте первую группу маршрутизации.');
  }

  wrap.append(registry, detail);
  els.groupsMatrix.append(wrap);
}

function createGroupListItem(group, index, isSelected) {
  const row = document.createElement('tr');
  const nameCell = document.createElement('td');
  const nameButton = document.createElement('button');
  const typeCell = document.createElement('td');
  const sourceCell = document.createElement('td');
  const variantCell = document.createElement('td');
  const ruleCell = document.createElement('td');
  const usage = getGroupUsage(group);

  row.className = 'group-registry-row';
  row.classList.toggle('is-selected', isSelected);
  row.setAttribute('aria-selected', String(isSelected));
  nameButton.type = 'button';
  nameButton.className = 'group-registry-name';
  nameButton.innerHTML = '<span></span><strong></strong>';
  nameButton.querySelector('span').textContent = String(index + 1);
  nameButton.querySelector('strong').textContent = group.name || 'Без названия';
  nameButton.setAttribute('aria-label', `Открыть группу ${index + 1}: ${group.name || 'Без названия'}`);
  nameCell.append(nameButton);
  typeCell.textContent = group.type || 'group';
  sourceCell.textContent = formatGroupRegistrySources(group);
  variantCell.textContent = formatGroupRegistryVariants(group);
  ruleCell.textContent = formatRouteCount(usage.ruleCount, 'правило', 'правила', 'правил');
  row.append(nameCell, typeCell, sourceCell, variantCell, ruleCell);
  row.addEventListener('click', () => {
    state.selectedGroupName = group.name;
    state.groupInspectorEditing = false;
    render();
  });
  return row;
}

function formatGroupRegistrySources(group) {
  if (group.includeAll || group.includeAllProviders) return 'Все подписки';
  return formatRouteCount(group.use.length, 'подписка', 'подписки', 'подписок');
}

function formatGroupRegistryVariants(group) {
  const live = state.mihomoGroupSelections.find((item) => normalizeLookupName(item?.name) === normalizeLookupName(group.name));
  const optionCount = Array.isArray(live?.all) ? live.all.length : null;
  if (optionCount !== null) return formatProxyCount(optionCount);
  if (group.proxies.length > 0) return formatRouteCount(group.proxies.length, 'вариант', 'варианта', 'вариантов');
  return '—';
}

function createGroupEditorModeHeader(group) {
  const header = document.createElement('div');
  const title = document.createElement('div');
  const close = document.createElement('button');
  header.className = 'group-editor-mode-head';
  title.innerHTML = '<span>Редактирование группы</span><strong></strong>';
  title.querySelector('strong').textContent = group?.name || 'Без названия';
  close.className = 'button compact';
  close.type = 'button';
  close.textContent = 'Закрыть редактор';
  close.hidden = Boolean(group?.isNew);
  close.addEventListener('click', () => {
    state.groupInspectorEditing = false;
    render();
  });
  header.append(title, close);
  return header;
}

function createGroupInspector(group) {
  const inspector = document.createElement('article');
  const head = document.createElement('div');
  const title = document.createElement('div');
  const type = document.createElement('span');
  const content = document.createElement('div');
  const actions = document.createElement('div');
  const editButton = document.createElement('button');
  const removeButton = document.createElement('button');
  const usage = getGroupUsage(group);
  const orderedOptions = group.proxies.length > 0 ? group.proxies : group.use;

  inspector.className = 'group-inspector';
  head.className = 'group-inspector-head';
  title.className = 'group-inspector-title';
  title.innerHTML = '<strong></strong><span></span>';
  title.querySelector('strong').textContent = group.name || 'Без названия';
  title.querySelector('span').textContent = isProxyModeGroup(group) ? 'Прокси-группа' : 'Сервисная группа';
  type.className = 'group-type-pill';
  type.textContent = group.type || 'group';
  head.append(title, type);

  content.className = 'group-inspector-content';
  content.append(
    createGroupInspectorSection('Роль группы', [describeGroupTypeForEditor(group)], 'text'),
    createGroupInspectorSection(
      group.proxies.length > 0 ? 'Порядок маршрутизации' : 'Подписки-источники',
      orderedOptions.length > 0 ? orderedOptions : ['Варианты не заданы'],
      group.proxies.length > 0 ? 'ordered' : 'chips',
    ),
    createGroupInspectorSection('Используется в правилах', [
      formatRouteCount(usage.ruleCount, 'правило', 'правила', 'правил'),
      usage.parentGroups.length > 0 ? `Также входит в: ${usage.parentGroups.join(', ')}` : 'В другие группы не входит',
    ], 'list'),
    createGroupInspectorSection('Источники', [formatGroupRegistrySources(group)], 'list'),
  );

  actions.className = 'group-inspector-actions';
  editButton.className = 'button primary compact';
  editButton.type = 'button';
  editButton.textContent = 'Редактировать';
  editButton.addEventListener('click', () => {
    state.groupInspectorEditing = true;
    render();
  });
  removeButton.className = 'button danger compact';
  removeButton.type = 'button';
  removeButton.textContent = 'Удалить';
  removeButton.addEventListener('click', () => removeGroup(group));
  actions.append(editButton, removeButton);
  inspector.append(head, content, actions);
  return inspector;
}

function createGroupInspectorSection(label, values, variant) {
  const section = document.createElement('section');
  const title = document.createElement('span');
  const body = document.createElement('div');
  section.className = 'group-inspector-section';
  title.textContent = label;
  body.className = `group-inspector-${variant}`;
  values.forEach((value, index) => {
    const item = document.createElement(variant === 'text' ? 'p' : variant === 'ordered' ? 'div' : 'span');
    if (variant === 'ordered') {
      const number = document.createElement('span');
      const label = document.createElement('span');
      number.className = 'group-inspector-order-number';
      number.textContent = String(index + 1);
      label.textContent = value;
      item.append(number, label);
    } else {
      item.textContent = value;
    }
    body.append(item);
  });
  section.append(title, body);
  return section;
}

function createGroupEditorDetail(group, activeProviders) {
  const wrap = document.createElement('div');
  const head = document.createElement('div');
  const number = document.createElement('span');
  const title = document.createElement('strong');
  const fields = document.createElement('div');
  const nameLabel = document.createElement('label');
  const nameText = document.createElement('span');
  const nameInput = document.createElement('input');
  const typeLabel = document.createElement('label');
  const typeText = document.createElement('span');
  const typeSelect = document.createElement('select');

  wrap.className = 'group-editor-card';
  head.className = 'provider-card-heading';
  number.className = 'provider-card-number';
  number.textContent = '#';
  title.className = 'provider-card-title';
  title.textContent = group.name || 'Без названия';
  head.append(number, title);

  fields.className = 'group-editor-fields';
  nameText.textContent = 'Название группы';
  nameInput.value = group.name || '';
  nameInput.title = group.isNew ? 'Имя новой группы' : 'Переименование обновит ссылки на группу в конфигурации.';
  nameInput.addEventListener('input', () => renameGroup(group, nameInput.value));
  nameInput.addEventListener('change', render);
  nameLabel.append(nameText, nameInput);

  typeText.textContent = 'Тип группы';
  GROUP_TYPE_OPTIONS.forEach((type) => {
    const option = document.createElement('option');
    option.value = type;
    option.textContent = type;
    option.disabled = type === 'smart' && group.type !== 'smart' && !state.resourceMonitor.smartSupport?.supported;
    typeSelect.append(option);
  });
  typeSelect.value = GROUP_TYPE_OPTIONS.includes(group.type) ? group.type : 'select';
  typeSelect.disabled = Boolean(group.managedMonitoring);
  if (group.managedMonitoring) typeSelect.title = 'Измените режим в настройках ресурсов';
  typeSelect.addEventListener('change', () => updateGroup(group, 'type', typeSelect.value));
  typeLabel.append(typeText, typeSelect);
  fields.append(nameLabel, typeLabel);

  wrap.append(
    head,
    createGroupEditorSection(
      'Сводка',
      'Роль группы',
      createGroupHelpPanel(group, activeProviders),
    ),
    createGroupEditorSection(
      'Настройки группы',
      'Имя и тип',
      fields,
    ),
    createGroupEditorSection(
      'Варианты маршрута',
      'Список выбора',
      createGroupProxyOrderSection(group),
      createGroupOptionSection(
        'Встроенные выходы',
        'DIRECT, REJECT, PASS и похожие варианты — это готовые действия Mihomo без выбора нод из подписки.',
        getBuiltInGroupOptions(),
        group.proxies,
        (name, enabled) => toggleGroupProxy(group, name, enabled),
        'proxies',
      ),
      createGroupOptionSection(
        'Другие группы',
        'Подключают эту группу к уже существующим группам. Для fallback и relay порядок вариантов важен.',
        getOtherGroupOptions(group),
        group.proxies,
        (name, enabled) => toggleGroupProxy(group, name, enabled),
        'proxies',
      ),
    ),
    createGroupEditorSection(
      'Подписки-источники',
      'use',
      createGroupOptionSection(
        'Подписки-источники нод',
        'Отмеченные proxy-providers дают этой группе свои ноды. Это не правила маршрутизации, а источник вариантов.',
        activeProviders.map((provider) => provider.name),
        group.use,
        (name, enabled) => toggleGroupUse(group, name, enabled),
        'use',
      ),
    ),
  );
  return wrap;
}

function createGroupEditorSection(titleText, metaText, ...children) {
  const section = document.createElement('section');
  const head = document.createElement('div');
  const title = document.createElement('strong');
  const meta = document.createElement('span');

  section.className = 'group-editor-section';
  head.className = 'group-editor-section-head';
  title.textContent = titleText;
  meta.textContent = metaText;
  head.append(title, meta);
  section.append(head, ...children);
  return section;
}

function createGroupHelpPanel(group, activeProviders) {
  const panel = document.createElement('section');
  const usage = getGroupUsage(group);

  panel.className = 'group-help-panel';
  panel.append(
    createGroupHelpItem('Как работает группа', describeGroupTypeForEditor(group)),
    createGroupHelpItem('Откуда берутся варианты', describeGroupSourceForEditor(group, activeProviders), getGroupSource(group) === 'none' ? 'is-warning' : ''),
    createGroupHelpItem('Где влияет на трафик', describeGroupUsage(usage), usage.used ? '' : 'is-warning'),
  );

  if (!group.isNew) {
    panel.append(createGroupHelpItem('Переименование', 'Если изменить имя, редактор обновит ссылки на эту группу в rules и в proxies других групп.'));
  }

  return panel;
}

function createGroupHelpItem(titleText, text, variant = '') {
  const item = document.createElement('div');
  const title = document.createElement('strong');
  const body = document.createElement('span');

  item.className = 'group-help-item';
  if (variant) item.classList.add(variant);
  title.className = 'group-help-title';
  body.className = 'group-help-text';
  title.textContent = titleText;
  body.textContent = text;
  item.append(title, body);
  return item;
}

function describeGroupTypeForEditor(group) {
  const type = String(group.type || '').toLowerCase();
  if (type === 'select') return 'Ручной выбор: пользователь или клиент выбирает один вариант из списка группы.';
  if (type === 'fallback') return 'Резервирование: Mihomo идет по списку сверху вниз и берет первый доступный вариант.';
  if (type === 'url-test') return 'Автовыбор по скорости: Mihomo проверяет задержку и выбирает самый быстрый доступный вариант.';
  if (type === 'load-balance') return 'Балансировка: трафик распределяется между доступными вариантами группы.';
  if (type === 'smart') return 'Smart: Prizrak выбирает ноды для направлений по истории соединений и оценке их качества.';
  if (type === 'relay') return 'Цепочка: трафик проходит через варианты по порядку, поэтому порядок особенно важен.';
  return 'Обычная группа Mihomo: поведение зависит от указанного type.';
}

function describeGroupSourceForEditor(group, activeProviders) {
  const source = getGroupSource(group);
  const count = getRouteGroupOptions(group, activeProviders).length;
  const autoText = describeGroupAutoFill(group);
  const autoSuffix = autoText && (source === 'proxies' || source === 'use') ? ` Дополнительно включено автонаполнение: ${autoText}` : '';

  if (source === 'proxies') return `Варианты заданы явно в proxies: ${formatRouteCount(count, 'вариант', 'варианта', 'вариантов')}. Это могут быть другие группы, встроенные выходы или отдельные ноды.${autoSuffix}`;
  if (source === 'use') return `Варианты берутся из отмеченных proxy-providers: ${formatRouteCount(count, 'подписка', 'подписки', 'подписок')}. Ноды приходят из подписок, а не из списка proxies.${autoSuffix}`;
  if (source === 'include-all') return 'Включено автонаполнение include-all: группа берет обычные proxies и все подписки автоматически.';
  if (source === 'include-all-providers') return 'Включено автонаполнение include-all-providers: группа берет все proxy-providers автоматически.';
  if (source === 'include-all-proxies') return 'Включено автонаполнение include-all-proxies: группа берет обычные proxies автоматически.';
  return 'Явное наполнение не найдено: нет proxies, use или include-all. Такая группа не даст вариантов для выбора.';
}

function describeGroupAutoFill(group) {
  if (group.includeAll) return 'include-all добавляет обычные proxies и все подписки.';
  if (group.includeAllProviders) return 'include-all-providers добавляет все подписки.';
  if (group.includeAllProxies) return 'include-all-proxies добавляет обычные proxies.';
  return '';
}

function getGroupUsage(group) {
  const names = new Set([group?.name, group?.originalName].filter(Boolean).map((name) => String(name).toLowerCase()));
  const ruleTargets = getRuleTargets().filter((target) => names.has(String(target).toLowerCase()));
  const parentGroups = state.groups
    .filter((item) => item !== group)
    .filter((item) => item.proxies.some((proxyName) => names.has(String(proxyName).toLowerCase())))
    .map((item) => item.name);

  return {
    used: ruleTargets.length > 0 || parentGroups.length > 0,
    ruleCount: ruleTargets.length,
    parentGroups,
  };
}

function describeGroupUsage(usage) {
  const parts = [];
  if (usage.ruleCount > 0) parts.push(`Указана напрямую в ${formatRouteCount(usage.ruleCount, 'правиле', 'правилах', 'правилах')}`);
  if (usage.parentGroups.length > 0) parts.push(`${parts.length > 0 ? 'используется' : 'Используется'} как вариант в группах ${formatNameList(usage.parentGroups)}`);
  if (parts.length > 0) return parts.join('; ') + '.';
  return 'Пока не используется: добавьте группу в proxies другой группы или назначьте ее целью в rules, иначе она не повлияет на трафик.';
}

function formatNameList(names, limit = 4) {
  const visible = names.slice(0, limit);
  const hiddenCount = names.length - visible.length;
  return `${visible.join(', ')}${hiddenCount > 0 ? ` и еще ${hiddenCount}` : ''}`;
}

function createGroupProxyOrderSection(group) {
  const section = document.createElement('section');
  const title = document.createElement('div');
  const description = document.createElement('p');
  const list = document.createElement('div');
  const source = getGroupSource(group);

  section.className = 'group-option-section group-proxy-order';
  title.className = 'group-option-title';
  title.textContent = 'Порядок вариантов';
  title.title = 'proxies';
  description.className = 'group-option-description';
  description.textContent = source === 'proxies'
    ? 'Это реальный порядок в YAML. Для fallback первый доступный сверху победит; для relay цепочка строится сверху вниз.'
    : 'В этой группе нет явного списка proxies: порядок ниже появится, если добавить встроенный выход или другую группу.';
  list.className = 'group-proxy-order-list';

  if (group.proxies.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'group-option-empty';
    empty.textContent = source === 'use'
      ? 'Варианты приходят из выбранных подписок use.'
      : 'Варианты наполняются автоматически или пока не заданы.';
    list.append(empty);
  }

  group.proxies.forEach((name, index) => {
    const row = document.createElement('div');
    const number = document.createElement('span');
    const label = document.createElement('span');
    const actions = document.createElement('span');
    const upButton = document.createElement('button');
    const downButton = document.createElement('button');

    row.className = 'group-proxy-order-item';
    number.className = 'provider-list-number';
    number.textContent = String(index + 1);
    label.className = 'group-proxy-order-name';
    label.textContent = name;
    actions.className = 'group-proxy-order-actions';

    upButton.type = 'button';
    upButton.textContent = '↑';
    upButton.title = 'Выше';
    upButton.setAttribute('aria-label', `Переместить ${name} выше`);
    upButton.disabled = index === 0;
    upButton.addEventListener('click', () => moveGroupProxy(group, index, index - 1));

    downButton.type = 'button';
    downButton.textContent = '↓';
    downButton.title = 'Ниже';
    downButton.setAttribute('aria-label', `Переместить ${name} ниже`);
    downButton.disabled = index === group.proxies.length - 1;
    downButton.addEventListener('click', () => moveGroupProxy(group, index, index + 1));

    actions.append(upButton, downButton);
    row.append(number, label, actions);
    list.append(row);
  });

  section.append(title, description, list);
  return section;
}

function createGroupOptionSection(titleText, descriptionText, options, selected, onToggle, technicalTitle = '') {
  const section = document.createElement('section');
  const title = document.createElement('div');
  const description = document.createElement('p');
  const list = document.createElement('div');
  const selectedNames = new Set(selected);

  section.className = 'group-option-section';
  title.className = 'group-option-title';
  title.textContent = titleText;
  if (technicalTitle) title.title = technicalTitle;
  description.className = 'group-option-description';
  description.textContent = descriptionText;
  list.className = 'group-option-list';

  if (options.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'group-option-empty';
    empty.textContent = 'Нет вариантов';
    list.append(empty);
  }

  options.forEach((name) => {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const text = document.createElement('span');
    checkbox.type = 'checkbox';
    checkbox.checked = selectedNames.has(name);
    checkbox.addEventListener('change', () => onToggle(name, checkbox.checked));
    text.textContent = name;
    label.append(checkbox, text);
    list.append(label);
  });

  section.append(title, description, list);
  return section;
}

function getBuiltInGroupOptions() {
  return ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'GLOBAL', 'COMPATIBLE'];
}

function getOtherGroupOptions(group) {
  return state.groups
    .filter((item) => item !== group)
    .map((item) => item.name)
    .filter(Boolean);
}

function formatGroupSources(group) {
  const parts = [];
  if (group.proxies.length > 0) parts.push(`${group.proxies.length} proxies`);
  if (group.use.length > 0) parts.push(`${group.use.length} use`);
  if (group.includeAll || group.includeAllProviders || group.includeAllProxies) parts.push('auto');
  return parts.join(' · ') || 'пустая';
}

function orderGroupsByProxySequence(groups) {
  const mainGroup = findMainGroup(state.groups);
  const mainItems = getExplicitGroupOptions(mainGroup);
  const order = new Map(mainItems.map((name, index) => [String(name).toLowerCase(), index]));

  if (order.size === 0) return groups;

  return groups
    .map((group, index) => ({ group, index }))
    .sort((left, right) => {
      const leftOrder = order.has(left.group.name.toLowerCase())
        ? order.get(left.group.name.toLowerCase())
        : Number.MAX_SAFE_INTEGER;
      const rightOrder = order.has(right.group.name.toLowerCase())
        ? order.get(right.group.name.toLowerCase())
        : Number.MAX_SAFE_INTEGER;

      if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      return left.index - right.index;
    })
    .map((item) => item.group);
}

function renderIncludeAllExplanation(activeProviders) {
  els.groupsMatrix.classList.remove('empty-state');

  const autoGroups = state.groups.filter((group) => group.includeAll || group.includeAllProviders);
  const wrap = document.createElement('div');
  const title = document.createElement('strong');
  const text = document.createElement('p');
  const summary = document.createElement('div');
  const autoSummary = document.createElement('div');
  const useSummary = document.createElement('div');
  const hint = document.createElement('p');

  wrap.className = 'include-all-explanation';
  title.textContent = 'Ручные связи use не найдены';
  text.textContent = activeProviders.length > 0
    ? 'Группы подключают подписки автоматически через include-all. Ручная матрица не требуется, пока вы не хотите управлять связями вручную.'
    : 'Группы используют proxies/include-all вместо proxy-providers/use. Ручная матрица подписок для такой конфигурации не нужна.';
  summary.className = 'include-all-summary';
  autoSummary.className = 'include-all-summary-item';
  useSummary.className = 'include-all-summary-item';
  hint.className = 'include-all-hint';

  if (autoGroups.length > 0) {
    autoSummary.append(createRouteItemInfo(
      `${autoGroups.length} групп с автоподключением`,
      'берут доступные узлы через include-all/include-all-providers'
    ));
  } else {
    autoSummary.append(createRouteItemInfo(
      'Автоподключение не найдено',
      'в группах нет include-all/include-all-providers'
    ));
  }

  useSummary.append(createRouteItemInfo(
    '0 групп с явным use',
    'ручное подключение подписок не используется'
  ));
  hint.textContent = 'Схема маршрутизации выше показывает найденные группы.';

  summary.append(autoSummary, useSummary);
  wrap.append(title, text, summary, hint);
  els.groupsMatrix.append(wrap);
}

function createCell(tag, text) {
  const cell = document.createElement(tag);
  cell.textContent = text;
  return cell;
}

function toggleIntervalTools() {
  state.intervalToolsOpen = !state.intervalToolsOpen;
  renderIntervalTools(state.providers.filter((provider) => !provider.deleted));
  renderChangesOnly();
}

function renderIntervalTools(activeProviders) {
  const hasFile = Boolean(state.originalText && state.hasGroupsSection);
  const disabled = !hasFile || activeProviders.length === 0;

  els.intervalTools.classList.toggle('hidden', !hasFile || !state.intervalToolsOpen);
  els.intervalToolsButton.textContent = state.intervalToolsOpen ? 'Скрыть настройки' : 'Настроить обновления';
  els.applyIntervalsButton.disabled = disabled;
  els.bulkIntervalInput.disabled = disabled;
  els.bulkHealthIntervalInput.disabled = disabled;
  els.intervalPresets.forEach((button) => {
    button.disabled = disabled;
  });
  updateBulkIntervalHints();
  renderBulkIntervalPending(activeProviders);
}

function syncBulkIntervalInputs() {
  const defaults = getProviderIntervalDefaults();
  els.bulkIntervalInput.value = defaults.interval;
  els.bulkHealthIntervalInput.value = defaults.healthInterval;
  updateBulkIntervalHints();
}

function applyIntervalPreset(event) {
  const button = event.currentTarget;
  const input = button.dataset.field === 'health' ? els.bulkHealthIntervalInput : els.bulkIntervalInput;
  input.value = button.dataset.value || input.value;
  handleBulkIntervalInput();
}

function handleBulkIntervalInput() {
  updateBulkIntervalHints();
  renderBulkIntervalPending(state.providers.filter((provider) => !provider.deleted));
  renderChangesOnly();
}

function applyBulkIntervals() {
  const interval = normalizeIntervalInput(els.bulkIntervalInput.value, 60);
  const healthInterval = normalizeIntervalInput(els.bulkHealthIntervalInput.value, 30);

  if (!interval || !healthInterval) {
    showMessage('Интервалы должны быть числами: interval от 60 секунд, health-check.interval от 30 секунд.');
    return;
  }

  state.providers
    .filter((provider) => !provider.deleted)
    .forEach((provider) => {
      provider.interval = interval;
      provider.healthInterval = healthInterval;
      provider.hasInterval = true;
      provider.hasHealthCheck = true;
      provider.hasHealthUrl = true;
      provider.hasHealthInterval = true;
    });

  generateOutput();
  render();
}

function getProviderIntervalDefaults() {
  const source = state.providers.find((provider) => !provider.deleted);
  return {
    interval: source?.interval || DEFAULT_BULK_INTERVAL,
    healthUrl: source?.healthUrl || DEFAULT_HEALTH_URL,
    healthInterval: source?.healthInterval || DEFAULT_BULK_HEALTH_INTERVAL,
  };
}

function normalizeIntervalInput(value, min) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min) return '';
  return String(Math.round(number));
}

function updateBulkIntervalHints() {
  els.bulkIntervalHint.textContent = formatDurationHint(els.bulkIntervalInput.value);
  els.bulkHealthIntervalHint.textContent = formatDurationHint(els.bulkHealthIntervalInput.value);
}

function formatDurationHint(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return '-';
  if (seconds % 3600 === 0) return `${seconds} сек = ${seconds / 3600} ч`;
  if (seconds % 60 === 0) return `${seconds} сек = ${seconds / 60} мин`;
  return `${seconds} сек`;
}

function formatDurationValue(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return String(value || '');
  if (seconds % 3600 === 0) return `${seconds / 3600} ч`;
  if (seconds % 60 === 0) return `${seconds / 60} мин`;
  return `${seconds} сек`;
}

function renderBulkIntervalPending(activeProviders) {
  const changes = collectPendingBulkIntervalChanges(activeProviders);

  els.bulkIntervalPending.hidden = changes.length === 0;
  els.bulkIntervalPending.textContent = changes.join(' ');
}

function updateProvider(provider, key, value) {
  const previousName = provider.name;
  const original = state.originalProviders.find(
    (item) => item.name === provider.originalName || item.name === provider.name,
  );
  provider[key] = value;
  const presenceKey = {
    url: 'hasUrl',
    filter: 'hasFilter',
    excludeFilter: 'hasExcludeFilter',
    excludeType: 'hasExcludeType',
    userAgent: 'hasUserAgent',
    xHwid: 'hasXHwid',
    udp: 'hasUdp',
    tfo: 'hasTfo',
    path: 'hasPath',
    interval: 'hasInterval',
  }[key];
  if (presenceKey) {
    const matchesOriginalValue = original && (
      key === 'udp' || key === 'tfo'
        ? Boolean(value) === Boolean(original[key])
        : String(value ?? '') === String(original[key] ?? '')
    );
    provider[presenceKey] = matchesOriginalValue
      ? Boolean(original[presenceKey])
      : key === 'udp' || key === 'tfo'
        ? Boolean(value)
        : key === 'interval'
          ? true
          : hasOutputValue(value);
  }
  if (key === 'healthUrl') {
    const matchesOriginalValue = original && String(value ?? '') === String(original.healthUrl ?? '');
    provider.hasHealthUrl = matchesOriginalValue ? Boolean(original.hasHealthUrl) : hasOutputValue(value);
  }
  if (key === 'healthInterval') {
    const matchesOriginalValue = original && String(value ?? '') === String(original.healthInterval ?? '');
    provider.hasHealthInterval = matchesOriginalValue ? Boolean(original.hasHealthInterval) : hasOutputValue(value);
  }
  if (key === 'healthUrl' || key === 'healthInterval') {
    const matchesOriginalHealth = original
      && Boolean(provider.hasHealthUrl) === Boolean(original.hasHealthUrl)
      && String(provider.healthUrl ?? '') === String(original.healthUrl ?? '')
      && Boolean(provider.hasHealthInterval) === Boolean(original.hasHealthInterval)
      && String(provider.healthInterval ?? '') === String(original.healthInterval ?? '');
    provider.hasHealthCheck = matchesOriginalHealth ? Boolean(original.hasHealthCheck) : true;
  }
  if (provider.isEditDraft) return;
  if (key === 'url' && provider.autoName) {
    const changed = applyGeneratedProviderName(provider, value, previousName);
    if (changed) {
      generateOutput();
      render();
      return;
    }
  }
  generateOutput();
  renderOutputOnly();
}

function applyGeneratedProviderName(provider, rawUrl, previousName) {
  const generatedName = generateProviderName(rawUrl, provider);
  if (!generatedName || generatedName === previousName) return false;

  provider.name = generatedName;
  provider.originalName = provider.isNew ? generatedName : provider.originalName;
  if (state.selectedProviderName === previousName) state.selectedProviderName = generatedName;
  if (!provider.path || provider.path === `./providers/${previousName}.yaml`) {
    provider.path = `./providers/${generatedName}.yaml`;
  }
  replaceProviderUse(previousName, generatedName);
  return true;
}

function renameProvider(provider, nextName) {
  const previousName = provider.name;
  provider.name = nextName.trim();
  provider.autoName = false;
  provider.nameLocked = false;
  if (state.selectedProviderName === previousName) state.selectedProviderName = provider.name;
  replaceProviderUse(previousName, provider.name);
  generateOutput();
  render();
}

function updateProviderNameDraft(provider, nextName, root) {
  const previousName = provider.name;
  provider.name = nextName.trim();
  provider.autoName = false;
  provider.nameLocked = false;
  if (provider.isEditDraft) {
    const title = root.querySelector('.provider-card-title');
    if (title) title.textContent = provider.name || 'Без названия';
    if (els.providerEditTitleName) els.providerEditTitleName.textContent = provider.name || 'Без названия';
    if (els.providerEditError) els.providerEditError.hidden = true;
    return;
  }
  if (state.selectedProviderName === previousName) state.selectedProviderName = provider.name;
  replaceProviderUse(previousName, provider.name);

  const title = root.querySelector('.provider-card-title');
  if (title) title.textContent = provider.name || 'Без названия';
  generateOutput();
  renderOutputOnly();
}

function replaceProviderUse(previousName, nextName) {
  state.groups.forEach((group) => {
    group.use = group.use.map((name) => (name === previousName ? nextName : name));
  });
}

function removeProvider(provider) {
  const usedBy = state.groups.filter((group) => group.use.includes(provider.name)).map((group) => group.name);
  const usageDetail = usedBy.length > 0 ? ` Она будет отключена от групп: ${usedBy.join(', ')}.` : '';
  const confirmed = window.confirm(`Удалить подписку ${provider.name}?${usageDetail} Изменение попадет в итоговый YAML.`);
  if (!confirmed) return;

  state.lastUndo = {
    type: 'provider',
    provider,
    selectedProviderName: state.selectedProviderName,
    groupUses: state.groups
      .map((group) => ({ group, index: group.use.indexOf(provider.name) }))
      .filter((entry) => entry.index !== -1),
  };
  provider.deleted = true;
  if (state.selectedProviderName === provider.name) state.selectedProviderName = '';
  state.providerInspectorEditing = false;
  state.groups.forEach((group) => {
    group.use = group.use.filter((name) => name !== provider.name);
  });
  generateOutput();
  render();
  showUndoMessage(`Подписка ${provider.name} будет удалена.`);
}

function showUndoMessage(text) {
  showMessage(text, {
    actions: [{ label: 'Отменить', onClick: undoLastRemoval }],
  });
}

function undoLastRemoval() {
  const undo = state.lastUndo;
  if (!undo) return;

  if (undo.type === 'provider') {
    const hasNameCollision = state.providers.some(
      (provider) => provider !== undo.provider && !provider.deleted && provider.name === undo.provider.name,
    );
    if (hasNameCollision) {
      showMessage(`Нельзя восстановить подписку ${undo.provider.name}: имя уже занято.`, { severity: 'error' });
      return;
    }
    undo.provider.deleted = false;
    undo.groupUses.forEach(({ group, index }) => {
      if (group.use.includes(undo.provider.name)) return;
      group.use.splice(Math.min(index, group.use.length), 0, undo.provider.name);
    });
    state.selectedProviderName = undo.selectedProviderName || undo.provider.name;
  }

  if (undo.type === 'rule') {
    undo.rule.deleted = false;
    state.selectedRuleId = undo.selectedRuleId || undo.rule.id;
  }

  if (undo.type === 'group') {
    const hasNameCollision = state.groups.some((group) => group.name === undo.group.name);
    if (hasNameCollision) {
      showMessage(`Нельзя восстановить группу ${undo.group.name}: имя уже занято.`, { severity: 'error' });
      return;
    }
    state.groups.splice(Math.min(undo.index, state.groups.length), 0, undo.group);
    state.selectedGroupName = undo.selectedGroupName || undo.group.name;
  }

  state.lastUndo = null;
  generateOutput();
  render();
  showMessage('Удаление отменено.', { severity: 'success' });
}

function getNextProviderName() {
  let index = state.providers.length + 1;
  let name = `subscription-${index}`;
  while (state.providers.some((provider) => provider.name === name && !provider.deleted)) {
    index += 1;
    name = `subscription-${index}`;
  }
  return name;
}

function getProviderCreateGroupCandidates() {
  return state.groups.filter((group) => group.useStart !== -1 || group.use.length > 0);
}

function createProviderCreateDraft() {
  const intervalDefaults = getProviderIntervalDefaults();
  return {
    name: getNextProviderName(),
    url: '',
    sourceFormat: 'direct',
    autoName: true,
    groupNames: getProviderCreateGroupCandidates().map((group) => group.name),
    interval: intervalDefaults.interval,
    healthUrl: intervalDefaults.healthUrl,
    healthInterval: intervalDefaults.healthInterval,
    userAgent: DEFAULT_GENERATED_USER_AGENT,
    xHwid: generateHwid(),
  };
}

function openProviderCreateDialog() {
  if (!state.originalText || !state.hasGroupsSection) return false;

  state.providerCreateDraft = createProviderCreateDraft();
  renderProviderCreateDialog();
  document.body.classList.add('provider-create-open');
  if (typeof els.providerCreateDialog.showModal === 'function') {
    els.providerCreateDialog.showModal();
  } else {
    els.providerCreateDialog.setAttribute('open', '');
  }
  const scheduleFocus = window.requestAnimationFrame || window.setTimeout;
  scheduleFocus(() => els.providerCreateUrl.focus());
  return true;
}

function closeProviderCreateDialog() {
  if (typeof els.providerCreateDialog.close === 'function' && els.providerCreateDialog.open) {
    els.providerCreateDialog.close();
  } else {
    els.providerCreateDialog.removeAttribute('open');
    resetProviderCreateDialog();
  }
}

function resetProviderCreateDialog() {
  state.providerCreateDraft = null;
  document.body.classList.remove('provider-create-open');
  els.providerCreateForm.reset();
  els.providerCreateUrl.classList.remove('is-invalid');
  els.providerCreateName.classList.remove('is-invalid');
  els.providerCreateUrl.removeAttribute('aria-invalid');
  els.providerCreateName.removeAttribute('aria-invalid');
  els.providerCreateUrlError.hidden = true;
  els.providerCreateNameError.hidden = true;
}

function renderProviderCreateDialog() {
  const draft = state.providerCreateDraft;
  if (!draft) return;

  els.providerCreateUrl.value = draft.url;
  els.providerCreateFormat.value = draft.sourceFormat;
  const xrayOption = els.providerCreateFormat.querySelector('option[value="xray-json"]');
  if (xrayOption) xrayOption.disabled = !canUseXrayProviderAdapter();
  renderProviderCreateFormatHint();
  els.providerCreateName.value = draft.name;
  els.providerCreateInterval.value = draft.interval;
  els.providerCreateHealthInterval.value = draft.healthInterval;
  renderProviderCreateGroups();
  syncProviderCreateValidation();
}

function renderProviderCreateGroups() {
  const draft = state.providerCreateDraft;
  const groups = getProviderCreateGroupCandidates();
  els.providerCreateGroups.innerHTML = '';

  if (groups.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'provider-create-groups-empty';
    empty.textContent = 'Нет групп с явным списком use.';
    els.providerCreateGroups.append(empty);
  } else {
    groups.forEach((group) => {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      const text = document.createElement('span');
      label.className = 'provider-create-group-option';
      checkbox.type = 'checkbox';
      checkbox.value = group.name;
      checkbox.dataset.providerCreateGroup = group.name;
      checkbox.checked = draft.groupNames.includes(group.name);
      text.textContent = group.name;
      label.append(checkbox, text);
      els.providerCreateGroups.append(label);
    });
  }

  syncProviderCreateGroupsSummary();
}

function syncProviderCreateGroupsSummary() {
  const count = state.providerCreateDraft?.groupNames.length || 0;
  els.providerCreateGroupsSummary.textContent = count === 0
    ? 'Не подключать'
    : formatRouteCount(count, 'группа', 'группы', 'групп');
}

function handleProviderCreateUrlInput() {
  const draft = state.providerCreateDraft;
  if (!draft) return;
  draft.url = els.providerCreateUrl.value.trim();
  if (draft.autoName) {
    draft.name = generateProviderName(draft.url, null) || getNextProviderName();
    els.providerCreateName.value = draft.name;
  }
  syncProviderCreateValidation();
}

function handleProviderCreateFormatChange() {
  const draft = state.providerCreateDraft;
  if (!draft) return;
  draft.sourceFormat = els.providerCreateFormat.value === 'xray-json' ? 'xray-json' : 'direct';
  renderProviderCreateFormatHint();
  syncProviderCreateValidation();
}

function renderProviderCreateFormatHint() {
  const isXray = state.providerCreateDraft?.sourceFormat === 'xray-json';
  els.providerCreateFormatHint.textContent = isXray
    ? 'Поддерживаются VLESS (TCP/raw, WS, gRPC, XHTTP, HTTPUpgrade; без TLS, TLS или Reality) и Hysteria 2.'
    : canUseXrayProviderAdapter()
      ? 'Обычные подписки Mihomo, Happ и INCY передаются без локального преобразования.'
      : 'Локальное преобразование Xray JSON доступно в MihUI на роутере.';
}

function handleProviderCreateNameInput() {
  const draft = state.providerCreateDraft;
  if (!draft) return;
  draft.name = els.providerCreateName.value;
  draft.autoName = false;
  syncProviderCreateValidation();
}

function handleProviderCreateGroupsChange() {
  const draft = state.providerCreateDraft;
  if (!draft) return;
  draft.groupNames = [...els.providerCreateGroups.querySelectorAll('[data-provider-create-group]')]
    .filter((checkbox) => checkbox.checked)
    .map((checkbox) => checkbox.value);
  syncProviderCreateGroupsSummary();
}

function handleProviderCreateIntervalInput() {
  const draft = state.providerCreateDraft;
  if (!draft) return;
  draft.interval = els.providerCreateInterval.value;
  draft.healthInterval = els.providerCreateHealthInterval.value;
  syncProviderCreateValidation();
}

function getProviderCreateUrlError(value, sourceFormat = 'direct') {
  const url = String(value || '').trim();
  if (!url) return 'Введите ссылку подписки.';
  if (sourceFormat === 'xray-json' && !/^https?:\/\/\S+$/i.test(url)) {
    return 'Для Xray JSON используйте http:// или https://.';
  }
  if (normalizeHappCryptUrl(url)) return '';
  if (!/^(https?|happ|incy):\/\/\S+$/i.test(url)) {
    return 'Используйте http://, https://, happ:// или incy://.';
  }
  if (/^https?:/i.test(url)) {
    try {
      const parsed = new URL(url);
      if (!parsed.hostname) return 'Укажите полный адрес подписки.';
    } catch {
      return 'Укажите полный адрес подписки.';
    }
  }
  return '';
}

function getProviderCreateNameError(value) {
  const name = String(value || '').trim();
  if (!name || /[\r\n]/.test(name)) return 'Укажите название подписки.';
  if (state.providers.some((provider) => !provider.deleted && provider.name === name)) {
    return 'Подписка с таким названием уже существует.';
  }
  return '';
}

function setProviderCreateFieldError(input, errorElement, error, showError) {
  const visible = Boolean(error && (showError || input.value));
  input.classList.toggle('is-invalid', visible);
  input.setAttribute('aria-invalid', String(visible));
  errorElement.textContent = visible ? error : '';
  errorElement.hidden = !visible;
}

function syncProviderCreateValidation({ showErrors = false } = {}) {
  const draft = state.providerCreateDraft;
  if (!draft) return false;
  const urlError = getProviderCreateUrlError(draft.url, draft.sourceFormat);
  const nameError = getProviderCreateNameError(draft.name);
  const formatUnavailable = draft.sourceFormat === 'xray-json' && !canUseXrayProviderAdapter();
  const intervalValid = typeof els.providerCreateInterval.checkValidity !== 'function' || els.providerCreateInterval.checkValidity();
  const healthIntervalValid = typeof els.providerCreateHealthInterval.checkValidity !== 'function' || els.providerCreateHealthInterval.checkValidity();
  setProviderCreateFieldError(els.providerCreateUrl, els.providerCreateUrlError, urlError, showErrors);
  setProviderCreateFieldError(els.providerCreateName, els.providerCreateNameError, nameError, showErrors);
  els.providerCreateSubmitButton.disabled = Boolean(urlError || nameError || formatUnavailable || !intervalValid || !healthIntervalValid);
  return !els.providerCreateSubmitButton.disabled;
}

function commitProviderCreateDraft(draft) {
  if (!draft || getProviderCreateUrlError(draft.url, draft.sourceFormat) || getProviderCreateNameError(draft.name)) return null;
  const intervalDefaults = getProviderIntervalDefaults();
  return addProvider({
    name: String(draft.name).trim(),
    url: String(draft.url).trim(),
    sourceFormat: draft.sourceFormat,
    groupNames: draft.groupNames,
    interval: normalizeIntervalInput(draft.interval, 60) || intervalDefaults.interval,
    healthUrl: draft.healthUrl || intervalDefaults.healthUrl,
    healthInterval: normalizeIntervalInput(draft.healthInterval, 30) || intervalDefaults.healthInterval,
    userAgent: draft.userAgent,
    xHwid: draft.xHwid,
    fromCreateDialog: true,
  });
}

function bindProviderSourceFormat(root, provider) {
  const select = root.querySelector('.provider-source-format');
  const hint = root.querySelector('.provider-source-format-hint');
  const xrayOption = select.querySelector('option[value="xray-json"]');
  const available = canUseXrayProviderAdapter(provider);
  select.value = provider.sourceFormat === 'xray-json' ? 'xray-json' : 'direct';
  if (xrayOption) xrayOption.disabled = !available;
  const renderHint = () => {
    if (select.value === 'xray-json') {
      hint.textContent = 'Поддерживаются VLESS (TCP/raw, WS, gRPC, XHTTP, HTTPUpgrade; без TLS, TLS или Reality) и Hysteria 2.';
    } else if (available) {
      hint.textContent = 'Обычная подписка передаётся в Mihomo без локального преобразования.';
    } else {
      hint.textContent = 'Локальное преобразование Xray JSON доступно в MihUI на роутере.';
    }
  };
  renderHint();
  select.addEventListener('change', () => {
    updateProvider(provider, 'sourceFormat', select.value === 'xray-json' ? 'xray-json' : 'direct');
    renderHint();
  });
}

function submitProviderCreateDialog(event) {
  event.preventDefault();
  if (!syncProviderCreateValidation({ showErrors: true }) || !els.providerCreateForm.reportValidity()) return;
  const provider = commitProviderCreateDraft(state.providerCreateDraft);
  if (!provider) return;
  closeProviderCreateDialog();
  showMessage(`Подписка ${provider.name} добавлена.`, { severity: 'success' });
  window.setTimeout(() => {
    els.providersList.querySelector('.provider-list-item.is-selected .provider-name-button')?.focus();
  }, 0);
}

function createProviderEditDraft(provider) {
  if (!provider) return null;
  return {
    source: provider,
    provider: {
      ...provider,
      rawLines: Array.isArray(provider.rawLines) ? provider.rawLines.slice() : [],
      customHeaderKeys: Array.isArray(provider.customHeaderKeys) ? provider.customHeaderKeys.slice() : [],
      autoName: false,
      highlight: false,
      isEditDraft: true,
    },
  };
}

function openProviderEditDialog(provider) {
  const draft = createProviderEditDraft(provider);
  if (!draft) return false;

  state.providerInspectorEditing = false;
  state.providerEditDraft = draft;
  renderProviderEditDialogBody();
  document.body.classList.add('provider-edit-open');
  if (typeof els.providerEditDialog.showModal === 'function') {
    els.providerEditDialog.showModal();
  } else {
    els.providerEditDialog.setAttribute('open', '');
  }
  const scheduleFocus = window.requestAnimationFrame || window.setTimeout;
  scheduleFocus(() => els.providerEditBody.querySelector('.provider-url')?.focus());
  return true;
}

function closeProviderEditDialog() {
  if (typeof els.providerEditDialog.close === 'function' && els.providerEditDialog.open) {
    els.providerEditDialog.close();
  } else {
    els.providerEditDialog.removeAttribute('open');
    resetProviderEditDialog();
  }
}

function resetProviderEditDialog() {
  const draftProvider = state.providerEditDraft?.provider;
  if (state.happDecodeFeedback?.provider === draftProvider) state.happDecodeFeedback = null;
  state.providerEditDraft = null;
  document.body.classList.remove('provider-edit-open');
  els.providerEditBody.innerHTML = '';
  els.providerEditError.textContent = '';
  els.providerEditError.hidden = true;
  els.providerEditForm.reset();
}

function renderProviderEditDialogBody() {
  const draft = state.providerEditDraft;
  if (!draft) return;

  const index = Math.max(0, state.providers.indexOf(draft.source));
  const editor = createProviderEditor(draft.provider, index, { dialog: true });
  const nameInput = editor.querySelector('.provider-name');
  if (nameInput) nameInput.required = true;
  els.providerEditTitleName.textContent = draft.provider.name || 'Без названия';
  els.providerEditBody.innerHTML = '';
  els.providerEditBody.append(editor);
}

function getProviderEditNameError(draft) {
  const name = String(draft?.provider?.name || '').trim();
  if (!name || /[\r\n]/.test(name)) return 'Укажите название подписки.';
  if (state.providers.some((provider) => provider !== draft.source && !provider.deleted && provider.name === name)) {
    return 'Подписка с таким названием уже существует.';
  }
  return '';
}

function commitProviderEditDraft(draft) {
  const source = draft?.source;
  const edited = draft?.provider;
  if (!source || !edited || getProviderEditNameError(draft)) return null;

  const previousName = source.name;
  const nextName = String(edited.name || '').trim();
  const values = { ...edited, name: nextName };
  delete values.isEditDraft;
  Object.assign(source, values);
  if (previousName !== nextName) {
    replaceProviderUse(previousName, nextName);
    if (state.selectedProviderName === previousName) state.selectedProviderName = nextName;
  }
  state.providerInspectorEditing = false;
  generateOutput();
  return source;
}

function submitProviderEditDialog(event) {
  event.preventDefault();
  const draft = state.providerEditDraft;
  const error = getProviderEditNameError(draft);
  if (error || !els.providerEditForm.reportValidity()) {
    els.providerEditError.textContent = error;
    els.providerEditError.hidden = !error;
    if (error) els.providerEditBody.querySelector('.provider-name')?.focus();
    return;
  }
  const provider = commitProviderEditDraft(draft);
  if (!provider) return;
  closeProviderEditDialog();
  render();
  showMessage(`Изменения подписки ${provider.name} сохранены.`, { severity: 'success' });
  window.setTimeout(() => {
    els.providersList.querySelector('.provider-list-item.is-selected .provider-name-button')?.focus();
  }, 0);
}

function addProvider(options = {}) {
  if (!state.originalText || !state.hasGroupsSection) return null;

  const pendingProvider = state.providers.find((provider) => provider.isNew && !provider.deleted && !provider.url.trim());
  if (!options.url && pendingProvider) {
    state.selectedProviderName = pendingProvider.name;
    state.providerInspectorEditing = true;
    render();
    return pendingProvider;
  }

  const name = String(options.name || getNextProviderName()).trim();
  const intervalDefaults = getProviderIntervalDefaults();

  const provider = {
    name,
    originalName: name,
    type: 'http',
    url: String(options.url || '').trim(),
    rawUrl: '',
    sourceFormat: options.sourceFormat === 'xray-json' ? 'xray-json' : 'direct',
    sourceKind: options.sourceKind === 'happ' ? 'happ' : 'direct',
    originalSourceKind: 'direct',
    originalSourceFormat: 'direct',
    originalSourceUrl: '',
    xrayAdapterUrl: normalizeXrayProviderAdapterEndpoint(state.xrayProviderAdapterUrl),
    filter: '',
    excludeFilter: '',
    excludeType: '',
    userAgent: options.userAgent || DEFAULT_GENERATED_USER_AGENT,
    xHwid: options.xHwid || generateHwid(),
    customHeaders: '',
    customHeaderKeys: [],
    udp: true,
    tfo: true,
    path: `./providers/${name}.yaml`,
    interval: options.interval || intervalDefaults.interval,
    healthUrl: options.healthUrl || intervalDefaults.healthUrl,
    healthInterval: options.healthInterval || intervalDefaults.healthInterval,
    hasUrl: true,
    hasPath: true,
    hasInterval: true,
    hasHealthCheck: true,
    hasHealthUrl: true,
    hasHealthInterval: true,
    rawLines: [],
    isNew: true,
    autoName: !options.url,
    nameLocked: true,
    highlight: true,
    deleted: false,
  };

  state.providers.unshift(provider);
  state.selectedProviderName = provider.name;
  state.providerInspectorEditing = !options.fromCreateDialog;
  connectProviderToUseGroups(provider.name, options.groupNames);
  generateOutput();
  render();

  if (state.providerInspectorEditing) {
    window.setTimeout(() => {
      const editor = els.providersList.querySelector('.provider-detail.is-editing');
      if (editor?.style) editor.style.scrollMarginTop = `${getStickyTopbarHeight() + 12}px`;
      editor?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  window.setTimeout(() => {
    provider.highlight = false;
    render();
  }, 1800);
  return provider;
}

function addGroup() {
  if (!state.originalText || !state.hasGroupsSection) return;

  const name = uniqueGroupName('Custom');
  const group = {
    name,
    originalName: name,
    type: 'select',
    proxies: ['DIRECT'],
    use: [],
    includeAll: false,
    includeAllProxies: false,
    includeAllProviders: false,
    start: -1,
    end: -1,
    proxiesStart: -1,
    proxiesEnd: -1,
    useStart: -1,
    useEnd: -1,
    isNew: true,
    deleted: false,
  };

  state.groups.push(group);
  state.selectedGroupName = name;
  state.groupInspectorEditing = true;
  generateOutput();
  render();
}

function removeGroup(group) {
  const usage = getGroupUsage(group);
  if (usage.used) {
    const dependencies = [];
    if (usage.ruleCount > 0) {
      dependencies.push(formatRouteCount(usage.ruleCount, 'правило ссылается', 'правила ссылаются', 'правил ссылаются'));
    }
    if (usage.parentGroups.length > 0) {
      dependencies.push(`используется в группах ${formatNameList(usage.parentGroups)}`);
    }
    showMessage(`Нельзя удалить группу ${group.name}: ${dependencies.join('; ')}. Сначала замените эти ссылки.`, {
      severity: 'error',
    });
    return;
  }

  const confirmed = window.confirm(`Удалить группу ${group.name}? Изменение попадет в итоговый YAML.`);
  if (!confirmed) return;

  const index = state.groups.indexOf(group);
  if (index === -1) return;
  state.lastUndo = {
    type: 'group',
    group,
    index,
    selectedGroupName: state.selectedGroupName,
  };
  state.groups.splice(index, 1);
  if (state.selectedGroupName === group.name) state.selectedGroupName = '';
  state.groupInspectorEditing = false;
  generateOutput();
  render();
  showUndoMessage(`Группа ${group.name} будет удалена.`);
}

function connectProviderToUseGroups(providerName, groupNames = null) {
  const selectedGroups = Array.isArray(groupNames) ? new Set(groupNames) : null;
  state.groups
    .filter((group) => (group.useStart !== -1 || group.use.length > 0) && (!selectedGroups || selectedGroups.has(group.name)))
    .forEach((group) => {
      if (!group.use.includes(providerName)) {
        group.use.push(providerName);
      }
    });
}

function toggleGroupUse(group, providerName, enabled) {
  if (enabled && !group.use.includes(providerName)) {
    group.use.push(providerName);
  }

  if (!enabled) {
    group.use = group.use.filter((name) => name !== providerName);
  }

  generateOutput();
  render();
}

function toggleGroupProxy(group, proxyName, enabled) {
  if (enabled && !group.proxies.includes(proxyName)) {
    group.proxies.push(proxyName);
  }

  if (!enabled) {
    group.proxies = group.proxies.filter((name) => name !== proxyName);
  }

  generateOutput();
  render();
}

function moveGroupProxy(group, fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= group.proxies.length) return;
  const [proxyName] = group.proxies.splice(fromIndex, 1);
  group.proxies.splice(toIndex, 0, proxyName);
  generateOutput();
  render();
}

function updateGroup(group, key, value) {
  group[key] = value;
  generateOutput();
  render();
}

function renameGroup(group, nextName) {
  const previousName = group.name;
  group.name = nextName.trim();
  if (state.selectedGroupName === previousName) state.selectedGroupName = group.name;
  replaceGroupProxyReferences(previousName, group.name);
  syncRenamedGroupLabels(group);
  generateOutput();
  renderOutputOnly();
}

function syncRenamedGroupLabels(group) {
  const text = group.name || 'Без названия';
  const sidebarTitle = els.groupsMatrix.querySelector('.group-registry-row.is-selected .group-registry-name strong');
  const detailTitle = els.groupsMatrix.querySelector('.group-registry-detail .provider-card-title');
  if (sidebarTitle) sidebarTitle.textContent = text;
  if (detailTitle) detailTitle.textContent = text;
}

function replaceGroupProxyReferences(previousName, nextName) {
  if (!previousName || !nextName || previousName === nextName) return;
  state.groups.forEach((group) => {
    group.proxies = group.proxies.map((name) => (name === previousName ? nextName : name));
  });
  state.rules.forEach((rule) => {
    if (rule.target === previousName) rule.target = nextName;
  });
}

function generateOutput() {
  const errors = validateModel();
  if (errors.length > 0) {
    showMessage(errors[0]);
    setOutputText('');
    renderOutputOnly();
    return;
  }

  hideMessage();
  const lines = splitLines(state.originalText);
  const providersSection = findTopSection(lines, 'proxy-providers');
  const groupsSection = findTopSection(lines, 'proxy-groups');
  const rulesSection = findTopSection(lines, 'rules');
  const renamedGroups = getRenamedGroupMap();
  if (!groupsSection) return;

  const replacements = [
    {
      start: groupsSection.start,
      end: groupsSection.end,
      lines: serializeGroupsSection(lines, groupsSection),
    },
  ];
  const resourceMonitorProfileReplacement = createResourceMonitorProfileReplacement(lines, groupsSection);
  if (resourceMonitorProfileReplacement) replacements.push(resourceMonitorProfileReplacement);
  const hasActiveProviders = state.providers.some((provider) => !provider.deleted);
  const hasActiveRules = getActiveRules().length > 0;

  if (rulesSection && (renamedGroups.size > 0 || haveRulesChanged())) {
    replacements.push({
      start: rulesSection.start,
      end: rulesSection.end,
      lines: serializeRulesSection(lines, rulesSection, renamedGroups),
    });
  } else if (!rulesSection && hasActiveRules) {
    replacements.push({
      start: groupsSection.end,
      end: groupsSection.end,
      lines: ['', ...createRulesSectionLines(renamedGroups)],
    });
  }

  if (providersSection) {
    replacements.push({
      start: providersSection.start,
      end: providersSection.end,
      lines: serializeProvidersSection(),
    });
  } else if (hasActiveProviders) {
    replacements.push({
      start: groupsSection.start,
      end: groupsSection.start,
      lines: [...serializeProvidersSection(), ''],
    });
  }

  const connectionSettingLines = serializeConnectionSettingsToAdd();
  if (connectionSettingLines.length > 0) {
    const insertAt = getConnectionSettingsInsertIndex(providersSection, groupsSection);
    replacements.push({
      start: insertAt,
      end: insertAt,
      lines: [...connectionSettingLines, ''],
    });
  }

  replacements.sort((a, b) => b.start - a.start);

  const nextLines = lines.slice();
  replacements.forEach((replacement) => {
    nextLines.splice(replacement.start, replacement.end - replacement.start, ...replacement.lines);
  });

  try {
    const output = syncSmartModelSettings(syncResourceMonitorRuleProviders(nextLines)).join('\n');
    setOutputText(rewriteRenamedGroupReferences(output, renamedGroups));
  } catch (error) {
    setOutputText('');
    showMessage(error.message, { severity: 'error' });
  }
  renderOutputOnly();
}

function syncSmartModelSettings(lines) {
  const hasSmart = state.groups.some((group) => !group.deleted && String(group.type).toLowerCase() === 'smart');
  const defaults = { 'lgbm-auto-update': 'true', 'lgbm-update-interval': '72' };
  const present = new Set();
  const next = lines.filter((line) => {
    const item = parseTopLevelKeyValueLine(line);
    if (!item || !(item.key in defaults)) return true;
    present.add(item.key);
    return hasSmart;
  });
  if (hasSmart) {
    const missing = Object.entries(defaults).filter(([key]) => !present.has(key)).map(([key, value]) => `${key}: ${value}`);
    const groups = findTopSection(next, 'proxy-groups');
    next.splice(groups?.start ?? 0, 0, ...missing);
  }
  return next;
}

function setOutputText(text) {
  const nextText = String(text || '');
  if (state.outputText !== nextText) {
    state.lastConfigCheckText = '';
    state.lastConfigCheckOk = false;
    state.configurationError = null;
  }
  state.outputText = nextText;
  restorePersistedConfigCheck();
}

function serializeConnectionSettingsToAdd() {
  return CONNECTION_SETTING_DEFS
    .filter((definition) => !state.originalConnectionSettings[definition.key]?.exists)
    .map((definition) => {
      const setting = state.connectionSettings[definition.key];
      return setting?.exists ? `${definition.key}: ${formatScalar(setting.value)}` : '';
    })
    .filter(Boolean);
}

function getConnectionSettingsInsertIndex(providersSection, groupsSection) {
  return providersSection?.start ?? groupsSection.start;
}

function renderOutputOnly() {
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  const changes = collectChanges(activeProviders);
  state.changeCount = countChanges(changes);
  renderOutputPreview();
  renderConfigurationEditorControls();
  renderRouterControls();
  const diagnostics = collectDiagnostics(activeProviders);
  renderShellStatus(diagnostics);
  renderDiagnostics(diagnostics);
  renderReviewSummary(changes, diagnostics);
  renderChanges(changes);
  renderChangesJumpButton(changes);
}

function renderOutputPreview() {
  if (!state.isEditingConfiguration) {
    els.outputPreview.value = state.outputText;
    renderYamlPreview(getOutputPreviewText(state.outputText));
  }
}

function getOutputPreviewText(text) {
  const value = String(text || '');
  return state.hideProviderUrls ? maskProviderUrlsInYaml(value) : value;
}

function maskProviderUrlsInYaml(text) {
  let inProvidersSection = false;
  let inProvidersFlowMap = false;
  let providerUrlBlockIndent = -1;
  return splitLines(text)
    .map((line) => {
      const topLevelEntry = parseTopLevelKeyValueLine(line);
      if (topLevelEntry) {
        inProvidersSection = topLevelEntry.key === 'proxy-providers';
        const sectionValue = String(topLevelEntry.value || '').trim();
        inProvidersFlowMap = inProvidersSection && sectionValue.startsWith('{') && !sectionValue.endsWith('}');
        providerUrlBlockIndent = -1;
        const inlineProviders = inProvidersSection ? parseInlineMap(topLevelEntry.value) : null;
        const hasInlineProviderUrl = inlineProviders && [...inlineProviders.values()]
          .some((value) => parseInlineMap(value)?.has('url'));
        if (hasInlineProviderUrl) {
          const providers = [...inlineProviders.entries()].map(([name, value]) => {
            const provider = parseInlineMap(value);
            return `${formatKey(name)}: ${provider?.has('url') ? formatMaskedInlineProvider(provider) : value}`;
          });
          return `proxy-providers: {${providers.join(', ')}}`;
        }
      }
      if (!inProvidersSection) return line;
      if (inProvidersFlowMap && indentOf(line) === 0 && /^}\s*,?\s*$/.test(line.trim())) {
        inProvidersFlowMap = false;
        return line;
      }

      if (providerUrlBlockIndent !== -1) {
        if (!line.trim()) return line;
        if (indentOf(line) > providerUrlBlockIndent) {
          const indent = line.match(/^\s*/)?.[0] || '';
          return `${indent}••••`;
        }
        providerUrlBlockIndent = -1;
      }

      const providerEntry = parseKeyValueLine(line, 2);
      const providerValue = String(providerEntry?.value || '').trim();
      const hasFlowComma = providerValue.endsWith(',');
      const inlineProvider = parseInlineMap(hasFlowComma ? providerValue.slice(0, -1).trimEnd() : providerValue);
      if (providerEntry && inlineProvider?.has('url')) {
        return `  ${formatKey(providerEntry.key)}: ${formatMaskedInlineProvider(inlineProvider)}${hasFlowComma ? ',' : ''}`;
      }

      const urlEntry = parseKeyValueLine(line, 4);
      if (urlEntry?.key !== 'url') return line;
      if (/^[>|](?:(?:[+-][1-9]?)|(?:[1-9][+-]?))?\s*(?:#.*)?$/.test(urlEntry.value)) {
        providerUrlBlockIndent = 4;
        return '    url: "••••"';
      }
      return maskProviderUrlLine(line);
    })
    .join('\n');
}

function formatMaskedInlineProvider(provider) {
  const entries = [...provider.entries()].map(([key, value]) => (
    `${formatKey(key)}: ${key === 'url' ? '"••••"' : value}`
  ));
  return `{${entries.join(', ')}}`;
}

function maskProviderUrlLine(line) {
  const match = String(line || '').match(/^( {4}(?:url|"url"|'url')\s*:\s*)(.*)$/);
  if (!match) return line;

  const split = splitYamlHighlightComment(match[2]);
  const leading = (split.body.match(/^\s*/) || [''])[0];
  const bodyWithoutLeading = split.body.slice(leading.length);
  const hasFlowComma = /,\s*$/.test(bodyWithoutLeading);
  const bodyWithoutComma = hasFlowComma ? bodyWithoutLeading.replace(/,\s*$/, '') : bodyWithoutLeading;
  const trailing = (bodyWithoutComma.match(/\s*$/) || [''])[0];
  const scalar = bodyWithoutComma.trim();
  if (!scalar) return line;

  const quote = scalar.length > 1 && scalar[0] === scalar[scalar.length - 1] && /['"]/.test(scalar[0]) ? scalar[0] : '';
  const rawValue = quote ? scalar.slice(1, -1) : scalar;
  const hasEscapedSensitiveDelimiter = /\\(?:u003f|u0023|x3f|x23)|%(?:3f|23)/i.test(rawValue);
  const maskedValue = hasEscapedSensitiveDelimiter ? '••••' : maskSensitiveUrl(rawValue);
  if (maskedValue === rawValue) return line;

  const nextScalar = quote ? `${quote}${maskedValue}${quote}` : maskedValue;
  return `${match[1]}${leading}${nextScalar}${trailing}${hasFlowComma ? ',' : ''}${split.comment}`;
}

function renderYamlPreview(text) {
  if (!els.outputCodeView) return;

  const value = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  els.outputCodeView.innerHTML = '';
  els.outputCodeView.classList.toggle('is-empty', !value.trim());

  if (!value.trim()) return;

  value.split('\n').forEach((line, index) => {
    const row = createYamlCodeLine(line);
    if (state.configurationError?.text === getCurrentConfigurationText() && state.configurationError.line === index + 1) {
      row.classList.add('is-error');
    }
    els.outputCodeView.append(row);
  });
}

function createYamlCodeLine(line) {
  const row = document.createElement('div');
  const guides = document.createElement('span');
  const code = document.createElement('code');
  const depth = getYamlIndentDepth(line);
  const leadingWhitespace = (line.match(/^\s*/) || [''])[0];

  row.className = 'yaml-line';
  guides.className = 'yaml-guides';
  guides.setAttribute('aria-hidden', 'true');
  code.className = 'yaml-line-code';

  if (!line.trim()) row.classList.add('is-empty');

  if (state.isEditingConfiguration) {
    if (leadingWhitespace) appendYamlSpan(code, '', leadingWhitespace);
    appendYamlHighlightedText(code, line.slice(leadingWhitespace.length));
    row.append(code);
    return row;
  }

  for (let index = 0; index < depth; index += 1) {
    const guide = document.createElement('span');
    guide.className = 'yaml-guide';
    guides.append(guide);
  }

  appendYamlHighlightedText(code, line.trimStart());
  row.append(guides, code);
  return row;
}

function getYamlIndentDepth(line) {
  const indent = (line.match(/^[ \t]*/) || [''])[0].replace(/\t/g, '  ').length;
  return Math.min(12, Math.floor(indent / 2));
}

function appendYamlHighlightedText(target, text) {
  const split = splitYamlHighlightComment(text);

  if (split.body) appendYamlBody(target, split.body);
  if (split.comment) appendYamlSpan(target, 'yaml-comment', split.comment);
}

function appendYamlBody(target, text) {
  let rest = text;
  const listMatch = rest.match(/^(-)(\s*)/);

  if (listMatch) {
    appendYamlSpan(target, 'yaml-list-marker', listMatch[1]);
    if (listMatch[2]) appendYamlSpan(target, '', listMatch[2]);
    rest = rest.slice(listMatch[0].length);
  }

  if (!rest) return;

  const keyMatch = rest.match(/^([^:#{}\[\],][^:{}\[\],#]*?)(:)(\s*)(.*)$/);
  if (keyMatch && !rest.startsWith('{') && !rest.startsWith('[')) {
    appendYamlSpan(target, 'yaml-key', keyMatch[1]);
    appendYamlSpan(target, 'yaml-punctuation', keyMatch[2]);
    if (keyMatch[3]) appendYamlSpan(target, '', keyMatch[3]);
    if (keyMatch[4]) appendYamlValue(target, keyMatch[4]);
    return;
  }

  appendYamlValue(target, rest);
}

function appendYamlValue(target, text) {
  const leading = (text.match(/^\s*/) || [''])[0];
  const trailing = (text.match(/\s*$/) || [''])[0];
  const valueEnd = text.length - trailing.length;
  const value = text.slice(leading.length, valueEnd);

  if (leading) appendYamlSpan(target, '', leading);
  if (!value) return;

  appendYamlFlowValue(target, value);

  if (trailing) appendYamlSpan(target, '', trailing);
}

function appendYamlFlowValue(target, text) {
  let offset = 0;

  while (offset < text.length) {
    const rest = text.slice(offset);
    const quote = rest[0];

    if (quote === '"' || quote === "'") {
      let end = 1;
      while (end < rest.length) {
        if (rest[end] === quote && (quote === "'" || rest[end - 1] !== '\\')) {
          end += 1;
          break;
        }
        end += 1;
      }
      appendYamlSpan(target, 'yaml-string', rest.slice(0, end));
      offset += end;
      continue;
    }

    const match =
      rest.match(/^\s+/) ||
      rest.match(/^https?:\/\/[^\s"'<>[\]{},]+/i) ||
      rest.match(/^[&*][A-Za-z0-9_.@-]+/) ||
      rest.match(/^![^\s[\]{},:]+/) ||
      rest.match(/^[\[\]{},:]/) ||
      rest.match(/^(?:true|false|yes|no|on|off|null)\b/i) ||
      rest.match(/^~(?=\s|[\]}\[,]|$)/) ||
      rest.match(/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?(?=\s|[\[\]{},:]|$)/i) ||
      rest.match(/^[^\s\[\]{},:]+/);
    const token = match ? match[0] : rest[0];
    let className = 'yaml-scalar';

    if (/^\s+$/.test(token)) className = '';
    else if (/^[\[\]{}]$/.test(token)) className = 'yaml-bracket';
    else if (/^[,:]$/.test(token)) className = 'yaml-punctuation';
    else if (/^[&*][A-Za-z0-9_.@-]+$/.test(token)) className = 'yaml-anchor';
    else if (/^![^\s[\]{},:]+$/.test(token)) className = 'yaml-tag';
    else if (/^(true|false|yes|no|on|off|null|~)$/i.test(token)) className = 'yaml-literal';
    else if (/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(token)) className = 'yaml-number';
    else if (/^\s*:(?:\s|$)/.test(rest.slice(token.length))) className = 'yaml-key';

    appendYamlSpan(target, className, token);
    offset += token.length;
  }
}

function appendYamlSpan(target, className, text) {
  splitYamlHttpUrls(text).forEach((part) => {
    const element = document.createElement(part.url ? 'a' : 'span');
    element.className = [className, part.url ? 'yaml-url' : ''].filter(Boolean).join(' ');
    element.textContent = part.text;
    if (part.url) {
      element.draggable = false;
      element.href = part.url;
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
      element.title = 'Ctrl/Cmd + клик — открыть ссылку';
    }
    target.append(element);
  });
}

function splitYamlHttpUrls(text) {
  const value = String(text || '');
  const parts = [];
  let offset = 0;

  for (const match of value.matchAll(YAML_HTTP_URL_PATTERN)) {
    const index = match.index || 0;
    const url = match[0];
    if (index > offset) parts.push({ text: value.slice(offset, index), url: '' });
    parts.push({ text: url, url: url.includes('•') ? '' : url });
    offset = index + url.length;
  }

  if (offset < value.length || parts.length === 0) {
    parts.push({ text: value.slice(offset), url: '' });
  }

  return parts;
}

function findYamlHttpUrlAtOffset(text, targetOffset) {
  let offset = 0;

  for (const part of splitYamlHttpUrls(text)) {
    const end = offset + part.text.length;
    if (part.url && targetOffset >= offset && targetOffset < end) return part.url;
    offset = end;
  }

  return '';
}

function handleConfigurationUrlClick(event) {
  if (!state.isEditingConfiguration || (!event.ctrlKey && !event.metaKey)) return;
  const url = findYamlHttpUrlAtOffset(els.outputPreview.value, els.outputPreview.selectionStart || 0);
  if (!url) return;
  event.preventDefault();
  openYamlUrl(url);
}

function handleYamlUrlPreviewClick(event) {
  const link = event.target?.closest?.('.yaml-url');
  if (!link || !els.outputCodeView.contains(link)) return;
  if (event.ctrlKey || event.metaKey) return;
  event.preventDefault();
}

function handleYamlUrlModifierState(event) {
  els.outputViewer?.classList.toggle('is-url-navigation', Boolean(event.ctrlKey || event.metaKey));
}

function clearYamlUrlNavigationMode() {
  els.outputViewer?.classList.remove('is-url-navigation');
}

function openYamlUrl(url) {
  if (!/^https?:\/\//i.test(url) || url.includes('•')) return false;
  const opened = window.open?.(url, '_blank', 'noopener,noreferrer');
  if (opened) opened.opener = null;
  return true;
}

function splitYamlHighlightComment(text) {
  let quote = '';

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const previous = text[index - 1];

    if (quote) {
      if (char === quote && !(quote === '"' && previous === '\\')) quote = '';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (char === '#' && (index === 0 || /\s/.test(previous))) {
      return {
        body: text.slice(0, index),
        comment: text.slice(index),
      };
    }
  }

  return { body: text, comment: '' };
}

function renderChangesOnly() {
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  const changes = collectChanges(activeProviders);
  renderReviewSummary(changes, collectDiagnostics(activeProviders));
  renderChanges(changes);
  renderChangesJumpButton(changes);
}

function renderConfigurationEditorControls() {
  const isEditing = state.isEditingConfiguration;
  if (isEditing) els.configurationPreview.open = true;
  els.configurationEditHelp.textContent = state.routerMode
    ? 'Правки YAML меняют черновик. Для применения на роутере сохраните конфигурацию кнопкой в шапке.'
    : 'Правки YAML меняют черновик. Готовую конфигурацию можно скачать.';
  els.outputPreview.readOnly = !isEditing;
  els.outputPreview.classList.toggle('is-editing', isEditing);
  if (els.outputViewer) els.outputViewer.classList.toggle('is-editing', isEditing);
  els.editConfigButton.hidden = isEditing;
  els.applyConfigButton.hidden = !isEditing;
  els.cancelConfigEditButton.hidden = !isEditing;
  els.editConfigButton.disabled = false;
  renderConfigurationError();
  renderReviewPrimaryActionButton();
  els.downloadButton.disabled = isEditing || !state.outputText;
  els.reviewDownloadButton.disabled = isEditing || !state.outputText;
  els.copyButton.disabled = isEditing || !state.outputText;
  els.changesJumpButton.disabled = !state.originalText;
  renderMobileFlowActions();
  renderRouterControls();
}

function beginConfigurationEdit() {
  const scrollTop = els.outputCodeView?.scrollTop || 0;
  const scrollLeft = els.outputCodeView?.scrollLeft || 0;
  state.isEditingConfiguration = true;
  els.outputPreview.value = state.outputText || state.originalText || els.outputPreview.value || '';
  renderYamlPreview(els.outputPreview.value);
  renderConfigurationEditorControls();
  const selectionOffset = getConfigurationEditorOffset(els.outputPreview.value, scrollTop);
  els.outputPreview.setSelectionRange?.(selectionOffset, selectionOffset);
  els.outputPreview.focus({ preventScroll: true });
  els.outputPreview.scrollTop = scrollTop;
  els.outputPreview.scrollLeft = scrollLeft;
  syncConfigurationEditorScroll();
}

function handleConfigurationDraftInput() {
  if (!state.isEditingConfiguration) return;
  state.configurationError = null;
  renderYamlPreview(els.outputPreview.value);
  renderConfigurationError();
  renderReviewPrimaryActionButton();
  renderChangesOnly();
  syncConfigurationEditorScroll();
}

function syncConfigurationEditorScroll() {
  if (!state.isEditingConfiguration || !els.outputCodeView) return;
  els.outputCodeView.scrollTop = els.outputPreview.scrollTop;
  els.outputCodeView.scrollLeft = els.outputPreview.scrollLeft;
}

function getConfigurationEditorOffset(text, scrollTop) {
  const styles = window.getComputedStyle?.(els.outputCodeView);
  const lineHeight = Number.parseFloat(styles?.lineHeight) || 20.15;
  const paddingTop = Number.parseFloat(styles?.paddingTop) || 10;
  const lines = String(text || '').split('\n');
  const targetLine = Math.min(lines.length - 1, Math.max(0, Math.floor((scrollTop - paddingTop) / lineHeight)));
  let offset = 0;

  for (let index = 0; index < targetLine; index += 1) {
    offset += lines[index].length + 1;
  }

  return offset;
}

function cancelConfigurationEdit() {
  state.isEditingConfiguration = false;
  hideMessage();
  render();
}

function applyConfigurationEdit() {
  const nextText = els.outputPreview.value;
  const error = getConfigurationInputError(nextText);
  if (error) {
    state.configurationError = { text: nextText, message: error, line: 0, column: 0 };
    renderConfigurationError();
    showMessage(error, { severity: 'error' });
    return false;
  }

  state.fileName = state.fileName || 'Вставленная конфигурация';
  state.originalText = nextText;
  state.isEditingConfiguration = false;
  parseAndRender();
  setOutputText(syncSmartModelSettings(splitLines(state.outputText)).join("\n"));
  renderOutputOnly();
  els.outputPreview.scrollTop = 0;
  if (els.outputCodeView) els.outputCodeView.scrollTop = 0;
  return true;
}

function getCurrentConfigurationText() {
  return String(state.isEditingConfiguration ? els.outputPreview.value || '' : state.outputText || '');
}

function getConfigurationCheckError(error, text) {
  let message = String(error?.data?.message || error?.message || error);
  message = message.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  const loggedMessage = [...message.matchAll(/\bmsg=("(?:\\.|[^"\\])*")/g)].find((match) => /\byaml:/i.test(match[1]));
  if (loggedMessage) {
    try { message = JSON.parse(loggedMessage[1]); } catch {}
  }
  const yamlStart = message.search(/\byaml:/i);
  const location = yamlStart < 0 ? null : message.slice(yamlStart).match(/\bline\s+([1-9]\d*)(?:,\s*column\s+([1-9]\d*))?:\s*([^\r\n]*)/i);
  const line = Number(location?.[1]) || 0;
  return {
    text,
    message: location?.[3]?.trim() || message,
    line: line <= String(text).split('\n').length ? line : 0,
    column: Number(location?.[2]) || 0,
  };
}

function renderConfigurationError() {
  const error = state.configurationError;
  const visible = Boolean(error && error.text === getCurrentConfigurationText());
  els.configurationError.hidden = !visible;
  els.outputPreview.setAttribute('aria-invalid', visible ? 'true' : 'false');
  els.outputCodeView?.querySelectorAll('.yaml-line').forEach((row, index) => {
    row.classList.toggle('is-error', visible && error.line === index + 1);
  });
  if (!visible) return;
  els.configurationPreview.open = true;
  const location = error.line ? `Строка ${error.line}${error.column ? `, столбец ${error.column}` : ''}: ` : '';
  els.configurationErrorMessage.textContent = `${location}${error.message}`;
  els.configurationErrorJump.hidden = !error.line;
}

function jumpToConfigurationError() {
  const error = state.configurationError;
  if (!error?.line || error.text !== getCurrentConfigurationText()) return;
  els.configurationPreview.open = true;
  if (!state.isEditingConfiguration) beginConfigurationEdit();
  const lines = els.outputPreview.value.split('\n');
  const lineStart = lines.slice(0, error.line - 1).reduce((offset, line) => offset + line.length + 1, 0);
  const lineLength = lines[error.line - 1].replace(/\r$/, '').length;
  const start = lineStart + Math.min(Math.max(0, error.column - 1), lineLength);
  els.outputPreview.focus({ preventScroll: true });
  els.outputPreview.setSelectionRange(start, error.column ? Math.min(start + 1, lineStart + lineLength) : lineStart + lineLength);
  const styles = window.getComputedStyle?.(els.outputPreview);
  const lineHeight = Number.parseFloat(styles?.lineHeight) || 20.15;
  els.outputPreview.scrollTop = Math.max(0, (error.line - 3) * lineHeight);
  els.outputPreview.scrollLeft = 0;
  syncConfigurationEditorScroll();
}

function getConfigurationInputError(text) {
  if (!String(text || '').trim()) return 'Вставьте или введите конфигурацию.';
  const lines = splitLines(text);
  if (!findTopSection(lines, 'proxy-groups')) return 'Добавьте раздел proxy-groups на верхнем уровне конфигурации.';
  return '';
}

function validateModel() {
  const errors = [];
  const originalLines = splitLines(state.originalText);
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  const names = activeProviders.map((provider) => provider.name);
  const duplicate = names.find((name, index) => names.indexOf(name) !== index);
  const groupNames = state.groups.map((group) => group.name);
  const duplicateGroup = groupNames.find((name, index) => groupNames.indexOf(name) !== index);

  if (duplicate) errors.push(`Дублируется имя подписки: ${duplicate}`);
  if (duplicateGroup) errors.push(`Дублируется имя группы: ${duplicateGroup}`);
  activeProviders.forEach((provider) => {
    if (!provider.name || /[\r\n]/.test(provider.name)) {
      errors.push(`Некорректное имя подписки: ${provider.name || '(пусто)'}`);
    }

    const invalidTypes = getInvalidExcludeTypes(provider.excludeType);
    if (invalidTypes.length > 0) {
      errors.push(
        `${provider.name}: в exclude-type неизвестные типы: ${invalidTypes.join(', ')}. ` +
          'Используйте типы протоколов, например ss|http|vless, или оставьте поле пустым.',
      );
    }
  });
  state.groups.forEach((group) => {
    if (!group.name || /[\r\n]/.test(group.name)) {
      errors.push(`Некорректное имя группы: ${group.name || '(пусто)'}`);
    }
    if (group.isNew) return;
    const original = state.originalGroups.find((item) => item.name === (group.originalName || group.name));
    const block = originalLines.slice(group.start, group.end);
    const keyIndent = indentOf(block[0] || '') + 2;
    ['proxies', 'use'].forEach((key) => {
      if (!original || JSON.stringify(group[key]) === JSON.stringify(original[key])) return;
      const entry = block.map((line) => parseKeyValueLine(line, keyIndent)).find((item) => item?.key === key);
      if (entry && splitYamlScalarProperties(entry.value).value.startsWith('*')) {
        errors.push(`Группа ${group.name}: список ${key} задан YAML-ссылкой. Измените его вручную в YAML.`);
      }
    });
  });
  getActiveRules().forEach((rule, index) => {
    const title = `Правило ${index + 1}`;
    if (!rule.type || /[\r\n]/.test(rule.type)) {
      errors.push(`${title}: укажите тип правила.`);
    }
    if (ruleRequiresValue(rule.type) && (!rule.value || /[\r\n]/.test(rule.value))) {
      errors.push(`${title}: укажите условие правила.`);
    }
    if (!rule.target || /[\r\n]/.test(rule.target)) {
      errors.push(`${title}: укажите цель правила.`);
    }
  });

  return errors;
}

function getInvalidExcludeTypes(value) {
  return parseExcludeTypes(value)
    .filter((item) => !ALLOWED_EXCLUDE_TYPES.has(item.toLowerCase()));
}

function parseExcludeTypes(value) {
  return String(value || '')
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function generateProviderName(rawUrl, currentProvider) {
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return '';
  }

  const hostParts = parsedUrl.hostname.toLowerCase().split('.').filter(Boolean);
  const meaningful = pickProviderNamePart(hostParts) || pickProviderNamePart(parsedUrl.pathname.split('/')) || hostParts[0] || '';
  const base = slugifyName(meaningful) || 'subscription';
  return uniqueProviderName(base, currentProvider);
}

function pickProviderNamePart(parts) {
  const candidates = parts.map((part) => slugifyName(part)).filter(Boolean);

  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const part = candidates[index];
    if (COMMON_DOMAIN_SUFFIXES.has(part)) continue;
    if (isTechnicalNamePart(part)) continue;
    return part;
  }

  return '';
}

function isTechnicalNamePart(part) {
  if (part.length < 3) return true;
  if (GENERIC_HOST_LABELS.has(part)) return true;
  if (/^sub-[a-z0-9-]+$/.test(part)) return true;
  if (/^[a-f0-9]{6,}$/.test(part)) return true;
  if (/^[a-z0-9]{16,}$/.test(part) && /\d/.test(part)) return true;
  if (/^\d+$/.test(part)) return true;
  return false;
}

function uniqueProviderName(baseName, currentProvider) {
  const used = new Set(
    state.providers
      .filter((provider) => provider !== currentProvider && !provider.deleted)
      .map((provider) => provider.name),
  );
  let candidate = baseName;
  let index = 2;

  while (used.has(candidate)) {
    candidate = `${baseName}-${index}`;
    index += 1;
  }

  return candidate;
}

function uniqueGroupName(baseName, currentGroup) {
  const used = new Set(
    state.groups
      .filter((group) => group !== currentGroup)
      .map((group) => group.name),
  );
  let candidate = baseName;
  let index = 2;

  while (used.has(candidate)) {
    candidate = `${baseName}-${index}`;
    index += 1;
  }

  return candidate;
}

function slugifyName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function rewriteRenamedGroupReferences(text, renamed) {
  if (!renamed.size) return text;
  // Keep offsets and change only reference values, leaving YAML formatting intact.
  const lines = text.split('\n');
  const maskedLines = lines.map((line) => {
    const body = stripYamlComment(line);
    return body + ' '.repeat(line.length - body.length);
  });
  const masked = maskedLines.join('\n');
  const edits = [];
  const anchors = new Map();
  const aliases = [];
  const scalars = [];
  const parents = [];
  let offset = 0;
  let literalIndent = -1;

  function pairAt(value) {
    const pair = splitInlineKeyValue(value);
    if (!pair) return null;
    const colon = value.indexOf(':', value.indexOf(pair.key) + pair.key.length);
    if (colon < 0 || (value[colon + 1] && !/[\s\[\]{},"']/.test(value[colon + 1]))) return null;
    return { key: cleanScalar(pair.key), start: colon + 1 };
  }

  function replacement(value, path) {
    const section = path[0];
    const field = path[path.length - 1];
    const reference = (section === 'proxies' && path.length === 3 && field === 'dialer-proxy')
      || (section === 'proxy-providers' && ((path.length === 3 && field === 'proxy')
        || (path.length === 4 && path[2] === 'override' && field === 'dialer-proxy')))
      || (section === 'rule-providers' && path.length === 3 && field === 'proxy')
      || (['listeners', 'tunnels'].includes(section) && path.length === 3 && field === 'proxy')
      || (section === 'ntp' && path.length === 2 && field === 'dialer-proxy');
    if (reference) return renamed.get(value) || value;
    if (section === 'dns' && ['nameserver', 'fallback', 'default-nameserver', 'proxy-server-nameserver',
      'direct-nameserver', 'nameserver-policy', 'proxy-server-nameserver-policy'].includes(path[1])) {
      const hash = value.indexOf('#');
      if (hash < 0) return value;
      const end = value.indexOf('&', hash);
      const name = value.slice(hash + 1, end < 0 ? undefined : end);
      return renamed.has(name) ? value.slice(0, hash + 1) + renamed.get(name) + (end < 0 ? '' : value.slice(end)) : value;
    }
    if ((section === 'sub-rules' && path.length === 3) || (section === 'tunnels' && path.length === 2)) {
      const parts = splitRuleParts(value);
      const target = section === 'tunnels' ? 2 : getRuleTargetIndexFromParts(parts);
      if (target < 0 || !renamed.has(cleanScalar(parts[target]))) return value;
      let cursor = 0;
      for (let index = 0; index <= target; index += 1) {
        const start = value.indexOf(parts[index], cursor);
        if (index === target) return value.slice(0, start) + renamed.get(cleanScalar(parts[index])) + value.slice(start + parts[index].length);
        cursor = start + parts[index].length;
      }
    }
    return value;
  }

  function visit(from, to, path, inFlow = false) {
    while (from < to && /\s/.test(masked[from])) from += 1;
    while (to > from && /\s/.test(masked[to - 1])) to -= 1;
    const properties = masked.slice(from, to).match(/^(?:(?:&[^\s]+|![^\s]+)(?:\s+|$))*/)?.[0] || '';
    const anchor = properties.match(/&([^\s]+)/)?.[1];
    from += properties.length;
    const value = masked.slice(from, to);
    if (!value) return;
    if ((value[0] === '{' && value.endsWith('}')) || (value[0] === '[' && value.endsWith(']'))) {
      if (anchor) anchors.set(anchor, { from, to, path, collection: true });
      let cursor = from + 1;
      splitInlineItems(masked.slice(cursor, to - 1)).forEach((item) => {
        const start = masked.indexOf(item, cursor);
        cursor = start + item.length;
        const pair = value[0] === '{' ? pairAt(item) : null;
        visit(start + (pair?.start || 0), cursor, [...path, pair ? pair.key : '*'], true);
      });
      return;
    }
    if (value.startsWith('*')) {
      const alias = { name: value.slice(1), path, from, to };
      aliases.push(alias);
      scalars.push(alias);
      return;
    }
    const decoded = value.startsWith("'") && value.endsWith("'")
      ? value.slice(1, -1).replace(/''/g, "'") : cleanScalar(value);
    const next = replacement(decoded, path);
    const scalar = { from, to, path, value: decoded, next };
    scalars.push(scalar);
    if (anchor) anchors.set(anchor, scalar);
    if (next === decoded) return;
    const plainSafe = !/^[\s\[\]{},#&*!|>'"%@`]|^[-?:](?:\s|$)|:(?:\s|$)|\s#|[\r\n]/.test(next)
      && !/^(?:true|false|null|~|[-+]?(?:\d[\d_.eE+-]*|\.inf|\.nan))$/i.test(next)
      && (!inFlow || !/[\[\]{},]/.test(next));
    const encoded = value.startsWith("'") ? "'" + next.replace(/'/g, "''") + "'"
      : value.startsWith('"') ? JSON.stringify(next)
        : plainSafe ? next : JSON.stringify(next);
    edits.push({ from, to, text: encoded });
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = maskedLines[index];
    const start = offset;
    offset += lines[index].length + 1;
    if (!line.trim()) continue;
    const indent = indentOf(line);
    if (literalIndent >= 0 && indent > literalIndent) continue;
    literalIndent = -1;
    const sequence = line.slice(indent).match(/^-\s+/);
    while (parents.length && (parents[parents.length - 1].indent > indent
      || (parents[parents.length - 1].indent === indent && !(sequence && parents[parents.length - 1].mapping)))) parents.pop();
    let path = parents.length ? parents[parents.length - 1].path : [];
    const contentStart = indent + (sequence?.[0].length || 0);
    if (sequence) {
      path = [...path, '*'];
      parents.push({ indent, path });
    }
    const pair = /^(?:(?:&[^\s]+|![^\s]+)\s+)*[\[{]/.test(line.slice(contentStart)) ? null : pairAt(line.slice(contentStart));
    const valueStart = contentStart + (pair?.start || 0);
    if (pair) {
      path = [...path, pair.key];
      parents.push({ indent: contentStart, path, mapping: true });
    }
    const value = line.slice(valueStart).trim();
    const blockAnchor = value.match(/^(?:(?:![^\s]+|&[^\s]+)\s*)+$/)?.[0].match(/&([^\s]+)/)?.[1];
    if (blockAnchor) {
      let blockEnd = offset;
      const boundaryIndent = pair ? contentStart : indent;
      for (let next = index + 1; next < lines.length; next += 1) {
        const nested = maskedLines[next];
        if (nested.trim() && (indentOf(nested) < boundaryIndent
          || (indentOf(nested) === boundaryIndent && (!pair || !/^\s*-\s+/.test(nested))))) break;
        blockEnd += lines[next].length + 1;
      }
      anchors.set(blockAnchor, { from: start + valueStart, to: blockEnd, path, collection: true });
      continue;
    }
    if (/^[>|][+\-\d]*$/.test(value)) {
      literalIndent = indent;
      continue;
    }
    // A flow collection can span lines. Consume it as a single value.
    let end = start + line.length;
    if (/^(?:(?:&[^\s]+|![^\s]+)\s+)*[\[{]/.test(value)) {
      let depth = 0;
      let quote = '';
      let escaped = false;
      for (let cursor = start + valueStart; cursor < masked.length; cursor += 1) {
        const char = masked[cursor];
        if (quote) {
          if (quote === '"' && char === '\\' && !escaped) { escaped = true; continue; }
          if (char === quote && !escaped) quote = '';
          escaped = false;
          continue;
        }
        if (char === '"' || char === "'") quote = char;
        else if (char === '[' || char === '{') depth += 1;
        else if (char === ']' || char === '}') {
          depth -= 1;
          if (!depth) { end = cursor + 1; break; }
        }
      }
      while (index + 1 < lines.length && offset <= end) {
        index += 1;
        offset += lines[index].length + 1;
      }
    }
    visit(start + valueStart, end, path);
  }
  function checkAlias({ name, path }, seen = new Set()) {
    const anchor = anchors.get(name);
    if (!anchor || seen.has(name)) return;
    const nestedSeen = new Set([...seen, name]);
    const merge = path.lastIndexOf('<<');
    const aliasPath = merge >= 0 && path.slice(merge + 1).every((key) => key === '*') ? path.slice(0, merge) : path;
    const values = anchor.collection ? scalars.filter((scalar) => scalar.from >= anchor.from && scalar.to <= anchor.to) : [anchor];
    const needsChange = values.some((scalar) => {
      const targetPath = [...aliasPath, ...scalar.path.slice(anchor.path.length)];
      if (scalar.name) {
        checkAlias({ name: scalar.name, path: targetPath }, nestedSeen);
        return false;
      }
      return replacement(scalar.value, targetPath) !== scalar.next;
    });
    if (needsChange) {
      throw new Error(`Ссылка на группу задана YAML-алиасом *${name}. Измените её в YAML перед переименованием группы.`);
    }
  }
  aliases.forEach((alias) => checkAlias(alias));
  return edits.sort((a, b) => b.from - a.from).reduce((result, edit) => result.slice(0, edit.from) + edit.text + result.slice(edit.to), text);
}

function getRenamedGroupMap() {
  const renamed = new Map();
  state.groups.forEach((group) => {
    const originalName = group.originalName || group.name;
    if (originalName && group.name && originalName !== group.name) {
      renamed.set(originalName, group.name);
    }
  });
  return renamed;
}

function serializeProvidersSection() {
  const originalLines = splitLines(state.originalText);
  const originalSection = findTopSection(originalLines, 'proxy-providers');
  const originalHeader = originalSection ? originalLines[originalSection.start] : 'proxy-providers:';
  const result = [isNestedMapHeaderValue(parseTopLevelKeyValueLine(originalHeader)?.value)
    ? originalHeader
    : replaceYamlLineValue(originalHeader, '')];
  const activeProviders = state.providers.filter((provider) => !provider.deleted);
  if (activeProviders.length === 0) return [replaceYamlLineValue(originalHeader, '{}')];
  activeProviders.forEach((provider) => result.push(...serializeProvider(provider)));
  return result;
}

function serializeProvider(provider) {
  if (provider.rawLines.length === 0 || provider.isNew) {
    return createProviderBlock(provider);
  }

  const lines = provider.rawLines.slice();
  const original = state.originalProviders.find(
    (item) => item.name === provider.originalName || item.name === provider.name,
  );
  const current = snapshotProvider(provider, { output: true });
  const changed = (...keys) => !original || keys.some((key) => current[key] !== original[key]);
  if (provider.name !== provider.originalName) {
    lines[0] = lines[0].replace(
      /^(\s*)(?:"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^:]*?\S)([ \t]*:)/,
      (_, indent, suffix) => `${indent}${formatKey(provider.name)}${suffix}`,
    );
  }

  if (changed('hasType', 'type')) {
    setOptionalNestedScalar(lines, 1, 'type', current.hasType ? provider.type || 'http' : '');
  }
  if (changed('hasUrl', 'url')) {
    setOptionalNestedScalar(lines, 1, 'url', current.hasUrl ? current.url : '');
  }
  if (changed('hasFilter', 'filter')) {
    setOptionalNestedScalar(lines, 1, 'filter', current.hasFilter ? provider.filter : '');
  }
  if (changed('hasExcludeFilter', 'excludeFilter')) {
    setOptionalNestedScalar(lines, 1, 'exclude-filter', current.hasExcludeFilter ? provider.excludeFilter : '');
  }
  if (changed('hasExcludeType', 'excludeType')) {
    setOptionalNestedScalar(lines, 1, 'exclude-type', current.hasExcludeType ? provider.excludeType : '');
  }
  if (changed('hasPath', 'path')) {
    setOptionalNestedScalar(lines, 1, 'path', current.hasPath ? provider.path : '');
  }
  if (changed('hasInterval', 'interval')) {
    setOptionalNestedScalar(lines, 1, 'interval', current.hasInterval ? provider.interval || '86400' : '');
  }

  const headerKeys = [];
  if (changed('hasUserAgent', 'userAgent')) headerKeys.push('User-Agent');
  if (changed('hasXHwid', 'xHwid')) headerKeys.push('x-hwid');
  if (changed('customHeaders')) {
    headerKeys.push(
      ...(provider.customHeaderKeys || []),
      ...parseCustomHeaderText(provider.customHeaders).map((entry) => entry.key),
    );
  }
  if (headerKeys.length > 0) setHeader(lines, provider, [...new Set(headerKeys)]);

  const healthKeys = [];
  if (changed('hasHealthUrl', 'healthUrl')) healthKeys.push('url');
  if (changed('hasHealthInterval', 'healthInterval')) healthKeys.push('interval');
  if (changed('hasHealthCheck')) {
    if (!current.hasHealthCheck) {
      const block = findNestedBlock(lines, 'health-check', 4);
      if (block) lines.splice(block.start, block.end - block.start);
    } else {
      healthKeys.push('url', 'interval');
    }
  }
  if (current.hasHealthCheck && healthKeys.length > 0) {
    setHealthCheck(lines, provider, [...new Set(healthKeys)]);
  }

  const overrideKeys = [];
  if (changed('hasUdp', 'udp')) overrideKeys.push('udp');
  if (changed('hasTfo', 'tfo')) overrideKeys.push('tfo');
  if (overrideKeys.length > 0) setOverride(lines, provider, overrideKeys);
  return lines;
}

function createProviderBlock(provider) {
  const healthUrl = provider.healthUrl || DEFAULT_HEALTH_URL;
  const healthInterval = provider.healthInterval || '300';
  const type = String(provider.type || 'http').toLowerCase();
  const outputUrl = getProviderOutputUrl(provider);
  const lines = [
    `  ${formatKey(provider.name)}:`,
    `    type: ${formatScalar(provider.type || 'http')}`,
  ];

  if (type === 'http' || provider.hasUrl || provider.url) {
    lines.push(`    url: ${formatScalar(outputUrl)}`);
  }
  if (provider.filter) lines.push(`    filter: ${formatScalar(provider.filter)}`);
  if (provider.excludeFilter) lines.push(`    exclude-filter: ${formatScalar(provider.excludeFilter)}`);
  if (provider.excludeType) lines.push(`    exclude-type: ${formatScalar(provider.excludeType)}`);

  if (type === 'http' || provider.hasInterval) {
    lines.push(`    interval: ${formatScalar(provider.interval || '86400')}`);
  }
  if (type === 'http' || provider.hasPath || provider.path) {
    lines.push(`    path: ${formatScalar(provider.path || `./providers/${provider.name}.yaml`)}`);
  }

  appendHeader(lines, provider);
  if (type === 'http' || provider.hasHealthCheck) {
    lines.push(
      '    health-check:',
      '      enable: true',
      `      url: ${formatScalar(healthUrl)}`,
      `      interval: ${formatScalar(healthInterval)}`,
    );
  }
  appendOverride(lines, provider);
  return lines;
}

function serializeRulesSection(lines, rulesSection, renamedGroups) {
  const activeRules = getActiveRules();
  if (activeRules.length === 0) return ['rules: []'];
  if (haveRuleOrderChanged()) return createRulesSectionLines(renamedGroups);

  const sectionLines = lines.slice(rulesSection.start, rulesSection.end);
  const existingRules = state.rules
    .filter((rule) => !rule.isNew && rule.start >= rulesSection.start)
    .map((rule) => {
      const anchored = state.rules
        .filter((item) => item.isNew && !item.deleted && item.insertBeforeRuleId === rule.id)
        .map((item) => serializeRule(item, renamedGroups));
      const replacement = rule.deleted ? anchored : [...anchored, serializeRule(rule, renamedGroups)];
      return {
        start: rule.start - rulesSection.start,
        end: rule.start - rulesSection.start + 1,
        lines: replacement,
      };
    })
    .sort((a, b) => b.start - a.start);

  existingRules.forEach((replacement) => {
    sectionLines.splice(replacement.start, replacement.end - replacement.start, ...replacement.lines);
  });

  const newRules = state.rules.filter((rule) => rule.isNew && !rule.deleted && !rule.insertBeforeRuleId);
  if (newRules.length > 0) {
    let insertAt = sectionLines.length;
    while (insertAt > 1 && !sectionLines[insertAt - 1].trim()) insertAt -= 1;
    sectionLines.splice(insertAt, 0, ...newRules.map((rule) => serializeRule(rule, renamedGroups)));
  }

  return sectionLines;
}

function createRulesSectionLines(renamedGroups = new Map()) {
  const activeRules = getRulesInSerializationOrder();
  if (activeRules.length === 0) return ['rules: []'];
  return ['rules:', ...activeRules.map((rule) => serializeRule(rule, renamedGroups))];
}

function getRulesInSerializationOrder() {
  const activeRules = getActiveRules();
  const anchoredIds = new Set(activeRules.filter((rule) => rule.insertBeforeRuleId).map((rule) => rule.id));
  const anchored = new Map();
  activeRules.forEach((rule) => {
    if (!rule.insertBeforeRuleId) return;
    if (!anchored.has(rule.insertBeforeRuleId)) anchored.set(rule.insertBeforeRuleId, []);
    anchored.get(rule.insertBeforeRuleId).push(rule);
  });
  const ordered = [];
  activeRules.forEach((rule) => {
    if (anchoredIds.has(rule.id)) return;
    ordered.push(...(anchored.get(rule.id) || []), rule);
  });
  activeRules.forEach((rule) => {
    if (anchoredIds.has(rule.id) && !ordered.includes(rule)) ordered.push(rule);
  });
  return ordered;
}

function serializeRule(rule) {
  const body = buildRuleParts(rule).join(',');
  const comment = rule.comment ? ` ${rule.comment}` : '';
  return `${rule.indent || '  '}- ${body}${comment}`;
}

function buildRuleParts(rule) {
  const type = normalizeRuleType(rule.type);
  const target = String(rule.target || '').trim();
  const value = String(rule.value || '').trim();
  const options = (rule.options || []).filter(Boolean);

  if (type === 'MATCH') return [type, target, ...options];
  if (ruleRequiresValue(type)) return [type, value, target, ...options];
  if (value) return [type, value, target, ...options];
  return [type, target, ...options];
}

function serializeGroupsSection(lines, groupsSection) {
  const sectionLines = lines.slice(groupsSection.start, groupsSection.end);
  const replacements = parseGroups(lines, groupsSection)
    .map((parsedGroup) => {
      const currentGroup = state.groups.find((group) => (group.originalName || group.name) === parsedGroup.name);
      if (!currentGroup) {
        return {
          start: parsedGroup.start - groupsSection.start,
          end: parsedGroup.end - groupsSection.start,
          lines: [],
        };
      }
      return {
        start: parsedGroup.start - groupsSection.start,
        end: parsedGroup.end - groupsSection.start,
        lines: serializeGroupBlock(lines, parsedGroup, currentGroup),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.start - a.start);

  replacements.forEach((replacement) => {
    sectionLines.splice(replacement.start, replacement.end - replacement.start, ...replacement.lines);
  });

  state.groups
    .filter((group) => group.isNew)
    .forEach((group) => {
      if (sectionLines.length > 1 && sectionLines[sectionLines.length - 1].trim()) {
        sectionLines.push('');
      }
      sectionLines.push(...createGroupBlock(group));
    });

  return sectionLines;
}

function serializeGroupBlock(lines, parsedGroup, currentGroup) {
  const block = lines.slice(parsedGroup.start, parsedGroup.end);
  const replacements = [
    parsedGroup.proxiesStart === -1 || JSON.stringify(currentGroup.proxies) === JSON.stringify(parsedGroup.proxies)
      ? null
      : {
          start: parsedGroup.proxiesStart - parsedGroup.start,
          end: parsedGroup.proxiesEnd - parsedGroup.start,
          lines: serializeListBlock('proxies', currentGroup.proxies, lines[parsedGroup.proxiesStart]),
        },
    parsedGroup.useStart === -1 || JSON.stringify(getActiveGroupUse(currentGroup)) === JSON.stringify(parsedGroup.use)
      ? null
      : {
          start: parsedGroup.useStart - parsedGroup.start,
          end: parsedGroup.useEnd - parsedGroup.start,
          lines: serializeUseBlock(currentGroup, lines[parsedGroup.useStart]),
        },
  ]
    .filter(Boolean);

  replacements
    .sort((a, b) => b.start - a.start)
    .forEach((replacement) => {
      block.splice(replacement.start, replacement.end - replacement.start, ...replacement.lines);
    });

  setGroupName(block, currentGroup);
  if (currentGroup.type !== parsedGroup.type) setGroupScalar(block, 'type', currentGroup.type || 'select');
  (currentGroup.removeResourceCheckKeys || []).forEach((key) => setOptionalGroupScalar(block, key, ''));
  if (currentGroup.testUrl !== parsedGroup.testUrl) setOptionalGroupScalar(block, 'url', currentGroup.testUrl);
  if (currentGroup.expectedStatus !== parsedGroup.expectedStatus) setOptionalGroupScalar(block, 'expected-status', currentGroup.expectedStatus);

  if (parsedGroup.proxiesStart === -1 && currentGroup.proxies.length > 0) {
    insertGroupListBlock(block, 'proxies', currentGroup.proxies);
  }

  if (parsedGroup.useStart === -1) {
    const use = getActiveGroupUse(currentGroup);
    if (use.length > 0) insertGroupListBlock(block, 'use', use);
  }
  if (currentGroup.managedMonitoring) {
    setOptionalGroupScalar(block, 'uselightgbm', currentGroup.type === 'smart' ? 'true' : '');
    setOptionalGroupScalar(block, 'collectdata', currentGroup.type === 'smart' ? 'false' : '');
    setOptionalGroupScalar(block, 'include-all', currentGroup.includeAll ? 'true' : '');
    setOptionalGroupScalar(block, 'include-all-proxies', currentGroup.includeAllProxies ? 'true' : '');
    setOptionalGroupScalar(block, 'include-all-providers', currentGroup.includeAllProviders ? 'true' : '');
    setOptionalGroupScalar(block, 'filter', currentGroup.filter || '');
    setOptionalGroupScalar(block, 'exclude-filter', currentGroup.excludeFilter || '');
    setOptionalGroupScalar(block, 'exclude-type', currentGroup.excludeType || '');
  }

  return block;
}

function createGroupBlock(group) {
  const lines = [
    `  - name: ${formatScalar(group.name)}${formatResourceMonitorGroupMarker(group)}`,
    `    type: ${formatScalar(group.type || 'select')}`,
  ];
  if (group.managedMonitoring && group.type === 'smart') lines.push('    uselightgbm: true', '    collectdata: false');
  if (group.testUrl) lines.push(`    url: ${formatScalar(group.testUrl)}`);
  if (group.expectedStatus) lines.push(`    expected-status: ${formatScalar(group.expectedStatus)}`);
  if (group.proxies.length > 0) lines.push(...serializeListBlockWithIndent('proxies', group.proxies, '    '));
  const use = getActiveGroupUse(group);
  if (use.length > 0) lines.push(...serializeListBlockWithIndent('use', use, '    '));
  if (group.includeAll) lines.push('    include-all: true');
  if (group.includeAllProxies) lines.push('    include-all-proxies: true');
  if (group.includeAllProviders) lines.push('    include-all-providers: true');
  if (group.filter) lines.push(`    filter: ${formatScalar(group.filter)}`);
  if (group.excludeFilter) lines.push(`    exclude-filter: ${formatScalar(group.excludeFilter)}`);
  if (group.excludeType) lines.push(`    exclude-type: ${formatScalar(group.excludeType)}`);
  return lines;
}

function setGroupName(block, group) {
  const originalValue = splitYamlScalarProperties(stripYamlComment(block[0].replace(/^\s*-\s+name\s*:\s*/, ''))).value;
  if (cleanScalar(originalValue) !== group.name) {
    block[0] = replaceYamlLineValue(block[0], formatScalar(group.name));
  }
  const marker = formatResourceMonitorGroupMarker(group);
  const originalMarker = block[0].match(/[ \t]+#\s*webmihomo-monitor:\s*group\s+.*$/)?.[0] || '';
  if (originalMarker.trim() !== marker.trim()) {
    block[0] = `${originalMarker ? block[0].slice(0, -originalMarker.length) : block[0]}${marker}`;
  }
}

function splitYamlScalarProperties(value) {
  const match = String(value || '').match(/^((?:(?:&[^\s]+|!<[^>]*>|![^\s]+)(?:[ \t]+|$))*)(.*)$/);
  return { properties: match[1], value: match[2] };
}

function replaceYamlLineValue(line, value) {
  const match = line.match(/^(\s*(?:-\s+)?(?:"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^:]+):[ \t]*)(.*)$/);
  if (!match) return line;
  const body = stripYamlComment(match[2]);
  const { properties } = splitYamlScalarProperties(body);
  const suffix = match[2].slice(body.length);
  const separator = value && !properties && !/\s$/.test(match[1]) ? ' ' : '';
  return `${match[1]}${separator}${properties}${properties && !/\s$/.test(properties) && value ? ' ' : ''}${value}${suffix}`;
}

function setGroupScalar(block, key, value) {
  const header = block.find((line) => /^\s*-\s+name\s*:/.test(line)) || block[0];
  const indent = `${header.match(/^\s*/)?.[0] || ''}  `;
  const re = new RegExp(`^${escapeRegExp(indent)}${escapeRegExp(key)}\\s*:`);
  const foundIndex = block.findIndex((line) => re.test(line));

  if (foundIndex !== -1) {
    block[foundIndex] = replaceYamlLineValue(block[foundIndex], formatScalar(value));
    return;
  }

  const headerIndex = block.indexOf(header);
  block.splice(headerIndex + 1, 0, `${indent}${key}: ${formatScalar(value)}`);
}

function setOptionalGroupScalar(block, key, value) {
  const header = block.find((line) => /^\s*-\s+name\s*:/.test(line)) || block[0];
  const indent = `${header.match(/^\s*/)?.[0] || ''}  `;
  const re = new RegExp(`^${escapeRegExp(indent)}${escapeRegExp(key)}\\s*:`);
  const foundIndex = block.findIndex((line) => re.test(line));
  if (!value) {
    if (foundIndex !== -1) block.splice(foundIndex, 1);
    return;
  }
  if (foundIndex !== -1) {
    block[foundIndex] = replaceYamlLineValue(block[foundIndex], formatScalar(value));
    return;
  }
  const headerIndex = block.indexOf(header);
  block.splice(headerIndex + 2, 0, `${indent}${key}: ${formatScalar(value)}`);
}

function insertGroupListBlock(block, key, items) {
  const header = block.find((line) => /^\s*-\s+name\s*:/.test(line)) || block[0];
  const indent = `${header.match(/^\s*/)?.[0] || ''}  `;
  const typeRe = new RegExp(`^${escapeRegExp(indent)}type\\s*:`);
  const typeIndex = block.findIndex((line) => typeRe.test(line));
  block.splice(typeIndex === -1 ? block.indexOf(header) + 1 : typeIndex + 1, 0, ...serializeListBlockWithIndent(key, items, indent));
}

function serializeUseBlock(group, originalUseLine) {
  return serializeListBlock('use', getActiveGroupUse(group), originalUseLine);
}

function getActiveGroupUse(group) {
  const activeNames = new Set(state.providers.filter((provider) => !provider.deleted).map((provider) => provider.name));
  return group.use.filter((name) => activeNames.has(name));
}

function serializeListBlock(key, items, originalLine) {
  const indent = originalLine.match(/^\s*/)[0];
  return [
    replaceYamlLineValue(originalLine, items.length === 0 ? '[]' : ''),
    ...items.map((name) => `${indent}  - ${formatScalar(name)}`),
  ];
}

function serializeListBlockWithIndent(key, items, indent) {
  const itemIndent = `${indent}  `;
  if (items.length === 0) return [`${indent}${key}: []`];
  return [`${indent}${key}:`, ...items.map((name) => `${itemIndent}- ${formatScalar(name)}`)];
}

function setNestedScalar(lines, baseIndentLevel, key, value) {
  const indent = '  '.repeat(baseIndentLevel + 1);
  const re = new RegExp(`^${escapeRegExp(indent)}${escapeRegExp(key)}\\s*:`);
  const nextNestedRe = new RegExp(`^${escapeRegExp(indent)}[A-Za-z0-9_-]+\\s*:`);
  const providerHeaderIndex = 0;
  const foundIndex = lines.findIndex((line) => re.test(line));

  if (foundIndex !== -1) {
    lines[foundIndex] = replaceYamlLineValue(lines[foundIndex], formatScalar(value));
    return;
  }

  const insertAfter = lines.findIndex((line, index) => index > providerHeaderIndex && nextNestedRe.test(line));
  lines.splice(insertAfter === -1 ? 1 : insertAfter + 1, 0, `${indent}${key}: ${formatScalar(value)}`);
}

function setOptionalNestedScalar(lines, baseIndentLevel, key, value) {
  const indent = '  '.repeat(baseIndentLevel + 1);
  const re = new RegExp(`^${escapeRegExp(indent)}${escapeRegExp(key)}\\s*:`);
  const foundIndex = lines.findIndex((line) => re.test(line));

  if (String(value || '').trim()) {
    setNestedScalar(lines, baseIndentLevel, key, value);
    return;
  }

  if (foundIndex !== -1) {
    lines.splice(foundIndex, 1);
  }
}

function setHeader(lines, provider, managedKeys = getManagedHeaderKeys(provider)) {
  const keys = new Set(managedKeys);
  setKeyedBlock(
    lines,
    'header',
    getHeaderEntries(provider).filter((entry) => keys.has(entry.key)),
    managedKeys,
  );
}

function setOverride(lines, provider, managedKeys = ['udp', 'tfo']) {
  const keys = new Set(managedKeys);
  setKeyedBlock(
    lines,
    'override',
    [
      { key: 'udp', value: provider.udp, format: formatBooleanValue },
      { key: 'tfo', value: provider.tfo, format: formatBooleanValue },
    ].filter((entry) => keys.has(entry.key)),
    managedKeys,
  );
}

function setKeyedBlock(lines, blockKey, entries, managedKeysOverride) {
  const block = findNestedBlock(lines, blockKey, 4);
  const activeEntries = entries.filter((entry) => entry.value !== false && String(entry.value || '').trim() !== '');
  const managedKeys = new Set(managedKeysOverride || entries.map((entry) => entry.key));

  if (!block) {
    if (activeEntries.length > 0) {
      lines.push(...serializeKeyedBlock(blockKey, [], activeEntries));
    }
    return;
  }

  const blockEntry = parseKeyValueLine(lines[block.start], 4);
  const inlineMap = parseInlineMap(blockEntry?.value);
  if (inlineMap) {
    const nextEntries = [...inlineMap.entries()].filter(([key]) => !managedKeys.has(key));
    activeEntries.forEach((entry) => nextEntries.push([entry.key, entry.format(entry.value)]));
    if (nextEntries.length === 0) {
      lines.splice(block.start, block.end - block.start);
    } else {
      lines.splice(
        block.start,
        block.end - block.start,
        `    ${blockKey}: {${nextEntries.map(([key, value]) => `${formatKey(key)}: ${value}`).join(', ')}}`,
      );
    }
    return;
  }

  const preservedLines = [];
  for (let index = block.start + 1; index < block.end; index += 1) {
    const match = lines[index].match(/^\s{6}([^:\s]+)\s*:/);
    if (!match || !managedKeys.has(match[1])) {
      preservedLines.push(lines[index]);
      continue;
    }

    index += 1;
    while (index < block.end) {
      const line = lines[index];
      if (parseKeyValueLine(line, 6)) {
        index -= 1;
        break;
      }
      if (line.trim() && indentOf(line) < 6) {
        index -= 1;
        break;
      }
      index += 1;
    }
  }
  const hasPreservedContent = preservedLines.some((line) => line.trim());

  if (activeEntries.length === 0 && !hasPreservedContent) {
    lines.splice(block.start, block.end - block.start);
    return;
  }

  lines.splice(block.start, block.end - block.start, ...serializeKeyedBlock(blockKey, preservedLines, activeEntries));
}

function serializeKeyedBlock(blockKey, preservedLines, activeEntries) {
  return [
    `    ${blockKey}:`,
    ...preservedLines,
    ...activeEntries.map((entry) => `      ${entry.key}: ${entry.format(entry.value)}`),
  ];
}

function appendHeader(lines, provider) {
  const entries = getHeaderEntries(provider).filter((entry) => String(entry.value || '').trim() !== '');

  if (entries.length > 0) {
    lines.push(...serializeKeyedBlock('header', [], entries));
  }
}

function getHeaderEntries(provider) {
  return [
    { key: 'User-Agent', value: provider.userAgent, format: formatHeaderValue },
    { key: 'x-hwid', value: provider.xHwid, format: formatHeaderValue },
    ...parseCustomHeaderText(provider.customHeaders).map((entry) => ({
      key: entry.key,
      value: entry.value,
      format: formatHeaderValue,
    })),
  ];
}

function getManagedHeaderKeys(provider) {
  return [
    'User-Agent',
    'x-hwid',
    ...(provider.customHeaderKeys || []),
    ...parseCustomHeaderText(provider.customHeaders).map((entry) => entry.key),
  ];
}

function appendOverride(lines, provider) {
  const entries = [
    { key: 'udp', value: provider.udp, format: formatBooleanValue },
    { key: 'tfo', value: provider.tfo, format: formatBooleanValue },
  ].filter((entry) => entry.value === true);

  if (entries.length > 0) {
    lines.push(...serializeKeyedBlock('override', [], entries));
  }
}

function setHealthCheck(lines, provider, managedKeys = ['url', 'interval']) {
  const keys = new Set(managedKeys);
  const block = findNestedBlock(lines, 'health-check', 4);
  const defaultHealthCheckBlock = [
    '    health-check:',
    '      enable: true',
  ];
  if (keys.has('url') && provider.hasHealthUrl) {
    defaultHealthCheckBlock.push(`      url: ${formatScalar(provider.healthUrl || DEFAULT_HEALTH_URL)}`);
  }
  if (keys.has('interval') && provider.hasHealthInterval) {
    defaultHealthCheckBlock.push(`      interval: ${formatScalar(provider.healthInterval || '300')}`);
  }

  if (!block) {
    lines.push(...defaultHealthCheckBlock);
    return;
  }

  const entry = parseKeyValueLine(lines[block.start], 4);
  const inlineMap = parseInlineMap(entry?.value);
  if (entry?.value && !inlineMap) return;

  if (inlineMap) {
    const preservedEntries = [...inlineMap.entries()].filter(([key]) => !keys.has(key));
    lines.splice(block.start, block.end - block.start, ...[
      '    health-check:',
      ...preservedEntries.map(([key, value]) => `      ${key}: ${value}`),
      ...(keys.has('url') && provider.hasHealthUrl
        ? [`      url: ${formatScalar(provider.healthUrl || DEFAULT_HEALTH_URL)}`]
        : []),
      ...(keys.has('interval') && provider.hasHealthInterval
        ? [`      interval: ${formatScalar(provider.healthInterval || '300')}`]
        : []),
    ]);
    return;
  }

  const healthLines = lines.slice(block.start, block.end);
  if (keys.has('url')) {
    setOptionalNestedScalar(healthLines, 2, 'url', provider.hasHealthUrl ? provider.healthUrl || DEFAULT_HEALTH_URL : '');
  }
  if (keys.has('interval')) {
    setOptionalNestedScalar(healthLines, 2, 'interval', provider.hasHealthInterval ? provider.healthInterval || '300' : '');
  }
  lines.splice(block.start, block.end - block.start, ...healthLines);
}

function parseProviders(lines, section) {
  const providers = [];
  let index = section.start + 1;

  while (index < section.end) {
    const line = lines[index];
    const entry = parseKeyValueLine(line, 2);
    if (!entry || !isNestedMapHeaderValue(entry.value)) {
      index += 1;
      continue;
    }

    const start = index;
    index += 1;
    while (index < section.end && !isProviderHeaderLine(lines[index])) {
      index += 1;
    }

    const rawLines = lines.slice(start, index);
    const customHeaderEntries = readCustomHeaderEntries(rawLines);
    const type = readScalar(rawLines, 4, 'type') || 'http';
    const rawUrl = readScalar(rawLines, 4, 'url') || '';
    const xraySource = parseXrayProviderAdapterUrl(rawUrl);
    const sourceFormat = xraySource ? 'xray-json' : 'direct';
    const sourceUrl = xraySource?.sourceUrl || rawUrl;
    const sourceKind = xraySource?.sourceKind || 'direct';
    providers.push({
      name: entry.key,
      originalName: entry.key,
      type,
      url: sourceUrl,
      rawUrl,
      sourceFormat,
      sourceKind,
      originalSourceKind: sourceKind,
      originalSourceFormat: sourceFormat,
      originalSourceUrl: sourceUrl,
      xrayAdapterUrl: xraySource?.adapterUrl || '',
      filter: readScalar(rawLines, 4, 'filter') || '',
      excludeFilter: readScalar(rawLines, 4, 'exclude-filter') || '',
      excludeType: readScalar(rawLines, 4, 'exclude-type') || '',
      userAgent: readBlockScalar(rawLines, 'header', 'User-Agent', cleanListScalar) || '',
      xHwid: readBlockScalar(rawLines, 'header', 'x-hwid', cleanListScalar) || '',
      customHeaders: formatCustomHeaderText(customHeaderEntries),
      customHeaderKeys: customHeaderEntries.map((item) => item.key),
      udp: readBlockBool(rawLines, 'override', 'udp'),
      tfo: readBlockBool(rawLines, 'override', 'tfo'),
      path: readScalar(rawLines, 4, 'path') || '',
      interval: readScalar(rawLines, 4, 'interval') || '86400',
      healthUrl: readHealthScalar(rawLines, 'url') || DEFAULT_HEALTH_URL,
      healthInterval: readHealthScalar(rawLines, 'interval') || '300',
      hasType: hasNestedKey(rawLines, 1, 'type'),
      hasUrl: hasNestedKey(rawLines, 1, 'url'),
      hasFilter: hasNestedKey(rawLines, 1, 'filter'),
      hasExcludeFilter: hasNestedKey(rawLines, 1, 'exclude-filter'),
      hasExcludeType: hasNestedKey(rawLines, 1, 'exclude-type'),
      hasUserAgent: hasBlockKey(rawLines, 'header', 'User-Agent'),
      hasXHwid: hasBlockKey(rawLines, 'header', 'x-hwid'),
      hasUdp: hasBlockKey(rawLines, 'override', 'udp'),
      hasTfo: hasBlockKey(rawLines, 'override', 'tfo'),
      hasPath: hasNestedKey(rawLines, 1, 'path'),
      hasInterval: hasNestedKey(rawLines, 1, 'interval'),
      hasHealthCheck: Boolean(findNestedBlock(rawLines, 'health-check', 4)),
      hasHealthUrl: hasBlockKey(rawLines, 'health-check', 'url'),
      hasHealthInterval: hasBlockKey(rawLines, 'health-check', 'interval'),
      rawLines,
      isNew: false,
      autoName: false,
      nameLocked: true,
      deleted: false,
    });
  }

  return providers;
}

function parseGroups(lines, section) {
  const groups = [];
  let index = section.start + 1;

  while (index < section.end) {
    const line = lines[index];
    const match = line.match(/^(\s*)-\s+name\s*:\s*(.*)$/);
    if (!match) {
      index += 1;
      continue;
    }

    const start = index;
    const groupIndent = match[1].length;
    index += 1;
    while (index < section.end && !new RegExp(`^\\s{${groupIndent}}-\\s+name\\s*:`).test(lines[index])) {
      index += 1;
    }

    const end = index;
    const block = lines.slice(start, end);
    const keyIndent = groupIndent + 2;
    const proxiesMeta = findListBlock(lines, start, end, keyIndent, 'proxies');
    const useMeta = findUseBlock(lines, start, end, keyIndent);
    const name = cleanScalar(splitYamlScalarProperties(stripYamlComment(match[2])).value);
    const monitorMarker = parseResourceMonitorGroupMarker(match[2]);
    groups.push({
      name,
      originalName: name,
      type: readScalar(block, keyIndent, 'type') || '',
      useLightGBM: readBoolScalar(block, keyIndent, 'uselightgbm'),
      testUrl: readScalar(block, keyIndent, 'url'),
      expectedStatus: readScalar(block, keyIndent, 'expected-status'),
      resourceCheckKeys: ['url', 'expected-status', 'interval'].filter((key) => block.some((item) => parseKeyValueLine(item, keyIndent)?.key === key)),
      proxies: proxiesMeta.items,
      use: useMeta.items,
      includeAll: readBoolScalar(block, keyIndent, 'include-all'),
      includeAllProxies: readBoolScalar(block, keyIndent, 'include-all-proxies'),
      includeAllProviders: readBoolScalar(block, keyIndent, 'include-all-providers'),
      filter: readScalar(block, keyIndent, 'filter') || '',
      excludeFilter: readScalar(block, keyIndent, 'exclude-filter') || '',
      excludeType: readScalar(block, keyIndent, 'exclude-type') || '',
      managedMonitoring: Boolean(monitorMarker),
      monitorDirectSources: Boolean(monitorMarker?.directSources),
      monitorService: monitorMarker?.service || '',
      monitorSourceGroup: monitorMarker?.sources?.[0] || '',
      monitorSourceGroups: monitorMarker?.sources || [],
      start,
      end,
      proxiesStart: proxiesMeta.start,
      proxiesEnd: proxiesMeta.end,
      useStart: useMeta.start,
      useEnd: useMeta.end,
      isNew: false,
      deleted: false,
    });
  }

  return groups;
}

function parseRules(lines, section) {
  const rules = [];

  for (let index = section.start + 1; index < section.end; index += 1) {
    const rule = parseRuleLine(lines[index], index, rules.length);
    if (rule) rules.push(rule);
  }

  return rules;
}

function parseRuleLine(line, lineIndex, originalIndex) {
  const match = String(line || '').match(/^(\s*)-\s*(.*)$/);
  if (!match) return null;

  const split = splitYamlHighlightComment(match[2]);
  const rawRuleText = split.body.trim();
  if (!rawRuleText) return null;

  const rawParts = splitRuleParts(rawRuleText);
  const parts = rawParts.map((part) => cleanScalar(part));
  const type = normalizeRuleType(parts[0]);
  const targetIndex = getRuleTargetIndexFromParts(parts);
  const target = targetIndex === -1 ? '' : cleanScalar(parts[targetIndex]);
  const value = type === 'MATCH' || targetIndex <= 1 ? '' : cleanScalar(parts[1]);
  const options = targetIndex === -1 ? [] : parts.slice(targetIndex + 1).map((part) => cleanScalar(part)).filter(Boolean);

  return {
    id: createRuleId(),
    originalIndex,
    type,
    value,
    target,
    options,
    rawParts,
    rawLine: line,
    comment: split.comment.trim(),
    indent: match[1] || '  ',
    start: lineIndex,
    isNew: false,
    deleted: false,
  };
}

function createRuleId() {
  const id = `rule-${ruleIdCounter}`;
  ruleIdCounter += 1;
  return id;
}

function findUseBlock(lines, start, end, keyIndent) {
  return findListBlock(lines, start, end, keyIndent, 'use');
}

function findListBlock(lines, start, end, keyIndent, key) {
  let listStart = -1;

  for (let index = start; index < end; index += 1) {
    const line = lines[index];
    if (indentOf(line) !== keyIndent) continue;
    const entry = parseKeyValueLine(line, keyIndent);
    if (entry?.key !== key) continue;
    const value = splitYamlScalarProperties(entry.value).value;

    const inline = value.match(/^\[(.*)\]$/);
    if (inline) {
      return {
        start: index,
        end: index + 1,
        items: splitInlineItems(inline[1]).map((item) => cleanScalar(item)).filter(Boolean),
      };
    }

    if (!value) {
      listStart = index;
      break;
    }
  }

  if (listStart === -1) return { start: -1, end: -1, items: [] };

  let listEnd = listStart + 1;
  const itemIndent = keyIndent + 2;
  const items = [];

  while (listEnd < end) {
    const line = lines[listEnd];
    const itemMatch =
      line.match(new RegExp(`^\\s{${itemIndent}}-\\s+(.+?)\\s*(?:#.*)?$`)) ||
      line.match(new RegExp(`^\\s{${keyIndent}}-\\s+(.+?)\\s*(?:#.*)?$`));
    if (itemMatch) items.push(cleanScalar(itemMatch[1]));
    if (line.trim() && indentOf(line) <= keyIndent && !itemMatch) break;
    listEnd += 1;
  }

  return { start: listStart, end: listEnd, items };
}

function findTopSection(lines, name) {
  const start = lines.findIndex((line) => parseTopLevelKeyValueLine(line)?.key === name);
  if (start === -1) return null;

  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (parseTopLevelKeyValueLine(lines[index])) {
      end = index;
      break;
    }
  }
  return { start, end };
}

function parseTopLevelKeyValueLine(line) {
  if (indentOf(line) !== 0 || line.trimStart().startsWith('- ')) return null;
  return parseKeyValueLine(line, 0);
}

function readScalar(lines, indent, key) {
  const entry = lines.map((line) => parseKeyValueLine(line, indent)).find((item) => item?.key === key);
  return entry ? cleanScalar(splitYamlScalarProperties(entry.value).value) : '';
}

function readBoolScalar(lines, indent, key) {
  return readScalar(lines, indent, key).toLowerCase() === 'true';
}

function readHealthScalar(lines, key) {
  const start = lines.findIndex((line) => /^    health-check\s*:/.test(line));
  if (start === -1) return '';

  const healthEntry = parseKeyValueLine(lines[start], 4);
  const inlineMap = parseInlineMap(healthEntry?.value);
  if (inlineMap?.has(key)) return cleanScalar(inlineMap.get(key));

  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() && indentOf(line) <= 4) break;
    const entry = parseKeyValueLine(line, 6);
    if (entry?.key === key) return cleanScalar(entry.value);
  }

  return '';
}

function readBlockScalar(lines, blockKey, key, cleaner = cleanScalar) {
  const block = findNestedBlock(lines, blockKey, 4);
  if (!block) return '';

  const blockEntry = parseKeyValueLine(lines[block.start], 4);
  const inlineMap = parseInlineMap(blockEntry?.value);
  if (inlineMap?.has(key)) return cleaner(inlineMap.get(key));

  for (let index = block.start + 1; index < block.end; index += 1) {
    const entry = parseKeyValueLine(lines[index], 6);
    if (entry?.key === key) {
      const value = cleaner(entry.value);
      if (value) return value;

      for (let itemIndex = index + 1; itemIndex < block.end; itemIndex += 1) {
        const line = lines[itemIndex];
        if (parseKeyValueLine(line, 6)) break;
        if (line.trim() && indentOf(line) < 6) break;
        const itemMatch = line.match(/^\s{6,}-\s+(.+?)\s*(?:#.*)?$/);
        if (itemMatch) return cleaner(itemMatch[1]);
      }
    }
  }

  return '';
}

function readCustomHeaderEntries(lines) {
  const block = findNestedBlock(lines, 'header', 4);
  if (!block) return [];

  const blockEntry = parseKeyValueLine(lines[block.start], 4);
  const inlineMap = parseInlineMap(blockEntry?.value);
  if (inlineMap) {
    return [...inlineMap.entries()]
      .filter(([key]) => !FIXED_HEADER_KEYS.has(key))
      .map(([key, value]) => ({ key, value: cleanListScalar(value) }));
  }

  const entries = [];
  for (let index = block.start + 1; index < block.end; index += 1) {
    const entry = parseKeyValueLine(lines[index], 6);
    if (!entry || FIXED_HEADER_KEYS.has(entry.key)) continue;

    const value = readBlockScalar(lines, 'header', entry.key, cleanListScalar) || cleanListScalar(entry.value);
    entries.push({ key: entry.key, value });
  }
  return entries;
}

function parseCustomHeaderText(text) {
  return splitLines(text)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf(':');
      if (separator === -1) return null;
      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim();
      return key ? { key, value } : null;
    })
    .filter(Boolean);
}

function normalizeCustomHeaderText(text) {
  return parseCustomHeaderText(text)
    .map((entry) => `${entry.key}: ${entry.value}`)
    .join('\n');
}

function formatCustomHeaderText(entries) {
  return entries.map((entry) => `${entry.key}: ${entry.value}`).join('\n');
}

function hasNestedKey(lines, baseIndentLevel, key) {
  const indent = (baseIndentLevel + 1) * 2;
  return lines.some((line) => parseKeyValueLine(line, indent)?.key === key);
}

function hasBlockKey(lines, blockKey, key) {
  const block = findNestedBlock(lines, blockKey, 4);
  if (!block) return false;

  const blockEntry = parseKeyValueLine(lines[block.start], 4);
  const inlineMap = parseInlineMap(blockEntry?.value);
  if (inlineMap) return inlineMap.has(key);

  for (let index = block.start + 1; index < block.end; index += 1) {
    if (parseKeyValueLine(lines[index], 6)?.key === key) return true;
  }

  return false;
}

function parseInlineMap(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;

  const result = new Map();
  splitInlineItems(trimmed.slice(1, -1)).forEach((item) => {
    const pair = splitInlineKeyValue(item);
    if (pair) result.set(cleanScalar(pair.key), pair.value.trim());
  });
  return result;
}

function splitInlineKeyValue(value) {
  const text = String(value || '');
  let quote = '';
  let escaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quote === '"') {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (quote === "'") {
      if (char === quote) quote = '';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (char === ':') {
      return {
        key: text.slice(0, index).trim(),
        value: stripYamlComment(text.slice(index + 1).trimStart()),
      };
    }
  }

  return null;
}

function splitInlineItems(value) {
  const result = [];
  let current = '';
  let quote = '';
  let escaped = false;
  let depth = 0;

  for (const char of String(value || '')) {
    if (quote === '"') {
      current += char;
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (quote === "'") {
      current += char;
      if (char === quote) quote = '';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }

    if (char === '[' || char === '{' || char === '(') depth += 1;
    if (char === ']' || char === '}' || char === ')') depth = Math.max(0, depth - 1);

    if (char === ',' && depth === 0) {
      if (current.trim()) result.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) result.push(current.trim());
  return result;
}

function readBlockBool(lines, blockKey, key) {
  const value = readBlockScalar(lines, blockKey, key);
  return value.toLowerCase() === 'true';
}

function findNestedBlock(lines, blockKey, indent) {
  const start = lines.findIndex((line) => parseKeyValueLine(line, indent)?.key === blockKey);
  if (start === -1) return null;

  let end = start + 1;
  while (end < lines.length) {
    const line = lines[end];
    if (line.trim() && indentOf(line) <= indent) break;
    end += 1;
  }

  return { start, end };
}

function cleanListScalar(value) {
  const trimmed = String(value || '').trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return '';
    return cleanScalar(inner.split(',')[0]);
  }
  return cleanScalar(trimmed);
}

function cleanScalar(value) {
  const trimmed = String(value || '').trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function formatKey(value) {
  const text = String(value ?? '');
  if (/^[A-Za-z0-9_.-]+$/.test(text)) return text;
  return JSON.stringify(text);
}

function formatScalar(value) {
  const text = String(value ?? '');
  if (/^(true|false|null|\d+)$/.test(text)) return text;
  if (/^[A-Za-z0-9_./:-]+$/.test(text)) return text;
  return JSON.stringify(text);
}

function parseKeyValueLine(line, indent) {
  if (indentOf(line) !== indent) return null;

  const content = line.slice(indent);
  let quote = '';
  let escaped = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];

    if (quote === '"') {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (quote === "'") {
      if (char === quote) quote = '';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (char === ':') {
      const key = cleanScalar(content.slice(0, index));
      const value = stripYamlComment(content.slice(index + 1).trimStart());
      return key ? { key, value } : null;
    }
  }

  return null;
}

function isProviderHeaderLine(line) {
  const entry = parseKeyValueLine(line, 2);
  return Boolean(entry && isNestedMapHeaderValue(entry.value));
}

function isNestedMapHeaderValue(value) {
  const text = String(value || '').trim();
  return !text || /^&[A-Za-z0-9_.-]+$/.test(text) || /^![^\s]+(?:\s+&[A-Za-z0-9_.-]+)?$/.test(text);
}

function stripYamlComment(value) {
  const text = String(value || '');
  let quote = '';
  let escaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quote === '"') {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = '';
      }
      continue;
    }

    if (quote === "'") {
      if (char === quote) quote = '';
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (char === '#' && (index === 0 || /\s/.test(text[index - 1]))) {
      return text.slice(0, index).trimEnd();
    }
  }

  return text.trimEnd();
}

function formatHeaderValue(value) {
  return `[${JSON.stringify(String(value || ''))}]`;
}

function formatBooleanValue(value) {
  return value ? 'true' : 'false';
}

function splitLines(text) {
  return String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

function indentOf(line) {
  return line.match(/^\s*/)[0].length;
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function showMessage(text, options = {}) {
  const normalized = options?.href ? { link: options } : options || {};
  const severity = normalized.severity || 'warning';

  els.messageBox.textContent = text;
  els.messageBox.className = `message is-${severity}`;
  els.messageBox.setAttribute('role', severity === 'error' ? 'alert' : 'status');

  const link = normalized.link;
  if (link?.href && link?.label) {
    const anchor = document.createElement('a');
    anchor.href = link.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = link.label;
    els.messageBox.append(' ', anchor);
  }

  if (Array.isArray(normalized.actions) && normalized.actions.length > 0) {
    const actions = document.createElement('span');
    actions.className = 'message-actions';
    normalized.actions.forEach((action) => {
      const button = document.createElement('button');
      button.className = 'message-action';
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', action.onClick);
      actions.append(button);
    });
    els.messageBox.append(actions);
  }

  if (normalized.details) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const body = document.createElement('div');
    details.className = 'message-details';
    summary.textContent = 'Технические подробности';
    body.textContent = normalized.details;
    details.append(summary, body);
    els.messageBox.append(details);
  }
  els.messageBox.classList.remove('hidden');
}

function hideMessage() {
  els.messageBox.textContent = '';
  els.messageBox.classList.add('hidden');
}

function showMihuiUpdateProgress(status) {
  const phaseAliases = {
    starting: 'download',
    downloading: 'download',
    extracting: 'extract',
    replacing: 'replace',
  };
  const phase = phaseAliases[status?.phase || status?.message] || status?.phase || 'download';
  const steps = [
    { phase: 'download', label: 'Скачивание' },
    { phase: 'extract', label: 'Распаковка' },
    { phase: 'replace', label: 'Замена файлов' },
    { phase: 'verify', label: 'Проверка запуска' },
  ];
  const currentIndex = Math.max(0, steps.findIndex((step) => step.phase === phase));
  const rawProgress = Number(status?.progress);
  const progress = status?.progress !== null && status?.progress !== undefined && Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : null;

  els.messageBox.textContent = '';
  els.messageBox.className = 'message mihui-update-message is-warning';
  els.messageBox.setAttribute('role', 'status');

  const heading = document.createElement('strong');
  heading.className = 'mihui-update-heading';
  heading.textContent = 'MihUI обновляется';

  const list = document.createElement('ol');
  list.className = 'mihui-update-steps';
  list.setAttribute('aria-label', 'Ход обновления MihUI');

  steps.forEach((step, index) => {
    const complete = index < currentIndex;
    const current = index === currentIndex;
    const item = document.createElement('li');
    item.className = `mihui-update-step ${complete ? 'is-complete' : current ? 'is-current' : 'is-pending'}`;
    if (current) item.setAttribute('aria-current', 'step');

    const badge = document.createElement('span');
    badge.className = 'mihui-update-step-badge';
    badge.textContent = complete ? '✓' : String(index + 1);

    const label = document.createElement('span');
    label.className = 'mihui-update-step-label';
    label.textContent = step.label;
    item.append(badge, label);

    if (index === 0 && progress !== null) {
      const value = document.createElement('strong');
      value.className = 'mihui-update-percent';
      value.textContent = `${progress}%`;
      item.append(value);

      const bar = document.createElement('progress');
      bar.className = 'mihui-update-progress';
      bar.max = 100;
      bar.value = progress;
      bar.setAttribute('aria-label', `Скачано ${progress}%`);
      item.append(bar);
    }
    list.append(item);
  });

  els.messageBox.append(heading, list);
  els.messageBox.classList.remove('hidden');
}

function downloadYaml() {
  if (!state.outputText) return;
  const blob = new Blob([state.outputText], { type: 'text/yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = getExportFileName(state.fileName);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function getExportFileName(fileName) {
  const rawName = String(fileName || '').trim();
  const baseName = rawName.split(/[\\/]/).filter(Boolean).pop() || 'mihomo-config';
  const safeName = baseName.replace(/[<>:"|?*\x00-\x1F]/g, '-').trim() || 'mihomo-config';
  return /\.ya?ml$/i.test(safeName) ? safeName : `${safeName}.yaml`;
}

async function copyYaml() {
  if (!state.outputText) return;
  await navigator.clipboard.writeText(state.outputText);
  els.copyButton.querySelector('.button-label').textContent = 'Скопировано';
  window.setTimeout(() => {
    els.copyButton.querySelector('.button-label').textContent = 'Копировать';
  }, 1200);
}

async function updateMihui() {
  setMihuiUpdateHint(true, 'Запуск...');
  state.mihuiUpdateStartedAt = Date.now();
  state.mihuiUpdateAccepted = false;
  state.mihuiUpdateReconnects = 0;

  try {
    if (window.location?.protocol === 'file:') {
      throw new Error('откройте страницу через MihUI на роутере');
    }

    await apiJson('/api/update/start', { method: 'POST' });
    state.mihuiUpdateAccepted = true;
    pollMihuiUpdateStatus();
  } catch (error) {
    if (error?.status === 409 && error?.data?.running) {
      resumeMihuiUpdatePolling(error.data);
      return;
    }
    showMessage(`Не удалось обновить MihUI: ${error?.message || error}`);
    state.mihuiUpdateStartedAt = 0;
    state.mihuiUpdateAccepted = false;
    setMihuiUpdateHint(false, 'Повторить обновление');
  }
}

async function pollMihuiUpdateStatus() {
  let keepButtonBusy = false;
  if (state.updatePollTimer) {
    window.clearTimeout(state.updatePollTimer);
    state.updatePollTimer = 0;
  }

  try {
    const status = await apiJson('/api/update/status');
    state.mihuiUpdateReconnects = 0;

    if (status.running) {
      setMihuiUpdateHint(true, 'Обновление...');
      showMihuiUpdateProgress(status);
      state.updatePollTimer = window.setTimeout(pollMihuiUpdateStatus, 1000);
      return;
    }

    if (status.ok) {
      keepButtonBusy = true;
      setMihuiUpdateHint(true, 'Готово');
      showMessage('MihUI обновлен. Страница обновится через несколько секунд.');
      window.setTimeout(() => {
        try {
          window.location.reload();
        } catch (error) {
          // Page reload is only a convenience after MihUI finishes updating assets.
        }
      }, 2500);
      return;
    }

    if (state.mihuiUpdateAccepted && status.ok === null && status.message === 'idle') {
      keepButtonBusy = true;
      setMihuiUpdateHint(true, 'Готово');
      showMessage('MihUI перезапущен. Страница обновится через несколько секунд.');
      window.setTimeout(() => {
        try {
          window.location.reload();
        } catch (error) {
          // Page reload is only a convenience after MihUI finishes updating assets.
        }
      }, 1500);
      return;
    }

    throw new Error(status.message || 'обновление не выполнено');
  } catch (error) {
    if (state.mihuiUpdateAccepted && isFetchFailure(error)) {
      if (state.mihuiUpdateReconnects < 120) {
        state.mihuiUpdateReconnects += 1;
        setMihuiUpdateHint(true, 'Перезапуск...');
        showMihuiUpdateProgress({ phase: 'replace', progress: 100 });
        state.updatePollTimer = window.setTimeout(pollMihuiUpdateStatus, 1500);
        return;
      }

      keepButtonBusy = true;
      setMihuiUpdateHint(true, 'Обновите страницу');
      showMessage('MihUI перезапускается дольше обычного. Страница обновится через несколько секунд.');
      window.setTimeout(() => {
        try {
          window.location.reload();
        } catch (error) {
          // Page reload is only a convenience after MihUI finishes updating assets.
        }
      }, 2500);
      return;
    }

    state.updatePollTimer = 0;
    showMessage(`Не удалось обновить MihUI: ${error?.message || error}`);
    state.mihuiUpdateStartedAt = 0;
    state.mihuiUpdateAccepted = false;
  } finally {
    if (!state.updatePollTimer && !keepButtonBusy) setMihuiUpdateHint(false, 'Повторить обновление');
  }
}

function isFetchFailure(error) {
  return error instanceof TypeError || String(error?.message || error).toLowerCase().includes('failed to fetch');
}

function setMihuiUpdateHint(disabled, text) {
  els.updateHint.disabled = disabled;
  if (els.mihomoUiUpdateButton) els.mihomoUiUpdateButton.hidden = true;
  if (text !== undefined) els.updateHint.textContent = text;
  els.updateHint.title = disabled || !els.updateHint.textContent ? '' : 'Обновить MihUI через локальный сервис';
}
