import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  hashEmail,
  hashWaitlistValue,
  maskEmail,
  normalizeEmail,
  sanitizeNickname,
  validateGuardianConfirmInput,
  validateWaitlistRegistrationInput,
  WAITLIST_TOKEN_TTL_MS,
} from './waitlist';
import {
  confirmGuardianWaitlistEntry,
  getGuardianConfirmationPreview,
  getWaitlistPublicStats,
  registerWaitlistEntry,
  WaitlistStoreError,
} from './waitlistStore';

test('normalizeEmail i hashEmail normalizują wielkość liter i białe znaki', () => {
  const email = normalizeEmail('  Mateusz.Kowalski@Domena.PL ');
  assert.equal(email, 'mateusz.kowalski@domena.pl');
  assert.equal(hashEmail('  Mateusz.Kowalski@Domena.PL '), hashEmail('mateusz.kowalski@domena.pl'));
  assert.equal(normalizeEmail('niepoprawny-email'), null);
  assert.equal(normalizeEmail('a@b..pl'), null);
});

test('maskEmail ukrywa środek lokalnej części i nigdy nie zwraca pełnego adresu', () => {
  assert.equal(maskEmail('marta@domena.pl'), 'm***a@domena.pl');
  assert.equal(maskEmail('ab@domena.pl'), 'a***@domena.pl');
  assert.equal(maskEmail('x@domena.pl'), 'x***@domena.pl');
  assert.notEqual(maskEmail('marta@domena.pl'), 'marta@domena.pl');
});

test('sanitizeNickname czyści znaki sterujące i przycina ksywkę do 32 znaków', () => {
  assert.equal(sanitizeNickname('  Kuba   8B <script> '), 'Kuba 8B script');
  assert.equal(sanitizeNickname('A'.repeat(40)), 'A'.repeat(32));
  assert.equal(sanitizeNickname('   '), undefined);
});

test('Walidacja parent_guardian wymaga obu zgód RODO/opiekuna, a promoEmailAccepted pozostaje świadomą zgodą PKE', () => {
  const missingGuardian = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math', 'polish'],
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: false,
    promoEmailAccepted: true,
  });
  assert.equal(missingGuardian.ok, false);

  const withoutPromo = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math'],
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: true,
    promoEmailAccepted: false,
  });
  assert.equal(withoutPromo.ok, true);
  if (withoutPromo.ok && !withoutPromo.honeypot) {
    assert.equal(withoutPromo.data.status, 'confirmed');
    assert.equal(withoutPromo.data.promoReserved, false);
  }

  const withPromo = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math', 'english'],
    studentNickname: 'Zosia8A',
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(withPromo.ok, true);
  if (withPromo.ok && !withPromo.honeypot) {
    assert.equal(withPromo.data.status, 'confirmed');
    assert.equal(withPromo.data.promoReserved, true);
    assert.equal(withPromo.data.studentNickname, 'Zosia8A');
  }
});

test('Walidacja student_16_plus wymaga potwierdzenia 16+ i zapoznania się z RODO', () => {
  const missingAge = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'other',
    subjects: ['english'],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: false,
  });
  assert.equal(missingAge.ok, false);

  const valid = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'grade8',
    subjects: ['math', 'polish'],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok && !valid.honeypot) {
    assert.equal(valid.data.status, 'confirmed');
    assert.equal(valid.data.promoReserved, true);
  }
});

test('Walidacja student_under_16 nigdy nie przyjmuje wiążącej zgody marketingowej od dziecka i wymusza pending_guardian', () => {
  const result = validateWaitlistRegistrationInput({
    role: 'student_under_16',
    grade: 'grade8',
    subjects: ['math', 'polish', 'english'],
    studentNickname: 'Franek8C',
    guardianEmail: 'mama@domena.pl',
    promoEmailAccepted: true, // Próba wymuszenia po stronie klienta musi zostać zignorowana
  });

  assert.equal(result.ok, true);
  assert.ok(result.ok && !result.honeypot);
  if (result.ok && !result.honeypot) {
    assert.equal(result.data.status, 'pending_guardian');
    assert.equal(result.data.promoEmailAccepted, false);
    assert.equal(result.data.promoReserved, false);
    assert.equal(result.data.email, 'mama@domena.pl');
  }
});

test('Honeypot website zwraca cichy sukces bez przechodzenia do zapisu', () => {
  const result = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math'],
    email: 'bot@spam.pl',
    website: 'https://spam.example.com',
  });

  assert.deepEqual(result, { ok: true, honeypot: true });
});

