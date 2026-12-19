// node scripts/loadtest/run.mjs --dry [--json]
// node scripts/loadtest/run.mjs --base-url https://adres-wdrozenia.example [--json]
// Symulacja obejmuje jeden dzień i jeden okres ważności kredytów Pro.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const SEATS = 500;
const CREDITS = 60;
const DAILY_LIMIT = 2000;

async function admitCohort() {
  const confirmations = new Map();
  function confirm(id) {
    if (confirmations.has(id)) return confirmations.get(id);
    const position = confirmations.size + 1;
    const entry = position <= SEATS
      ? { position, code: "synthetic-" + position, balance: CREDITS }
      : { position, code: null, balance: 0 };
    confirmations.set(id, entry);
    return entry;
  }

  // Mikrozadania zachowują kolejność zgłoszeń. Sam przydział jest niepodzielny.
  const ids = Array.from({ length: 505 }, (_, i) => i + 1);
  const submit = id => Promise.resolve().then(() => confirm(id));
  const entries = await Promise.all([...ids, 500, 501].map(submit));
  assert.equal(entries.at(-2), confirmations.get(500));
  assert.equal(entries.at(-1), confirmations.get(501));
  assert.equal(confirmations.size, 505);
  const accounts = [];
  const waitlist = [];
  for (const [id, entry] of confirmations) {
    assert.equal(entry.position, id);
    if (id <= 500) {
      assert.ok(entry.code);
      assert.equal(entry.balance, 60);
      accounts.push(entry);
    } else {
      assert.equal(entry.code, null);
      assert.equal(entry.balance, 0);
      waitlist.push(entry.position);
    }
  }
  const uniqueCodes = new Set(accounts.map(account => account.code)).size;
  assert.equal(uniqueCodes, 500);
  return { accounts, cohort: { accounts: accounts.length, uniqueCodes, waitlist } };
}

function createDay() {
  const ledger = new Map();
  let used = 0;

  async function charge(account, requestId) {
    // Równoległe próby czytają ten sam stan. Po konflikcie transakcja
    // ponawia odczyt. Od sprawdzenia wersji do zapisu nie oddaje sterowania.
    while (true) {
      const observedUsed = used;
      const balance = account.balance;
      await Promise.resolve();
      if (observedUsed !== used || balance !== account.balance) continue;
      if (ledger.has(requestId)) return { status: 409, error: "duplicate" };
      if (observedUsed >= DAILY_LIMIT) return { status: 429, error: "budget_exhausted" };
      if (balance < 1) return { status: 402, error: "quota_exhausted" };
      account.balance--;
      used++;
      ledger.set(requestId, { account, refunded: false });
      return { status: 200 };
    }
  }

  function refund(requestId) {
    const debit = ledger.get(requestId);
    if (!debit || debit.refunded) return false;
    debit.refunded = true;
    debit.account.balance++;
    // Zwrot kredytu nie zmniejsza dziennego licznika prób AI.
    return true;
  }

  return { charge, refund, get used() { return used; }, get debits() { return ledger.size; } };
}

async function checkBudget(accounts) {
  const day = createDay();
  const send = n => day.charge(accounts[(n - 1) % accounts.length], n);
  for (let n = 1; n < 2000; n++) assert.equal((await send(n)).status, 200);
  const [request2000, request2001] = await Promise.all([send(2000), send(2001)]);
  assert.equal(request2000.status, 200);
  assert.deepEqual(request2001, { status: 429, error: "budget_exhausted" });
  assert.equal(day.used, 2000);
  assert.equal(day.debits, 2000);
  for (const account of accounts) assert.equal(account.balance, 56);
  return { used: day.used, debits: day.debits, request2000, request2001 };
}

