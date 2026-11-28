import { doc, getDoc } from 'firebase/firestore';
import { SHOP_CATALOG } from '../../data/shopCatalog';
import { getDb } from '../../lib/firebase';
import { HEART_REFILL_PRICE, STREAK_SHIELD_PRICE } from '../../lib/gamification';
import type { ShopItemDefinition } from '../../types/domain';

const SESSION_CACHE_KEY = 'jasne-e8:shop-catalog-v1';
const localItemsById = new Map(SHOP_CATALOG.map((item) => [item.id, item]));
const boosterPrices = {
  streak_shield: STREAK_SHIELD_PRICE,
  heart_refill: HEART_REFILL_PRICE,
};
let pendingFetch: Promise<ShopItemDefinition[]> | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeCatalog(data: unknown): ShopItemDefinition[] | null {
  if (!isRecord(data) || !Array.isArray(data.items)) return null;

  const seenIds = new Set<string>();
  const catalog: ShopItemDefinition[] = [];

  const entries: unknown[] = data.items;
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()) {
      return null;
    }

    const local = localItemsById.get(entry.id);
    if (!local) continue;

    const { category, name, description, price, rarity, enabled } = entry;
    if (
      seenIds.has(local.id) ||
      category !== local.category ||
      typeof name !== 'string' ||
      !name.trim() ||
      typeof price !== 'number' ||
      !Number.isSafeInteger(price) ||
      price < 0 ||
      (rarity !== 'common' &&
        rarity !== 'rare' &&
        rarity !== 'epic' &&
        rarity !== 'legendary') ||
      (description !== undefined && typeof description !== 'string') ||
      (enabled !== undefined && typeof enabled !== 'boolean')
    ) {
      return null;
    }

    seenIds.add(local.id);
    if (enabled === false) continue;

    // Koszt wspomagaczy musi odpowiadać kwocie pobieranej przy zakupie.
    catalog.push({
      ...local,
      name,
      description: description ?? local.description,
      price: local.boosterKind ? boosterPrices[local.boosterKind] : price,
      rarity,
    });
  }

  return [...catalog, ...SHOP_CATALOG.filter((item) => !seenIds.has(item.id))];
}

async function loadCatalog(): Promise<ShopItemDefinition[]> {
  try {
    const cached = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    const catalog = cached ? mergeCatalog(JSON.parse(cached)) : null;
    if (catalog) return catalog;
  } catch {
    // Brak dostępu do pamięci sesji lub uszkodzony wpis nie blokuje odczytu.
  }

  try {
    const db = getDb();
    if (!db) return SHOP_CATALOG;

    const snapshot = await getDoc(doc(db, 'config', 'shop_catalog'));
    const data = snapshot.data();
    const catalog = mergeCatalog(data);
    if (!catalog) return SHOP_CATALOG;

    try {
      window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(data));
    } catch {
      // Katalog pozostaje dostępny, gdy zapis do pamięci sesji się nie uda.
    }
    return catalog;
  } catch {
    return SHOP_CATALOG;
  }
}

export function fetchShopCatalog(): Promise<ShopItemDefinition[]> {
  if (typeof window === 'undefined') return Promise.resolve(SHOP_CATALOG);

  pendingFetch ??= loadCatalog().finally(() => {
    pendingFetch = undefined;
  });
  return pendingFetch;
}
