const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const SOURCES = [
  { name: 'app.js', path: 'app.js', type: 'js' },
];

function createElement() {
  const classes = new Set();
  return {
    children: [],
    dataset: {},
    classList: {
      add(...items) {
        items.forEach((item) => classes.add(item));
      },
      remove(...items) {
        items.forEach((item) => classes.delete(item));
      },
      toggle(item, force) {
        if (force === undefined ? !classes.has(item) : force) {
          classes.add(item);
          return true;
        }
        classes.delete(item);
        return false;
      },
      contains(item) {
        return classes.has(item);
      },
    },
    hidden: false,
    addEventListener() {},
    append(...children) {
      this.children.push(...children);
    },
    querySelector() {
      return createElement();
    },
    querySelectorAll() {
      return [];
    },
    remove() {},
    setAttribute() {},
    select() {},
    focus() {},
    content: {
      firstElementChild: {
        cloneNode: () => createElement(),
      },
    },
  };
}

function readSource(source) {
  const text = fs.readFileSync(source.path, 'utf8');
  if (source.type === 'js') return text;

  const scripts = [...text.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, `${source.name}: expected one inline script`);
  return scripts[0][1];
}

function loadApp(source, initialStorage = {}, options = {}) {
  const storage = new Map(Object.entries(initialStorage));
  const runTimer = (callback) => {
    callback();
    return 0;
  };
  const context = {
    Blob,
    URL,
    structuredClone,
    console,
    document: {
      body: createElement(),
      createElement,
      createElementNS: createElement,
      createTextNode: (value) => ({ textContent: String(value) }),
      querySelector: createElement,
      querySelectorAll: () => [],
    },
    navigator: {
      clipboard: {
        writeText: async () => {},
      },
    },
    setTimeout: runTimer,
    window: {
      confirm: options.confirm || (() => true),
      open: options.open || (() => null),
      localStorage: {
        getItem: (key) => storage.get(key) ?? null,
        removeItem: (key) => storage.delete(key),
        setItem: (key, value) => storage.set(key, String(value)),
      },
      requestAnimationFrame: (callback) => callback(),
      setTimeout: runTimer,
    },
  };

  vm.createContext(context);
  vm.runInContext(
    `${readSource(source)}
globalThis.__app = {
  document,
  els,
  state,
  addConnectionSetting,
  addGroup,
  addProvider,
  commitProviderCreateDraft,
  commitProviderEditDraft,
  createProviderCreateDraft,
  createProviderEditDraft,
  addRecommendedConnectionSettings,
  applyDiagnosticFix,
  applyConfigurationEdit,
  beginConfigurationEdit,
  applyBulkIntervals,
  buildRouteNodeModel,
  collectChanges,
  collectDiagnostics,
  countChanges,
  findTopSection,
  getDiagnosticSeverity,
  getDiagnosticAction,
  generateOutput,
  getExportFileName,
  getDisplayFileName,
  getMissingConnectionSettings,
  getNodeGroupSelectionItems,
  getNodeInventoryStatusCounts,
  getNodeInventorySummaryText,
  getNodeNameRuleImpact,
  getNodeProtocolImpact,
  getOutputPreviewText,
  getRouterSaveState,
  getReviewPrimaryActionState,
  getHighRiskSaveSummaries,
  getKernelCheckSummary,
  getProtectedDnsErrorMessage,
  mergeProtectedDnsErrorResponse,
  getProtectedDnsRoutePresentation,
  getProtectedDnsFallbackPresentation,
  getProtectedDnsCapabilityLabel,
  getProtectedDnsCheckMessage,
  getProtectedDnsEventLabel,
  getProtectedDnsEventMessage,
  getProtectedDnsConfigCheckOutput,
  confirmHighRiskSave,
  hasUnsavedWorkspaceChanges,
  handleBeforeUnload,
  shouldShowRecommendations,
  maskProviderUrlsInYaml,
  maskSensitiveUrl,
  formatNodeInventoryError,
  formatServiceStatusLabel,
  summarizeRoutePattern,
  isSelectableNodeGroup,
  splitRoutePattern,
  matchesRuleFilters,
  ruleRequiresValue,
  getRuleScenarios,
  getRulesOrderState,
  getRuleStatus,
  describeRuleRouting,
  getGroupUsage,
  getProviderIntervalDefaults,
  getProviderOutputUrl,
  parseXrayProviderAdapterUrl,
  formatProviderAdapterStatus,
  getProviderCreateNameError,
  getProviderCreateUrlError,
  getProviderEditNameError,
  getProviderAttentionItem,
  getProviderDisplayState,
  getProviderRuntimeWarnings,
  getStaleProviderInfo,
  persistSuccessfulConfigCheck,
  prepareResourceMonitorConfig,
  prepareSmartCoreReturn,
  getResourceMonitorMode,
  getResourceMonitorConfigSettings,
  getResourceMonitorConfiguredSourceText,
  getResourceMonitorSourceHint,
  resourceMonitorNeedsConfigChanges,
  getResourceMonitorDialogIssue,
  getResourceMonitorSourceGroups,
  buildResourceMonitorTimeline,
  getResourceMonitorHistoryTooltipContent,
  isRecentResourceMonitorSwitch,
  formatResourceMonitorSwitchAge,
  buildWhitelistMonitorTimeline,
  prepareWhitelistFallbackConfig,
  prepareWhitelistMonitorDisable,
  removeWhitelistFallbackConfig,
  isWhitelistFallbackConfigActive,
  applyNodeProviderRule,
  parseGroups,
  parseRules,
  parseProviders,
  readConnectionSettings,
  renderChangesJumpButton,
  renderConfigurationEditorControls,
  renderOutputOnly,
  renderConnectionSettings,
  renderProtectedDnsExclusions,
  renderProtectedDns,
  renderProtectedDnsConfigCheck,
  renderProtectedDnsLanSelector,
  renderProtectedDnsEvents,
  renameGroup,
  addRule,
  moveRule,
  removeGroup,
  removeRule,
  removeProvider,
  undoLastRemoval,
  snapshotGroup,
  snapshotRule,
  snapshotProvider,
  setOutputText,
  setProviderUrlMasking,
  showMihuiUpdateProgress,
  createYamlCodeLine,
  splitYamlHttpUrls,
  findYamlHttpUrlAtOffset,
  handleConfigurationUrlClick,
  splitLines,
  moveGroupProxy,
  orderNodeGroupSelectionGroups,
  toggleGroupProxy,
  toggleGroupUse,
  updateGroup,
  updateRule,
  updateProvider,
  updateProviderNameDraft,
};`,
    context,
    { filename: source.name },
  );

  return context.__app;
}

function hydrate(app, yaml) {
  const lines = app.splitLines(yaml);
  const providersSection = app.findTopSection(lines, 'proxy-providers');
  const groupsSection = app.findTopSection(lines, 'proxy-groups');
  const rulesSection = app.findTopSection(lines, 'rules');

  app.state.originalText = yaml;
  app.state.outputText = yaml;
  app.state.hasProvidersSection = Boolean(providersSection);
  app.state.hasGroupsSection = Boolean(groupsSection);
  app.state.hasRulesSection = Boolean(rulesSection);
  app.state.providers = providersSection ? app.parseProviders(lines, providersSection) : [];
  app.state.groups = groupsSection ? app.parseGroups(lines, groupsSection) : [];
  app.state.rules = rulesSection ? app.parseRules(lines, rulesSection) : [];
  app.state.originalConnectionSettings = app.readConnectionSettings(lines);
  app.state.connectionSettings = Object.fromEntries(
    Object.entries(app.state.originalConnectionSettings).map(([key, setting]) => [key, { ...setting }]),
  );
  app.state.originalProviders = app.state.providers.map(app.snapshotProvider);
  app.state.originalGroups = app.state.groups.map(app.snapshotGroup);
  app.state.originalRules = app.state.rules.map(app.snapshotRule);

  return app.state.providers.filter((provider) => !provider.deleted);
}

function flattenChanges(changes) {
  return changes.flatMap((section) => section.items);
}

