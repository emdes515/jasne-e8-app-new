import { WAITLIST_PROMO_LABEL } from './waitlist';

export type MailProvider = 'resend' | 'brevo' | 'none';

export interface SendWaitlistEmailInput {
  to: string;
  kind: 'guardian_confirm' | 'welcome_confirmed';
  confirmUrl?: string;
  promoReserved: boolean;
}

export interface SendWaitlistEmailResult {
  sent: boolean;
  provider: MailProvider;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildGuardianEmail(confirmUrl: string): {
  subject: string;
  text: string;
  html: string;
} {
  const safeUrl = escapeHtml(confirmUrl);
  return {
    subject: 'Potwierdź zapis na listę startową Jasne. (-50% na E8Pass)',
    text: [
      'Cześć!',
      '',
      'Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie na listę startową aplikacji Jasne. (przygotowanie do Egzaminu Ósmoklasisty).',
      '',
      'Aby potwierdzić zapis i zarezerwować zniżkę -50% na pierwsze 2 miesiące E8Pass, otwórz poniższy link (ważny 7 dni):',
      confirmUrl,
      '',
      'Jeśli to nie Ty lub Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.',
      '',
      'Zespół Jasne.',
    ].join('\n'),
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:32px 20px;">
        <div style="max-width:520px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:16px;padding:28px;">
          <p style="margin:0 0 12px;font-size:18px;font-weight:800;color:#FFC933;">Jasne.</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#F8FAFC;">Potwierdź zapis na listę startową</h1>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#94A3B8;">
            Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie do aplikacji <strong style="color:#F8FAFC;">Jasne.</strong> (Egzamin ósmoklasisty).
            Po potwierdzeniu zapiszemy miejsce na liście i zarezerwujemy kod <strong style="color:#FFC933;">-50% na pierwsze 2 miesiące E8Pass</strong>.
          </p>
          <a href="${safeUrl}" style="display:inline-block;background:#FFB800;color:#080C16;text-decoration:none;font-weight:800;font-size:14px;padding:12px 22px;border-radius:12px;">
            Potwierdzam i rezerwuję -50%
          </a>
          <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#94A3B8;">
            Link jest ważny przez 7 dni. Jeśli nie zgłaszałeś(-aś) zapisu, po prostu zignoruj tę wiadomość.
          </p>
        </div>
      </div>
    `.trim(),
  };
}

function buildWelcomeEmail(promoReserved: boolean): {
  subject: string;
  text: string;
  html: string;
} {
  const promoLine = promoReserved
    ? `Zarezerwowaliśmy dla Ciebie zniżkę ${WAITLIST_PROMO_LABEL} — kod wyślemy w dniu premiery.`
    : 'Powiadomimy Cię w dniu premiery aplikacji.';

  return {
    subject: 'Jesteś na liście startowej Jasne. (-50% E8Pass)',
    text: [
      'Cześć!',
      '',
      'Potwierdzamy Twój zapis na listę startową Jasne. (Egzamin ósmoklasisty).',
      promoLine,
      '',
      'Bez zobowiązań i bez podawania karty — odezwiemy się wyłącznie na start.',
      '',
      'Zespół Jasne.',
    ].join('\n'),
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:32px 20px;">
        <div style="max-width:520px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:16px;padding:28px;">
          <p style="margin:0 0 12px;font-size:18px;font-weight:800;color:#FFC933;">Jasne.</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#F8FAFC;">Miejsce na liście startowej potwierdzone</h1>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#94A3B8;">
            Dziękujemy za zapis! ${escapeHtml(promoLine)}
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#94A3B8;">
            Bez zobowiązań i bez podawania karty. Możesz w każdej chwili zrezygnować, odpisując na tę wiadomość.
          </p>
        </div>
      </div>
    `.trim(),
  };
}

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });
  return res.ok;
}

async function sendViaBrevo(params: {
  apiKey: string;
  fromEmail: string;
  fromName: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': params.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: params.fromName, email: params.fromEmail },
      to: [{ email: params.to }],
      subject: params.subject,
      textContent: params.text,
      htmlContent: params.html,
    }),
  });
  return res.ok;
}

/**
 * Wysyła wiadomość e-mail listy startowej przez skonfigurowanego providera (Resend / Brevo).
 * Gdy brak klucza API w środowisku lokalnym, nie blokuje zapisu i zwraca sent=false.
 */
export async function sendWaitlistEmail(
  input: SendWaitlistEmailInput,
): Promise<SendWaitlistEmailResult> {
  const content =
    input.kind === 'guardian_confirm' && input.confirmUrl
      ? buildGuardianEmail(input.confirmUrl)
      : buildWelcomeEmail(input.promoReserved);

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const fromRaw = process.env.WAITLIST_MAIL_FROM?.trim() || 'Jasne. <kontakt@jasne-e8.pl>';

  try {
    if (resendKey) {
      const sent = await sendViaResend({
        apiKey: resendKey,
        from: fromRaw,
        to: input.to,
        ...content,
      });
      return { sent, provider: 'resend' };
    }

    if (brevoKey) {
      const match = fromRaw.match(/^(.*)<([^>]+)>$/);
      const fromName = match ? match[1].trim() || 'Jasne.' : 'Jasne.';
      const fromEmail = match ? match[2].trim() : fromRaw;
      const sent = await sendViaBrevo({
        apiKey: brevoKey,
        fromEmail,
        fromName,
        to: input.to,
        ...content,
      });
      return { sent, provider: 'brevo' };
    }
  } catch {
    return { sent: false, provider: resendKey ? 'resend' : brevoKey ? 'brevo' : 'none' };
  }

  if (process.env.NODE_ENV !== 'production') {
    console.info(
      `[waitlist-mailer] Tryb lokalny bez RESEND_API_KEY/BREVO_API_KEY. E-mail (${input.kind}) do ${input.to}${
        input.confirmUrl ? ` -> ${input.confirmUrl}` : ''
      }`,
    );
  }

  return { sent: false, provider: 'none' };
}
