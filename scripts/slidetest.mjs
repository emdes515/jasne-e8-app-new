#!/usr/bin/env node
/**
 * slidetest.mjs — przeklikuje każdy slajd każdej lekcji z public/lessons.
 * Sprawdza wzory, szerokość ekranu, przyciski, oryginalne strony arkuszy, „Znajdź błąd” i start zadań.
 * Lekcje poza startowymi wymagają konta, więc potrzebny jest build testowy z hasStudentAccount = true.
 *
 * Użycie: node scripts/slidetest.mjs <baseUrl> [--only math_ch01] [--size 390x844] [--out raport.json]
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, f) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : f);
const BASE = argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3400';
const [W, H] = opt('--size', '390x844').split('x').map(Number);
const ONLY = opt('--only', '');
const SUBJECT = { math: 'math', pol: 'polish', eng: 'english' };
const browser = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome'].filter(Boolean).find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9600 + Math.floor(Math.random() * 90);
const child = spawn(browser, ['--headless=new', '--disable-gpu', '--mute-audio', `--user-data-dir=${resolve(tmpdir(), `slidetest-${Date.now()}`)}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
const problems = [];
const stats = { lessons: 0, slides: 0, presses: 0 };
try {
  let v;
  for (let i = 0; i < 100 && !v; i++) { try { v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(150); } }
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 1; const pend = new Map(); let errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text);
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pend.set(id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id: id++, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, S); await send('Runtime.enable', {}, S);
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 480 }, S);
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, S)).result?.value;
  const until = async (expression, ms = 4000) => { for (let t = 0; t < ms; t += 80) { if (await ev(expression)) return true; await sleep(80); } return false; };
  // Prawdziwe wciśnięcie myszą w środek elementu wybranego wyrażeniem JS.
  const press = async (pick) => {
    const p = await ev(`(() => { const el = ${pick}; if (!el || el.disabled) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, ok: !!hit && (hit === el || el.contains(hit)) }; })()`);
    if (!p) return false;
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }, S);
    stats.presses++;
    await sleep(90);
    return p.ok;
  };
  const button = (text) => `[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith(${JSON.stringify(text)}))`;
  const pos = `Number(document.querySelector('[role=progressbar][aria-label="Postęp lekcji"]')?.getAttribute('aria-valuenow') ?? 0)`;

  await send('Page.navigate', { url: `${BASE}/?autostart=1` }, S);
  await until(`!!document.querySelector('nav button[aria-current]')`, 20000);
  await sleep(1500);
  const base = JSON.parse(await ev(`localStorage.getItem('jasne-e8:state') ?? localStorage.getItem('jasne-e8-app:state')`));

  for (const file of readdirSync('public/lessons').filter((f) => f.endsWith('.json') && f.includes(ONLY)).sort()) {
    const pack = JSON.parse(readFileSync(`public/lessons/${file}`, 'utf8'));
    const subject = SUBJECT[file.split('_')[0]];
    for (const lesson of pack.lessons) {
      const bad = (slide, text) => { problems.push(`${file} ${lesson.lessonId} #${slide}: ${text}`); };
      errors = [];
      const root = structuredClone(base);
      const st = root.state ?? root;
      Object.assign(st, { onboardingCompleted: true, activeSubject: subject, openTheory: { lessonId: lesson.lessonId, review: false }, theoryCards: {}, hearts: 5, taskSessionPaused: true });
      delete st.activeSession;
      const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('jasne-e8-app:state', ${JSON.stringify(JSON.stringify(root))})` }, S);
      await send('Page.navigate', { url: `${BASE}/?autostart=1&t=${stats.lessons}` }, S);
      const opened = await until(`!!document.querySelector('[data-slide]')`, 25000);
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }, S);
      stats.lessons++;
      if (!opened) { bad(0, 'lekcja się nie otworzyła'); continue; }
      await sleep(250);
      for (let i = 0; i < lesson.slides.length; i++) {
        const slide = lesson.slides[i];
        stats.slides++;
        const n = i + 1;
        if (!(await until(`${pos} === ${n}`))) { bad(n, `zły numer slajdu (${await ev(pos)})`); break; }
        if ((await ev(`document.querySelector('[data-slide]').dataset.slide`)) !== slide.type) bad(n, 'zły typ slajdu');
        if (await ev(`document.querySelector('main .katex-error') !== null`)) bad(n, 'błąd wzoru KaTeX');
        if (await ev(`/(^|[^\\\\])\\$/.test(document.querySelector('[data-slide]').innerText)`)) bad(n, 'surowy znak $');
        const over = await ev(`document.documentElement.scrollWidth - innerWidth`);
        if (over > 1) bad(n, `strona szersza od ekranu o ${over} px`);
        if (slide.type === 'cke') {
          if (!(await ev(`/Egzamin ósmoklasisty · .+ · (kwiecień|maj|czerwiec) 20\\d\\d · zadanie /.test(document.querySelector('[data-slide]').innerText)`))) bad(n, 'brak podpisu arkusza');
          if (!slide.source.page) bad(n, 'brak strony oryginału');
          else {
            if (!slide.originalOpen && !(await press(button('Zobacz oryginalną')))) bad(n, 'przycisk oryginału zasłonięty lub brak');
            if (!(await until(`(() => { const i = document.querySelector('[data-slide] img[src^="/cke/"]'); return !!i && i.complete && i.naturalWidth > 500; })()`, 6000))) bad(n, 'oryginalna strona się nie wczytała');
            if (!(await press(button('Ukryj stronę')))) bad(n, 'nie działa „Ukryj stronę”');
            else if (await ev(`!!document.querySelector('[data-slide] img[src^="/cke/"]')`)) bad(n, 'strona się nie ukryła');
          }
          if (!(await press(button('Pokaż rozwiązanie')))) bad(n, 'przycisk „Pokaż rozwiązanie” zasłonięty lub brak');
          else if (!(await until(`/Odpowiedź:/.test(document.querySelector('[data-slide]').innerText)`, 1500))) bad(n, 'rozwiązanie się nie pokazało');
        }
        if (slide.type === 'trap_find') {
          const line = (k) => `document.querySelectorAll('[data-slide] [role=group] button')[${k}]`;
          if ((await ev(`document.querySelectorAll('[data-slide] [role=group] button').length`)) !== slide.lines.length) bad(n, 'zła liczba linijek');
          const wrongPick = slide.wrongLine === 0 ? 1 : 0;
          await press(line(wrongPick));
          if (!(await ev(`/Szukaj dalej/.test(document.querySelector('[data-slide]').innerText)`))) bad(n, 'brak reakcji na złą linijkę');
          await press(line(slide.wrongLine));
          if (!(await ev(`/Tak, to tutaj/.test(document.querySelector('[data-slide]').innerText)`))) bad(n, 'brak reakcji na dobrą linijkę');
        }
        if (n < lesson.slides.length && !(await press(button('Dalej')))) { bad(n, 'przycisk „Dalej” zasłonięty lub brak'); if ((await ev(pos)) !== n + 1) break; }
      }
      if ((await ev(pos)) === lesson.slides.length) {
        await press(button('Wstecz'));
        if ((await ev(pos)) !== lesson.slides.length - 1) bad(lesson.slides.length, 'nie działa „Wstecz”');
        await press(button('Dalej'));
        await press(button('Przejdź do zadań'));
        if (!(await until(`!document.querySelector('[data-slide]') && /Zadanie 1 z \\d+/.test(document.body.innerText)`, 6000))) bad(lesson.slides.length, 'zadania nie ruszyły');
      }
      for (const e of new Set(errors)) bad(0, `błąd JS: ${e}`);
      console.error(`${file} ${lesson.lessonId} ${lesson.slides.length} slajdów, problemów razem: ${problems.length}`);
    }
  }
} finally {
  child.kill();
}
problems.forEach((p) => console.log(p));
console.log(JSON.stringify({ size: `${W}x${H}`, ...stats, problems: problems.length }));
if (opt('--out')) writeFileSync(opt('--out'), JSON.stringify({ stats, problems }, null, 1));
process.exitCode = problems.length ? 1 : 0;