for (const source of SOURCES) {
  test(`${source.name}: DNS statuses and capability messages use Russian wording`, () => {
    const app = loadApp(source);
    for (const state of ['ready', 'failed', 'not-tested']) {
      const presentation = app.getProtectedDnsFallbackPresentation({ systemFallback: { state } });
      assert.match(presentation.badge, /Резерв/);
      assert.doesNotMatch(presentation.badge, /fallback/i);
    }
    assert.equal(app.getProtectedDnsFallbackPresentation({}, { pending: true }).badge, 'Возврат к системному DNS');
    const ids = ['root', 'mihomo-binary', 'mihomo-api', 'proxy-group', 'config-ownership', 'ndmc',
      'dns-override', 'ndnproxy', 'system-fallback', 'lan-selection', 'lan-ipv4', 'port-1053',
      'iptables', 'ipset-timeout', 'firewall-chain4', 'ip6tables', 'firewall-chain6', 'local-resolver'];
    for (const id of ids) {
      const label = app.getProtectedDnsCapabilityLabel(id);
      assert.match(label, /[а-яё]|^API Mihomo$/i, id);
      assert.doesNotMatch(label, /fallback|fail-open|lease|firewall/i, id);
      for (const tone of ['ok', 'error']) {
        const message = app.getProtectedDnsCheckMessage({ id }, tone);
        assert.match(message, /[а-яё]/i, `${id}: ${tone}`);
        assert.doesNotMatch(message, /Kernel timeout|fallback|fail-open|lease|firewall/i, id);
      }
    }
  });

  test(`${source.name}: DNS journal localizes event badges and existing summaries without rewriting raw events`, () => {
    const app = loadApp(source);
    const labels = {
      preview: 'Проверка', preview_failed: 'Проверка не пройдена', test: 'Тестовый режим',
      activate: 'Включение', active: 'Включение', system: 'Системный DNS',
      preflight_failed: 'Предусловия не пройдены', fallback: 'Аварийный возврат',
      fallback_ready: 'Перехват прекращён', lease_recovered: 'Защита восстановлена',
      lease_degraded: 'Защита недоступна',
    };
    for (const [type, expected] of Object.entries(labels)) {
      assert.equal(app.getProtectedDnsEventLabel({ type }), expected);
    }
    assert.equal(app.getProtectedDnsEventLabel({ type: 'future_event' }), 'Событие DNS');
    const events = [
      { type: 'fallback_ready', message: 'DNS capture lease expired; system fallback is fully available' },
      { type: 'lease_recovered', message: 'DNS lease восстановлен' },
      { type: 'lease_degraded', message: 'DNS lease больше не обновляется; системный fallback включится автоматически' },
    ];
    app.state.protectedDns.events = events;
    app.renderProtectedDnsEvents();
    const rows = app.els.dnsEvents.children.slice(-events.length);
    rows.forEach((row, index) => {
      const original = events[events.length - 1 - index];
      const [summary, raw] = row.children;
      assert.equal(summary.children[0].textContent, labels[original.type]);
      assert.match(summary.children[1].textContent, /[а-яё]/i);
      assert.doesNotMatch(summary.children[1].textContent, /lease|fallback|capture/i);
      assert.deepEqual(JSON.parse(raw.textContent), original);
    });
  });

  test(`${source.name}: DNS translations preserve original technical details and unknown event text`, () => {
    const app = loadApp(source);
    const details = 'level=error msg="list private not found in GeoSite.dat"';
    assert.equal(app.getProtectedDnsConfigCheckOutput({ output: details }), details);
    app.els.dnsPreflightDetails.open = false;
    app.renderProtectedDnsConfigCheck({ ok: false, output: details });
    assert.equal(app.els.dnsPreflightDetails.open, true);
    assert.equal(app.els.dnsConfigCheck.open, true);
    assert.equal(app.els.dnsConfigCheckOutput.textContent, details);
    const message = '<img src=x onerror=alert(1)>';
    app.state.protectedDns.events = [{ type: 'future_event', message }];
    app.renderProtectedDnsEvents();
    const heading = app.els.dnsEvents.children.at(-1).children[0].children[1];
    assert.equal(heading.textContent, message);
    assert.equal(heading.children.length, 0);
    assert.equal(app.getProtectedDnsEventMessage({ message: 'Защищённый DNS включён' }), 'Защищённый DNS включён');
    assert.equal(app.getProtectedDnsEventMessage({ message: 'constructor' }), 'constructor');
  });

  test(`${source.name}: DNS route reflects the current mode rather than the proposed protected path`, () => {
    const app = loadApp(source);

    for (const mode of ['system', 'test', 'fallback']) {
      const route = app.getProtectedDnsRoutePresentation(mode);
      assert.match(route.resolver, /ndnproxy.*:53/);
      assert.equal(route.destination, 'Системные DNS');
    }
    const testRoute = app.getProtectedDnsRoutePresentation('test');
    assert.match(testRoute.note, /Mihomo.*:1053/);
    assert.match(testRoute.note, /без переключения клиентов/);
    const activeRoute = app.getProtectedDnsRoutePresentation('active');
    assert.match(activeRoute.resolver, /Mihomo.*:1053/);
    assert.match(activeRoute.note, /ndnproxy.*:53/);
    assert.match(app.getProtectedDnsRoutePresentation('system', { ndnproxyPort: 5353 }).resolver, /:5353/);
    const unknownRoute = app.getProtectedDnsRoutePresentation('unknown');
    assert.doesNotMatch(unknownRoute.resolver, /ndnproxy|Mihomo/);
    assert.notEqual(unknownRoute.destination, 'Системные DNS');

    app.state.protectedDns.data = {
      mode: 'active', profile: 'strict', proxyGroup: 'TELEGRAM',
      runtime: { profile: 'resilient', proxyGroup: 'PROXY' },
    };
    app.state.protectedDns.preview = { profile: 'strict', proxyGroup: 'TELEGRAM' };
    app.renderProtectedDns();
    assert.equal(app.els.dnsCurrentGroup.textContent, 'PROXY');
    assert.equal(app.els.dnsProfileValue.textContent, 'Отказоустойчивый');
    assert.equal(app.els.dnsFlowSteps.hidden, true);
  });

  test(`${source.name}: rebuilding LAN controls preserves the focused interface without stealing outside focus`, () => {
    const app = loadApp(source);
    const list = app.els.dnsLanInterfaces;
    const focusCalls = [];
    const descendants = (node) => node.children.flatMap((child) => [child, ...descendants(child)]);
    list.contains = (node) => descendants(list).includes(node);
    list.querySelectorAll = () => descendants(list).filter((node) => node.type === 'checkbox');
    Object.defineProperty(list, 'textContent', {
      set() {
        if (list.contains(app.document.activeElement)) app.document.activeElement = null;
        this.children = [];
      },
    });
    app.document.createElement = () => {
      const element = createElement();
      element.matches = (selector) => selector === '[data-dns-lan-interface]'
        && Object.hasOwn(element.dataset, 'dnsLanInterface');
      element.focus = () => {
        app.document.activeElement = element;
        focusCalls.push(element.value);
      };
      return element;
    };
    const capabilities = {
      lanCandidates: [
        { interface: 'br0', ipv4: ['192.0.2.1'] },
        { interface: 'br1', ipv4: ['192.0.2.129'] },
      ],
    };
    app.state.protectedDns.lanInterfaces = ['br0'];
    app.renderProtectedDnsLanSelector(capabilities);
    const oldControl = list.querySelectorAll()[0];
    app.document.activeElement = oldControl;

    app.renderProtectedDnsLanSelector({ lanCandidates: [...capabilities.lanCandidates].reverse() });

    assert.notEqual(app.document.activeElement, oldControl);
    assert.equal(app.document.activeElement.value, 'br0');
    assert.equal(app.document.activeElement.checked, true);
    assert.deepEqual(focusCalls, ['br0']);
    const outsideControl = createElement();
    app.document.activeElement = outsideControl;
    app.renderProtectedDnsLanSelector(capabilities);
    assert.equal(app.document.activeElement, outsideControl);
    assert.deepEqual(focusCalls, ['br0']);
  });

  test(`${source.name}: known DNS exclusions are localized and unknown details remain literal text`, () => {
    const app = loadApp(source);
    const unknownMessage = '<img src=x onerror=alert(1)>';

    app.renderProtectedDnsExclusions([
      { id: 'application-doh', message: 'Application DoH bypasses DNS interception.' },
      { id: 'tailscale-dns', message: 'Tailscale uses its own DNS configuration.' },
      { id: 'external-dns', message: 'External device DNS can bypass protection.' },
      { id: 'future-exclusion', title: 'Custom exception', message: unknownMessage },
    ]);

    const items = app.els.dnsExclusions.children;
    for (const item of items.slice(-4, -1)) {
      assert.match(item.children[1].textContent, /[а-яё]/i);
      assert.doesNotMatch(item.children[1].textContent, /bypasses|configuration|device/);
    }
    const unknown = items.at(-1);
    assert.equal(unknown.children[0].textContent, 'Custom exception');
    assert.equal(unknown.children[1].textContent, unknownMessage);
    assert.equal(unknown.children[1].children.length, 0);
  });

  test(`${source.name}: DNS validation failures point to the named configuration section`, () => {
    const app = loadApp(source);
    const previewError = { data: { configCheck: { ok: false } } };
    const actionError = { data: { preview: { configCheck: { ok: false } } } };

    for (const [error, action] of [[previewError, 'preview'], [actionError, 'test']]) {
      const message = app.getProtectedDnsErrorMessage(error, action);
      assert.match(message, /«Проверка конфигурации Mihomo»/);
      assert.doesNotMatch(message, /ниже/);
    }
  });

  test(`${source.name}: DNS errors preserve networks and revoke stale readiness`, () => {
    const app = loadApp(source);
    app.state.protectedDns.data = { capabilities: { lanCandidates: [{ interface: 'br0' }], lanInterfaces: ['br0'] }, proxyGroups: ['PROXY', 'FALLBACK'] };
    app.state.protectedDns.preview = { canTest: true, canActivate: true };
    app.mergeProtectedDnsErrorResponse({ message: 'Прокси-группа недоступна' });
    assert.equal(app.state.protectedDns.preview.capabilities.lanCandidates[0].interface, 'br0');
    assert.equal(app.state.protectedDns.preview.canTest, false);
    assert.equal(app.state.protectedDns.preview.canActivate, false);
    assert.deepEqual(Array.from(app.state.protectedDns.data.proxyGroups), ['PROXY', 'FALLBACK']);
    assert.equal(app.getProtectedDnsErrorMessage({ data: { message: 'Прокси-группа недоступна', configCheck: { ok: true } } }), 'Прокси-группа недоступна');
  });

  test(`${source.name}: shows the current MihUI update step and download percentage`, () => {
    const app = loadApp(source);

    app.showMihuiUpdateProgress({ phase: 'extract', progress: 100 });

    const [heading, list] = app.els.messageBox.children;
    assert.equal(heading.textContent, 'MihUI обновляется');
    assert.equal(list.children.length, 4);
    assert.match(list.children[0].className, /is-complete/);
    assert.match(list.children[1].className, /is-current/);
    assert.match(list.children[2].className, /is-pending/);
    assert.match(list.children[3].className, /is-pending/);
    assert.equal(list.children[0].children[2].textContent, '100%');
    const verifying = loadApp(source);
    verifying.showMihuiUpdateProgress({ phase: 'verify' });
    assert.match(verifying.els.messageBox.children[1].children[3].className, /is-current/);
  });

  test(`${source.name}: prepares resource monitoring groups and inserts rules before MATCH`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  main:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: FASTEST
    type: url-test
    use:
      - main
    filter: "(?i)nl|de"
    exclude-filter: "(?i)expired"
  - name: PROXY
    type: select
    proxies:
      - FASTEST
rules:
  - RULE-SET,category-gov-ru@domain,DIRECT
  - RULE-SET,netbios@inline,REJECT
  - GEOIP,RU,DIRECT
  - MATCH,PROXY
`);

    app.prepareResourceMonitorConfig({
      youtube: 'FASTEST',
      telegram: 'FASTEST',
      tiktok: 'FASTEST',
      whatsapp: 'FASTEST',
      instagram: 'FASTEST',
      twitter: 'FASTEST',
      ai: 'FASTEST',
    });

    const output = app.state.outputText;
    assert.match(output, /profile:\n  store-selected: true/);
    assert.match(output, /name: YOUTUBE # webmihomo-monitor: group youtube source=FASTEST/);
    assert.match(output, /name: TIKTOK # webmihomo-monitor: group tiktok source=FASTEST/);
    assert.match(output, /tiktok@domain: .*tiktok\.mrs/);
    assert.ok(output.indexOf('RULE-SET,tiktok@domain,TIKTOK') >= 0);
    assert.ok(output.indexOf('RULE-SET,tiktok@domain,TIKTOK') < output.indexOf('MATCH,PROXY'));
    assert.equal(app.state.groups.find((group) => group.name === 'TIKTOK').type, 'select');
    assert.match(output, /name: INSTAGRAM # webmihomo-monitor: group instagram source=FASTEST/);
    assert.match(output, /name: TWITTER # webmihomo-monitor: group twitter source=FASTEST/);
    assert.match(output, /twitter@domain: .*twitter\.mrs/);
    assert.ok(output.indexOf('RULE-SET,twitter@domain,TWITTER') >= 0);
    assert.ok(output.indexOf('RULE-SET,twitter@domain,TWITTER') < output.indexOf('MATCH,PROXY'));
    assert.match(output, /name: AI # webmihomo-monitor: group ai source=FASTEST/);
    assert.match(output, /filter: ["']?\(\?i\)nl\|de/);
    assert.match(output, /exclude-filter: ["']?\(\?i\)expired/);
    assert.match(output, /RULE-SET,category-gov-ru@domain,DIRECT/);
    assert.match(output, /RULE-SET,netbios@inline,REJECT/);
    assert.doesNotMatch(output, /RULE-SET,"[^"]+@[^"]+"/);
    assert.ok(output.indexOf('GEOSITE,youtube,YOUTUBE') < output.indexOf('MATCH,PROXY'));
    assert.match(output, /instagram@domain: \{ type: http, format: mrs, behavior: domain, interval: 86400, url: "https:\/\/raw\.githubusercontent\.com\/MetaCubeX\/meta-rules-dat\/meta\/geo\/geosite\/instagram\.mrs" \} # webmihomo-monitor: provider instagram/);
    assert.match(output, /openai@domain: \{ type: http, format: mrs, behavior: domain, interval: 86400, url: "https:\/\/raw\.githubusercontent\.com\/MetaCubeX\/meta-rules-dat\/meta\/geo\/geosite\/openai\.mrs" \} # webmihomo-monitor: provider ai/);
    assert.match(output, /anthropic@domain: \{ type: http, format: mrs, behavior: domain, interval: 86400, url: "https:\/\/raw\.githubusercontent\.com\/MetaCubeX\/meta-rules-dat\/meta\/geo\/geosite\/anthropic\.mrs" \} # webmihomo-monitor: provider ai/);
    assert.ok(output.indexOf('RULE-SET,instagram@domain,INSTAGRAM') < output.indexOf('MATCH,PROXY'));
    for (const rule of ['RULE-SET,instagram@domain,INSTAGRAM', 'DOMAIN-KEYWORD,instagram,INSTAGRAM',
      'DOMAIN,api.facebook.com,INSTAGRAM', 'DOMAIN,graph.facebook.com,INSTAGRAM',
      'DOMAIN,edge-mqtt.facebook.com,INSTAGRAM', 'GEOSITE,youtube,YOUTUBE']) {
      assert.ok(output.includes(rule));
      assert.ok(output.indexOf('RULE-SET,netbios@inline,REJECT') < output.indexOf(rule));
      assert.ok(output.indexOf(rule) < output.indexOf('GEOIP,RU,DIRECT'));
    }
    assert.doesNotMatch(output, /GEOSITE,telegram,TELEGRAM/);
    assert.ok(output.indexOf('DOMAIN-SUFFIX,telegram.org,TELEGRAM') < output.indexOf('MATCH,PROXY'));
    assert.ok(output.indexOf('GEOIP,telegram,TELEGRAM,no-resolve') < output.indexOf('MATCH,PROXY'));
    assert.ok(output.indexOf('RULE-SET,openai@domain,AI') < output.indexOf('MATCH,PROXY'));
    assert.ok(output.indexOf('RULE-SET,anthropic@domain,AI') < output.indexOf('MATCH,PROXY'));
    assert.doesNotMatch(output, /GEOSITE,instagram,INSTAGRAM|DOMAIN-SUFFIX,(?:chatgpt\.com|anthropic\.com),AI/);
    assert.equal(app.resourceMonitorNeedsConfigChanges(), false);

    const before = output;
    app.prepareResourceMonitorConfig({
      youtube: 'FASTEST',
      telegram: 'FASTEST',
      tiktok: 'FASTEST',
      whatsapp: 'FASTEST',
      instagram: 'FASTEST',
      twitter: 'FASTEST',
      ai: 'FASTEST',
    });
    assert.equal(app.state.outputText, before);
  });

  test(`${source.name}: migrates managed AI rules to MetaCubeX rule providers`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: FASTEST
    type: url-test
    proxies:
      - node-a
  - name: INSTAGRAM # webmihomo-monitor: group instagram source=FASTEST
    type: select
    proxies:
      - node-a
  - name: AI # webmihomo-monitor: group ai source=FASTEST
    type: select
    proxies:
      - node-a
rule-providers:
  yandex@domain: { type: http, format: mrs, behavior: domain, interval: 86400, url: https://example.com/yandex.mrs }
rules:
  - DOMAIN-SUFFIX,chatgpt.com,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,openai.com,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,oaistatic.com,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,oaiusercontent.com,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,claude.ai,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,claude.com,AI # webmihomo-monitor: ai
  - DOMAIN-SUFFIX,anthropic.com,AI # webmihomo-monitor: ai
  - GEOSITE,instagram,INSTAGRAM # webmihomo-monitor: instagram
  - DOMAIN-SUFFIX,user-ai.example,AI
  - MATCH,FASTEST
`);
    const sources = {
      youtube: [],
      telegram: [],
      tiktok: [],
      whatsapp: [],
      instagram: ['FASTEST'],
      twitter: ['FASTEST'],
      ai: ['FASTEST'],
    };
    const services = {
      youtube: { enabled: false, group: 'YOUTUBE', sources: [] },
      telegram: { enabled: false, group: 'TELEGRAM', sources: [] },
      tiktok: { enabled: false, group: 'TIKTOK', sources: [] },
      whatsapp: { enabled: false, group: 'WHATSAPP', sources: [] },
      instagram: { enabled: true, group: 'INSTAGRAM', sources: sources.instagram },
      twitter: { enabled: true, group: 'TWITTER', sources: sources.twitter },
      ai: { enabled: true, group: 'AI', sources: sources.ai },
    };

    app.prepareResourceMonitorConfig(sources, services);

    const output = app.state.outputText;
    assert.match(output, /RULE-SET,instagram@domain,INSTAGRAM # webmihomo-monitor: instagram/);
    assert.match(output, /RULE-SET,openai@domain,AI # webmihomo-monitor: ai/);
    assert.match(output, /RULE-SET,anthropic@domain,AI # webmihomo-monitor: ai/);
    assert.match(output, /DOMAIN-SUFFIX,user-ai\.example,AI/);
    assert.match(output, /yandex@domain: \{ type: http/);
    assert.doesNotMatch(output, /GEOSITE,instagram,INSTAGRAM|DOMAIN-SUFFIX,(?:chatgpt\.com|openai\.com|oaistatic\.com|oaiusercontent\.com|claude\.ai|claude\.com|anthropic\.com),AI # webmihomo-monitor: ai/);
    assert.equal((output.match(/openai@domain:/g) || []).length, 1);
    assert.equal((output.match(/anthropic@domain:/g) || []).length, 1);
    assert.equal((output.match(/instagram@domain:/g) || []).length, 1);
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);

    app.prepareResourceMonitorConfig(sources, services);
    assert.equal(app.state.outputText, output);
  });

  test(`${source.name}: keeps only enabled resource routing in the config`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  main:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: FASTEST
    type: url-test
    use:
      - main
  - name: PROXY
    type: select
    proxies:
      - FASTEST
rules:
  - MATCH,PROXY
`);
    const sources = {
      youtube: 'FASTEST',
      telegram: 'FASTEST',
      tiktok: 'FASTEST',
      whatsapp: 'FASTEST',
      instagram: 'FASTEST',
      twitter: 'FASTEST',
      ai: 'FASTEST',
    };
    const services = {
      youtube: { enabled: true, group: 'YOUTUBE' },
      telegram: { enabled: false, group: 'TELEGRAM' },
      tiktok: { enabled: false, group: 'TIKTOK' },
      whatsapp: { enabled: false, group: 'WHATSAPP' },
      twitter: { enabled: false, group: 'TWITTER' },
      instagram: { enabled: false, group: 'INSTAGRAM' },
      ai: { enabled: false, group: 'AI' },
    };

    app.prepareResourceMonitorConfig(sources);
    app.prepareResourceMonitorConfig(sources, services);

    const output = app.state.outputText;
    assert.match(output, /name: YOUTUBE # webmihomo-monitor: group youtube source=FASTEST/);
    assert.match(output, /GEOSITE,youtube,YOUTUBE/);
    assert.doesNotMatch(output, /name: TELEGRAM|name: TIKTOK|name: WHATSAPP|name: INSTAGRAM|name: TWITTER|name: AI/);
    assert.doesNotMatch(output, /,TELEGRAM(?:,|$)|,WHATSAPP(?:,|$)|,INSTAGRAM(?:,|$)|,TWITTER(?:,|$)|,AI(?:,|$)/m);
    assert.ok(output.indexOf('GEOSITE,youtube,YOUTUBE') < output.indexOf('MATCH,PROXY'));
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);

    const disabledServices = Object.fromEntries(
      Object.entries(services).map(([key, service]) => [
        key,
        { ...service, enabled: false },
      ]),
    );
    app.prepareResourceMonitorConfig(sources, disabledServices);

    const disabledOutput = app.state.outputText;
    assert.doesNotMatch(disabledOutput, /name: YOUTUBE|name: TELEGRAM|name: TIKTOK|name: WHATSAPP|name: INSTAGRAM|name: TWITTER|name: AI/);
    assert.doesNotMatch(disabledOutput, /webmihomo-monitor/);
    assert.match(disabledOutput, /MATCH,PROXY/);
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, disabledServices), false);
    assert.equal(app.getResourceMonitorDialogIssue(sources, disabledServices), '');
  });

  test(`${source.name}: preserves user-owned resource routing when monitoring is disabled`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: FASTEST
    type: url-test
    proxies:
      - node-a
  - name: YOUTUBE
    type: select
    proxies:
      - FASTEST
  - name: PROXY
    type: select
    proxies:
      - FASTEST
rules:
  - GEOSITE,youtube,YOUTUBE
  - MATCH,PROXY
`);
    const disabledServices = {
      youtube: { enabled: false, group: 'YOUTUBE' },
      telegram: { enabled: false, group: 'TELEGRAM' },
      tiktok: { enabled: false, group: 'TIKTOK' },
      whatsapp: { enabled: false, group: 'WHATSAPP' },
      twitter: { enabled: false, group: 'TWITTER' },
      instagram: { enabled: false, group: 'INSTAGRAM' },
      ai: { enabled: false, group: 'AI' },
    };

    app.prepareResourceMonitorConfig({}, disabledServices);

    assert.match(app.state.outputText, /name: YOUTUBE/);
    assert.match(app.state.outputText, /GEOSITE,youtube,YOUTUBE/);
    assert.doesNotMatch(app.state.outputText, /webmihomo-monitor/);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, disabledServices), false);
  });

  test(`${source.name}: off modes prepare full resource config cleanup`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: FASTEST
    type: url-test
    proxies:
      - node-a
  - name: PROXY
    type: select
    proxies:
      - FASTEST
rules:
  - MATCH,PROXY
`);
    const sources = {
      youtube: ['FASTEST'],
      telegram: ['FASTEST'],
      tiktok: ['FASTEST'],
      whatsapp: ['FASTEST'],
      instagram: ['FASTEST'],
      twitter: ['FASTEST'],
      ai: ['FASTEST'],
    };
    const services = Object.fromEntries(
      Object.entries(sources).map(([key, selected]) => [
        key,
        { enabled: true, group: key === 'ai' ? 'AI' : key.toUpperCase(), sources: selected },
      ]),
    );
    app.prepareResourceMonitorConfig(sources, services);
    app.state.resourceMonitor.config = { enabled: true, services };
    const disabled = Object.fromEntries(Object.entries(services).map(([key, item]) => [key, { ...item, mode: 'off', enabled: false }]));
    app.prepareResourceMonitorConfig({}, disabled);
    assert.doesNotMatch(app.state.outputText, /webmihomo-monitor/);
    assert.doesNotMatch(app.state.outputText, /name: YOUTUBE|name: TELEGRAM|name: TIKTOK|name: WHATSAPP|name: INSTAGRAM|name: TWITTER|name: AI/);
    assert.match(app.state.outputText, /MATCH,PROXY/);
  });

  test(`${source.name}: combines several resource monitoring source groups`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  main:
    type: http
    url: https://example.com/main
  backup:
    type: http
    url: https://example.com/backup
proxy-groups:
  - name: FASTEST
    type: url-test
    use:
      - main
    filter: "(?i)nl|de"
  - name: FALLBACK
    type: fallback
    use:
      - main
      - backup
    filter: "(?i)fi|kz"
  - name: PROXY
    type: select
    proxies:
      - FASTEST
      - FALLBACK
rules:
  - MATCH,PROXY
`);
    const sources = {
      youtube: ['FASTEST', 'FALLBACK'],
      telegram: [],
      tiktok: [],
      whatsapp: [],
      instagram: [],
      twitter: [],
      ai: [],
    };
    const services = {
      youtube: { enabled: true, group: 'YOUTUBE', sources: sources.youtube },
      telegram: { enabled: false, group: 'TELEGRAM', sources: [] },
      tiktok: { enabled: false, group: 'TIKTOK', sources: [] },
      whatsapp: { enabled: false, group: 'WHATSAPP', sources: [] },
      twitter: { enabled: false, group: 'TWITTER' },
      instagram: { enabled: false, group: 'INSTAGRAM', sources: [] },
      ai: { enabled: false, group: 'AI', sources: [] },
    };

    app.prepareResourceMonitorConfig(sources, services);

    const target = app.state.groups.find((group) => group.name === 'YOUTUBE');
    assert.deepEqual(Array.from(target.monitorSourceGroups), ['FASTEST', 'FALLBACK']);
    assert.deepEqual(Array.from(target.use), ['main', 'backup']);
    assert.equal(target.filter, '');
    assert.match(
      app.state.outputText,
      /name: YOUTUBE # webmihomo-monitor: group youtube sources=FASTEST,FALLBACK/,
    );
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);

    const reparsed = loadApp(source);
    hydrate(reparsed, app.state.outputText);
    assert.deepEqual(
      Array.from(reparsed.state.groups.find((group) => group.name === 'YOUTUBE').monitorSourceGroups),
      ['FASTEST', 'FALLBACK'],
    );
  });

  test(`${source.name}: expands a parent resource monitoring group`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  main:
    type: http
    url: https://example.com/main
  backup:
    type: http
    url: https://example.com/backup
proxy-groups:
  - name: FASTEST
    type: url-test
    use:
      - main
  - name: FALLBACK
    type: fallback
    use:
      - backup
  - name: WHITE-RU
    type: select
    proxies:
      - white-node
  - name: PROXY
    type: fallback
    proxies:
      - FASTEST
      - FALLBACK
      - WHITE-RU
rules:
  - MATCH,PROXY
`);
    const sources = {
      youtube: ['PROXY'],
      telegram: [],
      tiktok: [],
      whatsapp: [],
      instagram: [],
      twitter: [],
      ai: [],
    };
    const services = {
      youtube: { enabled: true, group: 'YOUTUBE', sources: sources.youtube },
      telegram: { enabled: false, group: 'TELEGRAM', sources: [] },
      tiktok: { enabled: false, group: 'TIKTOK', sources: [] },
      whatsapp: { enabled: false, group: 'WHATSAPP', sources: [] },
      twitter: { enabled: false, group: 'TWITTER' },
      instagram: { enabled: false, group: 'INSTAGRAM', sources: [] },
      ai: { enabled: false, group: 'AI', sources: [] },
    };

    assert.ok(app.getResourceMonitorSourceGroups().some((group) => group.name === 'PROXY'));
    app.prepareResourceMonitorConfig(sources, services);

    const target = app.state.groups.find((group) => group.name === 'YOUTUBE');
    assert.deepEqual(Array.from(target.monitorSourceGroups), ['PROXY']);
    assert.deepEqual(Array.from(target.use), ['main', 'backup']);
    assert.deepEqual(Array.from(target.proxies), ['white-node']);
    assert.match(
      app.state.outputText,
      /name: YOUTUBE # webmihomo-monitor: group youtube source=PROXY/,
    );
  });

  test(`${source.name}: prepares and removes a reversible whitelist fallback`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  main:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: PROXY
    type: select
    use:
      - main
rules:
  - IP-CIDR,192.168.0.0/16,DIRECT,no-resolve
  - DOMAIN,plex.tv,DIRECT
  - DOMAIN-SUFFIX,plex.direct,DIRECT
  - DOMAIN-SUFFIX,ru,DIRECT
  - RULE-SET,yandex@domain,DIRECT
  - GEOIP,RU,DIRECT
  - MATCH,PROXY
`);
    const settings = {
      proxyGroup: 'PROXY',
      positiveEndpoints: [
        { id: 'allowed-ya', name: 'Яндекс', url: 'https://ya.ru/', enabled: true },
        { id: 'allowed-gosuslugi', name: 'Госуслуги', url: 'https://www.gosuslugi.ru/', enabled: true },
      ],
    };

    app.prepareWhitelistFallbackConfig(settings);

    const output = app.state.outputText;
    const catchAll = output.indexOf('MATCH,PROXY # webmihomo-whitelist: catch-all');
    assert.ok(output.indexOf('IP-CIDR,192.168.0.0/16,DIRECT') < catchAll);
    assert.ok(output.indexOf('DOMAIN,plex.tv,DIRECT') < catchAll);
    assert.ok(output.indexOf('DOMAIN-SUFFIX,plex.direct,DIRECT') < catchAll);
    assert.ok(output.indexOf('DOMAIN-SUFFIX,ya.ru,DIRECT # webmihomo-whitelist: direct ya.ru') < catchAll);
    assert.ok(output.indexOf('DOMAIN-SUFFIX,www.gosuslugi.ru,DIRECT # webmihomo-whitelist: direct www.gosuslugi.ru') < catchAll);
    assert.ok(catchAll < output.indexOf('DOMAIN-SUFFIX,ru,DIRECT'));
    assert.ok(catchAll < output.indexOf('RULE-SET,yandex@domain,DIRECT'));
    assert.ok(catchAll < output.indexOf('GEOIP,RU,DIRECT'));
    assert.equal(app.isWhitelistFallbackConfigActive(), true);

    app.prepareWhitelistMonitorDisable(settings);

    assert.doesNotMatch(app.state.outputText, /webmihomo-whitelist:/);
    assert.equal((app.state.outputText.match(/MATCH,PROXY/g) || []).length, 1);
    assert.match(app.state.outputText, /DOMAIN-SUFFIX,ru,DIRECT/);
    assert.equal(app.isWhitelistFallbackConfigActive(), false);
    assert.equal(app.state.whitelistMonitor.pendingSettings.enabled, false);
  });

  test(`${source.name}: builds a 24-hour whitelist state timeline from state changes`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 24 * 60 * 60 * 1000;
    const at = (offsetHours) => Math.floor((start + offsetHours * 60 * 60 * 1000) / 1000);
    const timeline = app.buildWhitelistMonitorTimeline([
      { type: 'normal', timestamp: at(-1) },
      { type: 'suspected', timestamp: at(16) },
      { type: 'confirmed', timestamp: at(19) },
      { type: 'normal', timestamp: at(22) },
    ], {
      state: 'normal',
      checkedAt: at(23.9),
    }, now);
    const counts = timeline.reduce((result, item) => {
      result[item.state] = (result[item.state] || 0) + 1;
      return result;
    }, {});

    assert.equal(timeline.length, 24);
    assert.deepEqual(
      JSON.parse(JSON.stringify(counts)),
      { normal: 18, disputed: 3, confirmed: 3 },
    );
    assert.equal(timeline[23].state, 'normal');
  });

  test(`${source.name}: keeps the most serious state seen within an hour`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 60 * 60 * 1000;
    const timeline = app.buildWhitelistMonitorTimeline([
      { type: 'normal', timestamp: Math.floor((start - 1000) / 1000) },
      { type: 'confirmed', timestamp: Math.floor((start + 10 * 60 * 1000) / 1000) },
      { type: 'normal', timestamp: Math.floor((start + 20 * 60 * 1000) / 1000) },
    ], null, now, 1);

    assert.equal(timeline[0].state, 'confirmed');
  });

  test(`${source.name}: ignores service events in the whitelist state timeline`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 3 * 60 * 60 * 1000;
    const at = (offsetMinutes) => Math.floor((start + offsetMinutes * 60 * 1000) / 1000);
    const timeline = app.buildWhitelistMonitorTimeline([
      { type: 'normal', timestamp: at(10) },
      { type: 'config_restored', timestamp: at(10) },
      { type: 'domain_list_updated', timestamp: at(70) },
    ], {
      state: 'normal',
      checkedAt: at(179),
    }, now, 3);

    assert.deepEqual(
      JSON.parse(JSON.stringify(timeline.map((item) => item.state))),
      ['normal', 'normal', 'normal'],
    );
  });

  test(`${source.name}: builds resource history and marks node switches`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 24 * 60 * 60 * 1000;
    const at = (offsetHours) => Math.floor((start + offsetHours * 60 * 60 * 1000) / 1000);
    const timeline = app.buildResourceMonitorTimeline([
      { service: 'youtube', type: 'recovered', timestamp: at(-1) },
      { service: 'youtube', type: 'failure', timestamp: at(10) },
      { service: 'youtube', type: 'switch', timestamp: at(11) },
      { service: 'youtube', type: 'unavailable', timestamp: at(15) },
      { service: 'youtube', type: 'recovered', timestamp: at(17) },
      { service: 'ai', type: 'failure', timestamp: at(12) },
    ], {
      state: 'available',
      checkedAt: at(23.9),
    }, 'youtube', now);
    const counts = timeline.reduce((result, item) => {
      result[item.state] = (result[item.state] || 0) + 1;
      return result;
    }, {});

    assert.equal(timeline.length, 24);
    assert.deepEqual(
      JSON.parse(JSON.stringify(counts)),
      { available: 21, warning: 1, error: 2 },
    );
    assert.equal(timeline[11].hasSwitch, true);
    assert.equal(timeline[11].state, 'available');
    assert.equal(timeline[12].hasSwitch, false);
    assert.equal(timeline[11].events[0].type, 'switch');
  });

  test(`${source.name}: stops carrying a warning after recovery in a new interval`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 60 * 60 * 1000;
    const at = (offsetMinutes) => Math.floor((start + offsetMinutes * 60 * 1000) / 1000);
    const [item] = app.buildResourceMonitorTimeline([
      { service: 'youtube', type: 'failure', timestamp: at(-10) },
      {
        service: 'youtube',
        type: 'recovered',
        timestamp: at(10),
        message: 'YouTube снова доступен',
      },
    ], null, 'youtube', now, 1);
    const tooltip = app.getResourceMonitorHistoryTooltipContent({ title: 'YouTube' }, item);

    assert.equal(item.state, 'available');
    assert.deepEqual(
      JSON.parse(JSON.stringify(item.events.map((event) => event.type))),
      ['recovered'],
    );
    assert.match(tooltip.eventLines[0], /YouTube снова доступен$/);
  });

  test(`${source.name}: keeps the serious resource state when a switch succeeds in the same hour`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 60 * 60 * 1000;
    const at = (offsetMinutes) => Math.floor((start + offsetMinutes * 60 * 1000) / 1000);
    const timeline = app.buildResourceMonitorTimeline([
      { service: 'ai', type: 'failure', timestamp: at(10) },
      { service: 'ai', type: 'switch', timestamp: at(15) },
    ], null, 'ai', now, 1);

    assert.equal(timeline[0].state, 'warning');
    assert.equal(timeline[0].hasSwitch, true);
  });

  test(`${source.name}: describes latency and node changes in the resource history tooltip`, () => {
    const app = loadApp(source);
    const now = Date.UTC(2026, 6, 25, 12, 0, 0);
    const start = now - 60 * 60 * 1000;
    const at = (offsetMinutes) => Math.floor((start + offsetMinutes * 60 * 1000) / 1000);
    const [item] = app.buildResourceMonitorTimeline([
      {
        service: 'youtube',
        type: 'high_latency',
        timestamp: at(10),
        message: 'Высокая задержка: 826 мс (2/2)',
        node: 'Амстердам',
        delay: 826,
        threshold: 400,
      },
      {
        service: 'youtube',
        type: 'switch',
        timestamp: at(12),
        message: 'Нода переключена: Амстердам → Финляндия',
        previousNode: 'Амстердам',
        node: 'Финляндия',
        delay: 44,
        previousDelay: 826,
        threshold: 400,
        reason: 'Высокая задержка: 826 мс',
      },
    ], null, 'youtube', now, 1);
    const tooltip = app.getResourceMonitorHistoryTooltipContent({ title: 'YouTube' }, item);

    assert.equal(tooltip.state, 'warning');
    assert.equal(tooltip.node, 'Амстердам → Финляндия');
    assert.equal(tooltip.delay, 'до смены 826 мс · лимит 400 мс · после 44 мс');
    assert.equal(tooltip.reason, 'Высокая задержка: 826 мс');
    assert.equal(tooltip.eventLines.length, 2);
    assert.match(tooltip.eventLines[0], /Высокая задержка: 826 мс \(2\/2\)$/);
    assert.match(tooltip.eventLines[1], /Нода переключена: Амстердам → Финляндия$/);
  });

  test(`${source.name}: expires the compact switch note after two hours`, () => {
    const app = loadApp(source);
    const now = 10_000;

    assert.equal(app.isRecentResourceMonitorSwitch({ lastSwitch: { at: now - 7199 } }, now), true);
    assert.equal(app.isRecentResourceMonitorSwitch({ lastSwitch: { at: now - 7200 } }, now), false);
    assert.equal(app.formatResourceMonitorSwitchAge(now - 60, now), '1 мин назад');
  });

  test(`${source.name}: enables selection persistence without changing profile siblings`, () => {
    const app = loadApp(source);
    hydrate(app, `
profile:
  store-selected: false
  store-fake-ip: true
proxy-providers:
  main:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: FASTEST
    type: url-test
    use:
      - main
rules:
  - MATCH,FASTEST
`);

    app.prepareResourceMonitorConfig({
      youtube: 'FASTEST',
      telegram: 'FASTEST',
      tiktok: 'FASTEST',
      whatsapp: 'FASTEST',
      instagram: 'FASTEST',
      twitter: 'FASTEST',
      ai: 'FASTEST',
    });

    assert.match(app.state.outputText, /profile:\n  store-selected: true\n  store-fake-ip: true/);
    assert.equal((app.state.outputText.match(/store-selected:/g) || []).length, 1);
  });

  test(`${source.name}: detects providers without a successful update after the configured interval`, () => {
    const app = loadApp(source);
    const providers = hydrate(app, `
proxy-providers:
  stale:
    type: http
    url: https://stale.example/sub
    interval: 3600
  recent:
    type: http
    url: https://recent.example/sub
    interval: 3600
  manual:
    type: http
    url: https://manual.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - stale
      - recent
      - manual
`);
    const now = Date.UTC(2026, 6, 23, 12, 0);
    app.state.providerStatuses = {
      stale: { name: 'stale', updatedAt: new Date(now - (3 * 3600 + 30 * 60) * 1000).toISOString() },
      recent: { name: 'recent', updatedAt: new Date(now - (3600 + 14 * 60) * 1000).toISOString() },
      manual: { name: 'manual', updatedAt: new Date(now - 7 * 86400 * 1000).toISOString() },
    };

    const stale = app.getStaleProviderInfo(providers[0], now);
    assert.equal(stale.intervalCount, 3);
    assert.equal(stale.updatedAt, app.state.providerStatuses.stale.updatedAt);
    assert.equal(app.getStaleProviderInfo(providers[1], now), null);
    assert.equal(app.getStaleProviderInfo(providers[2], now), null);
    const attention = app.getProviderAttentionItem(providers[0], now);
    assert.equal(attention.severity, 'warning');
    assert.match(attention.title, /stale/);
    assert.match(attention.text, /3 интервала/);
  });

  test(`${source.name}: reports expiring, traffic-limited and empty active providers`, () => {
    const app = loadApp(source);
    const providers = hydrate(app, `
proxy-providers:
  limited:
    type: http
    url: https://limited.example/sub
    interval: 3600
  empty:
    type: http
    url: https://empty.example/sub
    interval: 3600
  unused:
    type: http
    url: https://unused.example/sub
    interval: 3600
proxy-groups:
  - name: Proxy
    type: select
    use:
      - limited
      - empty
`);
    const now = Date.UTC(2026, 6, 23, 12, 0);
    const gibibyte = 1024 ** 3;
    app.state.providerStatuses = {
      limited: {
        name: 'limited',
        proxyCount: 2,
        subscriptionInfo: {
          Upload: 20 * gibibyte,
          Download: 72 * gibibyte,
          Total: 100 * gibibyte,
          Expire: Math.floor((now + 2 * 86400 * 1000) / 1000),
        },
      },
      empty: { name: 'empty', proxyCount: 0, subscriptionInfo: {} },
      unused: { name: 'unused', proxyCount: 0, subscriptionInfo: {} },
    };

    const limitedWarnings = app.getProviderRuntimeWarnings(providers[0], now);
    assert.equal(limitedWarnings.length, 2);
    assert.equal(limitedWarnings[0].severity, 'warning');
    assert.match(limitedWarnings[0].title, /скоро закончится/);
    assert.match(limitedWarnings[0].text, /осталось 2 дня/);
    assert.match(limitedWarnings[1].title, /заканчивается трафик/);
    assert.match(limitedWarnings[1].text, /Использовано 92%/);
    const limitedAttention = app.getProviderAttentionItem(providers[0], now);
    assert.equal(limitedAttention.severity, 'warning');
    assert.match(limitedAttention.text, /осталось 2 дня/);
    assert.match(limitedAttention.text, /Использовано 92%/);
    assert.equal(app.getProviderDisplayState(providers[0], now).label, 'Внимание');

    const emptyWarnings = app.getProviderRuntimeWarnings(providers[1], now);
    assert.equal(emptyWarnings.length, 1);
    assert.equal(emptyWarnings[0].severity, 'danger');
    assert.match(emptyWarnings[0].title, /не содержит нод/);
    assert.match(emptyWarnings[0].text, /Proxy/);
    assert.equal(app.getProviderAttentionItem(providers[1], now).severity, 'danger');
    assert.equal(app.getProviderDisplayState(providers[1], now).label, 'Критично');
    assert.equal(app.getProviderRuntimeWarnings(providers[2], now).length, 0);
    assert.equal(app.getProviderDisplayState(providers[2], now).label, 'Нет нод');

    app.state.providerStatuses.limited.subscriptionInfo.Expire = Math.floor((now - 86400 * 1000) / 1000);
    app.state.providerStatuses.limited.subscriptionInfo.Download = 82 * gibibyte;
    const exhaustedWarnings = app.getProviderRuntimeWarnings(providers[0], now);
    assert.equal(exhaustedWarnings[0].severity, 'danger');
    assert.equal(exhaustedWarnings[1].severity, 'danger');
    assert.match(exhaustedWarnings[0].title, /закончилась/);
    assert.match(exhaustedWarnings[1].title, /исчерпан/);
    assert.equal(app.getProviderAttentionItem(providers[0], now).severity, 'danger');
    assert.equal(app.getProviderDisplayState(providers[0], now).label, 'Критично');
  });

  test(`${source.name}: restores only the successful unchanged config check`, () => {
    const app = loadApp(source);
    app.state.routerApiAvailable = true;
    app.persistSuccessfulConfigCheck('current yaml');

    app.setOutputText('current yaml');
    assert.equal(app.state.lastConfigCheckOk, true);
    assert.equal(app.state.lastConfigCheckText, 'current yaml');

    app.setOutputText('changed yaml');
    assert.equal(app.state.lastConfigCheckOk, false);
    assert.equal(app.state.lastConfigCheckText, '');

    app.state.outputText = 'applied yaml';
    app.state.lastConfigCheckText = 'applied yaml';
    app.state.lastConfigCheckOk = true;
    app.setOutputText('applied yaml');
    assert.equal(app.state.lastConfigCheckOk, true);
    assert.equal(app.state.lastConfigCheckText, 'applied yaml');
    assert.deepEqual({ ...app.getKernelCheckSummary() }, {
      value: 'YAML принят',
      note: 'Текущий YAML принят Mihomo',
      variant: 'is-ok',
    });
  });

  test(`${source.name}: reports broken route links`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
      - missing-provider
  - name: EmptyAuto
    type: url-test
rules:
  - DOMAIN-SUFFIX,example.com,MissingGroup
  - IP-CIDR,1.1.1.0/24,Proxy,no-resolve
  - MATCH,DIRECT
`);

    const diagnostics = app.collectDiagnostics(activeProviders);

    assert(diagnostics.includes('Rules: цель MissingGroup не найдена среди групп, обычных proxies или встроенных выходов.'));
    assert(diagnostics.includes('Группа Proxy: provider missing-provider из use не найден.'));
    assert(diagnostics.includes('Группа EmptyAuto: прокси-режим пустой.'));
    assert.equal(diagnostics.some((item) => item.includes('no-resolve')), false);
    assert.equal(diagnostics.some((item) => item.includes('Подписка good')), false);
    assert.equal(app.getDiagnosticSeverity('Rules: цель MissingGroup не найдена среди групп, обычных proxies или встроенных выходов.'), 'error');
    assert.equal(app.getDiagnosticSeverity('Группа Proxy: provider missing-provider из use не найден.'), 'error');
    assert.equal(app.getDiagnosticSeverity('Группа EmptyAuto: прокси-режим пустой.'), 'warning');
  });

  test(`${source.name}: reports group cycles and self references as blocking errors`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-groups:
  - name: Entry
    type: select
    proxies: [A]
  - name: A
    type: select
    proxies: [B]
  - name: B
    type: select
    proxies: [A]
  - name: Self
    type: select
    proxies: [Self, Self]
rules:
  - MATCH,Entry
`);

    const diagnostics = app.collectDiagnostics(activeProviders);
    const cycle = 'Группа A: цикл групп A → B → A.';
    const self = 'Группа Self: ссылается на себя в proxies.';
    assert(diagnostics.includes(cycle));
    assert.equal(diagnostics.filter((text) => text === self).length, 1);
    assert.equal(app.getDiagnosticSeverity(cycle), 'error');
    assert.equal(app.getDiagnosticSeverity(self), 'error');
    assert.equal(app.getDiagnosticAction(cycle), null);
    assert.equal(app.getDiagnosticAction(self), null);
  });

  test(`${source.name}: checks disconnected cycles without treating shared children as cycles`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-groups:
  - name: Entry
    type: select
    proxies: [Left, Right]
  - name: Left
    type: select
    proxies: [Leaf]
  - name: Right
    type: select
    proxies: [Leaf]
  - name: Leaf
    type: select
    proxies: [DIRECT]
  - name: X
    type: select
    proxies: [Y]
  - name: Y
    type: select
    proxies: [Z]
  - name: Z
    type: select
    proxies: [X]
rules:
  - MATCH,Entry
`);

    assert.deepEqual([...app.collectDiagnostics(activeProviders)], ['Группа X: цикл групп X → Y → Z → X.']);
    app.state.groups.splice(4);
    assert.equal(app.collectDiagnostics(activeProviders).length, 0);
  });

  test(`${source.name}: reports exact group and direct proxy name collisions`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxies:
  - {name: Shared, type: direct}
proxy-groups:
  - name: Shared
    type: select
    proxies: [DIRECT]
rules:
  - MATCH,Shared
`);

    const message = 'Группа Shared: имя совпадает с узлом из proxies.';
    assert(app.collectDiagnostics(activeProviders).includes(message));
    assert.equal(app.getDiagnosticSeverity(message), 'error');
    app.state.groups[0].name = 'SHARED';
    assert.equal(app.collectDiagnostics(activeProviders).length, 0);
  });

  test(`${source.name}: finds direct proxy names after type without reading nested names`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxies:
  - type: direct
    name: Shared
    metadata:
      name: Nested
proxy-groups:
  - name: Shared
    type: select
    proxies: [DIRECT]
  - name: Nested
    type: select
    proxies: [DIRECT]
rules:
  - MATCH,Shared
`);

    assert.deepEqual([...app.collectDiagnostics(activeProviders)], ['Группа Shared: имя совпадает с узлом из proxies.']);
  });

  test(`${source.name}: decodes direct proxy name anchors while preserving quoted ampersands`, () => {
    const app = loadApp(source);
    for (const proxy of [
      '  - name: &node Shared\n    type: direct',
      '  - type: direct\n    name: &node Shared',
      '  - {name: &node Shared, type: direct}',
    ]) {
      const activeProviders = hydrate(app, `
proxies:
${proxy}
proxy-groups:
  - name: Shared
    type: select
    proxies: [DIRECT]
rules:
  - MATCH,Shared
`);
      assert.deepEqual([...app.collectDiagnostics(activeProviders)], ['Группа Shared: имя совпадает с узлом из proxies.']);
    }

    const activeProviders = hydrate(app, `
proxies:
  - name: "&node Shared"
    type: direct
proxy-groups:
  - name: Shared
    type: select
    proxies: [DIRECT]
  - name: "&node Shared"
    type: select
    proxies: [DIRECT]
rules:
  - MATCH,Shared
`);
    assert.deepEqual([...app.collectDiagnostics(activeProviders)], ['Группа &node Shared: имя совпадает с узлом из proxies.']);
  });

  test(`${source.name}: rejects reserved outbound names for groups and direct proxies`, () => {
    const app = loadApp(source);
    const reservedNames = ['DIRECT', 'REJECT', 'REJECT-DROP', 'COMPATIBLE', 'PASS', 'PASS-RULE'];
    const activeProviders = hydrate(app, `
proxies:
${reservedNames.map((name) => `  - {name: ${name}, type: direct}`).join('\n')}
proxy-groups:
${reservedNames.map((name) => `  - name: ${name}\n    type: select\n    proxies: [Local]`).join('\n')}
  - name: Local
    type: select
    proxies: [REJECT]
rules:
  - MATCH,Local
`);

    const diagnostics = app.collectDiagnostics(activeProviders);
    reservedNames.forEach((name) => {
      const groupMessage = `Группа ${name}: имя зарезервировано для встроенного выхода.`;
      const proxyMessage = `proxies: узел ${name}: имя зарезервировано для встроенного выхода.`;
      assert(diagnostics.includes(groupMessage), name);
      assert(diagnostics.includes(proxyMessage), name);
      assert.equal(app.getDiagnosticSeverity(groupMessage), 'error');
      assert.equal(app.getDiagnosticSeverity(proxyMessage), 'error');
    });
  });

  test(`${source.name}: respects case-sensitive names and allows a custom GLOBAL group`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxies:
  - {name: direct, type: direct}
proxy-groups:
  - name: GLOBAL
    type: select
    proxies: [A, a, direct]
  - name: A
    type: select
    proxies: [a]
  - name: a
    type: select
    proxies: [DIRECT]
rules:
  - MATCH,GLOBAL
`);

    assert.equal(app.collectDiagnostics(activeProviders).length, 0);
    app.state.groups[2].name = 'A';
    assert(app.collectDiagnostics(activeProviders).includes('Группа A: имя дублируется.'));
  });

  test(`${source.name}: reports provider urls Mihomo cannot fetch directly`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  happ:
    type: http
    url: happ://crypt5/demo-token
  incy:
    type: http
    url: incy://import/https%3A%2F%2Fexample.com%2Fsub
  node:
    type: http
    url: vless://user@example.com:443?security=tls#demo
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - happ
      - incy
      - node
      - good
rules:
  - MATCH,Proxy
`);

    const diagnostics = app.collectDiagnostics(activeProviders);

    assert(diagnostics.includes('Подписка happ: happ://crypt* не является прямой подпиской Mihomo; расшифруйте ссылку кнопкой в редакторе.'));
    assert(diagnostics.includes('Подписка incy: incy://import не является прямой подпиской Mihomo; нужен helper или локальный adapter.'));
    assert(diagnostics.includes('Подписка node: vless:// — это ссылка узла, а не URL proxy-provider; нужен локальный adapter или добавление в proxies.'));
    assert.equal(diagnostics.some((item) => item.includes('Подписка good:')), false);
  });

  test(`${source.name}: removes missing provider from group use`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
      - missing-provider
rules:
  - MATCH,Proxy
`);

    const message = 'Группа Proxy: provider missing-provider из use не найден.';
    const action = app.getDiagnosticAction(message);

    assert.equal(action.label, 'Убрать из группы');
    assert.equal(app.applyDiagnosticFix(action), true);
    assert.deepEqual([...app.state.groups[0].use], ['good']);
    assert.doesNotMatch(app.state.outputText, /missing-provider/);
    assert.equal(app.collectDiagnostics(app.state.providers).includes(message), false);
  });

  test(`${source.name}: connects unlinked provider to explicit use groups`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  first:
    type: http
    url: https://first.example/sub
  second:
    type: http
    url: https://second.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - first
rules:
  - MATCH,Proxy
`);

    const message = 'Подписка second: не подключена ни к одной группе use.';
    const action = app.getDiagnosticAction(message);

    assert.equal(action.label, 'Подключить к группам');
    assert.equal(app.applyDiagnosticFix(action), true);
    assert.deepEqual([...app.state.groups[0].use], ['first', 'second']);
    assert.match(app.state.outputText, /- second/);
    assert.equal(app.collectDiagnostics(app.state.providers).includes(message), false);
  });

  test(`${source.name}: accepts linked providers, groups and direct proxies`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxies:
  - {name: Local, type: direct}
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
rules:
  - DOMAIN,local.example,Local
  - DOMAIN-SUFFIX,example.com,Proxy
  - MATCH,DIRECT
`);

    assert.equal(app.collectDiagnostics(activeProviders).length, 0);
  });

  test(`${source.name}: edits rule target and updates diagnostics`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
rules:
  - DOMAIN-SUFFIX,example.com,Missing
  - MATCH,DIRECT
`);

    assert(app.collectDiagnostics(app.state.providers).includes('Rules: цель Missing не найдена среди групп, обычных proxies или встроенных выходов.'));

    app.updateRule(app.state.rules[0], 'target', 'Proxy');

    assert.match(app.state.outputText, /DOMAIN-SUFFIX,example\.com,Proxy/);
    assert.equal(app.collectDiagnostics(app.state.providers).some((item) => item.includes('Missing')), false);
  });

  test(`${source.name}: adds rules section when config has no rules`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
`);

    app.addRule();
    app.updateRule(app.state.rules[0], 'value', 'example.com');

    assert.match(app.state.outputText, /rules:\n\s+- DOMAIN-SUFFIX,example\.com,Proxy/);
    assert(flattenChanges(app.collectChanges(app.state.providers)).includes('Будет добавлен раздел rules.'));
  });

  test(`${source.name}: moves and removes rules`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  good:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - good
rules:
  - DOMAIN-SUFFIX,first.example,Proxy
  - DOMAIN-SUFFIX,second.example,Proxy
  - MATCH,DIRECT
`);

    app.moveRule(app.state.rules[1], -1);
    assert.match(app.state.outputText, /rules:\n\s+- DOMAIN-SUFFIX,second\.example,Proxy\n\s+- DOMAIN-SUFFIX,first\.example,Proxy/);

    app.removeRule(app.state.rules.find((rule) => rule.value === 'first.example'));
    assert.doesNotMatch(app.state.outputText, /first\.example/);
  });

  test(`${source.name}: summarizes rule order and selected rule status`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
rules:
  - IP-CIDR,192.168.0.0/16,DIRECT
  - MATCH,Proxy
`);

    assert.equal(app.getRulesOrderState(app.state.rules).status, 'ok');
    assert.equal(app.getRuleStatus(app.state.rules[1], 1, app.state.rules).status, 'ok');
    assert.match(app.describeRuleRouting(app.state.rules[1]), /не совпал с правилами выше/);

    app.moveRule(app.state.rules[1], -1);

    assert.equal(app.getRulesOrderState(app.state.rules).status, 'warning');
    assert.equal(app.getRuleStatus(app.state.rules[0], 0, app.state.rules).status, 'warning');
  });

  test(`${source.name}: reports duplicated provider urls`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  first:
    type: http
    url: https://same.example/sub
  second:
    type: http
    url: https://same.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - first
      - second
rules:
  - MATCH,DIRECT
`);

    const diagnostics = app.collectDiagnostics(activeProviders);
    const message = 'Подписка second: ссылка совпадает с first.';

    assert(diagnostics.includes(message));
    assert.equal(app.getDiagnosticSeverity(message), 'warning');
  });

  test(`${source.name}: reports duplicated url on new provider`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  blanc:
    type: http
    url: https://same.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - blanc
rules:
  - MATCH,DIRECT
`);

    const added = {
      name: 'withblancvpn',
      originalName: 'withblancvpn',
      url: 'https://same.example/sub',
      deleted: false,
      isNew: true,
    };
    app.state.providers.unshift(added);
    app.state.groups[0].use.unshift(added.name);

    const diagnostics = app.collectDiagnostics(app.state.providers.filter((provider) => !provider.deleted));

    assert(diagnostics.includes('Подписка withblancvpn: ссылка совпадает с blanc.'));
    assert.equal(diagnostics.includes('Подписка blanc: ссылка совпадает с withblancvpn.'), false);
  });

  test(`${source.name}: reports semantic changes`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://old.example/sub
    interval: 86400
    health-check:
      enable: true
      url: https://www.gstatic.com/generate_204
      interval: 300
  removed:
    type: http
    url: https://removed.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
      - removed
rules:
  - MATCH,DIRECT
`);

    const existing = app.state.providers.find((provider) => provider.name === 'existing');
    const removed = app.state.providers.find((provider) => provider.name === 'removed');
    const proxy = app.state.groups.find((group) => group.name === 'Proxy');

    existing.url = 'https://new.example/sub';
    removed.deleted = true;
    app.state.providers.push({ name: 'added', originalName: 'added', deleted: false });
    proxy.use = ['added'];

    const activeProviders = app.state.providers.filter((provider) => !provider.deleted);
    const changes = flattenChanges(app.collectChanges(activeProviders));

    assert(changes.includes('У подписки existing изменится: ссылка подписки.'));
    assert(changes.includes('Удалена подписка removed.'));
    assert(changes.includes('Добавлена подписка added. Подключена к группам Proxy.'));
    assert.equal(changes.includes('Proxy: подключена added.'), false);
    assert(changes.includes('В группе Proxy отключена подписка existing.'));
    assert(changes.includes('В группе Proxy отключена подписка removed.'));
  });

  test(`${source.name}: updates the topbar change count after an inline edit`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://old.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.state.providers[0].url = 'https://new.example/sub';
    app.generateOutput();
    app.renderOutputOnly();

    assert.equal(app.els.changesJumpButton.textContent, 'Изменения (1)');
  });

  test(`${source.name}: form output preserves unchanged YAML anchors, tags and comments`, () => {
    const app = loadApp(source);
    const yaml = [
      'proxy-providers: &subscriptions # subscription map',
      '  "provider: one": !!map &subscription # provider header',
      '    type: !!str "http" # provider type',
      '    url: https://example.com/sub',
      'proxy-groups:',
      '  - name: &route !!str "Proxy" # routing group',
      '    type: &kind !!str "select" # group type',
      '    proxies: [DIRECT] # original inline list',
      '    use: # providers in order',
      '      - "provider: one" # preferred provider',
      'x-subscription: *subscription',
      'x-route: *route',
      'x-kind: *kind',
      'rules:',
      '  - MATCH,Proxy',
      '',
    ].join('\n');
    hydrate(app, yaml);

    assert.equal(app.state.groups[0].name, 'Proxy');
    assert.equal(app.state.groups[0].type, 'select');
    app.generateOutput();

    assert.equal(app.state.outputText, yaml);
  });

  test(`${source.name}: form edits preserve scalar anchors and header comments`, () => {
    const app = loadApp(source);
    hydrate(app, [
      'proxy-providers: &subscriptions # subscription map',
      '  "provider: one" : !!map &subscription # provider header',
      '    type : !!str &providerType "http"  # provider type',
      '    url: &subscriptionUrl "https://example.com/sub" # URL',
      'proxy-groups:',
      '  - name : &route !!str "Proxy"  # routing group',
      '    type : &kind !!str "select"  # group type',
      '    proxies: [DIRECT] # original inline list',
      '    use: ["provider: one"]',
      'x-subscription: *subscription',
      'x-route: *route',
      'x-kind: *kind',
      'rules:',
      '  - MATCH,Proxy',
      '',
    ].join('\n'));
    const provider = app.state.providers[0];
    const group = app.state.groups[0];
    provider.name = 'renamed-provider';
    provider.type = 'file';
    provider.url = 'https://example.com/new';
    group.use = ['renamed-provider'];
    group.name = 'Renamed';
    group.type = 'fallback';
    app.generateOutput();

    const output = app.state.outputText;
    assert.match(output, /^proxy-providers: &subscriptions # subscription map/m);
    assert.match(output, /^  renamed-provider : !!map &subscription # provider header/m);
    assert.match(output, /^    type : !!str &providerType file  # provider type/m);
    assert.match(output, /^    url: &subscriptionUrl https:\/\/example.com\/new # URL/m);
    assert.match(output, /^  - name : &route !!str Renamed  # routing group/m);
    assert.match(output, /^    type : &kind !!str fallback  # group type/m);
    assert.match(output, /^    proxies: \[DIRECT\] # original inline list/m);
    assert.match(output, /^x-subscription: \*subscription/m);
    assert.match(output, /^x-route: \*route/m);
    assert.match(output, /^x-kind: \*kind/m);
  });

  test(`${source.name}: unchanged groups do not acquire an implicit type`, () => {
    const app = loadApp(source);
    const yaml = 'proxy-groups:\n  - name: Proxy # header\n    proxies: [DIRECT] # routes\nrules:\n  - MATCH,Proxy\n';
    hydrate(app, yaml);
    app.generateOutput();
    assert.equal(app.state.outputText, yaml);
  });

  test(`${source.name}: group list edits preserve YAML anchors, tags and header comments`, () => {
    const app = loadApp(source);
    hydrate(app, [
      'proxy-providers:',
      '  existing:',
      '    type: http',
      '    url: https://example.com/sub',
      'proxy-groups:',
      '  - name: Proxy',
      '    type: select',
      '    proxies: &pool !!seq [DIRECT] # shared routes',
      '    use: !!seq &subscriptions # shared providers',
      '      - existing',
      'x-routes: *pool',
      'x-providers: *subscriptions',
      '',
    ].join('\n'));
    const group = app.state.groups[0];
    assert.deepEqual([...group.proxies], ['DIRECT']);
    assert.deepEqual([...group.use], ['existing']);

    app.toggleGroupProxy(group, 'REJECT', true);
    app.toggleGroupUse(group, 'existing', false);

    assert.match(app.state.outputText, /^    proxies: &pool !!seq  # shared routes\n      - DIRECT\n      - REJECT/m);
    assert.match(app.state.outputText, /^    use: !!seq &subscriptions \[\] # shared providers/m);
    assert.equal((app.state.outputText.match(/^    proxies:/gm) || []).length, 1);
    assert.equal((app.state.outputText.match(/^    use:/gm) || []).length, 1);
  });

  test(`${source.name}: group form refuses to replace an aliased YAML list`, () => {
    const app = loadApp(source);
    hydrate(app, [
      'x-routes: &pool [DIRECT]',
      'proxy-groups:',
      '  - name: Proxy',
      '    type: select',
      '    proxies: *pool # shared routes',
      '',
    ].join('\n'));
    const group = app.state.groups[0];
    app.generateOutput();
    assert.match(app.state.outputText, /proxies: \*pool # shared routes/);

    app.toggleGroupProxy(group, 'REJECT', true);

    assert.equal(app.state.outputText, '');
    assert.match(app.els.messageBox.textContent, /список proxies задан YAML-ссылкой.*вручную в YAML/);
  });

  test(`${source.name}: preserves optional http provider defaults until an explicit action`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://example.com/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,Proxy
`);

    assert.equal(app.countChanges(app.collectChanges(activeProviders)), 0);
    app.generateOutput();
    assert.doesNotMatch(app.state.outputText, /\n    interval:/);
    assert.doesNotMatch(app.state.outputText, /\n    health-check:/);
    assert.equal(app.countChanges(app.collectChanges(activeProviders)), 0);
  });

  test(`${source.name}: recognizes and preserves an unchanged selective Xray provider wrapper`, () => {
    const app = loadApp(source);
    const wrapper = 'http://127.0.0.1:9879/mihomo/xray/provider.yaml?provider=wrapped&url=https%3A%2F%2Fexample.com%2Fsub%3Ftoken%3Dabc&source=happ';
    const providers = hydrate(app, `
proxy-providers:
  wrapped:
    type: http
    url: ${wrapper}
proxy-groups:
  - name: Proxy
    type: select
    use:
      - wrapped
rules:
  - MATCH,Proxy
`);

    assert.equal(providers[0].sourceFormat, 'xray-json');
    assert.equal(providers[0].sourceKind, 'happ');
    assert.equal(providers[0].url, 'https://example.com/sub?token=abc');
    assert.equal(app.getProviderOutputUrl(providers[0]), wrapper);
    app.generateOutput();
    assert.match(app.state.outputText, new RegExp(wrapper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  });

  test(`${source.name}: wraps only providers explicitly switched to Xray JSON`, () => {
    const app = loadApp(source);
    const providers = hydrate(app, `
proxy-providers:
  direct:
    type: http
    url: https://direct.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - direct
rules:
  - MATCH,Proxy
`);
    app.state.xrayProviderAdapterUrl = 'http://127.0.0.1:9888/mihomo/xray/provider.yaml';
    const converted = app.addProvider({
      name: 'converted',
      url: 'https://xray.example/config?token=secret',
      sourceFormat: 'xray-json',
      sourceKind: 'happ',
      groupNames: ['Proxy'],
    });

    app.generateOutput();
    assert.match(app.state.outputText, /direct:\s*[\s\S]*?url: https:\/\/direct\.example\/sub/);
    assert.match(app.getProviderOutputUrl(converted), /^http:\/\/127\.0\.0\.1:9888\/mihomo\/xray\/provider\.yaml\?/);
    assert.match(app.getProviderOutputUrl(converted), /provider=converted/);
    assert.match(app.getProviderOutputUrl(converted), /url=https%3A%2F%2Fxray\.example%2Fconfig%3Ftoken%3Dsecret/);
    assert.match(app.getProviderOutputUrl(converted), /source=happ/);
    assert.equal(providers[0].sourceFormat, 'direct');
  });

  test(`${source.name}: reports Xray adapter outcomes without exposing technical URLs`, () => {
    const app = loadApp(source);

    assert.equal(
      app.formatProviderAdapterStatus({ mode: 'xray-json', state: 'partial', convertedCount: 2, sourceCount: 3, skippedCount: 1 }),
      '2 из 3 · пропущено 1',
    );
    assert.equal(
      app.formatProviderAdapterStatus({ mode: 'xray-json', state: 'error' }, 4),
      'Используется предыдущая версия',
    );
  });

  test(`${source.name}: preserves explicit empty and false provider fields during other edits`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://example.com/sub
    filter:
    path:
    interval:
    header:
      User-Agent:
    health-check:
      enable: true
      url: https://old.example/check
      interval:
    override:
      udp: false
      tfo: false
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,Proxy
`);
    const existing = activeProviders[0];

    app.generateOutput();
    assert.match(app.state.outputText, /\n    filter:\s*\n/);
    assert.match(app.state.outputText, /\n    path:\s*\n/);
    assert.match(app.state.outputText, /\n    interval:\s*\n/);
    assert.match(app.state.outputText, /\n      User-Agent:\s*\n/);
    assert.match(app.state.outputText, /\n      udp: false\s*\n/);
    assert.match(app.state.outputText, /\n      tfo: false\s*\n/);

    existing.excludeFilter = 'slow';
    existing.hasExcludeFilter = true;
    app.generateOutput();
    assert.match(app.state.outputText, /\n    exclude-filter: slow\s*\n/);
    assert.match(app.state.outputText, /\n    filter:\s*\n/);
    assert.match(app.state.outputText, /\n    path:\s*\n/);
    assert.match(app.state.outputText, /\n    interval:\s*\n/);
    assert.match(app.state.outputText, /\n      User-Agent:\s*\n/);
    assert.match(app.state.outputText, /\n      udp: false\s*\n/);
    assert.match(app.state.outputText, /\n      tfo: false\s*\n/);

    existing.healthUrl = 'https://new.example/check';
    app.generateOutput();
    assert.match(app.state.outputText, /\n      url: https:\/\/new\.example\/check\s*\n/);
    assert.match(app.state.outputText, /\n      interval:\s*\n/);

    existing.udp = true;
    app.generateOutput();
    assert.match(app.state.outputText, /\n      udp: true\s*\n/);
    assert.match(app.state.outputText, /\n      tfo: false\s*\n/);
  });

  test(`${source.name}: restores original field presence when an edit is reverted`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://example.com/sub
    filter:
    override:
      udp: false
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,Proxy
`);
    const existing = activeProviders[0];

    app.updateProvider(existing, 'filter', 'RU');
    app.updateProvider(existing, 'filter', '');
    app.updateProvider(existing, 'udp', true);
    app.updateProvider(existing, 'udp', false);

    assert.equal(app.countChanges(app.collectChanges(activeProviders)), 0);
    assert.match(app.state.outputText, /\n    filter:\s*\n/);
    assert.match(app.state.outputText, /\n      udp: false\s*\n/);
  });

  test(`${source.name}: reports all editable provider field changes`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://old.example/sub
    filter: RU
    exclude-filter: test
    exclude-type: ss
    path: ./providers/old.yaml
    interval: 86400
    header:
      User-Agent: OldAgent
      x-hwid: OLDHWID
    health-check:
      enable: true
      url: https://old.example/check
      interval: 300
    override:
      udp: true
      tfo: true
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    const existing = app.state.providers.find((provider) => provider.name === 'existing');
    Object.assign(existing, {
      url: 'https://new.example/sub',
      filter: 'NL',
      excludeFilter: 'expired',
      excludeType: 'vless',
      userAgent: 'NewAgent',
      xHwid: 'NEWHWID',
      udp: false,
      tfo: false,
      path: './providers/new.yaml',
      interval: '43200',
      healthUrl: 'https://new.example/check',
      healthInterval: '600',
    });

    const changes = flattenChanges(app.collectChanges(app.state.providers));

    assert(changes.includes(
      'У подписки existing изменятся: ссылка подписки, фильтр серверов, исключения из фильтра, исключенные типы серверов, User-Agent, x-hwid, UDP, быстрое открытие TCP (TFO), путь сохранения, интервал обновления подписки, адрес проверки нод, период проверки нод.',
    ));
  });

  test(`${source.name}: serializes custom provider headers`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://old.example/sub
    header:
      User-Agent: [OldAgent]
      x-hwid: [OLDHWID]
      X-Device: [old]
      X-Trace: trace-old
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    const existing = app.state.providers.find((provider) => provider.name === 'existing');
    assert.equal(existing.customHeaders, 'X-Device: old\nX-Trace: trace-old');

    existing.customHeaders = 'X-Device: new\nAccept-Language: ru-RU';
    app.generateOutput();

    assert.match(app.state.outputText, /      User-Agent: \[OldAgent\]/);
    assert.match(app.state.outputText, /      x-hwid: \[OLDHWID\]/);
    assert.match(app.state.outputText, /      X-Device: \["new"\]/);
    assert.match(app.state.outputText, /      Accept-Language: \["ru-RU"\]/);
    assert.doesNotMatch(app.state.outputText, /X-Trace/);
  });

  test(`${source.name}: preserves siblings in inline provider blocks`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://old.example/sub
    header: {User-Agent: OldAgent, x-hwid: KEEP, X-Custom: custom}
    override: {udp: false, tfo: true}
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);
    const existing = activeProviders[0];
    assert.equal(existing.userAgent, 'OldAgent');
    assert.equal(existing.xHwid, 'KEEP');
    assert.equal(existing.customHeaders, 'X-Custom: custom');
    assert.equal(existing.tfo, true);

    existing.userAgent = 'NewAgent';
    existing.udp = true;
    app.generateOutput();

    assert.match(app.state.outputText, /header: \{x-hwid: KEEP, X-Custom: custom, User-Agent: \["NewAgent"\]\}/);
    assert.match(app.state.outputText, /override: \{tfo: true, udp: true\}/);
  });

  test(`${source.name}: does not report unchanged provider as added`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  original:
    type: http
    url: https://same.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - original
rules:
  - MATCH,DIRECT
`);

    const original = app.state.providers.find((provider) => provider.name === 'original');
    original.originalName = 'original-copy';

    const activeProviders = app.state.providers.filter((provider) => !provider.deleted);
    const changes = flattenChanges(app.collectChanges(activeProviders));

    assert.equal(changes.some((change) => change.includes('Добавлена подписка original')), false);
    assert.equal(changes.some((change) => change.includes('Удалена подписка original')), false);
  });

  test(`${source.name}: applies intervals to all active providers`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  first:
    type: http
    url: https://first.example/sub
    interval: 86400
    health-check:
      enable: true
      url: https://www.gstatic.com/generate_204
      interval: 300
  second:
    type: http
    url: https://second.example/sub
    interval: 86400
    health-check:
      enable: true
      url: https://www.gstatic.com/generate_204
      interval: 300
proxy-groups:
  - name: Proxy
    type: select
    use:
      - first
      - second
rules:
  - MATCH,DIRECT
`);

    app.els.bulkIntervalInput.value = '43200';
    app.els.bulkHealthIntervalInput.value = '600';
    app.applyBulkIntervals();

    app.state.providers.forEach((provider) => {
      assert.equal(provider.interval, '43200');
      assert.equal(provider.healthInterval, '600');
      assert.equal(provider.hasInterval, true);
      assert.equal(provider.hasHealthCheck, true);
    });
  });

  test(`${source.name}: keeps bulk interval drafts out of global changes before apply`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
    interval: 86400
    health-check:
      enable: true
      url: https://www.gstatic.com/generate_204
      interval: 300
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.state.intervalToolsOpen = true;
    app.els.bulkIntervalInput.value = '172800';
    app.els.bulkHealthIntervalInput.value = '60';

    const changes = flattenChanges(app.collectChanges(app.state.providers));

    assert.equal(changes.length, 0);
    assert.equal(app.state.providers[0].interval, '86400');
    assert.equal(app.state.providers[0].healthInterval, '300');
  });

  test(`${source.name}: reports added interval keys after bulk defaults`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.els.bulkIntervalInput.value = '86400';
    app.els.bulkHealthIntervalInput.value = '300';
    app.applyBulkIntervals();

    const changes = flattenChanges(app.collectChanges(app.state.providers));

    assert(changes.includes('У подписки existing изменятся: интервал обновления подписки, адрес проверки нод, период проверки нод.'));
  });

  test(`${source.name}: builds route scenarios for different config variants`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  blanc:
    type: http
    url: https://blanc.example/sub
  accessbyme:
    type: http
    url: https://access.example/sub
proxy-groups:
  - name: Media
    type: select
    proxies:
      - PROXY
      - DIRECT
  - name: PROXY
    type: fallback
    use:
      - blanc
      - accessbyme
  - name: Auto
    type: url-test
    include-all-providers: true
rules:
  - RULE-SET,youtube,Media
  - GEOIP,CN,DIRECT,no-resolve
  - IP-CIDR,10.0.0.0/8,DIRECT
  - DOMAIN-SUFFIX,blocked.example,REJECT-DROP
  - PROCESS-NAME,steam.exe,Auto
  - MATCH,COMPATIBLE
`);

    const scenarios = app.getRuleScenarios();
    const mediaScenario = scenarios.find((scenario) => scenario.target === 'Media');
    const autoScenario = scenarios.find((scenario) => scenario.target === 'Auto');
    const directScenario = scenarios.find((scenario) => scenario.target === 'DIRECT');
    const defaultScenario = scenarios.find((scenario) => scenario.isDefault);

    assert.equal(mediaScenario.matcher, 'Набор правил youtube');
    assert.equal(directScenario.ruleCount, 2);
    assert.equal(directScenario.examples.join('|'), 'География IP CN|IP-сеть 10.0.0.0/8');
    assert.equal(scenarios.some((scenario) => scenario.target === 'REJECT-DROP'), true);
    assert.equal(defaultScenario.label, 'Остальной трафик');
    assert.equal(defaultScenario.target, 'COMPATIBLE');

    const mediaNode = app.buildRouteNodeModel(mediaScenario.target, app.state.groups, app.state.providers);
    const proxyNode = mediaNode.children.find((node) => node.title === 'PROXY');
    const directNode = mediaNode.children.find((node) => node.title === 'DIRECT');
    const autoNode = app.buildRouteNodeModel(autoScenario.target, app.state.groups, app.state.providers);
    const rejectNode = app.buildRouteNodeModel('REJECT-DROP', app.state.groups, app.state.providers);

    assert.equal(mediaNode.kind, 'group');
    assert.equal(proxyNode.kind, 'mode');
    assert.equal(directNode.kind, 'direct');
    assert.equal(proxyNode.children.map((node) => node.title).join('|'), 'blanc|accessbyme');
    assert.equal(autoNode.children.map((node) => node.title).join('|'), 'blanc|accessbyme');
    assert.equal(rejectNode.kind, 'reject');
  });

  test(`${source.name}: inherits intervals when adding provider`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
    interval: 43200
    health-check:
      enable: true
      url: https://health.example/check
      interval: 600
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.addProvider();
    const added = app.state.providers.find((provider) => provider.isNew);

    assert.equal(added.interval, '43200');
    assert.equal(added.healthUrl, 'https://health.example/check');
    assert.equal(added.healthInterval, '600');
    assert.equal(added.userAgent, 'ClashMeta/1.19.24; mihomo/1.19.24');
    assert.match(added.xHwid, /^[A-F0-9]{12}$/);
  });

  test(`${source.name}: keeps provider creation transactional until commit`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    const providerCount = app.state.providers.length;
    const outputBefore = app.state.outputText;
    const proxy = app.state.groups.find((group) => group.name === 'Proxy');
    const useBefore = [...proxy.use];
    const draft = app.createProviderCreateDraft();

    assert.equal(app.state.providers.length, providerCount);
    assert.equal(app.state.outputText, outputBefore);
    assert.deepEqual([...proxy.use], useBefore);
    assert.equal(draft.groupNames.join('|'), 'Proxy');

    draft.url = 'https://new-provider.example/sub';
    draft.name = 'new-provider';
    draft.groupNames = [];
    const added = app.commitProviderCreateDraft(draft);

    assert.equal(added.name, 'new-provider');
    assert.equal(added.url, 'https://new-provider.example/sub');
    assert.equal(proxy.use.includes('new-provider'), false);
    assert.match(app.state.outputText, /  new-provider:/);
  });

  test(`${source.name}: validates provider creation source and name`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    assert.equal(app.getProviderCreateUrlError(''), 'Введите ссылку подписки.');
    assert.equal(app.getProviderCreateUrlError('ftp://example.com/sub'), 'Используйте http://, https://, happ:// или incy://.');
    assert.equal(app.getProviderCreateUrlError('https://example.com/sub'), '');
    assert.equal(app.getProviderCreateUrlError('happ://crypt-example'), '');
    assert.equal(app.getProviderCreateNameError('existing'), 'Подписка с таким названием уже существует.');
    assert.equal(app.getProviderCreateNameError('new-provider'), '');
  });

  test(`${source.name}: keeps provider editing transactional until save`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
  reserve:
    type: http
    url: https://reserve.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.generateOutput();
    const sourceProvider = app.state.providers.find((provider) => provider.name === 'existing');
    const group = app.state.groups.find((item) => item.name === 'Proxy');
    const outputBefore = app.state.outputText;
    const draft = app.createProviderEditDraft(sourceProvider);

    app.updateProvider(draft.provider, 'url', 'https://changed.example/sub');
    draft.provider.name = 'renamed';

    assert.equal(sourceProvider.name, 'existing');
    assert.equal(sourceProvider.url, 'https://existing.example/sub');
    assert.deepEqual([...group.use], ['existing']);
    assert.equal(app.state.outputText, outputBefore);
    assert.equal(app.getProviderEditNameError({ ...draft, provider: { ...draft.provider, name: 'reserve' } }), 'Подписка с таким названием уже существует.');

    const saved = app.commitProviderEditDraft(draft);

    assert.equal(saved.name, 'renamed');
    assert.equal(saved.url, 'https://changed.example/sub');
    assert.deepEqual([...group.use], ['renamed']);
    assert.match(app.state.outputText, /  renamed:/);
  });

  test(`${source.name}: reuses an empty pending provider instead of adding a duplicate`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.addProvider();
    app.addProvider();

    assert.equal(app.state.providers.filter((provider) => provider.isNew && !provider.deleted).length, 1);
  });

  test(`${source.name}: connects added provider to explicit use groups`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.addProvider();
    const added = app.state.providers.find((provider) => provider.isNew);
    const proxy = app.state.groups.find((group) => group.name === 'Proxy');

    assert(proxy.use.includes(added.name));
    assert.equal(app.collectDiagnostics(app.state.providers.filter((provider) => !provider.deleted)).some((item) => item.includes(added.name)), false);
  });

  test(`${source.name}: drafts provider rename without losing group use`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  old-name:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - old-name
rules:
  - MATCH,Proxy
`);

    const provider = app.state.providers.find((item) => item.name === 'old-name');
    const proxy = app.state.groups.find((group) => group.name === 'Proxy');
    app.state.selectedProviderName = provider.name;
    app.updateProviderNameDraft(provider, 'new-name', { querySelector: () => ({ textContent: '' }) });

    assert.equal(provider.name, 'new-name');
    assert.equal(app.state.selectedProviderName, 'new-name');
    assert.deepEqual([...proxy.use], ['new-name']);
    assert.match(app.state.outputText, /  new-name:/);
    assert.match(app.state.outputText, /      - new-name/);
  });

  test(`${source.name}: edits existing group proxies and use`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
    use:
      - existing
  - name: Other
    type: select
    proxies:
      - DIRECT
rules:
  - MATCH,Proxy
`);

    const proxy = app.state.groups.find((group) => group.name === 'Proxy');

    app.updateGroup(proxy, 'type', 'fallback');
    app.toggleGroupProxy(proxy, 'REJECT', true);
    app.toggleGroupProxy(proxy, 'Other', true);
    app.moveGroupProxy(proxy, 2, 1);
    app.toggleGroupUse(proxy, 'existing', false);

    assert.match(app.state.outputText, /  - name: Proxy\n    type: fallback\n    proxies:\n      - DIRECT\n      - Other\n      - REJECT\n    use: \[\]/);
  });

  test(`${source.name}: adds new group with proxies and use`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,Proxy
`);

    app.addGroup();
    const group = app.state.groups.find((item) => item.isNew);

    app.updateGroup(group, 'type', 'fallback');
    app.toggleGroupProxy(group, 'Proxy', true);
    app.toggleGroupUse(group, 'existing', true);

    assert.equal(group.name, 'Custom');
    assert.match(app.state.outputText, /  - name: Custom\n    type: fallback\n    proxies:\n      - DIRECT\n      - Proxy\n    use:\n      - existing/);
  });

  test(`${source.name}: reports group route usage`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - Nested
  - name: Nested
    type: fallback
    use:
      - existing
rules:
  - MATCH,Proxy
`);

    const proxy = app.state.groups.find((group) => group.name === 'Proxy');
    const nested = app.state.groups.find((group) => group.name === 'Nested');

    const proxyUsage = app.getGroupUsage(proxy);
    const nestedUsage = app.getGroupUsage(nested);

    assert.equal(proxyUsage.used, true);
    assert.equal(proxyUsage.ruleCount, 1);
    assert.deepEqual([...proxyUsage.parentGroups], []);
    assert.equal(nestedUsage.used, true);
    assert.equal(nestedUsage.ruleCount, 0);
    assert.deepEqual([...nestedUsage.parentGroups], ['Proxy']);

    app.addGroup();
    const custom = app.state.groups.find((group) => group.isNew);

    assert.equal(app.getGroupUsage(custom).used, false);
  });

  test(`${source.name}: removes an unused group and restores it through undo`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
  - name: Unused
    type: fallback
    proxies:
      - DIRECT
rules:
  - MATCH,Proxy
`);

    const unused = app.state.groups.find((group) => group.name === 'Unused');
    app.removeGroup(unused);

    assert.equal(app.state.groups.some((group) => group.name === 'Unused'), false);
    assert.doesNotMatch(app.state.outputText, /name: Unused/);
    assert(flattenChanges(app.collectChanges(app.state.providers)).includes('Удалена группа Unused.'));

    app.undoLastRemoval();

    assert.equal(app.state.groups[1].name, 'Unused');
    assert.match(app.state.outputText, /  - name: Unused/);
  });

  test(`${source.name}: blocks removal of a referenced group`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - Nested
  - name: Nested
    type: fallback
    proxies:
      - DIRECT
rules:
  - MATCH,Proxy
`);

    const proxy = app.state.groups.find((group) => group.name === 'Proxy');
    const nested = app.state.groups.find((group) => group.name === 'Nested');
    app.generateOutput();
    const outputBefore = app.state.outputText;

    app.removeGroup(proxy);
    app.removeGroup(nested);

    assert.deepEqual([...app.state.groups.map((group) => group.name)], ['Proxy', 'Nested']);
    assert.equal(app.state.outputText, outputBefore);
  });

  test(`${source.name}: orders live group selections by main proxy sequence`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: PROXY
    type: fallback
    proxies:
      - FASTEST
      - FALLBACK
  - name: FALLBACK
    type: fallback
    proxies:
      - node-a
  - name: FASTEST
    type: url-test
    proxies:
      - node-b
`);

    const groups = app.state.groups.map((group) => ({ name: group.name, type: group.type }));
    const orderedNames = [...app.orderNodeGroupSelectionGroups(groups)].map((group) => group.name);
    assert.deepEqual(orderedNames, [
      'PROXY',
      'FASTEST',
      'FALLBACK',
    ]);
  });

  test(`${source.name}: enables runtime selection only for live select groups`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: PROXY
    type: select
    proxies:
      - node-a
      - node-b
  - name: AUTO
    type: url-test
    proxies:
      - node-a
      - node-b
`);
    app.state.mihomoGroupSelections = [
      { name: 'PROXY', type: 'Selector', now: 'node-a', all: ['node-a', 'node-b'] },
      { name: 'AUTO', type: 'URLTest', now: 'node-b', all: ['node-a', 'node-b'] },
    ];

    const items = app.getNodeGroupSelectionItems([]);
    const proxy = items.find((item) => item.groupName === 'PROXY');
    const auto = items.find((item) => item.groupName === 'AUTO');

    assert.deepEqual([...proxy.options], ['node-a', 'node-b']);
    assert.equal(app.isSelectableNodeGroup(proxy), true);
    assert.equal(app.isSelectableNodeGroup(auto), false);
  });

  test(`${source.name}: writes node-derived provider rules into yaml`, () => {
    const app = loadApp(source);
    const [provider] = hydrate(app, `
proxy-providers:
  AlphaNet:
    type: http
    url: https://alpha.example/sub
proxy-groups:
  - name: PROXY
    type: select
    use:
      - AlphaNet
rules:
  - MATCH,PROXY
`);

    app.applyNodeProviderRule(provider, 'filter', 'EU');
    app.applyNodeProviderRule(provider, 'excludeFilter', 'NL');
    app.applyNodeProviderRule(provider, 'excludeType', 'vless');

    assert.equal(provider.hasFilter, true);
    assert.equal(provider.hasExcludeFilter, true);
    assert.equal(provider.hasExcludeType, true);
    assert.match(app.state.outputText, /\n    filter: EU\s*\n/);
    assert.match(app.state.outputText, /\n    exclude-filter: NL\s*\n/);
    assert.match(app.state.outputText, /\n    exclude-type: vless\s*\n/);
  });

  test(`${source.name}: node filters only patch the selected subscription in the current YAML`, () => {
    const app = loadApp(source);
    const yaml = [
      'lgbm-auto-update: false', 'lgbm-update-interval: 24', 'proxy-providers:',
      '  other:', '    filter: EU', '  accessbyme:', '    type: http', '    filter: US # keep',
      'proxy-groups:', '  - name: TEST', '    type: select', '    use: [accessbyme]', '',
    ].join('\r\n');
    const [, provider] = hydrate(app, yaml);
    const draft = yaml.replace('filter: EU', 'filter: NL');
    app.state.outputText = draft;
    app.applyNodeProviderRule(provider, 'excludeFilter', 'Германия');
    const expected = draft.replace('    type: http', '    exclude-filter: "Германия"\r\n    type: http');
    assert.equal(app.state.outputText, expected);
    app.applyNodeProviderRule(provider, 'filter', 'UK');
    assert.equal(app.state.outputText, expected.replace('US #', '"US`UK" #'));
    app.state.outputText = '';
    assert.equal(app.applyNodeProviderRule(provider, 'filter', 'DE'), null);
    assert.equal(provider.filter, 'US`UK');
    assert.ok(!app.collectChanges(app.state.providers).some(section => section.title === 'Модель LightGBM'));
  });

  test(`${source.name}: preserves node name expressions when appending provider rules`, () => {
    const app = loadApp(source);
    const cases = [
      ['A\\|B', 'B', 'A\\|B`B'],
      ['US | NL', 'DE', 'US | NL`DE'],
      ['^US$|', 'DE', '^US$|`DE'],
      ['US', 'us', 'US`us'],
      ['US`us', 'US', 'US`us'],
      ['(US|NL)\\|([A-Z]+)\\1', 'DE', '(US|NL)\\|([A-Z]+)\\1`DE'],
      ['US`NL', 'NL`DE`DE', 'US`NL`DE'],
      ['  US | NL  ', 'DE', '  US | NL  `DE'],
      ['', '`', '`'],
    ];

    for (const key of ['filter', 'excludeFilter']) {
      for (const [current, addition, expected] of cases) {
        const [provider] = hydrate(app, 'proxy-providers:\n  AlphaNet:\n    type: http\n    url: https://alpha.example/sub\nproxy-groups:\n  - name: PROXY\n    type: select\n    use: [AlphaNet]\nrules:\n  - MATCH,PROXY\n');
        provider[key] = current;
        assert.equal(app.applyNodeProviderRule(provider, key, addition), expected, `${key}: ${current} + ${addition}`);
        assert.equal(provider[key], expected);
        const [reloaded] = hydrate(app, app.state.outputText);
        assert.equal(reloaded[key], expected, `${key}: yaml round-trip`);
      }
    }
  });

  test(`${source.name}: keeps pipe-separated protocol exclusions`, () => {
    const app = loadApp(source);
    const [provider] = hydrate(app, 'proxy-providers:\n  AlphaNet:\n    type: http\n    url: https://alpha.example/sub\n    exclude-type: vless\nproxy-groups:\n  - name: PROXY\n    type: select\n    use: [AlphaNet]\nrules:\n  - MATCH,PROXY\n');

    assert.equal(app.applyNodeProviderRule(provider, 'excludeType', 'trojan'), 'vless|trojan');
    assert.equal(app.applyNodeProviderRule(provider, 'excludeType', 'VLESS'), 'vless|trojan');
    const [reloaded] = hydrate(app, app.state.outputText);
    assert.equal(reloaded.excludeType, 'vless|trojan');
  });

  test(`${source.name}: previews Mihomo name rules with explicit case and provider scope`, () => {
    const app = loadApp(source);
    app.state.mihomoNodes = [
      { name: 'NL Amsterdam', provider: 'AlphaNet' },
      { name: 'nl amsterdam', provider: 'AlphaNet' },
      { name: 'DE Berlin', provider: 'AlphaNet' },
      { name: 'NL Rotterdam', provider: 'BetaMesh' },
    ];
    const cases = [
      ['nl', ['nl amsterdam']],
      ['(?i)NL', ['NL Amsterdam', 'nl amsterdam']],
      ['(?i)(?-i)NL', ['NL Amsterdam']],
      ['(?im-s)nl', ['NL Amsterdam', 'nl amsterdam']],
      ['NL`DE', ['NL Amsterdam', 'DE Berlin']],
      ['(?i)nl`DE', ['NL Amsterdam', 'nl amsterdam', 'DE Berlin']],
    ];

    for (const [pattern, expected] of cases) {
      const impact = app.getNodeNameRuleImpact('AlphaNet', pattern);
      assert.equal(impact.valid, true, pattern);
      assert.equal(impact.total, 3, pattern);
      assert.deepEqual([...impact.matches].map((node) => node.name), expected, pattern);
    }

    const invalid = app.getNodeNameRuleImpact('AlphaNet', '[');
    assert.equal(invalid.valid, false);
    assert.equal(invalid.matches.length, 0);
    for (const pattern of ['(?i:NL)', '(?x)NL', '\\w+', '(NL)\\1', '[a-z-[aeiou]]', '[]]', '[^]]']) {
      const unknown = app.getNodeNameRuleImpact('AlphaNet', pattern);
      assert.equal(unknown.valid, null, pattern);
      assert.equal(unknown.total, 3, pattern);
      assert.equal(unknown.matches.length, 0, pattern);
    }
  });

  test(`${source.name}: reports node rule impact, status and filtered totals`, () => {
    const app = loadApp(source);
    app.state.mihomoNodes = [
      { name: 'NL Amsterdam 01', provider: 'AlphaNet', type: 'VLESS', alive: true },
      { name: 'NL Amsterdam 02', provider: 'AlphaNet', type: 'TROJAN', alive: true },
      { name: 'DE Berlin', provider: 'AlphaNet', type: 'VLESS', alive: false },
      { name: 'No status', provider: 'BetaMesh', type: 'HTTP' },
    ];

    const nameImpact = app.getNodeNameRuleImpact('AlphaNet', 'NL');
    const protocolImpact = app.getNodeProtocolImpact('AlphaNet', 'vless');
    const invalidImpact = app.getNodeNameRuleImpact('AlphaNet', '[');
    const nodes = [
      { provider: 'AlphaNet', protocol: 'VLESS' },
      { provider: 'AlphaNet', protocol: 'TROJAN' },
      { provider: 'BetaMesh', protocol: 'HTTP' },
    ];

    assert.equal(nameImpact.matches.length, 2);
    assert.equal(nameImpact.total, 3);
    assert.equal(protocolImpact.matches.length, 2);
    assert.equal(invalidImpact.valid, false);
    assert.deepEqual({ ...app.getNodeInventoryStatusCounts(app.state.mihomoNodes) }, {
      availableCount: 2,
      unavailableCount: 1,
      unknownCount: 1,
    });
    assert.equal(
      app.getNodeInventorySummaryText(nodes, [nodes[0]]),
      'Серверы: 1 из 3 · Подписки: 1 из 2 · Протоколы: 1 из 3',
    );
  });

  test(`${source.name}: renames existing group references`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
  - name: Service
    type: select
    proxies:
      - Proxy
rules:
  - DOMAIN-SUFFIX,example.com,Proxy
  - MATCH,Service
`);

    const proxy = app.state.groups.find((group) => group.name === 'Proxy');
    const service = app.state.groups.find((group) => group.name === 'Service');

    app.renameGroup(proxy, 'Primary');

    assert.equal(proxy.name, 'Primary');
    assert.deepEqual([...service.proxies], ['Primary']);
    assert.match(app.state.outputText, /  - name: Primary\n    type: select\n    proxies:\n      - DIRECT/);
    assert.match(app.state.outputText, /  - name: Service\n    type: select\n    proxies:\n      - Primary/);
    assert.match(app.state.outputText, /  - DOMAIN-SUFFIX,example.com,Primary/);
    assert.match(app.state.outputText, /  - MATCH,Service/);
    assert(flattenChanges(app.collectChanges(app.state.providers)).includes('Группа Proxy: переименована в Primary.'));
    assert.equal(app.getGroupUsage(proxy).used, true);
  });

  test(`${source.name}: group name swaps preserve rule and external reference targets`, () => {
    const app = loadApp(source);
    hydrate(app, `proxy-groups:
  - name: A
    type: select
    proxies: [DIRECT]
  - name: B
    type: select
    proxies: [DIRECT]
rules:
  - DOMAIN,a.example,A
  - MATCH,B
dns:
  nameserver: [https://dns.example/#A, https://dns.example/#B]
ntp:
  dialer-proxy: A
`);
    const first = app.state.groups.find((group) => group.name === 'A');
    const second = app.state.groups.find((group) => group.name === 'B');
    app.renameGroup(first, 'Temporary');
    app.renameGroup(second, 'A');
    app.renameGroup(first, 'B');
    assert.match(app.state.outputText, /DOMAIN,a.example,B/);
    assert.match(app.state.outputText, /MATCH,A/);
    assert.match(app.state.outputText, /nameserver: \[https:\/\/dns.example\/#B, https:\/\/dns.example\/#A\]/);
    assert.match(app.state.outputText, /dialer-proxy: B/);
    app.generateOutput();
    assert.match(app.state.outputText, /DOMAIN,a.example,B/);
    assert.match(app.state.outputText, /MATCH,A/);
  });

  test(`${source.name}: adds missing recommended connection settings only`, () => {
    const app = loadApp(source);
    hydrate(app, `
global-client-fingerprint: firefox
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.addRecommendedConnectionSettings();

    assert.equal(app.state.connectionSettings['global-client-fingerprint'].value, 'firefox');
    assert.equal(app.state.connectionSettings['unified-delay'].value, 'true');
    assert.equal(app.state.connectionSettings['tcp-concurrent'].value, 'true');
    assert.match(app.state.outputText, /global-client-fingerprint: firefox/);
    assert.match(app.state.outputText, /unified-delay: true/);
    assert.match(app.state.outputText, /tcp-concurrent: true/);

    const changes = flattenChanges(app.collectChanges(app.state.providers));
    assert.equal(changes.some((item) => item.includes('global-client-fingerprint')), false);
    assert(changes.includes('Добавлена настройка «Честная проверка задержки»: включено.'));
    assert(changes.includes('Добавлена настройка «Быстрое TCP-подключение»: включено.'));
  });

  test(`${source.name}: hides complete connection recommendations`, () => {
    const app = loadApp(source);
    hydrate(app, `
global-client-fingerprint: chrome
unified-delay: true
tcp-concurrent: true
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.renderConnectionSettings();

    assert.equal(app.els.connectionSettingsPanel.classList.contains('hidden'), true);
  });

  test(`${source.name}: shows only missing connection recommendations`, () => {
    const app = loadApp(source);
    hydrate(app, `
global-client-fingerprint: chrome
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.renderConnectionSettings();

    const [, body] = app.els.connectionSettingsPanel.children;
    const [grid] = body.children;
    assert.equal(app.els.connectionSettingsPanel.classList.contains('hidden'), false);
    assert.equal(grid.children.length, 2);
  });

  test(`${source.name}: shows changes jump only with a count`, () => {
    const app = loadApp(source);

    app.renderChangesJumpButton([]);
    assert.equal(app.els.changesJumpButton.hidden, true);

    const changes = [{ title: 'Подписки', items: ['one', 'two'] }];
    app.renderChangesJumpButton(changes);

    assert.equal(app.els.changesJumpButton.hidden, false);
    assert.equal(app.els.changesJumpButton.disabled, false);
    assert.equal(app.els.changesJumpButton.textContent, `Изменения (${app.countChanges(changes)})`);
  });

  test(`${source.name}: adds one connection setting`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  existing:
    type: http
    url: https://existing.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - existing
rules:
  - MATCH,DIRECT
`);

    app.addConnectionSetting('tcp-concurrent');

    assert.equal(app.state.connectionSettings['tcp-concurrent'].value, 'true');
    assert.notEqual(app.state.connectionSettings['global-client-fingerprint']?.exists, true);
    assert.notEqual(app.state.connectionSettings['unified-delay']?.exists, true);
    assert.match(app.state.outputText, /tcp-concurrent: true/);
    assert.doesNotMatch(app.state.outputText, /global-client-fingerprint:/);
    assert.doesNotMatch(app.state.outputText, /unified-delay:/);
  });

  test(`${source.name}: applies edited configuration text`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  original:
    type: http
    url: https://original.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - original
rules:
  - MATCH,DIRECT
`);

    app.state.outputText = app.state.originalText;
    app.beginConfigurationEdit();
    app.els.outputPreview.value = `
proxy-providers:
  next:
    type: http
    url: https://next.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - next
rules:
  - MATCH,DIRECT
`;

    assert.equal(app.applyConfigurationEdit(), true);
    assert.equal(app.state.providers[0].name, 'next');
    assert.equal(app.state.providers[0].url, 'https://next.example/sub');
    assert.equal(app.state.isEditingConfiguration, false);
  });

  test(`${source.name}: keeps the current YAML viewport when editing starts`, () => {
    const app = loadApp(source);
    app.state.outputText = Array.from({ length: 40 }, (_, index) => `line-${index}`).join('\n');
    app.els.outputCodeView.scrollTop = 240;
    app.els.outputCodeView.scrollLeft = 18;
    app.els.configurationPreview.open = false;
    let selectionOffset = -1;
    app.els.outputPreview.setSelectionRange = (start) => {
      selectionOffset = start;
    };

    app.beginConfigurationEdit();

    assert.equal(app.els.configurationPreview.open, true);
    assert.equal(app.els.outputPreview.scrollTop, 240);
    assert.equal(app.els.outputPreview.scrollLeft, 18);
    assert.equal(app.els.outputCodeView.scrollTop, 240);
    assert.equal(app.els.outputCodeView.scrollLeft, 18);
    assert.ok(selectionOffset > 0);
  });

  test(`${source.name}: keeps edited router yaml pending until it is saved`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
rules:
  - MATCH,DIRECT
`);
    const savedText = app.state.originalText;
    app.state.routerMode = true;
    app.state.routerSavedText = savedText;
    app.beginConfigurationEdit();
    app.els.outputPreview.value = savedText.replace('MATCH,DIRECT', 'MATCH,Proxy');

    assert.equal(app.applyConfigurationEdit(), true);
    assert.equal(app.state.routerSavedText, savedText);
    assert.equal(app.els.reviewChangeStatus.textContent, 'YAML изменён вручную');
    assert.deepEqual({ ...app.getRouterSaveState() }, {
      disabled: false,
      label: 'Проверить и сохранить',
      tone: 'primary',
    });
  });

  test(`${source.name}: applies pasted configuration without loading a file`, () => {
    const app = loadApp(source);

    app.beginConfigurationEdit();
    app.els.outputPreview.value = `
proxy-providers:
  pasted:
    type: http
    url: https://pasted.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - pasted
rules:
  - MATCH,DIRECT
`;

    assert.equal(app.applyConfigurationEdit(), true);
    assert.equal(app.state.fileName, 'Вставленная конфигурация');
    assert.equal(app.state.providers[0].name, 'pasted');
    assert.equal(app.state.groups[0].use[0], 'pasted');
  });

  test(`${source.name}: keeps current model when edited configuration cannot be applied`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  original:
    type: http
    url: https://original.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - original
rules:
  - MATCH,DIRECT
`);

    app.state.outputText = app.state.originalText;
    app.beginConfigurationEdit();
    app.els.outputPreview.value = `
proxy-providers:
  broken:
    type: http
    url: https://broken.example/sub
`;

    assert.equal(app.applyConfigurationEdit(), false);
    assert.equal(app.state.providers[0].name, 'original');
    assert.equal(app.state.isEditingConfiguration, true);
    assert.match(app.els.messageBox.textContent, /proxy-groups/);
  });

  test(`${source.name}: prioritizes a recoverable structural error`, () => {
    const app = loadApp(source);
    const activeProviders = hydrate(app, `
proxy-providers:
  broken:
    type: http
    url: https://broken.example/sub
`);

    const diagnostics = app.collectDiagnostics(activeProviders);
    assert.deepEqual([...diagnostics], ['Файл: отсутствует обязательный раздел proxy-groups.']);
    assert.equal(app.getDiagnosticSeverity(diagnostics[0]), 'error');
    assert.deepEqual({ ...app.getDiagnosticAction(diagnostics[0]) }, {
      type: 'open-config-file',
      label: 'Открыть другой файл',
    });
    assert.equal(app.getMissingConnectionSettings().length, 0);
    const providerCount = app.state.providers.length;
    app.addProvider();
    assert.equal(app.state.providers.length, providerCount);
  });

  test(`${source.name}: exports configuration with yaml filename`, () => {
    const app = loadApp(source);

    assert.equal(app.getExportFileName('/opt/etc/mihomo/config.yaml'), 'config.yaml');
    assert.equal(app.getExportFileName('profile.yml'), 'profile.yml');
    assert.equal(app.getExportFileName('router config'), 'router config.yaml');
    assert.equal(app.getExportFileName(''), 'mihomo-config.yaml');
  });

  test(`${source.name}: formats header and save states`, () => {
    const app = loadApp(source);

    assert.equal(app.getDisplayFileName('C:\\Users\\test\\config.yaml'), 'config.yaml');
    assert.equal(app.getDisplayFileName('/opt/etc/mihomo/config.yaml'), 'config.yaml');
    assert.equal(app.shouldShowRecommendations(2, 'overview'), false);
    assert.equal(app.shouldShowRecommendations(2, 'providers'), true);

    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: true, label: 'Нет конфигурации' });
    app.state.originalText = 'same';
    app.state.outputText = 'same';
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: true, label: 'Исправьте структуру' });
    app.state.hasGroupsSection = true;
    app.state.groups = [{ name: 'Proxy', type: 'select', proxies: ['DIRECT'], use: [], includeAll: false, includeAllProviders: false }];
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: false, label: 'Перейти к проверке' });
    app.state.isEditingConfiguration = true;
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: true, label: 'Завершите редактирование' });
    app.state.isEditingConfiguration = false;

    app.state.routerMode = true;
    app.state.routerSavedText = 'same';
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: true, label: 'Нет изменений' });
    app.state.outputText = 'changed';
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: false, label: 'Проверить и сохранить', tone: 'primary' });
    app.state.isEditingConfiguration = true;
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: true, label: 'Завершите редактирование' });
    app.state.isEditingConfiguration = false;
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: false, label: 'Проверить и сохранить', tone: 'primary' });

    app.state.routerApiAvailable = true;
    assert.deepEqual({ ...app.getReviewPrimaryActionState() }, { disabled: false, label: 'Проверить YAML в Mihomo' });
    app.state.lastConfigCheckText = app.state.outputText;
    app.state.lastConfigCheckOk = true;
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: false, label: 'Сохранить и применить', tone: 'primary' });
    assert.deepEqual({ ...app.getReviewPrimaryActionState() }, {
      disabled: false,
      label: 'Проверка пройдена · Проверить повторно',
      tone: 'success',
    });
    app.state.lastConfigCheckOk = false;
    assert.deepEqual({ ...app.getReviewPrimaryActionState() }, {
      disabled: false,
      label: 'Проверка не пройдена · Проверить повторно',
      tone: 'danger',
    });
    app.state.hasGroupsSection = false;
    assert.deepEqual({ ...app.getRouterSaveState() }, { disabled: false, label: 'Исправить ошибки', tone: 'danger' });
    app.renderConfigurationEditorControls();
    assert.equal(app.els.checkConfigButton.disabled, true);
  });

  test(`${source.name}: hides subscription URLs by default and preserves an explicit choice`, () => {
    const app = loadApp(source);

    assert.equal(app.state.hideProviderUrls, true);
    assert.equal(loadApp(source, { 'webmihomo.hideProviderUrls': 'false' }).state.hideProviderUrls, false);
    assert.equal(app.maskSensitiveUrl('https://example.test/sub?token=secret'), 'https://example.test/••••••');
    assert.equal(app.maskSensitiveUrl('https://example.test/sub#secret'), 'https://example.test/••••••');
    assert.equal(app.maskSensitiveUrl('https://example.test/s/private-token'), 'https://example.test/s/••••••');
    const yaml = `external-url: https://outside.example/path?keep=true
proxy-providers:
  secure:
    type: http
    url: "https://example.test/sub?token=secret#fragment"
    health-check:
      url: https://health.example/check?keep=true
  plain:
    type: http
    url: https://plain.example/sub/private-token
  block:
    type: http
    url: >-
      https://block.example/sub?token=block-secret
  escaped:
    type: http
    url: "https://escaped.example/sub\\u003Ftoken=escaped-secret"
  quoted:
    type: http
    "url": "https://quoted.example/sub?token=quoted-secret"
  indented-block:
    type: http
    url: >2-
      https://block-indent.example/sub?token=indent-secret
  flow: {type: http, url: "https://flow.example/sub?token=flow-secret"}
proxy-groups:
  - name: Proxy
    type: select
`;
    const maskedYaml = app.maskProviderUrlsInYaml(yaml);
    assert.match(maskedYaml, /url: "••••"/);
    assert.match(maskedYaml, /external-url: https:\/\/outside\.example\/path\?keep=true/);
    assert.match(maskedYaml, /url: https:\/\/health\.example\/check\?keep=true/);
    assert.doesNotMatch(maskedYaml, /private-token|block-secret|escaped-secret|quoted-secret|indent-secret|flow-secret/);
    assert.match(maskedYaml, /  flow: \{type: http, url: "••••"\}/);
    assert.match(maskedYaml, /    url: "••••"\n      ••••/);
    assert.equal(app.getOutputPreviewText(yaml), maskedYaml);
    app.setProviderUrlMasking(false);
    assert.equal(app.els.hideProviderUrlsSetting.checked, false);
    assert.equal(app.getOutputPreviewText(yaml), yaml);
    app.setProviderUrlMasking(true);
    assert.equal(app.els.hideProviderUrlsSetting.checked, true);
    assert.equal(app.getOutputPreviewText(yaml), maskedYaml);
    const topLevelFlow = 'proxy-providers: {secure: {type: http, url: "https://top.example/sub?token=top-secret"}}\nproxy-groups: []';
    const maskedTopLevelFlow = app.maskProviderUrlsInYaml(topLevelFlow);
    assert.doesNotMatch(maskedTopLevelFlow, /top-secret/);
    assert.match(maskedTopLevelFlow, /secure: \{type: http, url: "••••"\}/);
    const multilineFlow = `proxy-providers: {
  inline: {type: http, url: "https://multi.example/sub?token=multi-secret"},
  nested: {
    type: http,
    url: "https://nested.example/sub?token=nested-secret",
  },
}
proxy-groups: []`;
    const maskedMultilineFlow = app.maskProviderUrlsInYaml(multilineFlow);
    assert.doesNotMatch(maskedMultilineFlow, /multi-secret|nested-secret/);
    assert.match(maskedMultilineFlow, /inline: \{type: http, url: "••••"\},/);
    assert.match(maskedMultilineFlow, /url: "https:\/\/nested\.example\/••••••",/);
    assert.deepEqual([...app.splitRoutePattern('RU\\|EU|NL|DE|FR')], ['RU\\|EU', 'NL', 'DE', 'FR']);
    assert.equal(app.summarizeRoutePattern('RU\\|EU|NL|DE|FR'), 'RU\\|EU · NL · DE · еще 1');
    assert.equal(app.formatNodeInventoryError('HTTP 404'), 'Список нод недоступен в текущем сервисе MihUI.');
    assert.equal(app.formatNodeInventoryError('Failed to fetch'), 'Не удалось связаться с Mihomo.');
    assert.equal(app.formatServiceStatusLabel({ state: 'ok' }), 'Работает');
    assert.equal(app.formatServiceStatusLabel({ state: 'error' }), 'Ошибка');
    assert.equal(app.formatServiceStatusLabel({ state: 'unavailable' }), 'Не найден');
    assert.equal(app.formatServiceStatusLabel({ state: 'ok' }, true), 'Проверка...');
  });

  test(`${source.name}: opens only explicit http links from the YAML editor`, () => {
    const opened = [];
    const app = loadApp(source, {}, {
      open: (...args) => {
        const tab = { opener: 'source' };
        opened.push({ args, tab });
        return tab;
      },
    });
    const yaml = 'url: https://example.test/path\nmasked: https://hidden.test/••••••\nother: ftp://example.test/file';
    const urlOffset = yaml.indexOf('example.test') + 2;

    assert.equal(app.findYamlHttpUrlAtOffset(yaml, urlOffset), 'https://example.test/path');
    assert.equal(app.findYamlHttpUrlAtOffset(yaml, yaml.indexOf('hidden.test') + 2), '');
    assert.equal(app.findYamlHttpUrlAtOffset(yaml, yaml.indexOf('ftp://') + 2), '');

    app.state.isEditingConfiguration = true;
    app.els.outputPreview.value = yaml;
    app.els.outputPreview.selectionStart = urlOffset;
    let prevented = false;
    app.handleConfigurationUrlClick({
      ctrlKey: true,
      metaKey: false,
      preventDefault() {
        prevented = true;
      },
    });

    assert.equal(prevented, true);
    assert.deepEqual(opened[0].args, ['https://example.test/path', '_blank', 'noopener,noreferrer']);
    assert.equal(opened[0].tab.opener, null);

    app.handleConfigurationUrlClick({ ctrlKey: false, metaKey: false, preventDefault() {} });
    assert.equal(opened.length, 1);
  });

  test(`${source.name}: assigns the selected palette to YAML value tokens`, () => {
    const app = loadApp(source);
    app.state.isEditingConfiguration = true;
    const tokens = (line) =>
      app
        .createYamlCodeLine(line)
        .children[0].children.filter((token) => token.className)
        .map((token) => [token.textContent, token.className]);

    assert.deepEqual([...tokens('find-process-mode: off')], [
      ['find-process-mode', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['off', 'yaml-literal'],
    ]);
    assert.deepEqual([...tokens('ports: [80, 8080]')], [
      ['ports', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['[', 'yaml-bracket'],
      ['80', 'yaml-number'],
      [',', 'yaml-punctuation'],
      ['8080', 'yaml-number'],
      [']', 'yaml-bracket'],
    ]);
    assert.deepEqual([...tokens('external-controller: 0.0.0.0:9090')], [
      ['external-controller', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['0.0.0.0', 'yaml-scalar'],
      [':', 'yaml-punctuation'],
      ['9090', 'yaml-number'],
    ]);
    assert.deepEqual([...tokens('external-ui: zashboard')], [
      ['external-ui', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['zashboard', 'yaml-scalar'],
    ]);
    assert.deepEqual([...tokens('external-ui-url: https://example.test/ui.zip')], [
      ['external-ui-url', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['https://example.test/ui.zip', 'yaml-scalar yaml-url'],
    ]);
    assert.deepEqual([...tokens('exclude-filter: "Whitelist|Россия|Киев"')], [
      ['exclude-filter', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['"Whitelist|Россия|Киев"', 'yaml-string'],
    ]);
    assert.deepEqual([...tokens('domain: &domain { type: http, interval: 86400 }')], [
      ['domain', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['&domain', 'yaml-anchor'],
      ['{', 'yaml-bracket'],
      ['type', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['http', 'yaml-scalar'],
      [',', 'yaml-punctuation'],
      ['interval', 'yaml-key'],
      [':', 'yaml-punctuation'],
      ['86400', 'yaml-number'],
      ['}', 'yaml-bracket'],
    ]);
  });

  test(`${source.name}: filters rules without changing yaml`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
rules:
  - DOMAIN-SUFFIX,example.com,Proxy
  - IP-CIDR,10.0.0.0/8,DIRECT
  - MATCH,Proxy
`);
    const outputBefore = app.state.outputText;
    app.state.ruleFilters = { search: 'example', type: 'DOMAIN-SUFFIX', target: 'Proxy' };
    const visible = app.state.rules.filter(app.matchesRuleFilters);

    assert.equal(visible.length, 1);
    assert.equal(visible[0].value, 'example.com');
    assert.equal(app.state.outputText, outputBefore);
    assert.equal(app.ruleRequiresValue('DOMAIN'), true);
    assert.equal(app.ruleRequiresValue('RULE-SET'), true);
    assert.equal(app.ruleRequiresValue('MATCH'), false);
  });

  test(`${source.name}: undo restores only the removed provider link`, () => {
    const app = loadApp(source);
    hydrate(app, `
proxy-providers:
  one:
    type: http
    url: https://one.example/sub
  two:
    type: http
    url: https://two.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - one
      - two
rules:
  - MATCH,Proxy
`);
    const provider = app.state.providers.find((item) => item.name === 'one');

    app.removeProvider(provider);
    app.state.groups[0].use.push('later-change');
    app.undoLastRemoval();

    assert.equal(provider.deleted, false);
    assert.deepEqual([...app.state.groups[0].use], ['one', 'two', 'later-change']);
  });

  test(`${source.name}: warns before leaving with generated or raw draft changes`, () => {
    const app = loadApp(source);
    const yaml = `proxy-groups:\n  - name: Proxy\n    type: select\n    proxies:\n      - DIRECT\nrules:\n  - MATCH,Proxy\n`;
    hydrate(app, yaml);
    app.state.outputText = yaml;

    let prevented = false;
    const unchangedEvent = {
      preventDefault() { prevented = true; },
      returnValue: null,
    };
    app.handleBeforeUnload(unchangedEvent);
    assert.equal(prevented, false);

    app.state.outputText = `${yaml}# draft\n`;
    const changedEvent = {
      preventDefault() { prevented = true; },
      returnValue: null,
    };
    app.handleBeforeUnload(changedEvent);
    assert.equal(prevented, true);
    assert.equal(changedEvent.returnValue, '');

    app.state.outputText = yaml;
    app.state.isEditingConfiguration = true;
    app.els.outputPreview.value = `${yaml}# raw draft\n`;
    assert.equal(app.hasUnsavedWorkspaceChanges(), true);
  });

  test(`${source.name}: confirms only high-risk save changes`, () => {
    let confirmation = '';
    const app = loadApp(source, {}, {
      confirm: (message) => {
        confirmation = message;
        return false;
      },
    });
    hydrate(app, `
proxy-providers:
  one:
    type: http
    url: https://one.example/sub
proxy-groups:
  - name: Proxy
    type: select
    proxies:
      - DIRECT
    use:
      - one
rules:
  - MATCH,Proxy
`);

    assert.deepEqual([...app.getHighRiskSaveSummaries()], []);
    app.state.providers[0].deleted = true;
    app.state.groups[0].proxies.push('REJECT');
    app.state.rules[0].target = 'DIRECT';

    const summaries = [...app.getHighRiskSaveSummaries()];
    assert.equal(summaries.length, 3);
    assert.equal(app.confirmHighRiskSave(), false);
    assert.match(confirmation, /Удаляются подписки: one/);
    assert.match(confirmation, /правила маршрутизации/);
    assert.match(confirmation, /группа PROXY/);
  });

  test(`${source.name}: canceled provider and rule deletion leaves the draft unchanged`, () => {
    const app = loadApp(source, {}, { confirm: () => false });
    hydrate(app, `
proxy-providers:
  one:
    type: http
    url: https://one.example/sub
proxy-groups:
  - name: Proxy
    type: select
    use:
      - one
rules:
  - MATCH,Proxy
`);
    const provider = app.state.providers[0];
    const rule = app.state.rules[0];

    app.removeProvider(provider);
    app.removeRule(rule);

    assert.equal(provider.deleted, false);
    assert.equal(rule.deleted, false);
    assert.deepEqual([...app.state.groups[0].use], ['one']);
  });
}

function resourceModeFixture(source) {
  const app = loadApp(source);
  hydrate(app, [
    'proxy-providers:', '  main:', '    type: http', '    url: https://example.com/sub',
    'proxy-groups:', '  - name: FASTEST', '    type: url-test', '    use: [main]',
    '  - name: SECOND', '    type: fallback', '    proxies: [node-b]',
    '  - name: PROXY', '    type: select', '    proxies: [FASTEST, SECOND]',
    'rules:', '  - MATCH,PROXY', '',
  ].join('\n'));
  app.state.resourceMonitor.smartSupport = { supported: true };
  const services = Object.fromEntries(['youtube', 'tiktok', 'telegram', 'whatsapp', 'instagram', 'twitter', 'ai']
    .map((key) => [key, { enabled: false, mode: 'off', group: key.toUpperCase(), sources: [] }]));
  return { app, services };
}

test('resource settings reject double submission and preserve inputs after a failed save', async () => {
  const source = readSource(SOURCES[0]);
  const script = source.slice(source.indexOf('async function saveResourceMonitorDialog()'), source.indexOf('async function postResourceMonitorSettings('));
  const input = { value: '3600', disabled: false };
  const locked = { disabled: true };
  const dialog = { open: true, querySelectorAll: () => [input, locked] };
  const state = { resourceMonitor: { pendingSettings: null } };
  const notice = { hidden: true, textContent: '' };
  let rejectRequest;
  let requests = 0;
  const context = vm.createContext({
    state,
    els: { resourceMonitorDialog: dialog, resourceMonitorDialogNotice: notice },
    collectResourceMonitorDialogSettings: () => ({ settings: { enabled: true, services: {} }, sources: {} }),
    resourceMonitorNeedsConfigChanges: () => false,
    postResourceMonitorSettings: () => { requests += 1; return new Promise((resolve, reject) => { rejectRequest = reject; }); },
    updateResourceMonitorDialogActions() { notice.hidden = true; },
    renderResourceMonitor() {},
    closeResourceMonitorDialog() { dialog.open = false; },
    showMessage() {},
  });
  vm.runInContext(script + '\nglobalThis.save = saveResourceMonitorDialog;', context);
  const first = context.save();
  assert.equal(input.disabled, true);
  await context.save();
  assert.equal(requests, 1);
  rejectRequest(new Error('Сервис недоступен'));
  await first;
  assert.equal(state.resourceMonitor.saving, false);
  assert.equal(input.value, '3600');
  assert.equal(input.disabled, false);
  assert.equal(locked.disabled, true);
  assert.equal(notice.hidden, false);
  assert.equal(notice.textContent, 'Сервис недоступен');
  assert.equal(dialog.open, true);
  context.postResourceMonitorSettings = async () => { requests += 1; };
  await context.save();
  assert.equal(requests, 2);
  assert.equal(dialog.open, false);
});

for (const source of SOURCES) {
  test(source.name + ': mixes Smart and MihUI without duplicating groups or rules', () => {
    const { app, services } = resourceModeFixture(source);
    services.youtube = { ...services.youtube, enabled: true, mode: 'prizrak', sources: ['FASTEST', 'SECOND'] };
    services.telegram = { ...services.telegram, enabled: true, mode: 'mihui', sources: ['FASTEST'] };
    const sources = { youtube: ['FASTEST', 'SECOND'], telegram: ['FASTEST'] };
    app.prepareResourceMonitorConfig(sources, services);
    const youtube = app.state.groups.find((group) => group.name === 'YOUTUBE');
    assert.equal(youtube.type, 'smart');
    assert.deepEqual(Array.from(youtube.use), ['main']);
    assert.deepEqual(Array.from(youtube.proxies), ['node-b']);
    assert.equal(app.state.groups.find((group) => group.name === 'TELEGRAM').type, 'select');
    assert.match(app.state.outputText, /uselightgbm: true/);
    assert.match(app.state.outputText, /collectdata: false/);
    assert.equal(youtube.testUrl, 'https://www.youtube.com/generate_204');
    assert.equal(youtube.expectedStatus, '204');
    assert.match(app.state.outputText, /^lgbm-auto-update: true$/m);
    assert.match(app.state.outputText, /^lgbm-update-interval: 72$/m);
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);
    app.prepareResourceMonitorConfig(sources, services);
    assert.equal((app.state.outputText.match(/name: YOUTUBE /g) || []).length, 1);
    assert.equal((app.state.outputText.match(/GEOSITE,youtube,YOUTUBE/g) || []).length, 1);
  });

  test(source.name + ': converts the last Smart resource to MihUI and removes model settings', () => {
    const { app, services } = resourceModeFixture(source);
    services.youtube = { ...services.youtube, mode: 'prizrak', enabled: true, sources: ['FASTEST'] };
    app.prepareResourceMonitorConfig({ youtube: ['FASTEST'] }, services);
    hydrate(app, app.state.outputText);
    services.youtube.mode = 'mihui';
    app.prepareResourceMonitorConfig({ youtube: ['FASTEST'] }, services);
    assert.equal(app.state.groups.find((group) => group.name === 'YOUTUBE').type, 'select');
    assert.doesNotMatch(app.state.outputText, /lgbm-auto-update|lgbm-update-interval|uselightgbm|collectdata/);
    assert.match(app.state.outputText, /GEOSITE,youtube,YOUTUBE/);
  });

  test(source.name + ': keeps global model settings until every Smart group is removed', () => {
    const { app, services } = resourceModeFixture(source);
    hydrate(app, app.state.originalText.replace('proxy-groups:', [
      'lgbm-auto-update: false', 'lgbm-update-interval: 24', 'proxy-groups:',
      '  - name: CUSTOM', '    type: smart', '    uselightgbm: true', '    proxies: [node-a]',
    ].join('\n')));
    services.youtube = { ...services.youtube, mode: 'prizrak', enabled: true, sources: ['FASTEST'] };
    app.prepareResourceMonitorConfig({ youtube: ['FASTEST'] }, services);
    services.youtube = { ...services.youtube, mode: 'off', enabled: false };
    app.prepareResourceMonitorConfig({}, services);
    assert.match(app.state.outputText, /^lgbm-auto-update: false$/m);
    assert.match(app.state.outputText, /^lgbm-update-interval: 24$/m);
    assert.doesNotMatch(app.state.outputText, /YOUTUBE|GEOSITE,youtube/);
    app.state.groups = app.state.groups.filter((group) => group.name !== 'CUSTOM');
    app.generateOutput();
    assert.doesNotMatch(app.state.outputText, /lgbm-auto-update|lgbm-update-interval/);
  });

  test(source.name + ': blocks unsupported Smart and referenced cleanup without changing the draft', () => {
    const { app, services } = resourceModeFixture(source);
    services.youtube = { ...services.youtube, mode: 'prizrak', enabled: true, sources: ['FASTEST'] };
    app.state.resourceMonitor.smartSupport.supported = false;
    const original = app.state.outputText;
    assert.throws(() => app.prepareResourceMonitorConfig({ youtube: ['FASTEST'] }, services), /не подтверждена/);
    assert.equal(app.state.outputText, original);
    app.state.resourceMonitor.smartSupport.supported = true;
    app.prepareResourceMonitorConfig({ youtube: ['FASTEST'] }, services);
    hydrate(app, app.state.outputText.replace('  - MATCH,PROXY', '  - DOMAIN,example.org,YOUTUBE\n  - MATCH,PROXY'));
    const active = app.state.originalText;
    services.youtube = { ...services.youtube, mode: 'off', enabled: false };
    assert.throws(() => app.prepareResourceMonitorConfig({}, services), /пользовательские правила/);
    assert.equal(app.state.originalText, active);
    assert.equal(app.state.rules.some((rule) => rule.deleted), false);
  });

  test(source.name + ': raw edits add and clean model parameters while preserving other YAML', () => {
    const { app } = resourceModeFixture(source);
    const original = app.state.originalText;
    app.els.outputPreview.value = original.replace('type: fallback', 'type: smart');
    assert.equal(app.applyConfigurationEdit(), true);
    assert.match(app.state.outputText, /^lgbm-auto-update: true$/m);
    app.els.outputPreview.value = app.state.outputText.replace('type: smart', 'type: fallback');
    assert.equal(app.applyConfigurationEdit(), true);
    assert.equal(app.state.outputText, original);
  });
}

for (const source of SOURCES) {
  test(source.name + ': detects existing Smart resources from YAML despite old off settings', () => {
    const { app, services } = resourceModeFixture(source);
    const text = [
      'lgbm-auto-update: true', 'lgbm-update-interval: 72', 'proxy-providers:',
      '  main:', '    type: http', '    url: https://example.com/sub',
      'proxy-groups:', '  - name: FASTEST', '    type: url-test', '    use: [main]',
      ...['YOUTUBE', 'TELEGRAM', 'TWITTER', 'TIKTOK'].flatMap((name) => [
        '  - name: ' + name, '    type: smart', '    uselightgbm: true', '    use: [main]',
      ]),
      'rules:', '  - GEOSITE,youtube,YOUTUBE', '  - MATCH,FASTEST', '',
    ].join('\n');
    hydrate(app, text);
    const saved = { enabled: false, services };
    const before = JSON.stringify(saved);
    const actual = app.getResourceMonitorConfigSettings(saved);
    assert.equal(actual.enabled, true);
    for (const key of ['youtube', 'telegram', 'twitter', 'tiktok']) {
      assert.equal(actual.services[key].mode, 'prizrak');
      assert.equal(actual.services[key].enabled, true);
    }
    for (const key of ['whatsapp', 'instagram', 'ai']) assert.equal(actual.services[key].mode, 'off');
    assert.equal(JSON.stringify(saved), before);
    assert.equal(app.state.originalText, text);
    assert.equal(app.state.groups.every((group) => !group.managedMonitoring), true);
    assert.equal(app.getResourceMonitorConfiguredSourceText(app.state.groups[1]), 'main');
    assert.match(app.getResourceMonitorSourceHint({ group: 'YOUTUBE' }, app.state.groups[1], 'prizrak'), /настроен в конфиге/);
    app.state.resourceMonitor.smartSupport = null;
    assert.equal(app.getResourceMonitorDialogIssue({}, actual.services), '');
  });

  test(source.name + ': does not infer active MihUI from select groups or keep stale Smart after YAML replacement', () => {
    const { app, services } = resourceModeFixture(source);
    const select = { name: 'YOUTUBE', type: 'select', managedMonitoring: false, proxies: ['node-a'], use: [] };
    const settings = { enabled: false, services };
    assert.equal(app.getResourceMonitorConfigSettings(settings, [select]).services.youtube.mode, 'off');
    settings.enabled = true;
    settings.services.youtube = { mode: 'prizrak', enabled: true, group: 'YOUTUBE', sources: [] };
    assert.equal(app.getResourceMonitorConfigSettings(settings, [select]).services.youtube.mode, 'off');
    assert.equal(app.getResourceMonitorConfigSettings(settings, []).services.youtube.mode, 'off');
    settings.services.youtube.mode = 'mihui';
    assert.equal(app.getResourceMonitorConfigSettings(settings, [select]).services.youtube.mode, 'mihui');
    assert.equal(app.getResourceMonitorConfigSettings({ enabled: false, services }, [select]).services.youtube.mode, 'off');
  });
}

function existingSmartFixture(source) {
  const { app, services } = resourceModeFixture(source);
  const text = app.state.originalText
    .replace('proxy-groups:', 'lgbm-auto-update: true\nlgbm-update-interval: 72\nproxy-groups:')
    .replace('  - name: PROXY', [
      '  - name: YOUTUBE', '    type: smart', '    uselightgbm: true', '    collectdata: false',
      '    use: [main]', '    proxies: [node-b]', '    filter: premium', '    exclude-filter: blocked',
      '    url: https://www.youtube.com/generate_204', '    expected-status: "204"', '  - name: PROXY',
    ].join('\n'))
    .replace('  - MATCH,PROXY', '  - GEOSITE,youtube,YOUTUBE\n  - MATCH,PROXY');
  hydrate(app, text);
  services.youtube = { ...services.youtube, mode: 'prizrak', enabled: true, sources: [] };
  return { app, services, text };
}

for (const source of SOURCES) {
  test(source.name + ': all Smart resources use their first MihUI endpoint and keep it after reload', () => {
    const { app, services } = resourceModeFixture(source);
    const monitorSource = fs.readFileSync('router/mihui_server.py', 'utf8');
    const endpoints = [...monitorSource.matchAll(/"(youtube|tiktok|telegram|whatsapp|instagram|twitter|ai)": \{\s*"title": "[^"]+",\s*"group": "([^"]+)",\s*"endpoints": \[\s*\{"url": "([^"]+)", "expected": (\d+)\}/g)];
    assert.equal(endpoints.length, 7);
    const sources = {};
    for (const [, key] of endpoints) {
      services[key] = { ...services[key], mode: 'prizrak', enabled: true, sources: ['FASTEST'] };
      sources[key] = ['FASTEST'];
    }
    app.prepareResourceMonitorConfig(sources, services);
    const prepared = app.state.outputText;
    const lines = app.splitLines(prepared);
    const groups = app.parseGroups(lines, app.findTopSection(lines, 'proxy-groups'));
    for (const [, , name, url, expected] of endpoints) {
      const group = groups.find((item) => item.name === name);
      const block = lines.slice(group.start, group.end);
      assert.equal(group.type, 'smart');
      assert.equal(group.testUrl, url);
      assert.equal(group.expectedStatus, expected);
      assert.equal(block.filter((line) => /^\s+url:/.test(line)).length, 1);
      assert.equal(block.filter((line) => /^\s+expected-status:/.test(line)).length, 1);
    }
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);
    app.prepareResourceMonitorConfig(sources, services);
    assert.equal(app.state.outputText.split('\n').filter((line) => line.trim()).join('\n'), prepared.split('\n').filter((line) => line.trim()).join('\n'));
    hydrate(app, prepared);
    app.state.resourceMonitor.config = { enabled: true, services };
    assert.equal(app.resourceMonitorNeedsConfigChanges(sources, services), false);
    app.prepareResourceMonitorConfig(sources, services);
    assert.equal(app.state.outputText.split('\n').filter((line) => line.trim()).join('\n'), prepared.split('\n').filter((line) => line.trim()).join('\n'));
  });

  test(source.name + ': existing Smart resources gain missing checks without changing custom Smart groups', () => {
    const { app, services, text } = existingSmartFixture(source);
    const yaml = text
      .replace('    url: https://www.youtube.com/generate_204\n    expected-status: "204"\n', '')
      .replace('  - name: PROXY', '  - name: CUSTOM\n    type: smart\n    proxies: [node-a]\n    url: "https://example.com/custom"\n    expected-status: "201"\n  - name: PROXY');
    hydrate(app, yaml);
    app.state.resourceMonitor.config = { enabled: true, services };
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), true);
    app.prepareResourceMonitorConfig({}, services);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
    assert.match(app.state.outputText, /url: https:\/\/www.youtube.com\/generate_204/);
    assert.match(app.state.outputText, /url: "https:\/\/example.com\/custom"\n    expected-status: "201"/);
    services.youtube.mode = 'mihui';
    app.prepareResourceMonitorConfig({}, services);
    services.youtube.mode = 'prizrak';
    app.prepareResourceMonitorConfig({}, services);
    assert.match(app.state.outputText, /url: https:\/\/www.youtube.com\/generate_204/);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
  });

  test(source.name + ': Smart resource checks preserve provider checks, baseline groups and adaptive settings', () => {
    const { app, services, text } = existingSmartFixture(source);
    const yaml = text
      .replace('    url: https://www.youtube.com/generate_204', '    url: https://example.com/old-check')
      .replace('    expected-status: "204"', '    expected-status: "200"')
      .replace('    type: url-test', '    type: url-test\n    url: https://www.gstatic.com/generate_204\n    expected-status: 204\n    interval: 30')
      .replace('    url: https://example.com/sub', '    url: https://example.com/sub\n    health-check:\n      enable: true\n      url: https://www.gstatic.com/generate_204\n      expected-status: 204\n      interval: 300')
      .replace('    type: smart', '    type: smart\n    interval: 90\n    max-failed-times: 2\n    tolerance: 75');
    hydrate(app, yaml);
    app.state.resourceMonitor.config = { enabled: true, services };
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), true);
    app.prepareResourceMonitorConfig({}, services);
    const lines = app.splitLines(app.state.outputText);
    const groups = app.parseGroups(lines, app.findTopSection(lines, 'proxy-groups'));
    const group = groups.find((item) => item.name === 'YOUTUBE');
    const block = lines.slice(group.start, group.end).join('\n');
    assert.equal(group.testUrl, 'https://www.youtube.com/generate_204');
    assert.equal(group.expectedStatus, '204');
    assert.match(block, /interval: 90/);
    assert.match(block, /max-failed-times: 2/);
    assert.match(block, /tolerance: 75/);
    assert.deepEqual(Array.from(group.use), ['main']);
    assert.deepEqual(Array.from(group.proxies), ['node-b']);
    assert.equal(group.managedMonitoring, false);
    const fastest = groups.find((item) => item.name === 'FASTEST');
    assert.match(lines.slice(fastest.start, fastest.end).join('\n'), /url: https:\/\/www.gstatic.com\/generate_204/);
    const providers = app.findTopSection(lines, 'proxy-providers');
    assert.match(lines.slice(providers.start, providers.end).join('\n'), /health-check:[\s\S]+expected-status: 204/);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
    assert.match(flattenChanges(app.collectChanges(app.state.providers)).join('\n'), /проверка Smart — https:\/\/www.youtube.com\/generate_204, HTTP 204/);
  });

  test(source.name + ': MihUI groups have no parallel group test or timer', () => {
    const { app, services, text } = existingSmartFixture(source);
    hydrate(app, text.replace('    type: smart', '    type: smart\n    interval: 90\n    timeout: 4000\n    lazy: false'));
    services.youtube.mode = 'mihui';
    app.prepareResourceMonitorConfig({}, services);
    const lines = app.splitLines(app.state.outputText);
    const group = app.parseGroups(lines, app.findTopSection(lines, 'proxy-groups')).find((item) => item.name === 'YOUTUBE');
    const block = lines.slice(group.start, group.end).join('\n');
    assert.match(block, /type: select/);
    assert.doesNotMatch(block, /^\s+(url|expected-status|interval):/m);
    assert.match(block, /timeout: 4000/);
    assert.match(block, /lazy: false/);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
  });
}

for (const source of SOURCES) {
  test(source.name + ': switches existing Smart to MihUI while preserving its actual node pool', () => {
    const { app, services } = existingSmartFixture(source);
    services.youtube.mode = 'mihui';
    assert.equal(app.getResourceMonitorDialogIssue({}, services), '');
    app.prepareResourceMonitorConfig({}, services);
    const group = app.state.groups.find((item) => item.name === 'YOUTUBE');
    assert.equal(group.type, 'select');
    assert.equal(group.managedMonitoring, true);
    assert.equal(group.monitorDirectSources, true);
    assert.deepEqual(Array.from(group.use), ['main']);
    assert.deepEqual(Array.from(group.proxies), ['node-b']);
    assert.equal(group.filter, 'premium');
    assert.equal(group.excludeFilter, 'blocked');
    assert.doesNotMatch(app.state.outputText, /url: https:\/\/www.youtube.com\/generate_204/);
    assert.doesNotMatch(app.state.outputText, /expected-status: "204"/);
    assert.doesNotMatch(app.state.outputText, /uselightgbm|collectdata|lgbm-auto-update|lgbm-update-interval/);
    assert.match(app.state.outputText, /GEOSITE,youtube,YOUTUBE/);
    hydrate(app, app.state.outputText);
    app.state.resourceMonitor.config = { enabled: true, services };
    assert.equal(app.state.groups.find((item) => item.name === 'YOUTUBE').monitorDirectSources, true);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
    services.youtube.mode = 'prizrak';
    app.prepareResourceMonitorConfig({}, services);
    assert.equal(app.state.groups.find((item) => item.name === 'YOUTUBE').type, 'smart');
    assert.equal(app.state.groups.find((item) => item.name === 'YOUTUBE').testUrl, 'https://www.youtube.com/generate_204');
    assert.match(app.state.outputText, /url: https:\/\/www.youtube.com\/generate_204/);
    assert.match(app.state.outputText, /expected-status: "?204"?/);
    assert.deepEqual(Array.from(app.state.groups.find((item) => item.name === 'YOUTUBE').use), ['main']);
    assert.match(app.state.outputText, /uselightgbm: true/);
    assert.match(app.state.outputText, /lgbm-auto-update: true/);
    services.youtube.mode = 'off';
    services.youtube.enabled = false;
    app.prepareResourceMonitorConfig({}, services);
    assert.doesNotMatch(app.state.outputText, /YOUTUBE|lgbm-auto-update|lgbm-update-interval/);
  });

  test(source.name + ': disables an unmarked Smart group and its canonical rules without extra setup', () => {
    const { app, services } = existingSmartFixture(source);
    services.youtube.mode = 'off';
    services.youtube.enabled = false;
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), true);
    assert.equal(app.getResourceMonitorDialogIssue({}, services), '');
    app.prepareResourceMonitorConfig({}, services);
    assert.doesNotMatch(app.state.outputText, /YOUTUBE|lgbm-auto-update|lgbm-update-interval/);
    assert.match(app.state.outputText, /MATCH,PROXY/);
    assert.equal(app.resourceMonitorNeedsConfigChanges({}, services), false);
  });

  test(source.name + ': blocks only extra references when disabling an existing Smart group', () => {
    const { app, services, text } = existingSmartFixture(source);
    hydrate(app, text.replace('  - MATCH,PROXY', '  - DOMAIN,custom.example,YOUTUBE\n  - MATCH,PROXY'));
    services.youtube.mode = 'off';
    services.youtube.enabled = false;
    assert.throws(() => app.prepareResourceMonitorConfig({}, services), /пользовательские правила/);
    assert.equal(app.state.rules.some((rule) => rule.deleted), false);
    assert.equal(app.state.groups.find((item) => item.name === 'YOUTUBE').type, 'smart');
  });

  for (const mode of ['mihui', 'off']) {
    test(source.name + ': core return handles known resource Smart groups from older YAML in ' + mode + ' mode', () => {
      const { app } = existingSmartFixture(source);
      app.els.componentManagerDialog.close = () => {};
      app.prepareSmartCoreReturn(mode);
      assert.equal(Boolean(app.state.resourceMonitor.pendingSettings), true);
      assert.equal(app.state.resourceMonitor.pendingSettings.services.youtube.mode, mode);
      assert.equal(app.state.groups.some((group) => group.type === 'smart'), false);
      assert.doesNotMatch(app.state.outputText, /lgbm-auto-update|lgbm-update-interval/);
    });
  }
}
