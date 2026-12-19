import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createContentPackService,
  DEFAULT_MANIFEST_TTL_MS,
  __resetFirestorePacksShortCircuitForTests,
  __resetStoragePacksShortCircuitForTests,
  isPublicStaticPackId,
  type FirestorePackSnapshot,
} from './contentPackService';
import { clearAllPackCache } from './packCache';
import {
  mapRemoteTaskToTaskDefinition,
  type ContentManifest,
  type RemoteChapterPack,
  type RemoteCkeSheetsPack,
  type RemoteTaskRecord,
} from '../../types/contentPacks';

const SAMPLE_TASK: RemoteTaskRecord = {
  id: 'jsn_m_ch01_l02_103',
  subjectId: 'math',
  kind: 'dual_choice',
  origin: { kind: 'jasne_original' },
  taxonomy: {
    primaryChapterId: 'math_ch01',
    lessonIds: ['lesson:1.2'],
    skillTags: ['os_liczbowa'],
  },
  difficulty: 2,
  maxPoints: 1,
  estimatedSec: 60,
  examEligible: true,
  lessonEligible: true,
  shuffleOptions: false,
  prompt: 'Na osi liczbowej zaznaczono punkty $P$ i $R$.',
  visual: {
    kind: 'svg_inline',
    ref: '<svg viewBox="0 0 100 50"></svg>',
    alt: 'Oś liczbowa',
    aspectRatio: 2,
  },
  options: [
    { id: 'A', label: '4' },
    { id: 'B', label: '3' },
  ],
  correctAnswer: 'A',
  staticHints: [{ level: 1, title: 'Krok 1', body: 'Odejmij współrzędne.' }],
  allowAiTutorHint: true,
  explanation: {
    steps: ['1,4 - (-2,6) = 4'],
    finalAnswerDisplay: '4',
  },
  status: 'active',
  version: 2,
};

const SAMPLE_PACK: RemoteChapterPack = {
  schemaVersion: 1,
  packVersion: 2,
  packId: 'math_ch01',
  subjectId: 'math',
  chapterId: 'math_ch01',
  updatedAt: '2026-11-25T16:00:00Z',
  taskCount: 1,
  tasks: [SAMPLE_TASK],
};

const SAMPLE_SHEETS: RemoteCkeSheetsPack = {
  schemaVersion: 1,
  packVersion: 2,
  packId: 'cke_sheets_math',
  subjectId: 'math',
  updatedAt: '2026-11-25T16:00:00Z',
  sheetCount: 1,
  sheets: [
    {
      id: 'cke_e8_math_2025_maj_omap-100-2505',
      sheetCode: 'OMAP-100-2505',
      subjectId: 'math',
      year: 2025,
      session: 'maj',
      title: 'Arkusz CKE Matematyka — 2025',
      durationMinutes: 125,
      maxPoints: 30,
      taskIds: ['cke_mat_2025_z01'],
      taskCount: 1,
      status: 'published',
      updatedAt: '2026-11-25T16:00:00Z',
    },
  ],
};

const SAMPLE_MANIFEST: ContentManifest = {
  schemaVersion: 1,
  contentManifestVersion: 2,
  totalTasks: 1496,
  totalSheets: 24,
  updatedAt: '2026-11-25T16:00:00Z',
  updatedBy: 'test',
  packs: {
    math_ch01: {
      path: 'packs/v2/math_ch01.json',
      url: 'https://example.test/packs/v2/math_ch01.json',
      sha256: 'hash_v2',
      sizeBytes: 1200,
      kind: 'chapter',
      subjectId: 'math',
      chapterId: 'math_ch01',
      taskCount: 1,
    },
    cke_sheets_math: {
      path: 'packs/v2/cke_sheets_math.json',
      url: 'https://example.test/packs/v2/cke_sheets_math.json',
      sha256: 'hash_sheets_v2',
      sizeBytes: 600,
      kind: 'cke_sheets',
      subjectId: 'math',
      sheetCount: 1,
    },
  },
};

// Przeładowanie strony usuwa pamięć modułów, ale zachowuje dane karty.
async function withSession(run: (reload: () => Promise<void>) => Promise<void>) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const items = new Map<string, string>();
  const sessionStorage = {
    get length() { return items.size; },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage } });
  try {
    await clearAllPackCache();
    await run(async () => {
      const saved = new Map(items);
      await clearAllPackCache();
      __resetFirestorePacksShortCircuitForTests();
      for (const [key, value] of saved) items.set(key, value);
    });
  } finally {
    await clearAllPackCache();
    __resetFirestorePacksShortCircuitForTests();
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}

