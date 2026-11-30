import { NextResponse } from 'next/server';
import { getFirebaseAdminApp } from '../../../src/lib/firebaseAdmin';
import {
  WAITLIST_MAX_BODY_BYTES,
  WAITLIST_PROMO_LABEL,
  validateWaitlistRegistrationInput,
} from '../../../src/lib/waitlist';
import { checkWaitlistRateLimit, getClientIpKey } from '../../../src/lib/waitlistRateLimit';
import { sendWaitlistEmail } from '../../../src/lib/waitlistMailer';
import {
  getWaitlistPublicStats,
  registerWaitlistEntry,
  WaitlistStoreError,
} from '../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET() {
  try {
    const stats = await getWaitlistPublicStats();
    return json(stats);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się pobrać statusu listy startowej.' }, 503);
  }
}

export async function POST(request: Request) {
  const ipKey = getClientIpKey(request);
  if (!checkWaitlistRateLimit('waitlist:post', ipKey, 12, 10 * 60 * 1000)) {
    return json(
      { ok: false, error: 'Zbyt wiele prób w krótkim czasie. Odczekaj kilka minut i spróbuj ponownie.' },
      429,
    );
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > WAITLIST_MAX_BODY_BYTES) {
    return json({ ok: false, error: 'Zgłoszenie przekracza dozwolony rozmiar.' }, 413);
  }

  const rawText = await request.text().catch(() => '');
  if (!rawText || Buffer.byteLength(rawText, 'utf8') > WAITLIST_MAX_BODY_BYTES) {
    return json(
      {
        ok: false,
        error: rawText ? 'Zgłoszenie przekracza dozwolony rozmiar.' : 'Brak danych zgłoszenia.',
      },
      rawText ? 413 : 400,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return json({ ok: false, error: 'Nieprawidłowy format JSON.' }, 400);
  }

  const validated = validateWaitlistRegistrationInput(body);
  if (!validated.ok) {
    return json({ ok: false, error: validated.error }, validated.status);
  }

  if (validated.honeypot) {
    return json({
      ok: true,
      status: 'confirmed',
      promoReserved: false,
      promoCodeLabel: WAITLIST_PROMO_LABEL,
      alreadyRegistered: false,
      storageMode: getFirebaseAdminApp() ? 'firestore' : 'local_preview',
    });
  }

  try {
    const result = await registerWaitlistEntry(validated.data);
    const origin = new URL(request.url).origin;
    const confirmUrl = result.confirmPath ? `${origin}${result.confirmPath}` : undefined;

    let emailSent = false;
    if (!result.alreadyRegistered) {
      const mailResult = await sendWaitlistEmail({
        to: validated.data.email,
        kind: result.status === 'pending_guardian' ? 'guardian_confirm' : 'welcome_confirmed',
        confirmUrl,
        promoReserved: result.promoReserved,
      });
      emailSent = mailResult.sent;
    }

    return json({
      ok: result.ok,
      status: result.status,
      promoReserved: result.promoReserved,
      promoCodeLabel: result.promoCodeLabel,
      alreadyRegistered: result.alreadyRegistered,
      storageMode: result.storageMode,
      emailSent,
    });
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    return json(
      { ok: false, error: 'Nie udało się zapisać zgłoszenia. Spróbuj ponownie za chwilę.' },
      503,
    );
  }
}
