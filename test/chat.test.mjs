import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTime, isNearBottom, endedKey, sendOutcome, iceOutcome, shouldShowPill } from '../public/js/format.mjs';
import { errorKey, verifyErrorKey } from '../public/js/errors.mjs';

test('format_time_is_localised', () => {
  const ms = Date.UTC(2026, 11, 20, 9, 5);
  assert.match(formatTime(ms, 'en', 'UTC'), /9:05/);
  assert.match(formatTime(ms, 'bn', 'UTC'), /[\u09E6-\u09EF]/);
});
test('is_near_bottom_uses_a_slack', () => {
  assert.equal(isNearBottom({ scrollTop: 900, scrollHeight: 1000, clientHeight: 100 }), true);
  assert.equal(isNearBottom({ scrollTop: 850, scrollHeight: 1000, clientHeight: 100 }), true);
  assert.equal(isNearBottom({ scrollTop: 300, scrollHeight: 1000, clientHeight: 100 }), false);
});
test('new_pill_only_when_scrolled_up_with_unread', () => {
  assert.equal(shouldShowPill({ nearBottom: true, unread: 3 }), false);
  assert.equal(shouldShowPill({ nearBottom: false, unread: 0 }), false);
  assert.equal(shouldShowPill({ nearBottom: false, unread: 2 }), true);
});
test('ended_reason_maps_to_string_key', () => {
  assert.equal(endedKey('skip'), 'end_skip');
  for (const r of ['name', 'location', 'social', 'contact', 'filter']) assert.equal(endedKey(r), 'end_filter');
  assert.equal(endedKey('lost'), 'end_lost');
  for (const r of ['block', 'report', 'leave', 'inactive', 'whatever', undefined]) assert.equal(endedKey(r), 'end_left');
});
test('send_outcome_classifies_server_replies', () => {
  assert.equal(sendOutcome({ status: 200, ok: true }), 'ok');
  assert.equal(sendOutcome({ status: 200, blocked: true, reason: 'name' }), 'filtered');
  assert.equal(sendOutcome({ status: 409 }), 'ended');
  assert.equal(sendOutcome({ status: 429 }), 'slow');
  assert.equal(sendOutcome({ status: 0, error: 'network' }), 'error');
  assert.equal(sendOutcome({ status: 500 }), 'error');
});
test('icebreaker_outcome_classifies_server_replies', () => {
  assert.equal(iceOutcome({ status: 200, ok: true }), 'ok');
  assert.equal(iceOutcome({ status: 429, error: 'cooldown' }), 'cooldown');
  assert.equal(iceOutcome({ status: 409, error: 'no_room' }), 'ended');
  assert.equal(iceOutcome({ status: 0 }), 'error');
});
test('error_codes_map_to_string_keys', () => {
  assert.equal(errorKey(0, 'network'), 'err_network');
  assert.equal(errorKey(429), 'err_busy');
  assert.equal(errorKey(503), 'err_full');
  assert.equal(errorKey(500), 'err_generic');
  assert.equal(verifyErrorKey(400), 'verify_bad');
  assert.equal(verifyErrorKey(429), 'err_busy');
  assert.equal(verifyErrorKey(0), 'err_network');
  assert.equal(verifyErrorKey(502), 'err_generic');
});
