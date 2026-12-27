const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync('app.js', 'utf8');
const polling = source.slice(source.indexOf('async function pollRouterStatus('), source.indexOf('async function loadServiceHealth('));

test('polls skip hidden tabs, overlapping requests and failures until backoff expires', async () => {
  let time = 1000;
  const context = vm.createContext({ document: { hidden: true }, routerPollBackoff: new Map(), Date: { now: () => time } });
  vm.runInContext(polling, context);
  let calls = 0;
  const fail = async () => { calls++; return false; };
  const poll = context.pollRouterStatus;
  await poll('services', 30000, fail);
  assert.equal(calls, 0);
  context.document.hidden = false;
  await poll('services', 30000, fail);
  time += 30000;
  await poll('services', 30000, fail);
  assert.equal(calls, 1);
  time += 30000;
  let release;
  const running = poll('services', 30000, () => new Promise(resolve => { calls++; release = resolve; }));
  await poll('services', 30000, fail);
  assert.equal(calls, 2);
  release(true);
  await running;
  await poll('services', 30000, fail);
  assert.equal(calls, 3);
});

test('egress is explicit, with local API request and escaped text output', async () => {
  const button = { disabled: false };
  const status = { textContent: '' };
  let request;
  const context = vm.createContext({
    document: { querySelector: selector => selector === '#egressCheckButton' ? button : status },
    apiJson: async (url, options) => { request = { url, options }; return { ip: '203.0.113.12', source: 'api.ipify.org', checkedAt: 1700000000 }; },
  });
  vm.runInContext(source.slice(source.indexOf('async function checkEgressInfo('), source.indexOf('async function pollRouterStatus(')), context);
  assert.equal(request, undefined);
  await context.checkEgressInfo();
  assert.equal(request.url, '/api/egress');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers['X-Mihui-Action'], 'egress-check');
  assert.match(status.textContent, /203\.0\.113\.12/);
  assert.equal(button.disabled, false);
});