for (const status of [403, 404]) {
  test(`Manifest HTTP ${status} blokuje kolejne odczyty po zmianie przedmiotu i przeładowaniu do końca TTL`, () =>
    withSession(async (reload) => {
      let now = 1000;
      let reads = 0;
      const create = () => createContentPackService({
        now: () => now,
        getRemoteManifestVersion: async () => null,
        fetchManifestFromFirestore: async () => {
          reads++;
          if (reads > 1) return SAMPLE_MANIFEST;
          if (status === 403) throw { code: 'permission-denied' };
          return null;
        },
      });
      assert.equal(await create().syncContentManifest(), null);
      assert.equal(await create().loadCkeSheetsPack('english'), null);
      await reload();
      assert.equal(await create().syncContentManifest(), null);
      assert.equal(reads, 1);
      now += 5 * 60_000;
      assert.deepEqual(await create().syncContentManifest(), SAMPLE_MANIFEST);
      assert.equal(reads, 2);
    }));
}

test('Równoległe pobrania i powrót po przeładowaniu wykonują jeden odczyt manifestu i jeden na każdą paczkę', () =>
  withSession(async (reload) => {
    let manifests = 0;
    const reads: string[] = [];
    const create = () => createContentPackService({
      getRemoteManifestVersion: async () => null,
      fetchManifestFromFirestore: async () => {
        manifests++;
        return SAMPLE_MANIFEST;
      },
      fetchPackFromFirestore: async (id) => {
        reads.push(id);
        return id === 'math_ch01' ? { data: SAMPLE_PACK } : null;
      },
    });
    const chapter = () => create().loadChapterPack('math_ch01');
    const sheets = () => assert.rejects(create().loadCkeSheetsPack('math'), /niedostępna/);
    await Promise.all([chapter(), chapter(), sheets(), sheets()]);
    assert.equal(manifests, 1);
    assert.deepEqual(reads.sort(), ['cke_sheets_math', 'math_ch01']);
    await reload();
    assert.deepEqual(await chapter(), SAMPLE_PACK);
    await sheets();
    assert.equal(manifests, 1);
    assert.equal(reads.length, 2);
    await create().clearCache();
    await sheets();
    assert.equal(manifests, 2);
    assert.equal(reads.length, 3);
  }));

test('Odmowa dostępu do paczek przetrwa przeładowanie, a po pięciu minutach usługa ponowi próbę', () =>
  withSession(async (reload) => {
    let now = 1000;
    let reads = 0;
    const create = () => createContentPackService({
      now: () => now,
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
      fetchPackFromFirestore: async () => {
        if (++reads === 1) throw { status: 403 };
        return { data: SAMPLE_SHEETS };
      },
    });
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    await reload();
    await assert.rejects(create().loadCkeSheetsPack('math'), /niedostępna/);
    assert.equal(reads, 1);
    now += 5 * 60_000;
    assert.deepEqual(await create().loadCkeSheetsPack('math'), SAMPLE_SHEETS);
    assert.equal(reads, 2);
  }));

