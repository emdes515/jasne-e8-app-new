import type { AppState } from '../types/domain';

const OWNER_KEY = 'jasne-e8:state-owner';
const stashKey = (uid: string) => `jasne-e8:state-stash:${uid}`;

/**
 * Stan na urządzeniu należy do jednego konta. Gdy loguje się inne, odkładamy stan poprzedniego
 * i zwracamy stan nowego (odłożony wcześniej albo czysty). null = właściciel się nie zmienia.
 * Wyjątek pamięci (np. brak miejsca) przerywa zmianę, żeby nie zgubić ani nie wymieszać postępów.
 */
export function switchStateOwner(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  uid: string,
  current: AppState,
  createInitial: () => AppState,
): AppState | null {
  const owner = storage.getItem(OWNER_KEY);
  if (owner === uid) return null;
  if (!owner) {
    storage.setItem(OWNER_KEY, uid);
    return null;
  }
  const stashed = storage.getItem(stashKey(uid));
  const next = stashed
    ? { ...createInitial(), ...(JSON.parse(stashed) as AppState) }
    : {
        ...createInitial(),
        onboardingCompleted: current.onboardingCompleted,
        ageBracket: current.ageBracket,
        legalConsent: current.legalConsent,
        activeSubject: current.activeSubject,
        theme: current.theme,
        sfxEnabled: current.sfxEnabled,
      };
  storage.setItem(stashKey(owner), JSON.stringify(current));
  storage.setItem(OWNER_KEY, uid);
  storage.removeItem(stashKey(uid));
  return next;
}
