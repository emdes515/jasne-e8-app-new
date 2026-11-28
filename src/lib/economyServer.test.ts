import assert from 'node:assert/strict';
import test from 'node:test';
import type { Firestore } from 'firebase-admin/firestore';
import {
  applyPurchase,
  buildPurchaseLedgerEntry,
  purchaseWithCoins,
  resolvePurchaseOffer,
  validatePurchaseRequest,
} from './economyServer';

const catalog = [
  { id: 'booster_streak_shield', category: 'boosters', enabled: true, price: 1 },
  { id: 'head_gaming_headphones', category: 'mascot', enabled: true, price: 125 },
  { id: 'booster_heart_refill', category: 'boosters', enabled: true, price: 80 },
  { id: 'head_street_cap', category: 'mascot', enabled: false, price: 180 },
  { id: 'prem_shield_bundle', category: 'premium', enabled: true, price: 500 },
];

test('Waliduje typ, identyfikator produktu i klucz ponowienia', () => {
  for (const body of [
    null,
    { type: 'grant', idempotencyKey: 'test-1' },
    { type: 'streak_shield' },
    { type: 'streak_shield', idempotencyKey: 'test/1' },
    { type: 'streak_shield', idempotencyKey: 'test-1', itemId: 'inny' },
    { type: 'shop_item', idempotencyKey: 'test-1' },
    { type: 'shop_item', idempotencyKey: 'test-1', itemId: 'booster_streak_shield' },
  ]) {
    assert.throws(() => validatePurchaseRequest(body), { code: 'invalid_request' });
  }
});

test('Cena Tarczy Serii zawsze wynosi 450 monet', () => {
  const purchase = validatePurchaseRequest({ type: 'streak_shield', idempotencyKey: 'shield-1', price: 1 });
  const offer = resolvePurchaseOffer(purchase, catalog);
  assert.equal(offer.price, 450);
  assert.deepEqual(applyPurchase({ coins: 450, streakShields: 1 }, offer), {
    coins: 0,
    streakShields: 2,
  });
});

test('Odrzuca zakup tarczy przy braku monet lub pełnym zapasie', () => {
  const purchase = validatePurchaseRequest({ type: 'streak_shield', idempotencyKey: 'shield-2' });
  const offer = resolvePurchaseOffer(purchase, catalog);
  assert.throws(() => applyPurchase({ coins: 449 }, offer), { code: 'insufficient_coins' });
  assert.throws(() => applyPurchase({ coins: 900, streakShields: 2 }, offer), { code: 'shield_limit' });
});

test('Kosmetyk ma cenę z katalogu, a zakup dopisuje go do kolekcji i księgi', () => {
  const purchase = validatePurchaseRequest({
    type: 'shop_item',
    itemId: 'head_gaming_headphones',
    idempotencyKey: 'shop-1',
    price: 1,
  });
  const offer = resolvePurchaseOffer(purchase, catalog);
  const wallet = { coins: 150, ownedItemIds: ['inne'] };
  const updated = applyPurchase(wallet, offer);
  assert.deepEqual(updated, { coins: 25, ownedItemIds: ['inne', 'head_gaming_headphones'] });
  assert.deepEqual(wallet, { coins: 150, ownedItemIds: ['inne'] });
  assert.throws(() => applyPurchase(updated, offer), { code: 'already_owned' });

  const createdAt = new Date('2026-11-28T12:00:00Z');
  assert.deepEqual(buildPurchaseLedgerEntry(purchase, offer, createdAt), {
    type: 'shop_purchase',
    deltaCoins: -125,
    deltaAiCredits: 0,
    refId: 'head_gaming_headphones',
    idempotencyKey: 'shop-1',
    createdAt,
  });
});

test('Odrzuca ukryty lub nieznany produkt, pakiet premium i niepoprawną cenę', () => {
  for (const itemId of ['head_street_cap', 'brak', 'prem_shield_bundle', 'ujemny']) {
    const purchase = validatePurchaseRequest({ type: 'shop_item', itemId, idempotencyKey: 'shop-2' });
    assert.throws(() => resolvePurchaseOffer(purchase, [
      ...catalog,
      { id: 'ujemny', category: 'mascot', enabled: true, price: -5 },
    ]), { code: 'item_unavailable' });
  }
});

test('Zakup serca stosuje limit i zeruje licznik regeneracji przy pełnym zapasie', () => {
  const purchase = validatePurchaseRequest({
    type: 'shop_item',
    itemId: 'booster_heart_refill',
    idempotencyKey: 'heart-1',
  });
  const offer = resolvePurchaseOffer(purchase, catalog);
  assert.deepEqual(applyPurchase({ coins: 100, hearts: 4 }, offer), {
    coins: 20,
    hearts: 5,
    heartRefillAnchorAt: null,
  });
  assert.throws(() => applyPurchase({ coins: 100, hearts: 5 }, offer), { code: 'hearts_full' });
});

test('Ponowienie transakcji zwraca zapisane potwierdzenie bez ponownego obciążenia', async () => {
  const walletPath = 'users/uczen/private/entitlements';
  const ledgerPath = 'users/uczen/ledger/purchase_shield-3';
  const documents = new Map<string, Record<string, unknown>>([
    [walletPath, { coins: 900, streakShields: 0, hearts: 2 }],
    ['config/shop_catalog', { items: catalog }],
  ]);
  const snapshot = (path: string) => ({
    data: () => documents.get(path),
    get: (field: string) => documents.get(path)?.[field],
  });
  const transaction = {
    get: async (path: string) => snapshot(path),
    getAll: async (...paths: string[]) => paths.map(snapshot),
    set: (path: string, data: Record<string, unknown>) => {
      documents.set(path, { ...documents.get(path), ...data });
    },
    create: (path: string, data: Record<string, unknown>) => {
      assert.equal(documents.has(path), false);
      documents.set(path, data);
    },
  };
  const db = {
    collection: (collection: string) => ({
      doc: (uid: string) => ({
        collection: (child: string) => ({ doc: (id: string) => `${collection}/${uid}/${child}/${id}` }),
      }),
    }),
    doc: (path: string) => path,
    runTransaction: (run: (tx: typeof transaction) => unknown) => run(transaction),
  } as unknown as Firestore;

  const request = validatePurchaseRequest({ type: 'streak_shield', idempotencyKey: 'shield-3' });
  const receipt = await purchaseWithCoins(db, 'uczen', request);
  assert.deepEqual(receipt, { txId: 'purchase_shield-3', refId: 'booster_streak_shield', price: 450 });
  assert.equal(documents.get(ledgerPath)?.deltaCoins, -450);
  documents.delete('config/shop_catalog');
  assert.deepEqual(await purchaseWithCoins(db, 'uczen', request), receipt);
  assert.deepEqual(documents.get(walletPath), { coins: 450, streakShields: 1, hearts: 2 });
  await assert.rejects(
    purchaseWithCoins(db, 'uczen', { ...request, type: 'shop_item', itemId: 'head_gaming_headphones' }),
    { code: 'idempotency_conflict' },
  );
});
