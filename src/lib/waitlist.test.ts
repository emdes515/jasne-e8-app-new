import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handleWaitlist, resetWaitlistLimits } from './waitlistServer';
import { WAITLIST_CONSENT_VERSION } from './waitlist';

const EMAIL = 'anna@example.com';
const valid = {
  email: EMAIL, role: 'rodzic', consent: true, consentVersion: WAITLIST_CONSENT_VERSION,
  website: '', utmSource: 'instagram', utmCampaign: 'start-1',
};
type Saved = { email: string; status: string; groups: string[]; fields: Record<string, string> };
type MockOptions = { lookup?: () => Response; save?: (body: Saved) => Response };
let calls: Array<{ init?: RequestInit; body: Saved }> = [];
let logs: string[] = [];
const realFetch = globalThis.fetch;
const realError = console.error;
const realNow = Date.now;

/** Domyślnie: nowy adres. GET zwraca 404, POST zwraca zapisany kontakt. */
function mock(options: MockOptions = {}) {
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as Saved;
    calls.push({ init, body });
    if (init?.method !== 'POST') return options.lookup?.() ?? new Response('', { status: 404 });
    return options.save?.(body) ?? Response.json({ data: { status: 'unconfirmed', fields: body.fields } }, { status: 201 });
  }) as typeof fetch;
}

const send = (body: unknown, ip = '1.1.1.1', timeoutMs?: number) => handleWaitlist(new Request('http://t/api/waitlista', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-real-ip': ip },
  body: typeof body === 'string' ? body : JSON.stringify(body),
}), timeoutMs);
const contact = (status: string) => () => Response.json({ data: { status } });

beforeEach(() => {
  calls = [];
  logs = [];
  resetWaitlistLimits();
  process.env.MAILERLITE_API_KEY = 'test-key';
  process.env.MAILERLITE_GROUP_ID = '123';
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  mock();
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  Date.now = realNow;
  delete process.env.MAILERLITE_API_KEY;
  delete process.env.MAILERLITE_GROUP_ID;
  assert.ok(!logs.join().includes(EMAIL), 'adres e-mail w logach');
});

test('poprawny zapis: double opt-in, rola, zgoda i źródło trafiają do dostawcy', async () => {
  for (const role of ['rodzic', 'nauczyciel', 'uczen']) {
    calls = [];
    const response = await send({ ...valid, role, ageGroup: '16plus', email: ' Anna@Example.com ' });
    assert.equal(response.status, 200);
    const { body, init } = calls[1];
    assert.equal(body.email, EMAIL);
    assert.equal(body.status, 'unconfirmed');
    assert.deepEqual(body.groups, ['123']);
    assert.equal('resubscribe' in body, false);
    assert.equal(body.fields.waitlist_role, role);
    assert.equal(body.fields.waitlist_age_group, role === 'uczen' ? '16plus' : '');
    assert.equal(body.fields.waitlist_consent_version, WAITLIST_CONSENT_VERSION);
    assert.ok(Math.abs(Date.parse(body.fields.waitlist_consent_at) - Date.now()) < 5000);
    assert.equal(body.fields.waitlist_utm_source, 'instagram');
    assert.equal(body.fields.waitlist_utm_campaign, 'start-1');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-key');
  }
});

test('zły e-mail jest odrzucany przed wywołaniem dostawcy', async () => {
  for (const email of ['', 'anna', 'a@b', 'a b@c.pl', 'a..b@c.pl', 'a@-c.pl', 'a@c.pl\r\nBcc: x@y.pl', 'a/../b@c.pl', 42, null, `${'a'.repeat(250)}@c.pl`]) {
    const response = await send({ ...valid, email });
    assert.equal(response.status, 400, String(email));
    assert.deepEqual((await response.json()).fields, ['email']);
  }
  assert.equal(calls.length, 0);
});

test('brak zgody jest odrzucany', async () => {
  for (const consent of [false, undefined, 'true', 1]) {
    const response = await send({ ...valid, consent });
    assert.equal(response.status, 400);
    assert.deepEqual((await response.json()).fields, ['consent']);
  }
  assert.equal(calls.length, 0);
});

test('zła rola jest odrzucana', async () => {
  for (const role of ['uczeń', 'dziecko', '', undefined, ['rodzic'], 'toString']) {
    const response = await send({ ...valid, role });
    assert.equal(response.status, 400);
    assert.deepEqual((await response.json()).fields, ['role']);
  }
  assert.equal(calls.length, 0);
});

test('uczeń poniżej 16 lat lub bez podanego wieku: nic nie trafia do dostawcy', async () => {
  for (const ageGroup of ['under16', '', undefined, null, 16, true, ['16plus']]) {
    const response = await send({ ...valid, role: 'uczen', ageGroup });
    assert.equal(response.status, 400);
    assert.deepEqual((await response.json()).fields, ['age']);
  }
  assert.equal(calls.length, 0);
});

