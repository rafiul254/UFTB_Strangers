import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectOptions, INTEREST_IDS, MAX_INTERESTS } from '../public/js/options.mjs';

test('interests_are_capped_at_six', () => {
  const r = collectOptions({ selected: INTEREST_IDS.slice(0, 8) });
  assert.equal(MAX_INTERESTS, 6); assert.equal(r.interests.length, 6);
});
test('unknown_and_duplicate_interests_are_dropped', () => {
  assert.deepEqual(collectOptions({ selected: ['tech', 'tech', 'nope', 'music'] }).interests, ['tech', 'music']);
});
test('department_must_be_in_the_allowed_list', () => {
  assert.deepEqual(collectOptions({ dept: 'XYZ', deptPref: 'same', allowedDepts: ['IRE', 'CSE'] }), { interests: [], dept: '', deptPref: 'any' });
});
test('valid_department_keeps_a_valid_preference', () => {
  assert.deepEqual(collectOptions({ dept: 'IRE', deptPref: 'different', allowedDepts: ['IRE'] }), { interests: [], dept: 'IRE', deptPref: 'different' });
  assert.equal(collectOptions({ dept: 'IRE', deptPref: 'weird', allowedDepts: ['IRE'] }).deptPref, 'any');
});
