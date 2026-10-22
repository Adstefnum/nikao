// In-memory Redis + captured WhatsApp sends; exercises opt-in → sos → STOP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';

process.env.KV_REST_API_URL = 'http://kv';
process.env.OPENWA_BASE_URL = 'http://wa';
process.env.OPENWA_WEBHOOK_SECRET = 'shh';
const db = new Map();
const sent = [];
const set = (k) => (db.has(k) ? db.get(k) : db.set(k, new Set()).get(k));
globalThis.fetch = async (url, { body }) => {
  if (url !== 'http://kv') return sent.push(JSON.parse(body)), { ok: true };
  const [cmd, k, v] = JSON.parse(body);
  const result = {
    SET: () => (db.set(k, v), 'OK'),
    GET: () => db.get(k) ?? null,
    DEL: () => +db.delete(k),
    INCR: () => (db.set(k, (db.get(k) ?? 0) + 1), db.get(k)),
    EXPIRE: () => 1,
    SADD: () => (set(k).add(v), 1),
    SISMEMBER: () => +(db.get(k)?.has(v) ?? false),
    SMEMBERS: () => [...(db.get(k) ?? [])],
  }[cmd]();
  return { ok: true, json: async () => ({ result }) };
};

const call = async (mod, body, headers = {}) => {
  const { default: handler } = await import(mod);
  let out;
  await handler({ method: 'POST', body, headers }, { status: (s) => ({ json: (j) => (out = [s, j]), end: () => (out = [s]) }) });
  return out;
};
const webhook = async (payload) => {
  const raw = JSON.stringify(payload);
  const req = Object.assign(Readable.from([raw]), {
    method: 'POST',
    headers: { 'x-openwa-signature': 'sha256=' + createHmac('sha256', 'shh').update(raw).digest('hex') },
  });
  const { default: handler } = await import('./api/whatsapp.js');
  let status;
  await handler(req, { status: (s) => ({ end: () => (status = s) }) });
  return status;
};

const phone = '+37061234567';
let token;

test('opt-in then sos messages only the bound partner', async () => {
  const [s1, { nonce }] = await call('./api/partner/start.js', { userName: 'Ade', partnerName: 'Tolu', partnerPhone: phone });
  assert.equal(s1, 200);
  const code = sent[0].text.match(/\d{6}/)[0];
  assert.equal(sent[0].chatId, '37061234567@c.us');

  assert.equal((await call('./api/partner/verify.js', { nonce: 'someone-else', code }))[0], 400);
  assert.equal((await call('./api/partner/verify.js', { nonce, code: '000000' }))[0], 400);
  const [s2, body] = await call('./api/partner/verify.js', { nonce, code });
  assert.equal(s2, 200);
  token = body.token;

  assert.equal((await call('./api/sos.js', { token: 'forged' }))[0], 401);
  assert.equal((await call('./api/sos.js', { token }))[0], 200);
  assert.match(sent.at(-1).text, /^Ade is having a rough moment/);
});

test('names with links or symbols are rejected', async () => {
  for (const userName of ['visit evil.com', 'Ade <a>', 'http://x']) {
    assert.equal((await call('./api/partner/start.js', { userName, partnerName: 'Tolu', partnerPhone: phone }))[0], 400);
  }
  assert.equal((await call('./api/partner/start.js', { userName: 'A', partnerName: 'B', partnerPhone: '0612' }))[0], 400);
});

test('STOP revokes tokens and blocks new codes; bad signature ignored', async () => {
  const msg = { event: 'message.received', data: { from: '37061234567@c.us', body: ' stop ', fromMe: false, isGroup: false } };
  const { default: handler } = await import('./api/whatsapp.js');
  let status;
  const forged = Object.assign(Readable.from([JSON.stringify(msg)]), { method: 'POST', headers: { 'x-openwa-signature': 'sha256=00' } });
  await handler(forged, { status: (s) => ({ end: () => (status = s) }) });
  assert.equal(status, 401);

  assert.equal(await webhook(msg), 200);
  assert.equal((await call('./api/sos.js', { token }))[0], 401);
  assert.equal((await call('./api/partner/start.js', { userName: 'Ade', partnerName: 'Tolu', partnerPhone: phone }))[0], 403);
});

test('a code pending before STOP cannot be redeemed', async () => {
  const other = '+37069999999';
  const [, { nonce }] = await call('./api/partner/start.js', { userName: 'Ade', partnerName: 'Tolu', partnerPhone: other });
  const code = sent.at(-1).text.match(/\d{6}/)[0];
  await webhook({ event: 'message.received', data: { from: '37069999999@c.us', body: 'STOP' } });
  assert.equal((await call('./api/partner/verify.js', { nonce, code }))[0], 403);
});
