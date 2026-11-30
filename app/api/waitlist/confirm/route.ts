import { NextResponse } from 'next/server';
import {
  isValidConfirmToken,
  validateGuardianConfirmInput,
  WAITLIST_MAX_BODY_BYTES,
} from '../../../../src/lib/waitlist';
import { checkWaitlistRateLimit, getClientIpKey } from '../../../../src/lib/waitlistRateLimit';
import {
  confirmGuardianWaitlistEntry,
  getGuardianConfirmationPreview,
  WaitlistStoreError,
} from '../../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!isValidConfirmToken(token)) {
    return json({ ok: false, error: 'Brak prawidłowego tokenu potwierdzenia.' }, 400);
  }

  try {
    const preview = await getGuardianConfirmationPreview(token);
    return json(preview);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message, code: error.code }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się zweryfikować linku potwierdzającego.' }, 503);
  }
}

export async function POST(request: Request) {
  const ipKey = getClientIpKey(request);
  if (!checkWaitlistRateLimit('waitlist:confirm', ipKey, 20, 10 * 60 * 1000)) {
    return json(
      { ok: false, error: 'Zbyt wiele prób potwierdzenia. Odczekaj kilka minut i spróbuj ponownie.' },
      429,
    );
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > WAITLIST_MAX_BODY_BYTES) {
    return json({ ok: false, error: 'Żądanie przekracza dozwolony rozmiar.' }, 413);
  }

  const rawText = await request.text().catch(() => '');
  if (!rawText || Buffer.byteLength(rawText, 'utf8') > WAITLIST_MAX_BODY_BYTES) {
    return json(
      {
        ok: false,
        error: rawText ? 'Żądanie przekracza dozwolony rozmiar.' : 'Brak danych potwierdzenia.',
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

  const validated = validateGuardianConfirmInput(body);
  if (!validated.ok) {
    return json({ ok: false, error: validated.error }, validated.status);
  }

  try {
    const result = await confirmGuardianWaitlistEntry(validated.data);
    return json(result);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message, code: error.code }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się potwierdzić zgłoszenia.' }, 503);
  }
}
