const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const handler = source.slice(source.indexOf('async function startMaintenanceAction('), source.indexOf('async function restartMihui()'));

for (const [name, entware, action, confirmed, expected] of [
  ['legacy backend', null, 'repair', true, []],
  ['healthy opkg', {repairAvailable: false}, 'repair', true, []],
  ['cancelled confirmation', {repairAvailable: true}, 'repair', false, ['confirm']],
  ['confirmed repair', {repairAvailable: true}, 'repair', true, ['confirm', 'repair:true']],
  ['diagnostics', {repairAvailable: false}, 'check', false, ['check:false']],
  ['unexpected operation', {repairAvailable: true}, 'update', true, []],
]) {
  test(`Entware maintenance: ${name}`, async () => {
    const calls = [];
    const context = vm.createContext({state: {components: {entware}}, window: {confirm() { calls.push('confirm'); return confirmed; }},
      startComponentAction: async (payload) => { calls.push(`${payload.action}:${payload.confirm === true}`); }});
    vm.runInContext(handler, context);
    await context.startMaintenanceAction('entware', action);
    assert.deepEqual(calls, expected);
  });
}