async function checkAccountRace() {
  const day = createDay();
  const account = { balance: 1 };
  const attempts = await Promise.all(["a", "a", "b"].map(id => day.charge(account, id)));
  const race = {
    accepted: attempts.filter(item => item.status === 200).length,
    duplicates: attempts.filter(item => item.error === "duplicate").length,
    insufficient: attempts.filter(item => item.error === "quota_exhausted").length,
    balance: account.balance,
    used: day.used,
  };
  assert.deepEqual(race, { accepted: 1, duplicates: 1, insufficient: 1, balance: 0, used: 1 });
  assert.equal(day.debits, 1);
  return race;
}

async function requestHint(day, account, requestId, provider, staticHints) {
  const debit = await day.charge(account, requestId);
  assert.equal(debit.status, 200);
  assert.equal(account.balance, 59);
  const response = await provider().catch(error => ({ status: error.message }));
  if (response.status === "timeout" || response.status >= 500) {
    const refunded = day.refund(requestId);
    return {
      cause: response.status, refunds: Number(refunded), fallback: "staticHints",
      hint: staticHints[0], costPLN: 0,
    };
  }
  return response;
}

async function checkFailures() {
  const day = createDay();
  const account = { balance: CREDITS };
  const staticHints = ["Sprowadź ułamki do wspólnego mianownika."];
  const failures = [];
  for (const cause of ["timeout", 503]) {
    const requestId = failures.length + 1;
    const provider = () => cause === "timeout"
      ? Promise.reject(new Error("timeout"))
      : Promise.resolve({ status: cause });
    const { hint, ...result } = await requestHint(day, account, requestId, provider, staticHints);
    assert.ok(hint && staticHints.includes(hint));
    assert.equal(result.cause, cause);
    assert.equal(result.refunds, 1);
    assert.equal(result.costPLN, 0);
    assert.equal(day.refund(requestId), false);
    assert.equal(account.balance, 60);
    assert.equal(day.used, requestId);
    failures.push({ ...result, balance: account.balance, used: day.used });
  }
  assert.equal(failures.length, 2);
  return failures;
}

async function verifyDeployment(origin, fetchImpl) {
  async function read(path) {
    const response = await fetchImpl(origin + path, {
      method: "GET", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    assert.ok(response.ok, path + " zwróciło HTTP " + response.status);
    const headers = {};
    for (const key of ["x-vercel-id", "x-vercel-cache", "x-vercel-git-commit-sha", "x-commit-sha", "etag"]) {
      if (response.headers.has(key)) headers[key] = response.headers.get(key);
    }
    return { response, info: { status: response.status, headers } };
  }
  const health = await read("/api/firebase-health");
  const body = await health.response.json();
  assert.equal(body.status, "ok", "Kontrola Firebase nie powiodła się");
  const home = await read("/");
  await home.response.body?.cancel();
  const headerCommits = [health.info, home.info].flatMap(({ headers }) =>
    [headers["x-vercel-git-commit-sha"], headers["x-commit-sha"]]);
  const commit = [body.commit, body.commitSha, ...headerCommits]
    .find(value => typeof value === "string" && /^[a-f0-9]{7,40}$/i.test(value)) ?? null;
  return { origin, commit, health: health.info, home: home.info };
}

export async function run(args, fetchImpl = globalThis.fetch) {
  const { values } = parseArgs({ args, options: {
    dry: { type: "boolean" }, json: { type: "boolean" }, "base-url": { type: "string" },
  } });
  const { accounts, cohort } = await admitCohort();
  const report = {
    cohort, budget: await checkBudget(accounts), race: await checkAccountRace(),
    failures: await checkFailures(), costPLN: 0,
  };
  if (values["base-url"] !== undefined) {
    const url = new URL(values["base-url"]);
    assert.ok(["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      && url.pathname === "/" && !url.search && !url.hash, "Podaj sam adres bazowy HTTP lub HTTPS");
    report.verifyUrl = values.dry
      ? { origin: url.origin, skipped: true }
      : await verifyDeployment(url.origin, fetchImpl);
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  try {
    const report = await run(args);
    console.log(JSON.stringify(report, null, args.includes("--json") ? 0 : 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
