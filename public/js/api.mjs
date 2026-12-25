export function visitorId() {
  try {
    let v = localStorage.getItem('uftbVisitor');
    if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('uftbVisitor', v); }
    return v;
  } catch { return 'anon-' + Math.random().toString(36).slice(2); }
}
export async function api(path, body) {
  try {
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    let json = {}; try { json = await r.json(); } catch { /* empty body */ }
    return { status: r.status, ...json };
  } catch { return { status: 0, error: 'network' }; }
}
