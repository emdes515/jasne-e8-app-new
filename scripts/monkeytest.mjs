#!/usr/bin/env node
/**
 * monkeytest.mjs — losowe przechodzenie po aplikacji w głąb (lekcje, zadania, modale, arkusze).
 * Każdy krok: wybierz losowy widoczny, niezasłonięty, aktywny przycisk → kliknij → zapisz reakcję i wyjątki JS.
 * Pomija akcje destrukcyjne (reset postępów, usuwanie konta, wylogowanie).
 *
 * Użycie: node scripts/monkeytest.mjs [baseUrl] [--steps 150] [--seed 1] [--size 390x844]
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, f) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : f);
const BASE = argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const STEPS = Number(opt('--steps', 150));
let seed = Number(opt('--seed', 1));
const [W, H] = opt('--size', '390x844').split('x').map(Number);
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const SKIP = /zresetuj|usuń konto|wyloguj|reset/i;
const browser = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].filter(Boolean).find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CANDIDATES = `(() => {
  const all = [...document.querySelectorAll('button, a[href^="/"], [role="button"], [role="tab"], summary, label:has(input)')];
  return all.map((el, i) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || el.disabled || el.closest('[aria-hidden="true"]')) return null;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !(hit === el || el.contains(hit))) return null;
    const label = (el.getAttribute('aria-label') || el.innerText || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 50);
    return { i, x, y, label };
  }).filter(Boolean);
})()`;
const SNAP = `document.body.innerText.length + ':' + document.querySelectorAll('*').length + ':' + location.href + ':' + document.body.innerText.slice(0, 300) + ':' + (document.activeElement?.outerHTML || '').slice(0, 80) + ':' + [...document.querySelectorAll('button,[role=radio],[role=tab],input')].map((b) => b.className + (b.getAttribute('aria-pressed') || '') + (b.getAttribute('aria-checked') || '') + (b.getAttribute('aria-selected') || '') + (b.checked ? 1 : 0)).join('|')`;

const port = 9700 + Math.floor(Math.random() * 90);
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--mute-audio', `--user-data-dir=${resolve(tmpdir(), `monkey-${Date.now()}`)}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
try {
  let v;
  for (let i = 0; i < 100 && !v; i++) { try { v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(150); } }
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 1; const pend = new Map(); const errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails?.text);
  });
  const send = (method, params = {}, sessionId) => new Promise((r) => { const msg = { id: id++, method, params, sessionId }; pend.set(msg.id, r); ws.send(JSON.stringify(msg)); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, S);
  await send('Runtime.enable', {}, S);
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 480 }, S);
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, S)).result?.value;
  const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, S); };

  await send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
  await sleep(4000);
  const stats = new Map(); // label -> { clicks, changes, errors }
  const log = [];
  for (let step = 0; step < STEPS; step++) {
    // Czasem przewiń, żeby trafić w elementy niżej.
    if (rand() < 0.25) await ev(`window.scrollBy(0, ${Math.round((rand() - 0.3) * H)}); true`);
    const cands = ((await ev(CANDIDATES)) ?? []).filter((c) => !SKIP.test(c.label));
    if (!cands.length) { await ev('history.back(); true'); await sleep(800); continue; }
    const c = cands[Math.floor(rand() * cands.length)];
    const before = await ev(SNAP);
    errors.length = 0;
    await click(c.x, c.y);
    await sleep(650);
    // Pole tekstowe? wpisz coś, żeby zadania otwarte też szły dalej.
    await ev(`(() => { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !a.value && a.type !== 'checkbox') { const set = Object.getOwnPropertyDescriptor(a.constructor.prototype, 'value').set; set.call(a, '12'); a.dispatchEvent(new Event('input', { bubbles: true })); } return true; })()`);
    const after = await ev(SNAP);
    const s = stats.get(c.label) ?? { clicks: 0, changes: 0, errors: [] };
    s.clicks++; if (before !== after) s.changes++; if (errors.length) s.errors.push(...errors);
    stats.set(c.label, s);
    log.push(`${step}\t${before !== after ? 'zmiana' : '—'}\t${c.label}${errors.length ? `\tBŁĄD: ${errors[0]}` : ''}`);
  }
  const dead = [...stats].filter(([, s]) => s.clicks >= 2 && s.changes === 0).map(([l, s]) => `${l} (${s.clicks}×)`);
  const withErrors = [...stats].filter(([, s]) => s.errors.length).map(([l, s]) => `${l}: ${[...new Set(s.errors)].join(' | ')}`);
  console.log(log.join('\n'));
  console.log(JSON.stringify({ steps: STEPS, distinctButtons: stats.size, deadCandidates: dead, jsErrors: withErrors }, null, 2));
} finally {
  child.kill();
}
