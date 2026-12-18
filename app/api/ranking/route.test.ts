import assert from 'node:assert/strict';
import test from 'node:test';
import { createTtlCache, __resetAllTtlCachesForTests as __resetRankingCachesForTests } from '../../../src/lib/ttlCache';

test('TTL cache: cache hit - jeden fetcher call dla wielu wywolan w obrebie TTL', async () => {
  const cache = createTtlCache<number>(300_000);
  let fetchCount = 0;
  const fetcher = async () => {
    fetchCount++;
    return 42;
  };

  const [a, b, c] = await Promise.all([cache.get(fetcher), cache.get(fetcher), cache.get(fetcher)]);
  assert.equal(a, 42);
  assert.equal(b, 42);
  assert.equal(c, 42);
  assert.equal(fetchCount, 1, 'in-flight dedup: concurrent calls share one fetch');

  const d = await cache.get(fetcher);
  assert.equal(d, 42);
  assert.equal(fetchCount, 1, 'cache hit within TTL: no additional fetch');
});

test('TTL cache: wygasniecie - refetch po uplywie TTL', async () => {
  const cache = createTtlCache<number>(50); // 50ms TTL dla testu
  let fetchCount = 0;
  const fetcher = async () => {
    fetchCount++;
    return fetchCount;
  };

  const first = await cache.get(fetcher);
  assert.equal(first, 1);
  assert.equal(fetchCount, 1);

  // Poczekaj az cache wygasnie
  await new Promise((resolve) => setTimeout(resolve, 60));

  const second = await cache.get(fetcher);
  assert.equal(second, 2);
  assert.equal(fetchCount, 2, 'expired cache triggers refetch');
});

test('TTL cache: reset czysci cache i wymusza nowy fetch', async () => {
  const cache = createTtlCache<number>(300_000);
  let fetchCount = 0;
  const fetcher = async () => {
    fetchCount++;
    return fetchCount;
  };

  const first = await cache.get(fetcher);
  assert.equal(first, 1);

  cache.reset();

  const second = await cache.get(fetcher);
  assert.equal(second, 2);
  assert.equal(fetchCount, 2, 'reset forces new fetch');
});

test('__resetRankingCachesForTests czysci globalne cache bez bledu', () => {
  // Nie powinno rzucac wyjatku nawet jesli cache sa puste
  __resetRankingCachesForTests();
  __resetRankingCachesForTests();
});

test('TTL cache: blad fetchera nie zapisuje sie w cache', async () => {
  const cache = createTtlCache<number>(300_000);
  let fetchCount = 0;
  const failingFetcher = async () => {
    fetchCount++;
    throw new Error('Firestore down');
  };

  await assert.rejects(() => cache.get(failingFetcher), /Firestore down/);
  assert.equal(fetchCount, 1);

  // Po bledzie kolejny call powinien sprobowac ponownie (nie cache'owac bledu)
  let successCount = 0;
  const workingFetcher = async () => {
    successCount++;
    return 99;
  };

  const result = await cache.get(workingFetcher);
  assert.equal(result, 99);
  assert.equal(successCount, 1);
});
