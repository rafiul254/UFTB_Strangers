import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(() => srv.stop());

test('typing_is_visible_to_the_partner_only_and_clears_on_send', async () => {
  const { a, b } = await srv.pair();
  assert.equal((await srv.call('/api/typing', { sid: a })).ok, true);
  assert.equal((await srv.call('/api/state?sid=' + b)).peerTyping, true);
  assert.equal((await srv.call('/api/state?sid=' + a)).peerTyping, false);
  await srv.call('/api/message', { sid: a, text: 'hi' });
  assert.equal((await srv.call('/api/state?sid=' + b)).peerTyping, false);
});

test('message_ids_increase_and_seen_marks_them', async () => {
  const { a, b } = await srv.pair();
  const m1 = await srv.call('/api/message', { sid: a, text: 'one' }), m2 = await srv.call('/api/message', { sid: a, text: 'two' });
  assert.ok(Number.isInteger(m1.id) && m2.id > m1.id);
  assert.equal((await srv.call('/api/state?sid=' + a)).peerSeen, 0, 'nothing seen yet');
  await srv.call('/api/state?sid=' + b);
  assert.equal((await srv.call('/api/seen', { sid: b })).ok, true);
  const s = await srv.call('/api/state?sid=' + a);
  assert.ok(s.peerSeen >= m2.id, 'partner saw both messages');
  assert.equal((await srv.call('/api/state?sid=' + b)).peerSeen, 0, 'seen is per person');
});

test('typing_and_seen_without_a_room_are_409', async () => {
  const solo = 'solo-' + Math.random();
  await srv.call('/api/join', { sid: solo, browserId: solo, interests: ['tech'] });
  assert.equal((await srv.call('/api/typing', { sid: solo })).status, 409);
  assert.equal((await srv.call('/api/seen', { sid: solo })).status, 409);
});

test('icebreakers_endpoint_returns_distinct_questions_in_the_right_language', async () => {
  const en = await srv.call('/api/icebreakers?lang=en&n=3');
  assert.equal(en.questions.length, 3); assert.equal(new Set(en.questions).size, 3);
  const bn = await srv.call('/api/icebreakers?lang=bn&n=3');
  for (const q of bn.questions) assert.match(q, /[\u0980-\u09FF]/);
  assert.equal((await srv.call('/api/icebreakers?lang=en&n=99')).questions.length, 5, 'clamped to 5');
});

test('manifest_icons_and_service_worker_are_served', async () => {
  const mr = await fetch(srv.base + '/manifest.webmanifest');
  assert.equal(mr.status, 200); assert.match(mr.headers.get('content-type'), /application\/manifest\+json/);
  const m = await mr.json();
  assert.equal(m.display, 'standalone'); assert.equal(m.start_url, '/'); assert.ok(m.name && m.short_name && m.theme_color && m.background_color);
  const sizes = m.icons.map(i => i.sizes); assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some(i => String(i.purpose).includes('maskable')), 'has a maskable icon');
  for (const i of m.icons) { const r = await fetch(srv.base + i.src); assert.equal(r.status, 200, i.src); assert.equal(r.headers.get('content-type'), 'image/png'); }
  const sw = await fetch(srv.base + '/sw.js');
  assert.equal(sw.status, 200); assert.match(sw.headers.get('content-type'), /javascript/); assert.match(sw.headers.get('cache-control'), /no-cache/);
  assert.match(await (await fetch(srv.base + '/')).text(), /rel="manifest"/);
});

test('share_and_preview_images_exist', async () => {
  for (const p of ['/img/share-story.png', '/img/og-image.png']) { const r = await fetch(srv.base + p); assert.equal(r.status, 200, p); assert.equal(r.headers.get('content-type'), 'image/png'); }
  assert.match(await (await fetch(srv.base + '/')).text(), /property="og:image"/);
});
