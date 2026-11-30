import { WAITLIST_PROMO_LABEL } from './waitlist';

export type MailProvider = 'smtp' | 'resend' | 'brevo' | 'none';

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
      'Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie na listę startową aplikacji Jasne. (Egzamin ósmoklasisty).',
      '',
      'Aby potwierdzić zapis i zarezerwować kod -50% na pierwsze 2 miesiące E8Pass, otwórz poniższy link (ważny 7 dni):',
      confirmUrl,
      '',
      'Co daje Jasne.?',
      '- Prawdziwe zadania z arkuszy CKE (matematyka, polski, angielski)',
      '- AI Tutor, który podpowiada krok po kroku i ocenia rozwiązania',
      '- Krótkie sesje po 10 minut dziennie i Bank błędów',
      '',
      'Jeśli to nie Ty lub Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.',
      '',
      'Zespół Jasne. · e8jasne.pl',
    ].join('\n'),
    html: `
      <div style="font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:36px 16px;">
        <div style="max-width:540px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:20px;overflow:hidden;">
          <div style="height:4px;background:#FFB800;"></div>
          <div style="padding:32px 28px;">
            <div style="margin:0 0 18px;">
              <span style="font-size:22px;font-weight:800;color:#FFC933;letter-spacing:-0.02em;">Jasne.</span>
              <span style="display:block;font-size:12px;color:#94A3B8;margin-top:2px;">Egzamin ósmoklasisty</span>
            </div>
            <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#F8FAFC;">Potwierdź zapis na listę startową</h1>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#CBD5E1;">
              Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie do aplikacji <strong style="color:#F8FAFC;">Jasne.</strong>
              Po potwierdzeniu zapiszemy miejsce na liście i zarezerwujemy kod <strong style="color:#FFC933;">-50% na pierwsze 2 miesiące E8Pass</strong>.
            </p>
            <div style="margin:24px 0;">
              <a href="${safeUrl}" style="display:inline-block;background:#FFB800;color:#080C16;text-decoration:none;font-weight:800;font-size:14px;padding:14px 24px;border-radius:14px;border-bottom:3px solid #B45309;">
                Potwierdzam i rezerwuję -50%
              </a>
            </div>
            <div style="background:#080C16;border:1px solid #24324E;border-radius:14px;padding:16px;margin:20px 0 0;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#FFC933;">Co zyskuje uczeń w Jasne.?</p>
              <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#94A3B8;">
                <li>Prawdziwe zadania CKE z matematyki, polskiego i angielskiego</li>
                <li>AI Tutor, który prowadzi krok po kroku i ocenia rozwiązania</li>
                <li>Krótkie sesje po 10 minut dziennie oraz automatyczny Bank błędów</li>
              </ul>
            </div>
            <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#94A3B8;">
              Link jest ważny przez 7 dni. Jeśli nie zgłaszałeś(-aś) zapisu, po prostu zignoruj tę wiadomość.
            </p>
          </div>
          <div style="padding:14px 28px;border-top:1px solid #24324E;font-size:11px;color:#64748B;">
            Jasne. · <a href="https://e8jasne.pl" style="color:#94A3B8;text-decoration:none;">e8jasne.pl</a>
          </div>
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
    ? `Zarezerwowaliśmy dla Ciebie zniżkę ${WAITLIST_PROMO_LABEL} — unikalny kod wyślemy w dniu premiery.`
    : 'Powiadomimy Cię w dniu premiery aplikacji.';

  return {
    subject: 'Jesteś na liście startowej Jasne. (-50% E8Pass)',
    text: [
      'Cześć!',
      '',
      'Potwierdzamy Twój zapis na listę startową Jasne. (Egzamin ósmoklasisty).',
      promoLine,
      '',
      'W aplikacji czekają na Ciebie:',
      '- Prawdziwe zadania CKE z matematyki, polskiego i angielskiego',
      '- AI Tutor, który pomaga krok po kroku i ocenia zadania',
      '- Krótkie sesje po 10 minut dziennie',
      '',
      'Bez zobowiązań i bez podawania karty — odezwiemy się na start.',
      '',
      'Zespół Jasne. · e8jasne.pl',
    ].join('\n'),
    html: `
      <div style="font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:36px 16px;">
        <div style="max-width:540px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:20px;overflow:hidden;">
          <div style="height:4px;background:#FFB800;"></div>
          <div style="padding:32px 28px;">
            <div style="margin:0 0 18px;">
              <span style="font-size:22px;font-weight:800;color:#FFC933;letter-spacing:-0.02em;">Jasne.</span>
              <span style="display:block;font-size:12px;color:#94A3B8;margin-top:2px;">Egzamin ósmoklasisty</span>
            </div>
            <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#F8FAFC;">Miejsce na liście startowej potwierdzone</h1>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#CBD5E1;">
              Dziękujemy za zapis! ${escapeHtml(promoLine)}
            </p>
            <div style="background:#080C16;border:1px solid #24324E;border-radius:14px;padding:16px;margin:0 0 18px;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#FFC933;">Co czeka na Ciebie po starcie?</p>
              <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#94A3B8;">
                <li>Prawdziwe zadania CKE z matematyki, polskiego i angielskiego</li>
                <li>AI Tutor, który podpowiada krok po kroku i ocenia rozwiązania</li>
                <li>Krótkie sesje po 10 minut dziennie i Bank błędów</li>
              </ul>
            </div>
            <p style="margin:0;font-size:12px;line-height:1.5;color:#94A3B8;">
              Bez zobowiązań i bez podawania karty. Możesz w każdej chwili wycofać zgodę, odpisując na tę wiadomość.
            </p>
          </div>
          <div style="padding:14px 28px;border-top:1px solid #24324E;font-size:11px;color:#64748B;">
            Jasne. · <a href="https://e8jasne.pl" style="color:#94A3B8;text-decoration:none;">e8jasne.pl</a>
          </div>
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

