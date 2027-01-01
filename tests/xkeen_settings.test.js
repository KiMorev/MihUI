const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const code = source.slice(source.indexOf('async function loadXkeenSettings('), source.indexOf('function handleMihuiUpdateHintClick()'));

function setup(data, dirty = []) {
  const calls = [];
  const elements = Object.fromEntries(['JournalStatus', 'BackupStatus', 'JournalRefresh', 'JournalDownload', 'JournalMode', 'JournalLevel', 'JournalSize', 'JournalOutput', 'BackupCount'].map(key => [`#xkeen${key}`, {}]));
  const journal = { elements: [], hidden: true };
  const backups = { elements: [], hidden: true };
  const context = vm.createContext({ xkeenJournalForm: journal, xkeenBackupForm: backups,
    xkeenSettingsBusy: false, xkeenSettingsData: null, window: { location: { protocol: 'http:' } },
    document: { querySelector: key => elements[key] }, state: { xkeenFiles: { loaded: false } },
    getChangedXkeenNetworkFileKeys: () => dirty, showMessage: () => {},
    apiJson: async (url, options) => { calls.push({ url, options }); return data; } });
  vm.runInContext(`${code}\nglobalThis.load = loadXkeenSettings;`, context);
  return { load: context.load, calls, elements, journal, backups };
}

test('old XKeen hides unsupported settings and makes no writes', async () => {
  const app = setup({ supported: { logging: false, backups: false } });
  await app.load();
  assert.equal(app.journal.hidden, true);
  assert.equal(app.backups.hidden, true);
  assert.match(app.elements['#xkeenJournalStatus'].textContent, /не поддерживается/);
  assert.equal(app.calls.length, 1);
});

test('supported XKeen shows journal as text and posts only the selected setting with revision', async () => {
  const app = setup({ supported: { logging: true, backups: true }, revision: 'revision',
    logging: { mode: 'file', level: 'warn', maxKb: 256 }, maxCount: 5, log: '<script>test</script>' });
  await app.load();
  assert.equal(app.journal.hidden, false);
  assert.equal(app.backups.hidden, false);
  assert.equal(app.elements['#xkeenJournalOutput'].textContent, '<script>test</script>');
  await app.load({ maxCount: 3 });
  assert.deepEqual(JSON.parse(app.calls[1].options.body), { revision: 'revision', maxCount: 3 });
  assert.equal(app.calls[1].options.headers['X-Mihui-Action'], 'xkeen-settings');
});

test('settings cannot overwrite unsaved xkeen configuration changes', async () => {
  const app = setup({}, ['xkeenConfig']);
  await app.load({ maxCount: 3 });
  assert.equal(app.calls.length, 0);
});
