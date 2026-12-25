import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(() => srv.stop());

test('icebreaker_adds_card_for_both_users', async () => {
  const { a, b } = await srv.pair();
  const r = await srv.call('/api/icebreaker', { sid: a, lang: 'en' });
  assert.equal(r.status, 200); assert.equal(r.ok, true);
  const sa = await srv.call('/api/state?sid=' + a), sb = await srv.call('/api/state?sid=' + b);
  for (const s of [sa, sb]) {
    const card = s.messages.find(m => m.kind === 'icebreaker');
    assert.ok(card && card.text.length > 5, 'card present with text');
  }
  assert.equal(sa.messages.find(m => m.kind === 'icebreaker').text, sb.messages.find(m => m.kind === 'icebreaker').text);
});

test('icebreaker_bangla_pool_is_bangla_script', async () => {
  const { a, b } = await srv.pair();
  await srv.call('/api/icebreaker', { sid: a, lang: 'bn' });
  const s = await srv.call('/api/state?sid=' + b);
  assert.match(s.messages.find(m => m.kind === 'icebreaker').text, /[\u0980-\u09FF]/);
});

test('icebreaker_cooldown_returns_429', async () => {
  const { a } = await srv.pair();
  await srv.call('/api/icebreaker', { sid: a, lang: 'en' });
  const r = await srv.call('/api/icebreaker', { sid: a, lang: 'en' });
  assert.equal(r.status, 429); assert.equal(r.error, 'cooldown'); assert.ok(r.retryIn > 0 && r.retryIn <= 10000);
});

test('icebreaker_without_room_is_409', async () => {
  const solo = 'solo-' + Math.random();
  await srv.call('/api/join', { sid: solo, browserId: solo, interests: ['tech'] });
  const r = await srv.call('/api/icebreaker', { sid: solo, lang: 'en' });
  assert.equal(r.status, 409); assert.equal(r.error, 'no_room');
});

test('student_id_text_is_delivered', async () => {
  const { a } = await srv.pair();
  for (const text of ['my id is 2301012', '2301012', 'আমার আইডি 2301012']) {
    const r = await srv.call('/api/message', { sid: a, text });
    assert.equal(r.status, 200, text); assert.equal(r.ok, true, text); assert.equal(r.blocked, undefined, text);
  }
});

test('phone_name_and_handle_are_blocked', async () => {
  for (const text of ['01712345678', 'what is your name', '@rafi_254']) {
    const { a } = await srv.pair();
    const r = await srv.call('/api/message', { sid: a, text });
    assert.equal(r.blocked, true, text);
  }
});

test('id_exchange_endpoint_is_gone', async () => {
  const { a } = await srv.pair();
  const r = await srv.call('/api/id-exchange', { sid: a, action: 'request', studentId: '2301012' });
  assert.equal(r.status, 404);
  const s = await srv.call('/api/state?sid=' + a);
  assert.equal('exchange' in s, false);
});

test('static_allowlist_blocks_source_files', async () => {
  for (const p of ['/server.js', '/package.json', '/%2e%2e/server.js', '/../server.js', '/test/helpers.mjs', '/Dockerfile']) {
    const r = await fetch(srv.base + p); assert.equal(r.status, 404, p);
  }
  assert.equal((await fetch(srv.base + '/')).status, 200);
});
