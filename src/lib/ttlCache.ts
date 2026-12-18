interface CacheEntry<T> {
  at: number;
  data: T;
}

export interface TtlCache<T> {
  get(fetcher: () => Promise<T>): Promise<T>;
  reset(): void;
}

const registeredCaches = new Set<TtlCache<unknown>>();

export function createTtlCache<T>(ttlMs: number): TtlCache<T> {
  let entry: CacheEntry<T> | null = null;
  let inflight: Promise<T> | null = null;

  const cache: TtlCache<T> = {
    async get(fetcher: () => Promise<T>): Promise<T> {
      const now = Date.now();
      if (entry && now - entry.at < ttlMs) {
        return entry.data;
      }
      if (inflight) {
        return inflight;
      }
      const promise = fetcher()
        .then((data) => {
          entry = { at: Date.now(), data };
          if (inflight === promise) inflight = null;
          return data;
        })
        .catch((err) => {
          if (inflight === promise) inflight = null;
          throw err;
        });
      inflight = promise;
      return promise;
    },
    reset() {
      entry = null;
      inflight = null;
    },
  };

  registeredCaches.add(cache as TtlCache<unknown>);
  return cache;
}

export function __resetAllTtlCachesForTests() {
  for (const cache of registeredCaches) {
    cache.reset();
  }
}