test('honeypot i nieaktualna treść zgody są odrzucane bez udawania sukcesu', async () => {
  for (const extra of [{ website: 'http://spam' }, { consentVersion: 'stara' }, { consentVersion: undefined }]) {
    assert.equal((await send({ ...valid, ...extra })).status, 400);
  }
  assert.equal(calls.length, 0);
});

test('limit zapytań na IP, osobny dla każdego adresu IP', async () => {
  for (let i = 0; i < 20; i += 1) assert.equal((await send({ ...valid, email: `a${i}@example.com` })).status, 200);
  const blocked = await send({ ...valid, email: 'nowy@example.com' });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await send({ ...valid, email: 'nowy@example.com' }, '2.2.2.2')).status, 200);
});

test('limit na jeden adres e-mail, także z różnych IP', async () => {
  for (let i = 0; i < 3; i += 1) assert.equal((await send(valid, `3.3.3.${i}`)).status, 200);
  assert.equal((await send({ ...valid, email: EMAIL.toUpperCase() }, '4.4.4.4')).status, 429);
});

test('limit odnawia się po 10 minutach', async () => {
  for (let i = 0; i < 4; i += 1) await send(valid, `3.3.3.${i}`);
  Date.now = () => realNow() + 10 * 60_000 + 1;
  assert.equal((await send(valid)).status, 200);
});

test('nowy i już zapisany adres dostają tę samą odpowiedź, a aktywny nie jest nadpisywany', async () => {
  const fresh = await send(valid);
  calls = [];
  mock({ lookup: contact('active') });
  const active = await send(valid);
  assert.equal(calls.length, 1);
  mock({ lookup: contact('unconfirmed') });
  const pending = await send(valid);
  assert.deepEqual([active.status, pending.status], [200, 200]);
  const text = await fresh.text();
  assert.equal(await active.text(), text);
  assert.equal(await pending.text(), text);
});

test('błąd dostawcy nigdy nie daje sukcesu', async () => {
  const cases: MockOptions[] = [
    ...[400, 401, 422, 429, 500].map((status) => ({ save: () => new Response(`{"message":"${EMAIL}"}`, { status }) })),
    ...[401, 429, 500].map((status) => ({ lookup: () => new Response('', { status }) })),
    { save: () => new Response('nie json', { status: 200 }) },
    { save: () => Response.json({}) },
    { lookup: () => new Response('<html>', { status: 200 }) },
    { save: () => { throw new TypeError(`fetch failed ${EMAIL}`); } },
    ...['active', 'unsubscribed', 'bounced', 'junk'].map((status) => ({
      save: (body: Saved) => Response.json({ data: { status, fields: body.fields } }),
    })),
    { save: () => Response.json({ data: { status: 'unconfirmed', fields: {} } }) },
    { save: (body) => Response.json({ data: { status: 'unconfirmed', fields: { ...body.fields, waitlist_consent_at: null } } }) },
  ];
  for (const options of cases) {
    resetWaitlistLimits();
    mock(options);
    const response = await send(valid);
    assert.equal(response.status, 503);
    const text = await response.text();
    assert.ok(!text.includes('"ok"') && !text.includes(EMAIL));
  }
  assert.equal(logs.length, cases.length);
});

test('puste utm zwracane jako null to nadal poprawny zapis, a podejrzane są pomijane', async () => {
  mock({ save: (body) => Response.json({ data: { status: 'unconfirmed', fields: { ...body.fields, waitlist_utm_source: null, waitlist_utm_campaign: null } } }) });
  assert.equal((await send({ ...valid, utmSource: 'jan@kowalski.pl', utmCampaign: '<script>' })).status, 200);
  assert.equal(calls[1].body.fields.waitlist_utm_source, '');
  assert.equal(calls[1].body.fields.waitlist_utm_campaign, '');
});

test('timeout dostawcy', async () => {
  globalThis.fetch = ((_url: unknown, init: RequestInit) => new Promise((_resolve, reject) => {
    const keepAlive = setTimeout(() => {}, 5000);
    init.signal?.addEventListener('abort', () => { clearTimeout(keepAlive); reject(init.signal?.reason); });
  })) as typeof fetch;
  assert.equal((await send(valid, '1.1.1.1', 20)).status, 503);
});

test('brak konfiguracji nie daje sukcesu i nie wywołuje dostawcy', async () => {
  delete process.env.MAILERLITE_API_KEY;
  assert.equal((await send(valid)).status, 503);
  assert.equal(calls.length, 0);
});

test('zły format żądania', async () => {
  for (const body of ['{', 'null', '[]', '"x"']) assert.equal((await send(body)).status, 400);
  assert.equal((await send('x'.repeat(5000))).status, 413);
  const form = await handleWaitlist(new Request('http://t', { method: 'POST', body: new URLSearchParams({ email: EMAIL }) }));
  assert.equal(form.status, 415);
  assert.equal(calls.length, 0);
});
