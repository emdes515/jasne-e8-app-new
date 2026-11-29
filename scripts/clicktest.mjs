#!/usr/bin/env node
/**
 * clicktest.mjs — przeklikuje każdy widoczny przycisk na każdej zakładce.
 *
 * Dla każdego przycisku: czysty stan (localStorage.clear + ?autostart=1) → zakładka →
 * sprawdzenie, czy nic go nie zasłania (elementFromPoint) → prawdziwy klik myszą (CDP) →
 * czy coś się zmieniło na stronie i czy nie poleciał wyjątek JS.
 *
 * Użycie: node scripts/clicktest.mjs [baseUrl=http://localhost:3000] [--size 390x844] [--tabs start,learn] [--out raport.json]
 */
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};
const BASE = argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const [W, H] = opt('--size', '390x844').split('x').map(Number);
const TABS = opt('--tabs', 'start,learn,vault,exam,ranking,profile').split(',');
const OUT = opt('--out', null);
const TAB_LABEL = { start: 'Start', learn: 'Nauka', vault: 'Powtórki', exam: 'Egzamin', ranking: 'Ranking', profile: 'Profil' };

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cdpClient(ws) {
  let id = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else for (const l of listeners) l(m);
  });
  return {
    send: (method, params = {}, sessionId) =>
      new Promise((res, rej) => {
        const msg = { id: id++, method, params };
        if (sessionId) msg.sessionId = sessionId;
        pending.set(msg.id, { resolve: res, reject: rej });
        ws.send(JSON.stringify(msg));
      }),
    on: (l) => (listeners.add(l), () => listeners.delete(l)),
  };
}

// Widoczne, klikalne elementy w głównej treści (bez nawigacji globalnej, którą testujemy osobno).
const LIST_TARGETS = `(() => {
  const els = [...document.querySelectorAll('button, a[href], [role="button"], summary, input[type="checkbox"], input[type="radio"], select')];
  return els.map((el, index) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const visible = r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[aria-hidden="true"]');
    const label = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 60);
    return { index, label, visible, disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true', w: Math.round(r.width), h: Math.round(r.height) };
  });
})()`;

const PROBE = (index) => `(() => {
  const el = [...document.querySelectorAll('button, a[href], [role="button"], summary, input[type="checkbox"], input[type="radio"], select')][${index}];
  if (!el) return null;
  document.querySelectorAll('nextjs-portal').forEach((n) => { n.style.display = 'none'; });
  el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  // Wskaźnik dev Next.js jest ukrywany przed testem, żeby nie przechwytywał kliknięć.
  const covered = !(hit && (hit === el || el.contains(hit)));
  return { x, y, covered, coveredBy: covered && hit ? (hit.tagName.toLowerCase() + '.' + String(hit.className).slice(0, 60)) : null };
})()`;

const SNAPSHOT = `(() => document.body.innerText.length + ':' + document.querySelectorAll('*').length + ':' + location.href + ':' + document.body.innerText.slice(0, 400) + ':' + [...document.querySelectorAll('button,[role=radio],[role=tab],input')].map((b) => b.className + (b.getAttribute('aria-pressed') || '') + (b.getAttribute('aria-checked') || '') + (b.getAttribute('aria-selected') || '') + (b.checked ? 1 : 0)).join('|'))()`;