test('Blokada pamięci przeglądarki nie wyłącza pamięci podręcznej usługi', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { get sessionStorage() { throw new Error('SecurityError'); } },
  });
  try {
    await clearAllPackCache();
    let manifests = 0;
    let packs = 0;
    const service = createContentPackService({
      getRemoteManifestVersion: async () => null,
      fetchManifestFromFirestore: async () => {
        manifests++;
        return SAMPLE_MANIFEST;
      },
      fetchPackFromFirestore: async (id) => {
        packs++;
        if (id === 'math_ch01') return { data: SAMPLE_PACK };
        throw { code: 'not-found' };
      },
    });
    assert.equal(await service.prefetchSubjectPacks('math'), 1);
    assert.equal(await service.prefetchSubjectPacks('math'), 1);
    assert.deepEqual({ manifests, packs }, { manifests: 1, packs: 2 });
  } finally {
    await clearAllPackCache();
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('Błąd sieci pozwala ponowić próbę, a zmiana skrótu unieważnia zapamiętany brak paczki', async () => {
  await clearAllPackCache();
  let version = 2;
  let packs = 0;
  const service = createContentPackService({
    getRemoteManifestVersion: async () => version,
    fetchManifestFromFirestore: async () => ({
      ...SAMPLE_MANIFEST,
      contentManifestVersion: version,
      packs: { math_ch01: { ...SAMPLE_MANIFEST.packs.math_ch01, sha256: String(version) } },
    }),
    fetchPackFromFirestore: async () => {
      if (++packs === 1) throw new Error('Offline');
      if (packs === 2) throw { status: 404 };
      return { data: SAMPLE_PACK };
    },
  });
  const load = () => service.loadChapterPack('math_ch01');
  await assert.rejects(load(), /niedostępna/);
  await assert.rejects(load(), /niedostępna/);
  await assert.rejects(load(), /niedostępna/);
  assert.equal(packs, 2);
  version++;
  assert.deepEqual(await load(), SAMPLE_PACK);
  assert.equal(packs, 3);
});

test('syncContentManifest pobiera manifest z Firestore raz i omija Firestore przy tej samej wersji RC', async () => {
  await clearAllPackCache();
  let firestoreReads = 0;
  let rcVersion = 2;

  const service = createContentPackService({
    getRemoteManifestVersion: async () => rcVersion,
    fetchManifestFromFirestore: async () => {
      firestoreReads += 1;
      return SAMPLE_MANIFEST;
    },
    fetchPackJson: async () => SAMPLE_PACK as never,
  });

  const first = await service.syncContentManifest();
  const second = await service.syncContentManifest();

  assert.equal(first?.contentManifestVersion, 2);
  assert.equal(second?.contentManifestVersion, 2);
  assert.equal(firestoreReads, 1);

  rcVersion = 3;
  const third = await service.syncContentManifest();
  assert.equal(third?.contentManifestVersion, 2);
  await service.syncContentManifest();
  assert.equal(firestoreReads, 2);
});

test('loadChapterPack czyta paczkę z Firestore (1 dokument), cache’uje po wersji i nie dotyka Storage', async () => {
  await clearAllPackCache();
  let firestorePackReads = 0;
  let currentHash = 'hash_v2';

  const service = createContentPackService({
    getRemoteManifestVersion: async () => 2,
    fetchManifestFromFirestore: async () => ({
      ...SAMPLE_MANIFEST,
      packs: {
        ...SAMPLE_MANIFEST.packs,
        math_ch01: { ...SAMPLE_MANIFEST.packs.math_ch01, sha256: currentHash },
      },
    }),
    fetchPackFromFirestore: async (packId): Promise<FirestorePackSnapshot> => {
      firestorePackReads += 1;
      return { data: { ...SAMPLE_PACK, packId }, contentManifestVersion: 2 };
    },
    fetchPackJson: async () => {
      throw new Error('Firebase Storage nie powinien być odpytywany (HTTP 402).');
    },
  });

  const p1 = await service.loadChapterPack('math_ch01');
  const p2 = await service.loadChapterPack('math_ch01');
  assert.equal(p1?.taskCount, 1);
  assert.equal(p2?.tasks[0]?.id, 'jsn_m_ch01_l02_103');
  // 1 read Firestore przy pierwszym wejściu, 0 przy powrocie (cache po wersji)
  assert.equal(firestorePackReads, 1);

  currentHash = 'hash_v3';
  await service.loadChapterPack('math_ch01', true);
  assert.equal(firestorePackReads, 2);
});

test('loadChapterPack pomija przestarzały dokument Firestore i nie dotyka Storage bez flagi', async () => {
  await clearAllPackCache();
  let storageDownloads = 0;
  let packReads = 0;

  const service = createContentPackService({
    getRemoteManifestVersion: async () => 2,
    fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    fetchPackFromFirestore: async () => {
      packReads++;
      return { data: SAMPLE_PACK, contentManifestVersion: 1 };
    },
    fetchPackJson: async () => {
      storageDownloads += 1;
      return SAMPLE_PACK as never;
    },
  });

  // Brak flagi Storage + brak aktualnej paczki w Firestore + pusty cache -> błąd, 0 requestów Storage
  await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
  await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
  assert.equal(packReads, 1);
  assert.equal(storageDownloads, 0);
});

test('loadChapterPack: HTTP 402 z Storage wyłącza Storage do końca sesji (zero spamu 402)', async () => {
  await clearAllPackCache();
  __resetStoragePacksShortCircuitForTests();
  const previousFlag = process.env.NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE_PACKS;
  process.env.NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE_PACKS = 'true';
  try {
    let storageDownloads = 0;
    const service = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
      fetchPackFromFirestore: async () => null,
      fetchPackJson: async () => {
        storageDownloads += 1;
        const err = new Error('Paczka treści w chmurze jest niedostępna (HTTP 402).');
        (err as Error & { status?: number }).status = 402;
        throw err;
      },
    });

    // Pierwsza próba: 1 request Storage (402), brak cache -> błąd
    await assert.rejects(service.loadChapterPack('math_ch01'), /HTTP 402/);
    assert.equal(storageDownloads, 1);

    // Kolejne próby: Storage już nieodpytywany (short-circuit), bez kolejnych 402
    await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
    await assert.rejects(service.loadChapterPack('math_ch01', true), /niedostępna/);
    assert.equal(storageDownloads, 1);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE_PACKS;
    } else {
      process.env.NEXT_PUBLIC_ENABLE_FIREBASE_STORAGE_PACKS = previousFlag;
    }
    __resetStoragePacksShortCircuitForTests();
  }
});