test('Pełne flow pending_guardian -> podgląd zmaskowany -> potwierdzenie opiekuna -> blokada ponownego użycia tokenu', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');
  const t0 = 1_764_500_000_000;

  try {
    const validated = validateWaitlistRegistrationInput({
      role: 'student_under_16',
      grade: 'grade8',
      subjects: ['math', 'polish'],
      studentNickname: 'Maja8B',
      guardianEmail: 'tata.kowalski@domena.pl',
    });
    assert.ok(validated.ok && !validated.honeypot);
    if (!validated.ok || validated.honeypot) return;

    const reg = await registerWaitlistEntry(validated.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0,
    });

    assert.equal(reg.status, 'pending_guardian');
    assert.equal(reg.promoReserved, false);
    assert.ok(reg.confirmPath?.startsWith('/waitlist/potwierdz?token='));

    const token = new URL(`https://jasne.local${reg.confirmPath}`).searchParams.get('token') ?? '';
    assert.ok(token.length >= 24);

    // Token w pliku lokalnym jest zapisany wyłącznie jako hash SHA-256, nigdy jawnie
    const rawStore = await fs.readFile(localFilePath, 'utf8');
    assert.equal(rawStore.includes(token), false);
    assert.equal(rawStore.includes(hashWaitlistValue(token)), true);

    const statsBefore = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(statsBefore.totalConfirmed, 0);

    const preview = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 1000,
    });
    assert.equal(preview.state, 'pending_guardian');
    assert.equal(preview.maskedEmail, 't***i@domena.pl');
    assert.equal(preview.studentNickname, 'Maja8B');
    assert.deepEqual(preview.subjects, ['math', 'polish']);

    const confirmValidation = validateGuardianConfirmInput({
      token,
      guardianAuthorityConfirmed: true,
      waitlistNoticeAccepted: true,
      promoEmailAccepted: true,
    });
    assert.ok(confirmValidation.ok);
    if (!confirmValidation.ok) return;

    const confirmed = await confirmGuardianWaitlistEntry(confirmValidation.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 2000,
    });
    assert.equal(confirmed.status, 'confirmed');
    assert.equal(confirmed.promoReserved, true);
    assert.equal(confirmed.maskedEmail, 't***i@domena.pl');

    const statsAfter = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(statsAfter.totalConfirmed, 1);

    // Ponowne otwarcie strony GET pokazuje stan confirmed
    const previewAfter = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 3000,
    });
    assert.equal(previewAfter.state, 'confirmed');
    assert.equal(previewAfter.promoReserved, true);

    // Ponowny POST z tym samym tokenem musi zwrócić 409 already_used
    await assert.rejects(
      () =>
        confirmGuardianWaitlistEntry(confirmValidation.data, {
          forceLocalPreview: true,
          localFilePath,
          now: () => t0 + 4000,
        }),
      (err: unknown) => err instanceof WaitlistStoreError && err.status === 409 && err.code === 'already_used',
    );
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Wygasły token (> 7 dni) zwraca state: expired w GET oraz 410 token_expired w POST', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-exp-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');
  const t0 = 1_764_500_000_000;

  try {
    const validated = validateWaitlistRegistrationInput({
      role: 'student_under_16',
      grade: 'grade7',
      subjects: ['english'],
      guardianEmail: 'opiekun@domena.pl',
    });
    assert.ok(validated.ok && !validated.honeypot);
    if (!validated.ok || validated.honeypot) return;

    const reg = await registerWaitlistEntry(validated.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0,
    });
    const token = new URL(`https://jasne.local${reg.confirmPath}`).searchParams.get('token') ?? '';

    const afterExpiry = t0 + WAITLIST_TOKEN_TTL_MS + 1000;
    const preview = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => afterExpiry,
    });
    assert.equal(preview.state, 'expired');

    const confirmValidation = validateGuardianConfirmInput({
      token,
      guardianAuthorityConfirmed: true,
      waitlistNoticeAccepted: true,
      promoEmailAccepted: false,
    });
    assert.ok(confirmValidation.ok);
    if (!confirmValidation.ok) return;

    await assert.rejects(
      () =>
        confirmGuardianWaitlistEntry(confirmValidation.data, {
          forceLocalPreview: true,
          localFilePath,
          now: () => afterExpiry,
        }),
      (err: unknown) => err instanceof WaitlistStoreError && err.status === 410 && err.code === 'token_expired',
    );
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Ponowna rejestracja potwierdzonego e-maila nie dubluje licznika i zachowuje idempotentność', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-idem-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');

  try {
    const first = validateWaitlistRegistrationInput({
      role: 'parent_guardian',
      grade: 'grade8',
      subjects: ['math'],
      email: 'rodzic.test@domena.pl',
      waitlistNoticeAccepted: true,
      guardianAuthorityConfirmed: true,
      promoEmailAccepted: false,
    });
    assert.ok(first.ok && !first.honeypot);
    if (!first.ok || first.honeypot) return;

    const r1 = await registerWaitlistEntry(first.data, {
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(r1.alreadyRegistered, false);
    assert.equal(r1.promoReserved, false);

    const second = validateWaitlistRegistrationInput({
      role: 'parent_guardian',
      grade: 'grade8',
      subjects: ['math', 'english'],
      email: 'rodzic.test@domena.pl',
      waitlistNoticeAccepted: true,
      guardianAuthorityConfirmed: true,
      promoEmailAccepted: true,
    });
    assert.ok(second.ok && !second.honeypot);
    if (!second.ok || second.honeypot) return;

    const r2 = await registerWaitlistEntry(second.data, {
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(r2.alreadyRegistered, true);
    assert.equal(r2.promoReserved, true);

    const stats = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(stats.totalConfirmed, 1);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Prosty payload bez grade i subjects przyjmuje domyślne wartości i przechodzi walidację', () => {
  const adultOr16Plus = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(adultOr16Plus.ok, true);
  if (adultOr16Plus.ok && !adultOr16Plus.honeypot) {
    assert.equal(adultOr16Plus.data.grade, 'grade8');
    assert.deepEqual(adultOr16Plus.data.subjects, ['math', 'polish', 'english']);
    assert.equal(adultOr16Plus.data.status, 'confirmed');
    assert.equal(adultOr16Plus.data.promoReserved, true);
  }

  const under16 = validateWaitlistRegistrationInput({
    role: 'student_under_16',
    guardianEmail: 'opiekun@domena.pl',
  });
  assert.equal(under16.ok, true);
  if (under16.ok && !under16.honeypot) {
    assert.equal(under16.data.grade, 'grade8');
    assert.deepEqual(under16.data.subjects, ['math', 'polish', 'english']);
    assert.equal(under16.data.status, 'pending_guardian');
    assert.equal(under16.data.promoReserved, false);
  }

  const invalidGrade = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'invalid_grade',
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
  });
  assert.equal(invalidGrade.ok, false);

  const emptySubjects = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    subjects: [],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
  });
  assert.equal(emptySubjects.ok, false);
});