async function main() {
  const browser = BROWSERS.find((b) => existsSync(b));
  if (!browser) throw new Error('Brak Chrome/Edge (ustaw CHROME_PATH).');
  const port = 9900 + Math.floor(Math.random() * 90);
  const child = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio', `--user-data-dir=${resolve(tmpdir(), `clicktest-${Date.now()}`)}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let version;
    for (let i = 0; i < 100 && !version; i++) {
      try { version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(150); }
    }
    const ws = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r, { once: true }));
    const cdp = cdpClient(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: S } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    cdp.on((m) => {
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails?.text);
    });
    await cdp.send('Page.enable', {}, S);
    await cdp.send('Runtime.enable', {}, S);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 480 }, S);
    const evaluate = async (expression) => (await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, S)).result?.value;
    const click = async (x, y) => {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, S);
      }
    };

    async function fresh(tab) {
      await cdp.send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
      await sleep(400);
      await evaluate('localStorage.clear(); sessionStorage.clear(); true');
      const loaded = new Promise((r) => { const off = cdp.on((m) => { if (m.method === 'Page.loadEventFired') { off(); r(); } }); setTimeout(r, 15000); });
      await cdp.send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
      await loaded;
      for (let i = 0; i < 40; i++) {
        if (await evaluate(`!!document.querySelector('nav button[aria-current], nav button')`)) break;
        await sleep(250);
      }
      await sleep(700);
      if (tab !== 'start') {
        let pos = null;
        for (let i = 0; i < 20 && !pos; i++) {
          pos = await evaluate(`(() => {
          const b = [...document.querySelectorAll('nav button, aside button')].find((el) => el.innerText.trim() === ${JSON.stringify(TAB_LABEL[tab])} && el.getBoundingClientRect().width > 0);
          if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        })()`);
          if (!pos) await sleep(300);
        }
        if (!pos) return false;
        await click(pos.x, pos.y);
        await sleep(900);
      }
      return true;
    }

    // Autotest: wstawiony martwy przycisk MUSI zostać wykryty, żywy — nie.
    await fresh('start');
    for (const [kind, js, expect] of [['martwy', '', true], ['żywy', "b.onclick = () => { b.textContent = 'zmiana'; }", false]]) {
      const p = await evaluate(`(() => { const b = document.createElement('button'); b.textContent = 'test'; b.style.cssText = 'position:fixed;top:200px;left:40px;width:80px;height:48px;z-index:99999'; ${js}; document.body.append(b); window.__t = b; return true; })()`);
      await sleep(300);
      const a = await evaluate(SNAPSHOT); await click(80, 224); await sleep(700); const b = await evaluate(SNAPSHOT);
      await evaluate('window.__t.remove()');
      if (typeof a !== 'string' || (a === b) !== expect) throw new Error(`autotest: ${kind} przycisk oceniony źle`);
      console.error(`autotest ${kind}: ok`);
    }

    const report = [];
    for (const tab of TABS) {
      if (!(await fresh(tab))) { report.push({ tab, label: '(zakładka)', result: 'tab-missing' }); continue; }
      const targets = (await evaluate(LIST_TARGETS)).filter((t) => t.visible);
      console.error(`[${tab}] ${targets.length} elementów`);
      for (const t of targets) {
        if (!(await fresh(tab))) { report.push({ tab, label: t.label, result: 'tab-missing' }); continue; }
        errors.length = 0;
        const probe = await evaluate(PROBE(t.index));
        if (!probe) { report.push({ tab, ...t, result: 'missing-after-reload' }); continue; }
        await sleep(150);
        const p2 = await evaluate(PROBE(t.index));
        const idle = await evaluate(SNAPSHOT);
        await sleep(700);
        const before = await evaluate(SNAPSHOT); // różny od idle = strona zmienia się sama, 'ok' nic nie znaczy
        await click(p2.x, p2.y);
        await sleep(700);
        const after = await evaluate(SNAPSHOT);
        const small = t.w < 44 || t.h < 44;
        const result = t.disabled ? 'disabled' : p2.covered ? 'covered' : errors.length ? 'js-error' : before === after ? 'no-change' : idle !== before ? 'unstable' : 'ok';
        report.push({ tab, label: t.label, index: t.index, result, size: `${t.w}x${t.h}`, small, coveredBy: p2.coveredBy, errors: [...errors] });
        if (result !== 'ok') console.error(`  ${result.padEnd(10)} ${t.label}${p2.coveredBy ? ` (pod: ${p2.coveredBy})` : ''}${errors[0] ? ` — ${errors[0]}` : ''}`);
      }
    }
    const summary = report.reduce((acc, r) => ((acc[r.result] = (acc[r.result] ?? 0) + 1), acc), {});
    console.log(JSON.stringify({ size: `${W}x${H}`, summary, problems: report.filter((r) => r.result !== 'ok'), smallTargets: report.filter((r) => r.small).map((r) => `${r.tab}: ${r.label} ${r.size}`) }, null, 2));
    if (OUT) writeFileSync(OUT, JSON.stringify(report, null, 2));
  } finally {
    child.kill();
  }
}

main().catch((e) => { console.error(`Błąd: ${e.message}`); process.exitCode = 1; });
