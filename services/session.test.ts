import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSession } from './session.ts';

const now = new Date(2026, 9, 22, 23, 0).getTime();

test('fresh tap locks and counts minutes', () => {
  const r = startSession(now, 15, null, null);
  assert.equal(r.isNew, true);
  assert.equal(r.session.enforced, true);
  assert.equal(r.session.until, now + 15 * 60_000);
  assert.equal(r.usage.minutes, 15);
});

test('repeat tap during cooldown changes nothing', () => {
  const first = startSession(now, 15, null, null);
  const again = startSession(now + 60_000, 15, first.session, first.usage);
  assert.equal(again.isNew, false);
  assert.deepEqual(again.session, first.session);
  assert.equal(again.usage.minutes, 15);
});

test('cap reached: screen shows but no enforcement', () => {
  const r = startSession(now, 15, null, { day: new Date(now).toDateString(), minutes: 60 });
  assert.equal(r.isNew, true);
  assert.equal(r.session.enforced, false);
  assert.equal(r.usage.minutes, 60);
});

test('usage resets on a new day', () => {
  const r = startSession(now, 15, null, { day: 'Mon Jan 01 2001', minutes: 60 });
  assert.equal(r.session.enforced, true);
  assert.equal(r.usage.minutes, 15);
});

test('test run is short and does not count', () => {
  const r = startSession(now, 15, null, null, true);
  assert.equal(r.session.until, now + 30_000);
  assert.equal(r.usage.minutes, 0);
});
