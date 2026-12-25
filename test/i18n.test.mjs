import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRINGS } from '../public/js/strings.mjs';
import { detectLang } from '../public/js/i18n.mjs';

const PUB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');

test('en_and_bn_have_identical_keys', () => {
  assert.deepEqual(Object.keys(STRINGS.bn).sort(), Object.keys(STRINGS.en).sort());
});
test('no_value_is_empty', () => {
  for (const l of ['en', 'bn']) for (const [k, v] of Object.entries(STRINGS[l])) assert.ok(v.trim().length > 0, `${l}.${k}`);
});
test('bn_values_contain_bengali_script', () => {
  for (const [k, v] of Object.entries(STRINGS.bn)) assert.match(v, /[\u0980-\u09FF]/, k);
});
test('no_value_contains_the_word_UI', () => {
  for (const l of ['en', 'bn']) for (const [k, v] of Object.entries(STRINGS[l])) assert.doesNotMatch(v, /\bUI\b/, `${l}.${k}`);
});
test('detectLang_prefers_saved_then_browser', () => {
  assert.equal(detectLang('en', 'bn-BD'), 'en');
  assert.equal(detectLang(null, 'bn-BD'), 'bn');
  assert.equal(detectLang(undefined, 'en-US'), 'en');
  assert.equal(detectLang('xx', ''), 'en');
});
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]); }
test('every_i18n_key_used_in_html_and_modules_exists', () => {
  const used = new Set();
  for (const f of walk(PUB).filter(f => /\.(html|mjs)$/.test(f) && !f.endsWith('strings.mjs'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/data-i18n(?:-placeholder|-aria|-html)?="([a-z0-9_]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/\bt\('([a-z0-9_]+)'/g)) used.add(m[1]);
    for (const m of src.matchAll(/\b(?:toast|titleKey|bodyKey|confirmKey|cancelKey|key)\s*[:(]\s*'([a-z0-9_]+)'/g)) used.add(m[1]);
  }
  const missing = [...used].filter(k => !(k in STRINGS.en));
  assert.deepEqual(missing, []);
});