test('loadChapterPack: 403 (permission-denied) z Firestore wyłącza odczyty paczek do wygaśnięcia TTL', async () => {
  await clearAllPackCache();
  __resetFirestorePacksShortCircuitForTests();
  try {
    let deniedReads = 0;
    const deniedService = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
      fetchPackFromFirestore: async () => {
        deniedReads += 1;
        const err = new Error('Missing or insufficient permissions.');
        (err as Error & { code?: string }).code = 'permission-denied';
        throw err;
      },
    });

    // Pierwsza próba: odczyt Firestore kończy się 403, brak cache -> błąd
    await assert.rejects(deniedService.loadChapterPack('math_ch01'), /niedostępna/);
    assert.equal(deniedReads, 1);

    // Nowa instancja usługi w tej samej sesji: Firestore paczek już nieodpytywany
    let secondReads = 0;
    const secondService = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
      fetchPackFromFirestore: async () => {
        secondReads += 1;
        return { data: SAMPLE_PACK, contentManifestVersion: 2 };
      },
    });
    await assert.rejects(secondService.loadChapterPack('math_ch01'), /niedostępna/);
    await assert.rejects(secondService.loadChapterPack('math_ch01', true), /niedostępna/);
    assert.equal(secondReads, 0);
  } finally {
    __resetFirestorePacksShortCircuitForTests();
  }
});

/** Odczyt paczek z Firestore jest domyślnie wyłączony; testy ścieżki REST włączają flagę. */
async function withFirestorePacksFlag(run: () => Promise<void>) {
  const previous = process.env.NEXT_PUBLIC_ENABLE_FIRESTORE_PACKS;
  process.env.NEXT_PUBLIC_ENABLE_FIRESTORE_PACKS = 'true';
  try {
    await run();
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_ENABLE_FIRESTORE_PACKS;
    else process.env.NEXT_PUBLIC_ENABLE_FIRESTORE_PACKS = previous;
  }
}

test('defaultFetchPackFromFirestore: bez flagi nie wysyła żadnego żądania (brak 403 dla gości)', async () => {
  await clearAllPackCache();
  __resetFirestorePacksShortCircuitForTests();
  const previousFetch = globalThis.fetch;
  let fetchCalls = 0;
  (globalThis as { fetch: unknown }).fetch = (async () => {
    fetchCalls += 1;
    return new Response('forbidden', { status: 403 });
  }) as typeof fetch;
  try {
    const service = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    });
    await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
    assert.equal(fetchCalls, 0);
  } finally {
    (globalThis as { fetch: unknown }).fetch = previousFetch;
    __resetFirestorePacksShortCircuitForTests();
  }
});

test('defaultFetchPackFromFirestore: REST czyta dokument (2 segmenty), a nie listę kolekcji content/packs/{id}', () =>
  withFirestorePacksFlag(async () => {
    await clearAllPackCache();
    __resetFirestorePacksShortCircuitForTests();
    const previousFetch = globalThis.fetch;
    const urls: string[] = [];
    (globalThis as { fetch: unknown }).fetch = (async (url: string) => {
      urls.push(String(url));
      return new Response('{}', { status: 404 });
    }) as typeof fetch;
    try {
      const service = createContentPackService({
        getRemoteManifestVersion: async () => 2,
        fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
      });
      await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
      assert.equal(urls.length, 1);
      assert.match(urls[0], /\/documents\/content_packs\/math_ch01$/);
      assert.doesNotMatch(urls[0], /content\/packs\//);
    } finally {
      (globalThis as { fetch: unknown }).fetch = previousFetch;
      __resetFirestorePacksShortCircuitForTests();
    }
  }));

test('defaultFetchPackFromFirestore: REST 403 wyłącza Firestore paczek do wygaśnięcia TTL', () =>
  withFirestorePacksFlag(async () => {
  await clearAllPackCache();
  __resetFirestorePacksShortCircuitForTests();
  const previousFetch = globalThis.fetch;
  let fetchCalls = 0;
  (globalThis as { fetch: unknown }).fetch = (async () => {
    fetchCalls += 1;
    return new Response('forbidden', { status: 403 });
  }) as typeof fetch;
  try {
    // Bez nadpisania fetchPackFromFirestore: getDb() zwraca null -> fallback REST
    const service = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    });

    await assert.rejects(service.loadChapterPack('math_ch01'), /niedostępna/);
    assert.equal(fetchCalls, 1);

    // Kolejne próby (także force) nie dotykają REST — zero spamu 403
    await assert.rejects(service.loadChapterPack('math_ch01', true), /niedostępna/);
    assert.equal(fetchCalls, 1);
  } finally {
    (globalThis as { fetch: unknown }).fetch = previousFetch;
    __resetFirestorePacksShortCircuitForTests();
  }
}));

