// Shared probe harness: collects CSP violations, exposes a Run button, reports window.__probe.
window.__violations = [];
document.addEventListener('securitypolicyviolation', e => window.__violations.push({ directive: e.effectiveDirective, blocked: e.blockedURI, sample: (e.sample || '').slice(0, 80) }));
export function probe(name, fn) {
  const b = document.createElement('button'); b.id = 'run'; b.textContent = `Run ${name}`; document.body.append(b);
  const out = document.createElement('pre'); document.body.append(out);
  b.addEventListener('click', async () => {
    let res;
    try { res = await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 12s')), 12000))]); res = { ok: true, ...res }; }
    catch (e) { res = { ok: false, note: String(e && e.message || e).slice(0, 300) }; }
    await new Promise(r => setTimeout(r, 300));
    res.violationCount = window.__violations.length;
    window.__probe = res; out.textContent = JSON.stringify({ res, violations: window.__violations }, null, 2);
  });
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
