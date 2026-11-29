#!/usr/bin/env node
/**
 * presstest.mjs — przyciski działają przy wciśnięciu, dokładnie raz, a przewijanie palcem nic nie klika.
 * Użycie: node scripts/presstest.mjs [baseUrl=http://localhost:3000]
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const browser = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].filter(Boolean).find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9700 + Math.floor(Math.random() * 90);
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--mute-audio', `--user-data-dir=${resolve(tmpdir(), `presstest-${Date.now()}`)}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
let failed = 0;
const check = (name, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` (jest ${actual}, ma być ${expected})`}`);
};
try {
  let v;
  for (let i = 0; i < 100 && !v; i++) { try { v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(150); } }
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 1; const pend = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pend.set(id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id: id++, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, S);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, S);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true }, S);
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, S)).result?.value;
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, S);
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }, S);
  const load = async () => {
    await send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
    await sleep(500);
    for (let i = 0; i < 80 && !(await ev(`!!document.querySelector('nav button[aria-current]')`)); i++) await sleep(250);
    await sleep(2000);
    await ev(`document.querySelectorAll('nextjs-portal').forEach((n) => n.remove())`);
  };
  // Przycisk kontrolny w normalnym przepływie <main>, licznik kliknięć w window.__n.
  const probe = async (attrs = '') => {
    await ev(`(() => { document.getElementById('pt')?.remove(); document.querySelector('main').insertAdjacentHTML('afterbegin', '<button id="pt" type="button" style="display:block;width:200px;height:60px" ${attrs}>test</button>'); window.__n = 0; document.getElementById('pt').addEventListener('click', () => window.__n++); scrollTo(0, 0); })()`);
    await sleep(150);
    return ev(`(() => { const r = document.getElementById('pt').getBoundingClientRect(); return { x: r.left + 100, y: r.top + 30 }; })()`);
  };
  const n = () => ev('window.__n');

  await load();
  let p = await probe();
  await mouse('mousePressed', p.x, p.y); check('mysz: działa przy wciśnięciu', await n(), 1);
  await mouse('mouseReleased', p.x, p.y); await sleep(100); check('mysz: puszczenie nie klika drugi raz', await n(), 1);
  await mouse('mousePressed', p.x, p.y); await mouse('mouseReleased', p.x, p.y); check('mysz: drugi klik liczy się raz', await n(), 2);

  check('mysz: bez pierścienia fokusu', await ev(`getComputedStyle(document.getElementById('pt')).outlineStyle`), 'none');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift' }, S); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift' }, S);
  check('klawiatura: pierścień fokusu widoczny', await ev(`(document.activeElement.id === 'pt') && getComputedStyle(document.getElementById('pt')).outlineStyle`), 'solid');

  p = await probe('disabled');
  await mouse('mousePressed', p.x, p.y); await mouse('mouseReleased', p.x, p.y); check('wyłączony przycisk nie działa', await n(), 0);

  p = await probe('data-press=release');
  await mouse('mousePressed', p.x, p.y); check('data-press=release: nic przy wciśnięciu', await n(), 0);
  await mouse('mouseReleased', p.x, p.y); await sleep(100); check('data-press=release: działa po puszczeniu', await n(), 1);

  p = await probe();
  await ev(`document.getElementById('pt').focus()`);
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined }, S);
  check('klawiatura: Enter działa raz', await n(), 1);

  p = await probe();
  await touch('touchStart', p.x, p.y); await sleep(160); check('dotyk: działa przed puszczeniem', await n(), 1);
  await touch('touchEnd'); await sleep(400); check('dotyk: puszczenie nie klika drugi raz', await n(), 1);
  p = await probe();
  await touch('touchStart', p.x, p.y); await touch('touchEnd'); await sleep(400); check('dotyk: szybkie stuknięcie liczy się raz', await n(), 1);
  p = await probe();
  await touch('touchStart', p.x, p.y);
  for (let i = 1; i <= 10; i++) await touch('touchMove', p.x, p.y - i * 15);
  await touch('touchEnd'); await sleep(400); check('dotyk: przewijanie nie klika', await n(), 0);

  p = await probe();
  await ev(`(() => { const s = document.createElement('div'); s.id = 'ps'; s.style.cssText = 'overflow-x:auto;width:220px'; const b = document.getElementById('pt'); b.before(s); s.append(b); b.style.width = '900px'; })()`);
  await touch('touchStart', p.x, p.y); await sleep(160); check('poziomy pasek: dotyk nie klika od razu', await n(), 0);
  for (let i = 1; i <= 10; i++) await touch('touchMove', p.x - i * 12, p.y);
  await touch('touchEnd'); await sleep(400); check('poziomy pasek: przewijanie nie klika', await n(), 0);
  await ev(`document.getElementById('ps').remove()`);

  // Prawdziwe przyciski aplikacji
  await load();
  const find = (label) => ev(`(() => { const b = [...document.querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') || el.innerText).trim().startsWith(${JSON.stringify(label)}) && el.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  const at = async (label) => { for (let i = 0; i < 40; i++) { const hit = await find(label); if (hit) return hit; await sleep(250); } throw new Error(`brak przycisku: ${label}`); };
  p = await at('Nauka');
  await touch('touchStart', p.x, p.y); await sleep(40);
  check('dolny pasek: zakładka zmienia się przy dotknięciu', await ev(`document.querySelector('nav button[aria-current]').innerText.trim()`), 'Nauka');
  await touch('touchEnd'); await sleep(400);
  p = await at('Zmień przedmiot');
  await mouse('mousePressed', p.x, p.y); await sleep(300);
  check('okno otwiera się przy wciśnięciu', await ev(`!!document.querySelector('dialog[open]')`), true);
  await mouse('mouseReleased', p.x, p.y); await sleep(500);
  check('okno zostaje otwarte po puszczeniu', await ev(`!!document.querySelector('dialog[open]')`), true);
  check('fokus jest w oknie', await ev(`!!document.activeElement.closest('dialog[open]')`), true);
  p = await at('Zamknij panel');
  await mouse('mousePressed', p.x, p.y); await mouse('mouseReleased', p.x, p.y); await sleep(500);
  check('po zamknięciu fokus wraca na przycisk', await ev(`(document.activeElement.getAttribute('aria-label') || '').startsWith('Zmień przedmiot')`), true);
  p = await at('Zmień przedmiot');
  await mouse('mousePressed', p.x, p.y); await mouse('mouseReleased', p.x, p.y); await sleep(500);
  p = await at('Język polski');
  await mouse('mousePressed', p.x, p.y); await sleep(300); await mouse('mouseReleased', p.x, p.y); await sleep(500);
  check('zmiana przedmiotu ustawia kolor', await ev('document.documentElement.dataset.subject'), 'polish');
} finally {
  child.kill();
}
console.log(failed ? `WYNIK: ${failed} błędów` : 'WYNIK: PASS');
process.exitCode = failed ? 1 : 0;
