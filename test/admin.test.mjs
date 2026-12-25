import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.mjs';

test('admin_is_disabled_without_a_token', async () => {
  const s = await startServer();
  try { assert.equal((await s.call('/api/admin/overview')).status, 404); } finally { s.stop(); }
});

test('admin_requires_the_bearer_token_and_returns_the_overview_shape', async () => {
  const s = await startServer({ ADMIN_TOKEN: 'secret-token-123' });
  try {
    assert.equal((await s.call('/api/admin/overview')).status, 401);
    assert.equal((await s.call('/api/admin/overview', null, { Authorization: 'Bearer wrong' })).status, 401);
    const { a, b } = await s.pair();
    await s.call('/api/message', { sid: a, text: 'hello there' });
    await s.call('/api/action', { sid: b, action: 'report', reason: 'harassment' });
    const o = await s.call('/api/admin/overview', null, { Authorization: 'Bearer secret-token-123' });
    assert.equal(o.status, 200);
    for (const k of ['presence', 'waiting', 'activeRooms', 'reports', 'bans']) assert.ok(k in o, k);
    assert.equal(o.reports.length, 1);
    assert.equal(o.reports[0].reason, 'harassment');
    assert.ok(o.reports[0].snapshot.some(m => m.text === 'hello there'));
    const ban = await s.call('/api/admin/ban', { reportId: o.reports[0].id }, { Authorization: 'Bearer secret-token-123' });
    assert.equal(ban.ok, true);
    assert.equal((await s.call('/api/admin/overview', null, { Authorization: 'Bearer secret-token-123' })).bans.length, 1);
  } finally { s.stop(); }
});

test('admin_page_is_served', async () => {
  const s = await startServer({ ADMIN_TOKEN: 'x' });
  try {
    const r = await fetch(s.base + '/admin'); assert.equal(r.status, 200);
    assert.match(await r.text(), /themeBtn/);
  } finally { s.stop(); }
});