test('defaultFetchPackFromFirestore: równoległe Promise.all przy 403 wykonuje dokładnie 1 odczyt (probe)', () =>
  withFirestorePacksFlag(async () => {
  await clearAllPackCache();
  __resetFirestorePacksShortCircuitForTests();
  const previousFetch = globalThis.fetch;
  let fetchCalls = 0;
  (globalThis as { fetch: unknown }).fetch = (async () => {
    fetchCalls += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return new Response('forbidden', { status: 403 });
  }) as typeof fetch;
  try {
    // Manifest z 8 paczkami: startowa prefetch-owa fala Promise.all
    const widePacks: ContentManifest['packs'] = {};
    for (let i = 1; i <= 8; i += 1) {
      widePacks[`math_ch${String(i).padStart(2, '0')}`] = {
        ...SAMPLE_MANIFEST.packs.math_ch01,
        path: `packs/v2/math_ch${String(i).padStart(2, '0')}.json`,
        url: `https://example.test/packs/v2/math_ch${String(i).padStart(2, '0')}.json`,
      };
    }
    const wideManifest: ContentManifest = {
      ...SAMPLE_MANIFEST,
      packs: { ...SAMPLE_MANIFEST.packs, ...widePacks },
    };

    // Bez nadpisania fetchPackFromFirestore: getDb() zwraca null -> fallback REST
    const service = createContentPackService({
      getRemoteManifestVersion: async () => 2,
      fetchManifestFromFirestore: async () => wideManifest,
    });

    const results = await Promise.allSettled([
      ...Object.keys(widePacks).map((id) => service.loadChapterPack(id)),
      service.loadCkeSheetsPack('math'),
    ]);
    assert.equal(results.length, 9);
    for (const result of results) {
      assert.equal(result.status, 'rejected');
    }
    await assert.rejects(service.loadCkeSheetsPack('math', true), /niedostępna/);
    assert.equal(fetchCalls, 1);
  } finally {
    (globalThis as { fetch: unknown }).fetch = previousFetch;
    __resetFirestorePacksShortCircuitForTests();
  }
}));

test('cke_sheets_math i działy w różnych instancjach współdzielą jedną próbę przed 403', async () => {
  await clearAllPackCache();
  __resetFirestorePacksShortCircuitForTests();
  const reads: string[] = [];
  const createService = () => createContentPackService({
    getRemoteManifestVersion: async () => 2,
    fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    fetchPackFromFirestore: async (packId) => {
      reads.push(packId);
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw Object.assign(new Error('Brak dostępu'), { status: 403 });
    },
  });
  try {
    const sheets = createService();
    const chapters = createService();
    await Promise.all([
      assert.rejects(sheets.loadCkeSheetsPack('math'), /niedostępna/),
      assert.rejects(chapters.loadChapterPack('math_ch01'), /niedostępna/),
    ]);
    await assert.rejects(createService().loadCkeSheetsPack('math', true), /niedostępna/);
    await assert.rejects(chapters.loadChapterPack('math_ch01', true), /niedostępna/);
    assert.deepEqual(reads, ['cke_sheets_math']);
  } finally {
    __resetFirestorePacksShortCircuitForTests();
  }
});

test('loadCkeSheetsPack ładuje paczkę arkuszy CKE dla przedmiotu', async () => {
  await clearAllPackCache();
  const service = createContentPackService({
    getRemoteManifestVersion: async () => 2,
    fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    fetchPackFromFirestore: async () => ({ data: SAMPLE_SHEETS, contentManifestVersion: 2 }),
    fetchPackJson: async () => SAMPLE_SHEETS as never,
  });

  const sheetsPack = await service.loadCkeSheetsPack('math');
  assert.equal(sheetsPack?.sheetCount, 1);
  assert.equal(sheetsPack?.sheets[0]?.sheetCode, 'OMAP-100-2505');
});

