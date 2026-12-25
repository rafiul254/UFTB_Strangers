import { spawn } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); });
    s.on('error', reject);
  });
}

export async function startServer(env = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), JOIN_LIMIT: '100000', ...env }, stdio: ['ignore', 'pipe', 'ignore'] });
  let log = ''; child.stdout.on('data', d => { log += d; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + '/health'); if (r.ok) break; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 100));
  }
  const call = async (p, body, headers = {}) => {
    const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
    let json = {}; try { json = await r.json(); } catch { /* not json */ }
    return { status: r.status, ...json };
  };
  let n = 0;
  const pair = async () => {
    const a = `A${++n}-${Math.random()}`, b = `B${n}-${Math.random()}`;
    await call('/api/join', { sid: a, browserId: a }); await call('/api/join', { sid: b, browserId: b });
    await call('/api/state?sid=' + a); // matching happens on poll
    return { a, b };
  };
  return { base, call, pair, logs: () => log, stop: () => child.kill() };
}
