import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * Strażnik treści publicznej bety 500 (SSOT: MODEL_BIZNESOWY_I_MONETYZACJA_SSOT).
 * W kanałach publicznych nie wolno obiecywać przyszłej ceny, rabatu, limitu
 * "3 pytania dziennie" ani "nielimitowanego AI". Serca Pro są poza zakazem.
 */
const ROOT = resolve(import.meta.dirname, '..', '..');

const PUBLIC_ROOTS = [
  'app/page.tsx',
  'app/pro',
  'app/prywatnosc',
  'app/manifest.ts',
  'app/opengraph-image.tsx',
  'app/twitter-image.tsx',
  'app/layout.tsx',
  'src/components/profile/ProfileShopView.tsx',
  'src/components/pro',
];

const FORBIDDEN: Array<{ name: string; re: RegExp }> = [
  { name: 'przyszła cena 29 zł', re: /\b29\s?(?:,00\s?)?(?:zł|pln)(?![a-ząćęłńóśźż])/i },
  { name: 'rabat -50%', re: /(?:rabat\w*[^.\n]{0,24}\b50\s?%|\b50\s?%[^.\n]{0,24}rabat|[−–-]\s?50\s?%\s*(?:taniej|rabat|zniż))/i },
  { name: '3 pytania dziennie', re: /\b3\s+pytania\s+dziennie\b/i },
  { name: 'nielimitowane AI', re: /nielimitowan\w*\s+(?:lumi\s+)?(?:ai|tutor\w*|pytań|odpowiedzi|czat\w*)/i },
  { name: 'unlimited AI', re: /unlimited\s+ai/i },
];

function collect(path: string, out: string[] = []): string[] {
  const abs = join(ROOT, path);
  if (!existsSync(abs)) return out;
  if (statSync(abs).isFile()) return out.push(abs), out;
  for (const e of readdirSync(abs)) {
    if (/\.(tsx?|json|md)$/.test(e) && !/\.test\./.test(e)) out.push(join(abs, e));
    else if (statSync(join(abs, e)).isDirectory()) collect(join(path, e), out);
  }
  return out;
}

test('kanały publiczne bety nie zawierają przyszłej ceny, rabatu ani obietnicy nielimitowanego AI', () => {
  const files = PUBLIC_ROOTS.flatMap((p) => collect(p));
  assert.ok(files.length >= 4, 'Strażnik nie znalazł plików publicznych (zła ścieżka?)');
  const hits: string[] = [];
  for (const f of files) {
    const lines = readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // komentarze kodu nie są treścią publiczną
      for (const { name, re } of FORBIDDEN) {
        if (re.test(line)) hits.push(`${relative(ROOT, f)}:${i + 1} [${name}] ${line.trim().slice(0, 120)}`);
      }
    });
  }
  assert.deepEqual(hits, [], `Zakazana treść w kanale publicznym:\n${hits.join('\n')}`);
});

test('strażnik wykrywa zakazane frazy (kontrola pozytywna)', () => {
  const samples = ['Tylko 29 zł miesięcznie', 'rabat 50% na start', '3 pytania dziennie', 'nielimitowany tutor AI'];
  for (const s of samples) {
    assert.ok(FORBIDDEN.some(({ re }) => re.test(s)), `Nie wykryto: ${s}`);
  }
  assert.ok(!FORBIDDEN.some(({ re }) => re.test('nielimitowane serca w Pass E8 Pro')));
});
