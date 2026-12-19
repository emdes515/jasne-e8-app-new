import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { run } from "./run.mjs";

const script = fileURLToPath(new URL("./run.mjs", import.meta.url));
const base = "https://beta.invalid";

test("CLI zwraca powtarzalny JSON dla 500 kont i pięciu osób bez kodu", () => {
  const invoke = () => spawnSync("node", [script, "--dry", "--json"], { encoding: "utf8" });
  const first = invoke();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.stderr, "");
  assert.equal(first.stdout, invoke().stdout);
  const report = JSON.parse(first.stdout);
  assert.deepEqual(report.cohort, {
    accounts: 500, uniqueCodes: 500, waitlist: [501, 502, 503, 504, 505],
  });
  assert.equal(report.costPLN, 0);
  assert.equal(report.verifyUrl, undefined);
});

test("ostatnia jednostka budżetu wystarcza tylko na żądanie nr 2000", async () => {
  const { budget } = await run(["--dry"]);
  assert.equal(budget.used, 2000);
  assert.equal(budget.request2000.status, 200);
  assert.deepEqual(budget.request2001, { status: 429, error: "budget_exhausted" });
  assert.equal(budget.debits, 2000);
});

test("równoległe próby na jednym koncie nie powielają obciążenia ani nie tworzą długu", async () => {
  const { race } = await run(["--dry"]);
  assert.deepEqual(race, { accepted: 1, duplicates: 1, insufficient: 1, balance: 0, used: 1 });
});

test("timeout i 503 przywracają kredyt jeden raz bez cofania licznika", async () => {
  const { failures } = await run(["--dry"]);
  assert.deepEqual(failures.map(item => item.cause), ["timeout", 503]);
  for (const item of failures) {
    assert.equal(item.refunds, 1);
    assert.equal(item.balance, 60);
    assert.equal(item.fallback, "staticHints");
    assert.equal(item.costPLN, 0);
  }
  assert.deepEqual(failures.map(item => item.used), [1, 2]);
});

test("--dry ma pierwszeństwo przed adresem i nigdy nie wywołuje fetch", async () => {
  const report = await run(["--dry", "--base-url", base], () => assert.fail("Próba połączenia"));
  assert.deepEqual(report.verifyUrl, { origin: base, skipped: true });
});

test("kontrola wdrożenia czyta tylko zdrowie i stronę główną bez przekierowań i ciasteczek w raporcie", async () => {
  const urls = [];
  const { verifyUrl } = await run(["--base-url", base], async (url, options) => {
    urls.push(String(url));
    assert.equal(options.method, "GET");
    assert.equal(options.redirect, "error");
    const headers = { "set-cookie": "private", "x-vercel-id": "test" };
    return String(url).endsWith("/api/firebase-health")
      ? Response.json({ status: "ok", commit: "abcdef1" }, { headers })
      : new Response("<html></html>", { headers });
  });
  assert.deepEqual(urls, [base + "/api/firebase-health", base + "/"]);
  assert.equal(verifyUrl.commit, "abcdef1");
  assert.equal(verifyUrl.home.headers["x-vercel-id"], "test");
  assert.ok(!JSON.stringify(verifyUrl).includes("private"));
});

test("błędny stan zdrowia i niepoprawne argumenty przerywają kontrolę", async () => {
  await assert.rejects(run(["--base-url", base], async () => Response.json({ status: "error" })));
  const result = spawnSync("node", [script, "--dry", "--json", "--unknown"], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.ok(result.stderr);
});
