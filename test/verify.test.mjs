import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.mjs';

test('email_verification_flow_gates_joining', async () => {
  const s = await startServer({ REQUIRE_VERIFICATION: 'true', EMAIL_MODE: 'console', HASH_SECRET: 'test-secret', EMAIL_DOMAINS: 'uftb.ac.bd' });
  try {
    assert.equal((await s.call('/api/join', { sid: 'x1', browserId: 'x1' })).status, 401, 'join needs a token');
    assert.equal((await s.call('/api/verify/request', { email: 'someone@gmail.com' })).status, 400, 'wrong domain');
    assert.equal((await s.call('/api/verify/request', { email: 'rafi@uftb.ac.bd' })).status, 200);
    await new Promise(r => setTimeout(r, 150));
    const code = /rafi@uftb\.ac\.bd: (\d{6})/.exec(s.logs())[1];
    assert.equal((await s.call('/api/verify/confirm', { email: 'rafi@uftb.ac.bd', code: '000000' })).status, 400, 'wrong code');
    const ok = await s.call('/api/verify/confirm', { email: 'rafi@uftb.ac.bd', code });
    assert.equal(ok.status, 200); assert.ok(ok.token);
    assert.equal((await s.call('/api/join', { sid: 'x2', browserId: 'x2', token: ok.token })).status, 200, 'join with token');
    assert.equal((await s.call('/api/join', { sid: 'x3', browserId: 'x3', token: ok.token + 'x' })).status, 401, 'forged token');
  } finally { s.stop(); }
});