async function sendViaSmtp(params: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const nodemailer = (await import('nodemailer')).default;
  const transporter = nodemailer.createTransport({
    host: params.host,
    port: params.port,
    secure: params.secure,
    auth: {
      user: params.user,
      pass: params.pass,
    },
  });

  await transporter.sendMail({
    from: params.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
  return true;
}

/**
 * Wysyła wiadomość e-mail listy startowej przez skonfigurowanego providera (SMTP / Resend / Brevo).
 * Gdy brak konfiguracji w środowisku lokalnym, nie blokuje zapisu i zwraca sent=false.
 */
export async function sendWaitlistEmail(
  input: SendWaitlistEmailInput,
): Promise<SendWaitlistEmailResult> {
  const content =
    input.kind === 'guardian_confirm' && input.confirmUrl
      ? buildGuardianEmail(input.confirmUrl)
      : buildWelcomeEmail(input.promoReserved);

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPortRaw = Number(process.env.SMTP_PORT || '465');
  const smtpPort = Number.isFinite(smtpPortRaw) && smtpPortRaw > 0 ? smtpPortRaw : 465;
  const smtpSecure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : smtpPort === 465;

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const fromRaw =
    process.env.WAITLIST_MAIL_FROM?.trim() ||
    (smtpUser ? `Jasne. <${smtpUser}>` : 'Jasne. <kontakt@e8jasne.pl>');

  try {
    if (smtpHost && smtpUser && smtpPass) {
      const sent = await sendViaSmtp({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        user: smtpUser,
        pass: smtpPass,
        from: fromRaw,
        to: input.to,
        ...content,
      });
      return { sent, provider: 'smtp' };
    }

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
    return {
      sent: false,
      provider: smtpHost ? 'smtp' : resendKey ? 'resend' : brevoKey ? 'brevo' : 'none',
    };
  }

  if (process.env.NODE_ENV !== 'production') {
    console.info(
      `[waitlist-mailer] Tryb lokalny bez konfiguracji SMTP/Resend/Brevo. E-mail (${input.kind}) do ${input.to}${
        input.confirmUrl ? ` -> ${input.confirmUrl}` : ''
      }`,
    );
  }

  return { sent: false, provider: 'none' };
}
