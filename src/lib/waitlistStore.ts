import fs from 'node:fs/promises';
import path from 'node:path';
import type { SubjectId } from '../types/domain';
import { getFirebaseAdminApp } from './firebaseAdmin';
import {
  buildGuardianConfirmPath,
  generateGuardianConfirmToken,
  hashWaitlistValue,
  WAITLIST_OFFER_CODE,
  WAITLIST_POLICY_VERSION,
  WAITLIST_PROMO_LABEL,
  type ValidatedGuardianConfirmInput,
  type ValidatedWaitlistInput,
  type WaitlistEntryRecord,
  type WaitlistGrade,
  type WaitlistStatus,
  type WaitlistStorageMode,
  type WaitlistTokenRecord,
} from './waitlist';

export class WaitlistStoreError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface WaitlistRegistrationResult {
  ok: true;
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCodeLabel: typeof WAITLIST_PROMO_LABEL;
  confirmPath?: string;
  alreadyRegistered: boolean;
  storageMode: WaitlistStorageMode;
}

export interface WaitlistPublicStats {
  offerCode: typeof WAITLIST_OFFER_CODE;
  storageMode: WaitlistStorageMode;
  totalConfirmed: number;
}

export interface GuardianConfirmPreview {
  ok: true;
  state: 'pending_guardian' | 'confirmed' | 'expired';
  maskedEmail: string;
  studentNickname?: string;
  subjects: SubjectId[];
  grade: WaitlistGrade;
  promoReserved: boolean;
  storageMode: WaitlistStorageMode;
}

export interface GuardianConfirmResult {
  ok: true;
  status: 'confirmed';
  promoReserved: boolean;
  promoCodeLabel: typeof WAITLIST_PROMO_LABEL;
  maskedEmail: string;
  storageMode: WaitlistStorageMode;
}

export interface WaitlistStoreOptions {
  localFilePath?: string;
  forceLocalPreview?: boolean;
  now?: () => number;
  nodeEnv?: string;
}

interface LocalPreviewStoreData {
  entries: Record<string, WaitlistEntryRecord>;
  tokens: Record<string, WaitlistTokenRecord>;
  totalConfirmed: number;
}

const DEFAULT_LOCAL_STORE_PATH = path.join(process.cwd(), '.next', 'cache', 'waitlist-dev-store.json');

let localStoreLock: Promise<unknown> = Promise.resolve();

function withLocalStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const next = localStoreLock.then(task, task);
  localStoreLock = next.catch(() => undefined);
  return next;
}

async function readLocalStore(filePath: string): Promise<LocalPreviewStoreData> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalPreviewStoreData>;
    return {
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
      tokens: parsed.tokens && typeof parsed.tokens === 'object' ? parsed.tokens : {},
      totalConfirmed:
        typeof parsed.totalConfirmed === 'number' && Number.isFinite(parsed.totalConfirmed)
          ? parsed.totalConfirmed
          : 0,
    };
  } catch {
    return { entries: {}, tokens: {}, totalConfirmed: 0 };
  }
}

async function writeLocalStore(filePath: string, data: LocalPreviewStoreData): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function buildNewEntryRecord(
  input: ValidatedWaitlistInput,
  nowMs: number,
): WaitlistEntryRecord {
  return {
    emailHash: input.emailHash,
    email: input.email,
    maskedEmail: input.maskedEmail,
    role: input.role,
    grade: input.grade,
    subjects: input.subjects,
    ...(input.studentNickname ? { studentNickname: input.studentNickname } : {}),
    status: input.status,
    offerCode: WAITLIST_OFFER_CODE,
    policyVersion: WAITLIST_POLICY_VERSION,
    waitlistNoticeAccepted: input.waitlistNoticeAccepted,
    guardianAuthorityConfirmed: input.guardianAuthorityConfirmed,
    age16PlusConfirmed: input.age16PlusConfirmed,
    promoEmailAccepted: input.promoEmailAccepted,
    promoReserved: input.promoReserved,
    createdAt: nowMs,
    updatedAt: nowMs,
    ...(input.status === 'confirmed' ? { confirmedAt: nowMs } : {}),
  };
}

function buildTokenRecord(
  tokenHash: string,
  input: ValidatedWaitlistInput,
  nowMs: number,
  expiresAt: number,
): WaitlistTokenRecord {
  return {
    tokenHash,
    emailHash: input.emailHash,
    maskedEmail: input.maskedEmail,
    grade: input.grade,
    subjects: input.subjects,
    ...(input.studentNickname ? { studentNickname: input.studentNickname } : {}),
    createdAt: nowMs,
    expiresAt,
  };
}