test('mapRemoteTaskToTaskDefinition zachowuje visual i mapuje wskazówki oraz odpowiedź', () => {
  const mapped = mapRemoteTaskToTaskDefinition(SAMPLE_TASK);
  assert.equal(mapped.id, 'jsn_m_ch01_l02_103');
  assert.equal(mapped.visual?.kind, 'svg_inline');
  assert.equal(mapped.hints.length, 3);
  assert.deepEqual(mapped.explanationSteps, ['1,4 - (-2,6) = 4']);
});

test('mapRemoteTaskToTaskDefinition poprawnie mapuje true_false_multi, dual_choice i choice_with_reason', () => {
  const tfMulti = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'tf_multi_1',
    kind: 'true_false_multi',
    statements: [
      { id: 'S1', text: 'Zdanie 1' },
      { id: 'S2', text: 'Zdanie 2' },
    ],
    correctAnswer: 'PF',
  });
  assert.equal(tfMulti.type, 'true_false_multi');
  assert.equal(tfMulti.statements?.length, 2);
  assert.equal(tfMulti.correctAnswer, 'PF');

  const dual = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'dual_1',
    kind: 'dual_choice',
    options: [
      { id: 'A', label: '490' },
      { id: 'B', label: '610' },
    ],
    reasons: [
      { id: 'C', label: 'MDCL' },
      { id: 'D', label: 'MCDL' },
    ],
    correctAnswer: 'AC',
  });
  assert.equal(dual.type, 'dual_choice');
  assert.equal(dual.options?.length, 2);
  assert.equal(dual.reasons?.length, 2);
  assert.equal(dual.correctAnswer, 'AC');

  const withReason = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'reason_1',
    kind: 'choice_with_reason',
    options: [
      { id: 'A', label: 'Tak' },
      { id: 'B', label: 'Nie' },
    ],
    reasons: [
      { id: '1', label: 'bo NWW = 36' },
      { id: '2', label: 'bo suma = 30' },
    ],
    correctAnswer: 'A1',
  });
  assert.equal(withReason.type, 'choice_with_reason');
  assert.equal(withReason.correctAnswer, 'A1');

  const openWithSentenceDisplay = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'open_1',
    kind: 'open_calculation',
    correctAnswer: '2472 zł',
    explanation: {
      steps: ['60 * 18 = 1080'],
      finalAnswerDisplay: 'Pan Jan otrzymał 2472 zł.',
    },
  });
  assert.equal(openWithSentenceDisplay.rubric?.expectedResult, '2472 zł');

  const embeddedAe = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'cke_ae_1',
    kind: 'open_calculation',
    prompt: 'Pytanie?\n\nA. 25%\nB. 37,5%\nC. 40%\nD. 60%\nE. 62,5%',
    correctAnswer: 'E',
    explanation: {
      steps: ['5/8 = 62,5%'],
      finalAnswerDisplay: 'E (62,5%)',
    },
  });
  assert.equal(embeddedAe.type, 'abcd');
  assert.equal(embeddedAe.options?.length, 5);
  assert.equal(embeddedAe.correctAnswer, 'E');
  assert.equal(embeddedAe.openKind, undefined);
});

test('mapRemoteTaskToTaskDefinition zachowuje openKind dla open_calculation i open_proof', () => {
  const calc = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'open_calc_1',
    kind: 'open_calculation',
    correctAnswer: '12',
  });
  const proof = mapRemoteTaskToTaskDefinition({
    ...SAMPLE_TASK,
    id: 'open_proof_1',
    kind: 'open_proof',
    correctAnswer: 'Dowód podzielności przez 3',
  });

  assert.equal(calc.type, 'open');
  assert.equal(calc.openKind, 'open_calculation');
  assert.equal(proof.type, 'open');
  assert.equal(proof.openKind, 'open_proof');
});

test('syncContentManifest przy braku Remote Config używa TTL (12 h) bez nadmiarowych readów Firestore', async () => {
  await clearAllPackCache();
  let firestoreReads = 0;
  let clockMs = 1_700_000_000_000;
  let remoteVersion = 2;

  const service = createContentPackService({
    getRemoteManifestVersion: async () => null,
    fetchManifestFromFirestore: async () => {
      firestoreReads += 1;
      return { ...SAMPLE_MANIFEST, contentManifestVersion: remoteVersion };
    },
    fetchPackJson: async () => SAMPLE_PACK as never,
    now: () => clockMs,
    manifestTtlMs: DEFAULT_MANIFEST_TTL_MS,
  });

  // Pierwsze pobranie -> 1 read Firestore
  const first = await service.syncContentManifest();
  assert.equal(first?.contentManifestVersion, 2);
  assert.equal(firestoreReads, 1);

  // W trakcie TTL (np. po 6 h) -> 0 dodatkowych readów Firestore
  clockMs += 6 * 60 * 60 * 1000;
  remoteVersion = 3;
  const cachedWithinTtl = await service.syncContentManifest();
  assert.equal(cachedWithinTtl?.contentManifestVersion, 2);
  assert.equal(firestoreReads, 1);

  // Po wygaśnięciu TTL (12 h + 1 ms) -> 1 odświeżenie z Firestore
  clockMs += 6 * 60 * 60 * 1000 + 1;
  const refreshed = await service.syncContentManifest();
  assert.equal(refreshed?.contentManifestVersion, 3);
  assert.equal(firestoreReads, 2);

  // Kolejne wywołanie tuż po odświeżeniu -> znowu 0 readów
  clockMs += 60 * 1000;
  const stillFresh = await service.syncContentManifest();
  assert.equal(stillFresh?.contentManifestVersion, 3);
  assert.equal(firestoreReads, 2);
});

