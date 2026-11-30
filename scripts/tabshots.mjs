#!/usr/bin/env node
/**
 * tabshots.mjs — zrzut każdej zakładki w obu motywach.
 * Użycie: node scripts/tabshots.mjs [baseUrl] [--size 390x844] [--out .impeccable/review/tabs]
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, f) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : f);
const BASE = argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const [W, H] = opt('--size', '390x844').split('x').map(Number);
const OUT = opt('--out', '.impeccable/review/tabs');
const TABS = { start: 'Start', learn: 'Nauka', vault: 'Powtórki', exam: 'Egzamin', ranking: 'Ranking', profile: 'Profil' };
const browser = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].filter(Boolean).find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = 9800 + Math.floor(Math.random() * 90);
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', `--user-data-dir=${resolve(tmpdir(), `tabshots-${Date.now()}`)}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
try {
  let v;
  for (let i = 0; i < 100 && !v; i++) { try { v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(150); } }
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 1; const pend = new Map(); const ls = new Set();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } else ls.forEach((l) => l(m)); });
  const send = (method, params = {}, sessionId) => new Promise((r) => { const msg = { id: id++, method, params, sessionId }; pend.set(msg.id, r); ws.send(JSON.stringify(msg)); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, S);
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 480 }, S);
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, S)).result?.value;
  mkdirSync(OUT, { recursive: true });

  for (const theme of ['dark', 'light']) {
    await send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
    for (let i = 0; i < 80; i++) { if (await ev(`[...document.querySelectorAll('nav button, aside button')].some((b) => b.innerText.trim() === 'Start' && b.getBoundingClientRect().width > 0)`)) break; await sleep(250); }
    await sleep(3000); // paczki treści (lekcje, liczniki) ładują się asynchronicznie po starcie
    for (const [tab, label] of Object.entries(TABS)) {
      await ev(`(() => { const b = [...document.querySelectorAll('nav button, aside button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} && el.getBoundingClientRect().width > 0); b?.click(); return !!b; })()`);
      for (let i = 0; i < 40; i++) { if (await ev(`[...document.querySelectorAll('nav button[aria-current], aside button[aria-current]')].some((b) => b.innerText.trim() === ${JSON.stringify(label)})`)) break; await sleep(200); }
      await sleep(900);
      await ev(`(() => { const r = document.documentElement; r.setAttribute('data-theme', ${JSON.stringify(theme)}); r.classList.toggle('dark', ${theme === 'dark'}); window.scrollTo(0, 0); return true; })()`);
      // Przed zrzutem: aktywna zakładka + nagłówek treści (nie ekran ładowania). Gdy aplikacja się przemontuje, kliknij zakładkę jeszcze raz.
      for (let i = 0; i < 60; i++) {
        const ready = await ev(`[...document.querySelectorAll('nav button[aria-current], aside button[aria-current]')].some((b) => b.innerText.trim() === ${JSON.stringify(label)}) && !!document.querySelector('main h1, main h2, h1')`);
        if (ready) break;
        if (i % 10 === 9) await ev(`(() => { const b = [...document.querySelectorAll('nav button, aside button')].find((el) => el.innerText.trim() === ${JSON.stringify(label)} && el.getBoundingClientRect().width > 0); b?.click(); return true; })()`);
        await sleep(300);
      }
      await sleep(600);
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, S);
      const file = join(OUT, `${W}-${theme}-${tab}.png`);
      writeFileSync(file, Buffer.from(shot.data, 'base64'));
      console.log(file);
    }
  }
} finally {
  child.kill();
}
