const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const functions = source.slice(source.indexOf('async function loadRciSettings('), source.indexOf('function handleMihuiUpdateHintClick()'));

function setup(responses) {
  const calls = [];
  const elements = {
    '#rciToken': { value: 'test-only-secret', disabled: false },
    '#rciTokenStatus': { dataset: {} },
    '#rciTokenSaveButton': {}, '#rciTokenCheckButton': {},
  };
  const context = vm.createContext({
    rciSettingsBusy: false, rciTokenForm: {}, window: { location: { protocol: 'http:' } },
    document: { querySelector: (key) => elements[key] },
    apiJson: async (url, options) => {
      calls.push({ url, options });
      const response = await responses.shift();
      if (response instanceof Error) throw response;
      return response;
    },
  });
  vm.runInContext(`${functions}\nglobalThis.load = loadRciSettings;`, context);
  return { load: context.load, elements, calls };
}

test('old firmware shows token not required without sending credentials', async () => {
  const app = setup([{ ok: true, state: 'not-required', message: 'Токен для локального RCI не требуется.' }]);
  await app.load();
  assert.deepEqual(app.calls, [{ url: '/api/rci/status', options: undefined }]);
  assert.match(app.elements['#rciTokenStatus'].textContent, /не требуется/);
  assert.equal(app.elements['#rciTokenStatus'].dataset.error, 'false');
});

test('manual submission clears secret and displays only a safe status', async () => {
  const app = setup([{ ok: true, state: 'active', message: 'RCI-токен сохранён и проверен.' }]);
  await app.load('save');
  assert.equal(app.calls[0].url, '/api/rci/token');
  assert.equal(app.calls[0].options.headers['X-Mihui-Action'], 'rci-token');
  assert.equal(JSON.parse(app.calls[0].options.body).token, 'test-only-secret');
  assert.equal(app.elements['#rciToken'].value, '');
  assert.doesNotMatch(app.elements['#rciTokenStatus'].textContent, /test-only-secret/);
});

test('explicit check uses no draft secret and rejects duplicate operations', async () => {
  let finish;
  const app = setup([new Promise(resolve => { finish = resolve; })]);
  const pending = app.load('check');
  await app.load('save');
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].options.body, '{}');
  assert.equal(app.elements['#rciTokenCheckButton'].disabled, true);
  const failure = new Error('unavailable');
  failure.data = { message: 'Создайте токен вручную.' };
  finish(failure);
  await pending;
  assert.match(app.elements['#rciTokenStatus'].textContent, /вручную/);
  assert.equal(app.elements['#rciTokenCheckButton'].disabled, false);
});