function getActiveBackend(options?: WaitlistStoreOptions) {
  if (options?.forceLocalPreview) {
    return {
      mode: 'local_preview' as const,
      filePath: options.localFilePath ?? DEFAULT_LOCAL_STORE_PATH,
    };
  }

  const adminApp = getFirebaseAdminApp();
  if (adminApp) {
    return { mode: 'firestore' as const, adminApp };
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV;
  if (nodeEnv === 'production') {
    throw new WaitlistStoreError(
      503,
      'store_unavailable',
      'Zapis na listę startową jest chwilowo niedostępny. Spróbuj ponownie za chwilę.',
    );
  }

  return {
    mode: 'local_preview' as const,
    filePath: options?.localFilePath ?? DEFAULT_LOCAL_STORE_PATH,
  };
}

export async function registerWaitlistEntry(
  input: ValidatedWaitlistInput,
  options?: WaitlistStoreOptions,
): Promise<WaitlistRegistrationResult> {
  const nowMs = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    return withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const existing = store.entries[input.emailHash];

      if (existing?.status === 'confirmed') {
        const promoReserved = existing.promoReserved || input.promoReserved;
        const promoEmailAccepted = existing.promoEmailAccepted || input.promoEmailAccepted;
        store.entries[input.emailHash] = {
          ...existing,
          grade: input.grade,
          subjects: input.subjects,
          ...(input.studentNickname
            ? { studentNickname: input.studentNickname }
            : existing.studentNickname
              ? { studentNickname: existing.studentNickname }
              : {}),
          promoEmailAccepted,
          promoReserved,
          updatedAt: nowMs,
        };
        await writeLocalStore(backend.filePath, store);
        return {
          ok: true,
          status: 'confirmed',
          promoReserved,
          promoCodeLabel: WAITLIST_PROMO_LABEL,
          alreadyRegistered: true,
          storageMode: 'local_preview',
        };
      }

      if (input.status === 'pending_guardian') {
        const generated = generateGuardianConfirmToken(nowMs);
        store.entries[input.emailHash] = existing
          ? {
              ...existing,
              role: 'student_under_16',
              grade: input.grade,
              subjects: input.subjects,
              ...(input.studentNickname
                ? { studentNickname: input.studentNickname }
                : existing.studentNickname
                  ? { studentNickname: existing.studentNickname }
                  : {}),
              updatedAt: nowMs,
            }
          : buildNewEntryRecord(input, nowMs);
        store.tokens[generated.tokenHash] = buildTokenRecord(
          generated.tokenHash,
          input,
          nowMs,
          generated.expiresAt,
        );
        await writeLocalStore(backend.filePath, store);
        return {
          ok: true,
          status: 'pending_guardian',
          promoReserved: false,
          promoCodeLabel: WAITLIST_PROMO_LABEL,
          confirmPath: buildGuardianConfirmPath(generated.token),
          alreadyRegistered: Boolean(existing),
          storageMode: 'local_preview',
        };
      }

      store.entries[input.emailHash] = existing
        ? {
            ...existing,
            role: input.role,
            grade: input.grade,
            subjects: input.subjects,
            ...(input.studentNickname
              ? { studentNickname: input.studentNickname }
              : existing.studentNickname
                ? { studentNickname: existing.studentNickname }
                : {}),
            status: 'confirmed',
            waitlistNoticeAccepted: true,
            guardianAuthorityConfirmed: input.guardianAuthorityConfirmed,
            age16PlusConfirmed: input.age16PlusConfirmed,
            promoEmailAccepted: input.promoEmailAccepted,
            promoReserved: input.promoReserved,
            confirmedAt: existing.confirmedAt ?? nowMs,
            updatedAt: nowMs,
          }
        : buildNewEntryRecord(input, nowMs);
      store.totalConfirmed += 1;
      await writeLocalStore(backend.filePath, store);

      return {
        ok: true,
        status: 'confirmed',
        promoReserved: input.promoReserved,
        promoCodeLabel: WAITLIST_PROMO_LABEL,
        alreadyRegistered: false,
        storageMode: 'local_preview',
      };
    });
  }

  const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
  const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
  const db = getFirestore(backend.adminApp, databaseId);
  const entryRef = db.doc(`waitlist_entries/${input.emailHash}`);
  const statsRef = db.doc('meta/waitlist_stats');

  return db.runTransaction(async (tx) => {
    const entrySnap = await tx.get(entryRef);
    const existing = entrySnap.exists ? (entrySnap.data() as WaitlistEntryRecord) : undefined;

    if (existing?.status === 'confirmed') {
      const promoReserved = Boolean(existing.promoReserved) || input.promoReserved;
      const promoEmailAccepted = Boolean(existing.promoEmailAccepted) || input.promoEmailAccepted;
      tx.set(
        entryRef,
        {
          grade: input.grade,
          subjects: input.subjects,
          ...(input.studentNickname ? { studentNickname: input.studentNickname } : {}),
          promoEmailAccepted,
          promoReserved,
          updatedAt: nowMs,
        },
        { merge: true },
      );

      return {
        ok: true as const,
        status: 'confirmed' as const,
        promoReserved,
        promoCodeLabel: WAITLIST_PROMO_LABEL,
        alreadyRegistered: true,
        storageMode: 'firestore' as const,
      };
    }

    if (input.status === 'pending_guardian') {
      const generated = generateGuardianConfirmToken(nowMs);
      const tokenRef = db.doc(`waitlist_tokens/${generated.tokenHash}`);
      const nextEntry: WaitlistEntryRecord = existing
        ? {
            ...existing,
            role: 'student_under_16',
            grade: input.grade,
            subjects: input.subjects,
            ...(input.studentNickname
              ? { studentNickname: input.studentNickname }
              : existing.studentNickname
                ? { studentNickname: existing.studentNickname }
                : {}),
            updatedAt: nowMs,
          }
        : buildNewEntryRecord(input, nowMs);

      tx.set(entryRef, nextEntry, { merge: true });
      tx.set(tokenRef, buildTokenRecord(generated.tokenHash, input, nowMs, generated.expiresAt));

      return {
        ok: true as const,
        status: 'pending_guardian' as const,
        promoReserved: false,
        promoCodeLabel: WAITLIST_PROMO_LABEL,
        confirmPath: buildGuardianConfirmPath(generated.token),
        alreadyRegistered: Boolean(existing),
        storageMode: 'firestore' as const,
      };
    }

    const nextEntry: WaitlistEntryRecord = existing
      ? {
          ...existing,
          role: input.role,
          grade: input.grade,
          subjects: input.subjects,
          ...(input.studentNickname
            ? { studentNickname: input.studentNickname }
            : existing.studentNickname
              ? { studentNickname: existing.studentNickname }
              : {}),
          status: 'confirmed',
          waitlistNoticeAccepted: true,
          guardianAuthorityConfirmed: input.guardianAuthorityConfirmed,
          age16PlusConfirmed: input.age16PlusConfirmed,
          promoEmailAccepted: input.promoEmailAccepted,
          promoReserved: input.promoReserved,
          confirmedAt: existing.confirmedAt ?? nowMs,
          updatedAt: nowMs,
        }
      : buildNewEntryRecord(input, nowMs);

    tx.set(entryRef, nextEntry, { merge: true });
    tx.set(
      statsRef,
      {
        totalConfirmed: FieldValue.increment(1),
        offerCode: WAITLIST_OFFER_CODE,
        updatedAt: nowMs,
      },
      { merge: true },
    );

    return {
      ok: true as const,
      status: 'confirmed' as const,
      promoReserved: input.promoReserved,
      promoCodeLabel: WAITLIST_PROMO_LABEL,
      alreadyRegistered: false,
      storageMode: 'firestore' as const,
    };
  });
}