test('syncContentManifest deduplikuje równoległe wywołania force i wraca do cache offline', async () => {
  await clearAllPackCache();
  let firestoreReads = 0;
  let online = true;

  const service = createContentPackService({
    getRemoteManifestVersion: async () => null,
    fetchManifestFromFirestore: async () => {
      firestoreReads += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return online ? SAMPLE_MANIFEST : null;
    },
    fetchPackFromFirestore: async () => (online ? { data: SAMPLE_SHEETS } : null),
    fetchPackJson: async () => {
      if (!online) throw new Error('Offline');
      return SAMPLE_SHEETS as never;
    },
  });

  const [m1, m2, m3] = await Promise.all([
    service.syncContentManifest(true),
    service.syncContentManifest(true),
    service.syncContentManifest(true),
  ]);
  assert.equal(firestoreReads, 1);
  assert.equal(m1?.contentManifestVersion, 2);
  assert.equal(m2?.contentManifestVersion, 2);
  assert.equal(m3?.contentManifestVersion, 2);

  // Zapisujemy paczkę arkuszy w cache, potem przechodzimy w tryb offline
  const sheetsOnline = await service.loadCkeSheetsPack('math');
  assert.equal(sheetsOnline?.sheetCount, 1);

  online = false;
  const sheetsOffline = await service.loadCkeSheetsPack('math', true);
  assert.equal(sheetsOffline?.sheetCount, 1);
  assert.equal(sheetsOffline?.sheets[0]?.id, 'cke_e8_math_2025_maj_omap-100-2505');
});

// ============================================================================
// INF-0001: statyczny CDN Vercela (`public/packs/*.json`) dla publicznych paczek
// ============================================================================

interface CdnHarness {
  indexCalls: number;
  packCalls: string[];
  firestoreReads: string[];
}

function cdnService(
  harness: CdnHarness,
  options: {
    now?: () => number;
    index?: readonly string[] | null | (() => readonly string[] | null);
    staticPack?: (packId: string) => unknown;
    enabled?: boolean;
    firestorePack?: (packId: string) => FirestorePackSnapshot | null;
  } = {}
) {
  return createContentPackService({
    now: options.now,
    getRemoteManifestVersion: async () => null,
    fetchManifestFromFirestore: async () => SAMPLE_MANIFEST,
    fetchPackFromFirestore: async (id) => {
      harness.firestoreReads.push(id);
      return options.firestorePack ? options.firestorePack(id) : null;
    },
    isStoragePacksEnabled: () => false,
    isStaticCdnEnabled: () => options.enabled ?? true,
    fetchStaticPackIndex: async () => {
      harness.indexCalls += 1;
      const index = options.index === undefined ? ['math_ch01'] : options.index;
      return typeof index === 'function' ? index() : index;
    },
    fetchStaticPack: async (packId) => {
      harness.packCalls.push(packId);
      return options.staticPack ? options.staticPack(packId) : SAMPLE_PACK;
    },
  });
}

const newHarness = (): CdnHarness => ({ indexCalls: 0, packCalls: [], firestoreReads: [] });

test('CDN: publiczna paczka działu ładuje się z /packs bez odczytu Firestore i trafia do cache', () =>
  withSession(async (reload) => {
    const h = newHarness();
    assert.deepEqual(await cdnService(h).loadChapterPack('math_ch01'), SAMPLE_PACK);
    assert.deepEqual(h.firestoreReads, []);
    assert.deepEqual(h.packCalls, ['math_ch01']);
    await reload();
    assert.deepEqual(await cdnService(h).loadChapterPack('math_ch01'), SAMPLE_PACK);
    assert.deepEqual(h.packCalls, ['math_ch01'], 'drugie wejście korzysta z cache (0 żądań)');
  }));

