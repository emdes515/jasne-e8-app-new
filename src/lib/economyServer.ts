import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { FREE_STARTER_ITEM_IDS } from '../data/shopCatalog';
import { MAX_HEARTS, MAX_STREAK_SHIELDS, STREAK_SHIELD_PRICE } from './gamification';

const SHIELD_ID = 'booster_streak_shield';
const HEART_ID = 'booster_heart_refill';

const purchaseErrors = {
  invalid_request: [400, 'Nieprawidłowe dane zakupu.'],
  item_unavailable: [400, 'Ten produkt jest niedostępny.'],
  insufficient_coins: [409, 'Masz za mało monet.'],
  shield_limit: [409, 'Masz już maksymalną liczbę Tarcz Serii.'],
  hearts_full: [409, 'Masz już pełny zapas serc.'],
  already_owned: [409, 'Masz już ten przedmiot.'],
  idempotency_conflict: [409, 'Ten klucz został już użyty do innego zakupu.'],
} as const;

export class PurchaseError extends Error {
  readonly status: number;

  constructor(readonly code: keyof typeof purchaseErrors) {
    const [status, message] = purchaseErrors[code];
    super(message);
    this.status = status;
  }
}

interface PurchaseRequest {
  type: 'streak_shield' | 'shop_item';
  itemId: string;
  idempotencyKey: string;
}

interface PurchaseOffer {
  itemId: string;
  price: number;
  kind: 'streak_shield' | 'heart_refill' | 'cosmetic';
}

interface PurchaseReceipt {
  txId: string;
  refId: string;
  price: number;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function validatePurchaseRequest(body: unknown): PurchaseRequest {
  const { type, itemId, idempotencyKey } = asRecord(body) ?? {};
  if (typeof idempotencyKey !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(idempotencyKey)) {
    throw new PurchaseError('invalid_request');
  }

  if (type === 'streak_shield' && (itemId === undefined || itemId === SHIELD_ID)) {
    return { type, itemId: SHIELD_ID, idempotencyKey };
  }
  if (type === 'shop_item' && typeof itemId === 'string'
    && /^[a-zA-Z0-9_-]{1,128}$/.test(itemId) && itemId !== SHIELD_ID) {
    return { type, itemId, idempotencyKey };
  }
  throw new PurchaseError('invalid_request');
}

export function resolvePurchaseOffer(purchase: PurchaseRequest, catalog: readonly unknown[]): PurchaseOffer {
  const { itemId, type } = purchase;
  const item = asRecord(catalog.find((entry) => asRecord(entry)?.id === itemId));
  if (item?.enabled !== true || item.comingSoon === true) {
    throw new PurchaseError('item_unavailable');
  }

  if (type === 'streak_shield' && item.category === 'boosters') {
    return { itemId, price: STREAK_SHIELD_PRICE, kind: 'streak_shield' };
  }
  if (!isCount(item.price) || item.price === 0) {
    throw new PurchaseError('item_unavailable');
  }
  if (item.category === 'boosters' && itemId === HEART_ID) {
    return { itemId, price: item.price, kind: 'heart_refill' };
  }
  if (item.category === 'mascot' || item.category === 'profile') {
    return { itemId, price: item.price, kind: 'cosmetic' };
  }
  throw new PurchaseError('item_unavailable');
}

function walletCount(value: unknown, fallback: number): number {
  if (value === undefined) return fallback;
  if (isCount(value)) return value;
  throw new Error('Nieprawidłowa wartość w portfelu.');
}

/** Wspólna interpretacja salda z dokumentu private/entitlements. */
export function readCoinBalance(value: unknown): number {
  return walletCount(value, 0);
}

export function applyPurchase(wallet: Record<string, unknown>, offer: PurchaseOffer) {
  let grant: Record<string, unknown>;
  if (offer.kind === 'streak_shield') {
    const shields = walletCount(wallet.streakShields, 0);
    if (shields >= MAX_STREAK_SHIELDS) throw new PurchaseError('shield_limit');
    grant = { streakShields: shields + 1 };
  } else if (offer.kind === 'heart_refill') {
    const hearts = walletCount(wallet.hearts, MAX_HEARTS);
    if (hearts >= MAX_HEARTS) throw new PurchaseError('hearts_full');
    grant = { hearts: hearts + 1 };
    if (hearts + 1 === MAX_HEARTS) grant.heartRefillAnchorAt = null;
  } else {
    const ownedItemIds = wallet.ownedItemIds ?? [];
    if (!Array.isArray(ownedItemIds) || !ownedItemIds.every((id) => typeof id === 'string')) {
      throw new Error('Nieprawidłowa lista przedmiotów w portfelu.');
    }
    if (ownedItemIds.includes(offer.itemId) || FREE_STARTER_ITEM_IDS.includes(offer.itemId)) {
      throw new PurchaseError('already_owned');
    }
    grant = { ownedItemIds: [...ownedItemIds, offer.itemId] };
  }

  const balance = readCoinBalance(wallet.coins);
  if (balance < offer.price) throw new PurchaseError('insufficient_coins');
  return { coins: balance - offer.price, ...grant };
}

export function buildPurchaseLedgerEntry<T>(purchase: PurchaseRequest, offer: PurchaseOffer, createdAt: T) {
  return {
    type: 'shop_purchase',
    deltaCoins: -offer.price,
    deltaAiCredits: 0,
    refId: offer.itemId,
    idempotencyKey: purchase.idempotencyKey,
    createdAt,
  };
}

export async function purchaseWithCoins(
  db: Firestore,
  uid: string,
  purchase: PurchaseRequest,
): Promise<PurchaseReceipt> {
  if (!uid || uid.includes('/') || uid === '.' || uid === '..' || /^__.*__$/.test(uid)) {
    throw new PurchaseError('invalid_request');
  }

  const userRef = db.collection('users').doc(uid);
  const walletRef = userRef.collection('private').doc('entitlements');
  const txId = `purchase_${purchase.idempotencyKey}`;
  const ledgerRef = userRef.collection('ledger').doc(txId);
  const catalogRef = db.doc('config/shop_catalog');

  return db.runTransaction(async (transaction) => {
    const previous = (await transaction.get(ledgerRef)).data();
    if (previous) {
      if (previous.type !== 'shop_purchase' || previous.refId !== purchase.itemId
        || previous.idempotencyKey !== purchase.idempotencyKey) {
        throw new PurchaseError('idempotency_conflict');
      }
      const deltaCoins: unknown = previous.deltaCoins;
      if (typeof deltaCoins !== 'number' || !Number.isSafeInteger(deltaCoins) || deltaCoins >= 0) {
        throw new Error('Nieprawidłowa kwota w księdze.');
      }
      return { txId, refId: purchase.itemId, price: -deltaCoins };
    }

    const [wallet, catalog] = await transaction.getAll(walletRef, catalogRef);
    const items: unknown = catalog.get('items');
    if (!Array.isArray(items)) throw new Error('Katalog sklepu jest niedostępny.');

    const offer = resolvePurchaseOffer(purchase, items);
    const walletUpdate = applyPurchase(wallet.data() ?? {}, offer);
    transaction.set(walletRef, walletUpdate, { merge: true });
    transaction.create(ledgerRef, buildPurchaseLedgerEntry(purchase, offer, FieldValue.serverTimestamp()));
    return { txId, refId: offer.itemId, price: offer.price };
  });
}