export async function getWaitlistPublicStats(
  options?: WaitlistStoreOptions,
): Promise<WaitlistPublicStats> {
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    const store = await readLocalStore(backend.filePath);
    const confirmedCount = Object.values(store.entries).filter(
      (entry) => entry.status === 'confirmed',
    ).length;
    return {
      offerCode: WAITLIST_OFFER_CODE,
      storageMode: 'local_preview',
      totalConfirmed: Math.max(store.totalConfirmed, confirmedCount),
    };
  }

  const { getFirestore } = await import('firebase-admin/firestore');
  const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
  const db = getFirestore(backend.adminApp, databaseId);
  const snap = await db.doc('meta/waitlist_stats').get();
  const rawTotal = snap.data()?.totalConfirmed;
  const totalConfirmed =
    typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal >= 0 ? rawTotal : 0;

  return {
    offerCode: WAITLIST_OFFER_CODE,
    storageMode: 'firestore',
    totalConfirmed,
  };
}

export async function getGuardianConfirmationPreview(
  token: string,
  options?: WaitlistStoreOptions,
): Promise<GuardianConfirmPreview> {
  const nowMs = options?.now?.() ?? Date.now();
  const tokenHash = hashWaitlistValue(token);
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    const store = await readLocalStore(backend.filePath);
    const tokenDoc = store.tokens[tokenHash];
    if (!tokenDoc) {
      throw new WaitlistStoreError(
        404,
        'invalid_token',
        'Link potwierdzający jest nieprawidłowy lub został usunięty.',
      );
    }

    const entry = store.entries[tokenDoc.emailHash];
    if (tokenDoc.usedAt || entry?.status === 'confirmed') {
      return {
        ok: true,
        state: 'confirmed',
        maskedEmail: entry?.maskedEmail ?? tokenDoc.maskedEmail,
        ...(entry?.studentNickname ?? tokenDoc.studentNickname
          ? { studentNickname: entry?.studentNickname ?? tokenDoc.studentNickname }
          : {}),
        subjects: entry?.subjects ?? tokenDoc.subjects,
        grade: entry?.grade ?? tokenDoc.grade,
        promoReserved: Boolean(entry?.promoReserved),
        storageMode: 'local_preview',
      };
    }

    if (tokenDoc.expiresAt < nowMs) {
      return {
        ok: true,
        state: 'expired',
        maskedEmail: tokenDoc.maskedEmail,
        ...(tokenDoc.studentNickname ? { studentNickname: tokenDoc.studentNickname } : {}),
        subjects: tokenDoc.subjects,
        grade: tokenDoc.grade,
        promoReserved: false,
        storageMode: 'local_preview',
      };
    }

    return {
      ok: true,
      state: 'pending_guardian',
      maskedEmail: entry?.maskedEmail ?? tokenDoc.maskedEmail,
      ...(entry?.studentNickname ?? tokenDoc.studentNickname
        ? { studentNickname: entry?.studentNickname ?? tokenDoc.studentNickname }
        : {}),
      subjects: entry?.subjects ?? tokenDoc.subjects,
      grade: entry?.grade ?? tokenDoc.grade,
      promoReserved: false,
      storageMode: 'local_preview',
    };
  }

  const { getFirestore } = await import('firebase-admin/firestore');
  const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
  const db = getFirestore(backend.adminApp, databaseId);
  const tokenSnap = await db.doc(`waitlist_tokens/${tokenHash}`).get();
  if (!tokenSnap.exists) {
    throw new WaitlistStoreError(
      404,
      'invalid_token',
      'Link potwierdzający jest nieprawidłowy lub został usunięty.',
    );
  }

  const tokenDoc = tokenSnap.data() as WaitlistTokenRecord;
  const entrySnap = await db.doc(`waitlist_entries/${tokenDoc.emailHash}`).get();
  const entry = entrySnap.exists ? (entrySnap.data() as WaitlistEntryRecord) : undefined;

  if (tokenDoc.usedAt || entry?.status === 'confirmed') {
    return {
      ok: true,
      state: 'confirmed',
      maskedEmail: entry?.maskedEmail ?? tokenDoc.maskedEmail,
      ...(entry?.studentNickname ?? tokenDoc.studentNickname
        ? { studentNickname: entry?.studentNickname ?? tokenDoc.studentNickname }
        : {}),
      subjects: entry?.subjects ?? tokenDoc.subjects,
      grade: entry?.grade ?? tokenDoc.grade,
      promoReserved: Boolean(entry?.promoReserved),
      storageMode: 'firestore',
    };
  }

  if (tokenDoc.expiresAt < nowMs) {
    return {
      ok: true,
      state: 'expired',
      maskedEmail: tokenDoc.maskedEmail,
      ...(tokenDoc.studentNickname ? { studentNickname: tokenDoc.studentNickname } : {}),
      subjects: tokenDoc.subjects,
      grade: tokenDoc.grade,
      promoReserved: false,
      storageMode: 'firestore',
    };
  }

  return {
    ok: true,
    state: 'pending_guardian',
    maskedEmail: entry?.maskedEmail ?? tokenDoc.maskedEmail,
    ...(entry?.studentNickname ?? tokenDoc.studentNickname
      ? { studentNickname: entry?.studentNickname ?? tokenDoc.studentNickname }
      : {}),
    subjects: entry?.subjects ?? tokenDoc.subjects,
    grade: entry?.grade ?? tokenDoc.grade,
    promoReserved: false,
    storageMode: 'firestore',
  };
}

