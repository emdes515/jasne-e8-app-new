import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { JasneLogo } from '../../src/components/brand/JasneLogo';
import { WAITLIST_CONTACT_EMAIL, WAITLIST_INSTAGRAM, WAITLIST_SITE_URL } from '../../src/lib/waitlist';
import { SendToParentButton } from './SendToParentButton';
import { WaitlistForm } from './WaitlistForm';

const title = 'Egzamin ósmoklasisty, wytłumaczony jasno';
const description = 'Matematyka, polski i angielski do egzaminu ósmoklasisty. Zapisz się: wcześniejszy dostęp do aplikacji Jasne 48 h przed premierą i PDF po potwierdzeniu zapisu.';

export const metadata: Metadata = {
  metadataBase: WAITLIST_SITE_URL ? new URL(WAITLIST_SITE_URL) : undefined,
  title: `${title} | Jasne`,
  description,
  alternates: WAITLIST_SITE_URL ? { canonical: '/waitlista' } : undefined,
  openGraph: { title, description, type: 'website', locale: 'pl_PL', siteName: 'Jasne', url: WAITLIST_SITE_URL ? '/waitlista' : undefined },
  twitter: { card: 'summary_large_image', title, description },
};

const BENEFITS = [
  ['79 krótkich lekcji z trzech przedmiotów', 'Matematyka 28, język polski 27, język angielski 24. Każda na slajdach, krok po kroku.'],
  ['Zadania po maksymalnie 8 na raz', 'Po lekcji od razu sprawdzasz, co już umiesz.'],
  ['Powtórki działów i Paszporty lektur', 'Powtórki z każdego przedmiotu, a do polskiego dodatkowo lektury w pigułce.'],
] as const;

const link = 'inline-flex min-h-11 items-center font-semibold text-[var(--subject-text)] underline underline-offset-4';

export default function WaitlistPage() {
  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 pb-10 pt-4 sm:px-6">
      <header><JasneLogo size="sm" /></header>

      <main className="mt-5 grid gap-x-10 gap-y-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.9rem,1.35rem+2.6vw,3.25rem)] font-extrabold leading-[1.1] tracking-tight text-balance">
            {title}
          </h1>
          <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Matematyka, polski i angielski w jednej aplikacji. Zapisz się i wejdź do niej 48 h przed premierą.
            Po potwierdzeniu zapisu wyślemy Ci też PDF
            „Ściąga z lektur: teza, argument, przykład”.
          </p>
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <WaitlistForm />
        </div>

        <section aria-labelledby="wl-app" className="min-w-0">
          <h2 id="wl-app" className="text-xl font-extrabold">Co jest w aplikacji</h2>
          <div className="mt-4 grid items-center gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <Image
              src="/waitlista/lekcja.png"
              alt="Ekran aplikacji Jasne na telefonie: slajd z lekcji języka polskiego"
              width={780}
              height={1688}
              sizes="14rem"
              className="mx-auto h-auto w-56 rounded-lg shadow-[var(--shadow-sheet)]"
            />
            <ul className="grid gap-5">
              {BENEFITS.map(([name, detail]) => (
                <li key={name}>
                  <h3 className="text-lg font-extrabold leading-snug">{name}</h3>
                  <p className="mt-1 text-base leading-relaxed text-[var(--text-secondary)]">{detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="wl-student" className="study-panel min-w-0 p-5 sm:p-6 lg:col-span-2">
          <h2 id="wl-student" className="text-xl font-extrabold">Jesteś uczniem?</h2>
          <p className="mt-1.5 text-base leading-relaxed text-[var(--text-secondary)]">
            Masz skończone 16 lat? Możesz zapisać się w formularzu. Jeśli jesteś młodszy lub młodsza, nie wpisuj swojego
            maila: wyślij wiadomość rodzicowi lub opiekunowi.
          </p>
          <SendToParentButton />
        </section>
      </main>

      <footer className="mt-10 grid gap-1 border-t border-[var(--border-subtle)] pt-5 text-sm text-[var(--text-secondary)]">
        <p>Administrator danych: <strong>TODO: imię i nazwisko lub firma, adres</strong></p>
        <p>PDF „Ściąga z lektur”: <strong>TODO: plik w przygotowaniu</strong></p>
        <p className="[overflow-wrap:anywhere]">
          Kontakt: <a className={link} href={`mailto:${WAITLIST_CONTACT_EMAIL}`}>{WAITLIST_CONTACT_EMAIL}</a>
        </p>
        <nav aria-label="Linki" className="flex flex-wrap gap-x-5">
          <Link className={link} href="/prywatnosc#waitlista" prefetch={false}>Polityka prywatności</Link>
          <a className={link} href={WAITLIST_INSTAGRAM} rel="noopener">Instagram</a>
        </nav>
      </footer>
    </div>
  );
}
