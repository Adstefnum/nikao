// In-memory Redis + captured WhatsApp sends; exercises the opt-in → sos path.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.KV_REST_API_URL = 'http://kv';
process.env.OPENWA_BASE_URL = 'http://wa';
const db = new Map();
const sent = [];
globalThis.fetch = async (url, { body }) => {
  const b = JSON.parse(body);
  if (url === 'http://kv') {
    const [cmd, k, v] = b;
    const result = cmd === 'SET' ? (db.set(k, v), 'OK')
      : cmd === 'GET' ? db.get(k) ?? null
      : cmd === 'DEL' ? +db.delete(k)
      : cmd === 'INCR' ? (db.set(k, (db.get(k) ?? 0) + 1), db.get(k))
      : 1;
    return { ok: true, json: async () => ({ result }) };
  }
  sent.push(b);
  return { ok: true };
};

const call = async (mod, body) => {
  const { default: handler } = await import(mod);
  let out;
  await handler({ method: 'POST', body }, { status: (s) => ({ json: (j) => (out = [s, j]) }) });
  return out;
};

test('opt-in then sos messages only the bound partner', async () => {
  const phone = '+37061234567';
  assert.equal((await call('./api/partner/start.js', { userName: 'Ade', partnerName: 'Tolu', partnerPhone: phone }))[0], 200);
  const code = sent[0].text.match(/\d{6}/)[0];
  assert.equal(sent[0].chatId, '37061234567@c.us');

  assert.equal((await call('./api/partner/verify.js', { partnerPhone: phone, code: '000000' }))[0], 400);
  const [s, { token }] = await call('./api/partner/verify.js', { partnerPhone: phone, code });
  assert.equal(s, 200);

  assert.equal((await call('./api/sos.js', { token: 'forged' }))[0], 401);
  assert.equal((await call('./api/sos.js', { token }))[0], 200);
  assert.match(sent.at(-1).text, /^Ade is having a rough moment/);
  assert.equal(sent.at(-1).chatId, '37061234567@c.us');
});

test('rejects bad phone numbers', async () => {
  assert.equal((await call('./api/partner/start.js', { userName: 'A', partnerName: 'B', partnerPhone: '0612' }))[0], 400);
});
