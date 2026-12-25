import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tabTitle, shouldNotify, shouldSuggest, lastSeenId, facebookShareUrl, isIosUa } from '../public/js/features.mjs';

test('tab_title_shows_the_unread_count_only_when_there_is_one', () => {
  assert.equal(tabTitle(0, '({n}) New message'), 'UFTB_strangers');
  assert.equal(tabTitle(3, '({n}) New message · UFTB_strangers'), '(3) New message · UFTB_strangers');
});
test('notify_only_when_the_tab_is_hidden_or_unfocused', () => {
  assert.equal(shouldNotify({ hidden: true, focused: true }), true);
  assert.equal(shouldNotify({ hidden: false, focused: false }), true);
  assert.equal(shouldNotify({ hidden: false, focused: true }), false);
});
test('suggest_after_20_seconds_of_silence_once', () => {
  const base = { now: 100000, lastActivity: 79000, ended: false, shown: false, peerTyping: false };
  assert.equal(shouldSuggest(base), true);
  assert.equal(shouldSuggest({ ...base, lastActivity: 85000 }), false, 'only 15 s of silence');
  assert.equal(shouldSuggest({ ...base, shown: true }), false);
  assert.equal(shouldSuggest({ ...base, ended: true }), false);
  assert.equal(shouldSuggest({ ...base, peerTyping: true }), false);
});
test('last_seen_id_is_the_newest_of_my_messages_the_partner_has_seen', () => {
  const mine = [{ id: 2 }, { id: 5 }, { id: 9 }, {}];
  assert.equal(lastSeenId(mine, 0), null);
  assert.equal(lastSeenId(mine, 5), 5);
  assert.equal(lastSeenId(mine, 8), 5);
  assert.equal(lastSeenId(mine, 99), 9);
});
test('facebook_share_url_encodes_the_link', () => {
  assert.equal(facebookShareUrl('https://x.test/?a=1&b=2'), 'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fx.test%2F%3Fa%3D1%26b%3D2');
});
test('ios_user_agent_detection', () => {
  assert.equal(isIosUa('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isIosUa('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), false);
});
test('service_worker_never_caches_the_api_or_admin', () => {
  const sw = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /startsWith\('\/api\/'\)/); assert.match(sw, /startsWith\('\/admin'\)/); assert.match(sw, /req\.method !== 'GET'/);
});