test('CDN: arkusze CKE (potencjalnie Pro) nigdy nie są pobierane z publicznego CDN', () =>
  withSession(async () => {
    const h = newHarness();
    const service = cdnService(h, {
      index: ['math_ch01', 'cke_sheets_math'],
      firestorePack: (id) => (id === 'cke_sheets_math' ? { data: SAMPLE_SHEETS } : null),
    });
    assert.deepEqual(await service.loadCkeSheetsPack('math'), SAMPLE_SHEETS);
    assert.deepEqual(h.packCalls, []);
    assert.deepEqual(h.firestoreReads, ['cke_sheets_math']);
  }));

test('CDN: paczka spoza indeksu nie generuje żądania 404, tylko od razu przechodzi dalej', () =>
  withSession(async () => {
    const h = newHarness();
    const service = cdnService(h, {
      index: [],
      firestorePack: () => ({ data: SAMPLE_PACK }),
    });
    assert.deepEqual(await service.loadChapterPack('math_ch01'), SAMPLE_PACK);
    assert.deepEqual(h.packCalls, []);
    assert.deepEqual(h.firestoreReads, ['math_ch01']);
  }));

test('CDN: brak indeksu (404) jest pamiętany 5 minut także po przeładowaniu', () =>
  withSession(async (reload) => {
    let now = 1000;
    const h = newHarness();
    const create = () => cdnService(h, { now: () => now, index: null });
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    await reload();
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    assert.equal(h.indexCalls, 1);
    assert.deepEqual(h.packCalls, []);
    now += 5 * 60_000;
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    assert.equal(h.indexCalls, 2);
  }));

test('CDN: 404 paczki daje cichy fallback do Firestore i blokadę ponowień na 5 minut', () =>
  withSession(async (reload) => {
    let now = 1000;
    const h = newHarness();
    const create = () =>
      cdnService(h, {
        now: () => now,
        staticPack: () => null,
        firestorePack: () => null,
      });
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    await reload();
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    assert.deepEqual(h.packCalls, ['math_ch01']);
    now += 5 * 60_000;
    await assert.rejects(create().loadChapterPack('math_ch01'), /niedostępna/);
    assert.deepEqual(h.packCalls, ['math_ch01', 'math_ch01']);
  }));

test('CDN: błąd sieci, uszkodzony JSON, obca paczka lub wersja starsza od manifestu => pominięcie CDN', () =>
  withSession(async () => {
    const cases: Array<() => unknown> = [
      () => {
        throw new Error('offline');
      },
      () => ({ hello: 'world' }),
      () => ({ ...SAMPLE_PACK, packId: 'math_ch02' }),
      () => ({ data: SAMPLE_PACK, contentManifestVersion: 1 }),
    ];
    for (const staticPack of cases) {
      await clearAllPackCache();
      __resetFirestorePacksShortCircuitForTests();
      const h = newHarness();
      const service = cdnService(h, {
        staticPack,
        firestorePack: () => ({ data: SAMPLE_PACK }),
      });
      assert.deepEqual(await service.loadChapterPack('math_ch01'), SAMPLE_PACK);
      assert.deepEqual(h.firestoreReads, ['math_ch01']);
    }
  }));

test('CDN: wyłączona flaga nie wykonuje żadnych żądań do /packs', () =>
  withSession(async () => {
    const h = newHarness();
    const service = cdnService(h, {
      enabled: false,
      firestorePack: () => ({ data: SAMPLE_PACK }),
    });
    assert.deepEqual(await service.loadChapterPack('math_ch01'), SAMPLE_PACK);
    assert.equal(h.indexCalls, 0);
    assert.deepEqual(h.packCalls, []);
  }));

test('CDN: równoległe ładowania działów pobierają indeks dokładnie raz', () =>
  withSession(async () => {
    const h = newHarness();
    const service = cdnService(h, { index: ['math_ch01'] });
    await Promise.all([
      service.loadChapterPack('math_ch01'),
      service.prefetchSubjectPacks('math'),
    ]);
    assert.equal(h.indexCalls, 1);
  }));

test('isPublicStaticPackId dopuszcza tylko znane działy, bez arkuszy i znaków ścieżki', () => {
  assert.equal(isPublicStaticPackId('math_ch01'), true);
  assert.equal(isPublicStaticPackId('eng_ch06'), true);
  assert.equal(isPublicStaticPackId('cke_sheets_math'), false);
  assert.equal(isPublicStaticPackId('../math_ch01'), false);
  assert.equal(isPublicStaticPackId('math_ch99'), false);
});