export async function confirmGuardianWaitlistEntry(
  input: ValidatedGuardianConfirmInput,
  options?: WaitlistStoreOptions,
): Promise<GuardianConfirmResult> {
  const nowMs = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    return withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const tokenDoc = store.tokens[input.tokenHash];
      if (!tokenDoc) {
        throw new WaitlistStoreError(
          404,
          'invalid_token',
          'Link potwierdzający jest nieprawidłowy lub nie istnieje.',
        );
      }

      if (tokenDoc.usedAt) {
        throw new WaitlistStoreError(
          409,
          'already_used',
          'Ten link potwierdzający został już wykorzystany.',
        );
      }

      if (tokenDoc.expiresAt < nowMs) {
        throw new WaitlistStoreError(
          410,
          'token_expired',
          'Link potwierdzający wygasł (ważny 7 dni). Poproś ucznia o nowe zgłoszenie.',
        );
      }

      const entry = store.entries[tokenDoc.emailHash];
      if (!entry) {
        throw new WaitlistStoreError(
          404,
          'entry_missing',
          'Nie znaleziono zgłoszenia powiązanego z tym linkiem.',
        );
      }

      const wasConfirmed = entry.status === 'confirmed';
      const promoReserved = Boolean(input.promoEmailAccepted);

      store.entries[tokenDoc.emailHash] = {
        ...entry,
        status: 'confirmed',
        guardianAuthorityConfirmed: true,
        waitlistNoticeAccepted: true,
        promoEmailAccepted: promoReserved,
        promoReserved,
        confirmedAt: entry.confirmedAt ?? nowMs,
        updatedAt: nowMs,
      };
      store.tokens[input.tokenHash] = {
        ...tokenDoc,
        usedAt: nowMs,
      };
      if (!wasConfirmed) {
        store.totalConfirmed += 1;
      }

      await writeLocalStore(backend.filePath, store);

      return {
        ok: true,
        status: 'confirmed',
        promoReserved,
        promoCodeLabel: WAITLIST_PROMO_LABEL,
        maskedEmail: entry.maskedEmail,
        storageMode: 'local_preview',
      };
    });
  }

  const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
  const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID || '(default)';
  const db = getFirestore(backend.adminApp, databaseId);
  const tokenRef = db.doc(`waitlist_tokens/${input.tokenHash}`);
  const statsRef = db.doc('meta/waitlist_stats');

  return db.runTransaction(async (tx) => {
    const tokenSnap = await tx.get(tokenRef);
    if (!tokenSnap.exists) {
      throw new WaitlistStoreError(
        404,
        'invalid_token',
        'Link potwierdzający jest nieprawidłowy lub nie istnieje.',
      );
    }

    const tokenDoc = tokenSnap.data() as WaitlistTokenRecord;
    if (tokenDoc.usedAt) {
      throw new WaitlistStoreError(
        409,
        'already_used',
        'Ten link potwierdzający został już wykorzystany.',
      );
    }

    if (tokenDoc.expiresAt < nowMs) {
      throw new WaitlistStoreError(
        410,
        'token_expired',
        'Link potwierdzający wygasł (ważny 7 dni). Poproś ucznia o nowe zgłoszenie.',
      );
    }

    const entryRef = db.doc(`waitlist_entries/${tokenDoc.emailHash}`);
    const entrySnap = await tx.get(entryRef);
    if (!entrySnap.exists) {
      throw new WaitlistStoreError(
        404,
        'entry_missing',
        'Nie znaleziono zgłoszenia powiązanego z tym linkiem.',
      );
    }

    const entry = entrySnap.data() as WaitlistEntryRecord;
    const wasConfirmed = entry.status === 'confirmed';
    const promoReserved = Boolean(input.promoEmailAccepted);

    tx.set(
      entryRef,
      {
        status: 'confirmed',
        guardianAuthorityConfirmed: true,
        waitlistNoticeAccepted: true,
        promoEmailAccepted: promoReserved,
        promoReserved,
        confirmedAt: entry.confirmedAt ?? nowMs,
        updatedAt: nowMs,
      },
      { merge: true },
    );

    tx.set(tokenRef, { usedAt: nowMs }, { merge: true });

    if (!wasConfirmed) {
      tx.set(
        statsRef,
        {
          totalConfirmed: FieldValue.increment(1),
          offerCode: WAITLIST_OFFER_CODE,
          updatedAt: nowMs,
        },
        { merge: true },
      );
    }

    return {
      ok: true as const,
      status: 'confirmed' as const,
      promoReserved,
      promoCodeLabel: WAITLIST_PROMO_LABEL,
      maskedEmail: entry.maskedEmail,
      storageMode: 'firestore' as const,
    };
  });
}
