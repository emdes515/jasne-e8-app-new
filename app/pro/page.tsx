import type { Metadata } from 'next';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { ArrowRight, BookOpen, Check, Crown, KeyRound, Lightbulb, ScanLine, ShieldCheck, Ticket, UserPlus, Users } from 'lucide-react';
import { LumiMascot } from '../../src/components/mascot/LumiMascot';
import { FreeAccountAction, WaitlistPageFooter, WaitlistPageHeader, WaitlistThemeSync } from './FreeAccountAction';
import { ShareGuardianInfoButton } from './ShareGuardianInfoButton';
import styles from './pro.module.css';

export const metadata: Metadata = {
  title: 'Lista startowa: 500 pierwszych uczniów | JASNE E8',
  description:
    'Pierwsza fala bety JASNE E8 to 500 miejsc. Zapisani uczniowie dostają darmowy dostęp testowy na indywidualny kod J8-XXXX-XXXX. Docelowo Pass E8 Pro kosztuje 29 zł/mc.',
};

const freeFeatures = [
  'Matematyka, język polski i język angielski',
  'Lekcje, zadania i gry powtórkowe',
  'Bank błędów do powtórek trudnych zadań',
  '3 pytania dziennie do Lumi po zalogowaniu',
  'Start bez karty płatniczej',
];

const proFeatures = [
  { icon: Lightbulb, title: 'Lumi AI Tutor 24/7', detail: 'Dopytuj o kolejne kroki rozwiązania bez dziennego limitu 3 pytań.' },
  { icon: ScanLine, title: 'Mistral OCR', detail: 'Zrób zdjęcie rozwiązania w zeszycie. Lumi odczyta zapis i pomoże znaleźć błąd.' },
  { icon: BookOpen, title: 'Pełne archiwum CKE', detail: 'Ćwicz na arkuszach z poprzednich lat, także z nagraniami do zadań z angielskiego.' },
];

const steps = [
  {
    icon: UserPlus,
    title: 'Dołącz do listy startowej',
    detail: 'Załóż darmowe konto w aplikacji. Karta płatnicza nie jest potrzebna.',
  },
  {
    icon: Ticket,
    title: 'Odbierz swój kod J8-',
    detail: <>Każdy zapisany uczeń z pierwszej fali dostaje własny kod w formacie <span className={styles.code}>J8-XXXX-XXXX</span>.</>,
  },
  {
    icon: KeyRound,
    title: 'Aktywuj w Profilu',
    detail: 'Wpisz kod w sekcji Pass E8 Pro. Odblokowuje dodatki Pro na 30 dni.',
  },
];

const secondaryAction = `${styles.secondaryAction} shadow-[0_3px_0_var(--border-control)] active:shadow-none motion-safe:active:translate-y-0.5`;

export default function ProPage() {
  return (
    <MotionConfig reducedMotion="user">
      <WaitlistThemeSync />
      <div className={`${styles.page} [&_a]:touch-manipulation [&_button]:touch-manipulation motion-safe:[&_a]:transition-[translate,box-shadow,filter]`}>
        <a href="#main-content" className={styles.skipLink}>Przejdź do treści</a>
        <WaitlistPageHeader page="pro" />
        <main id="main-content" className={styles.content} tabIndex={-1}>
          <section className={styles.hero} aria-labelledby="pro-title">
            <div className={styles.heroCopy}>
              <p className={styles.waveLabel}>
                <Users size={18} aria-hidden="true" />
                Ruszamy już wkrótce. Pierwsza fala: 500 miejsc
              </p>
              <h1 id="pro-title"><em>500 pierwszych uczniów</em> dostaje darmowy dostęp testowy</h1>
              <p className={styles.lead}>
                Zapisani uczniowie dostają własny kod <span className={styles.code}>J8-XXXX-XXXX</span> z dodatkami Pass E8 Pro na 30 dni.
                Zapis jest darmowy, a docelowo Pass E8 Pro kosztuje 29 zł/mc.
              </p>
              <div className={styles.heroActions}>
                <FreeAccountAction variant="primary" label="Dołącz do listy startowej" />
                <a href="#kod" className={secondaryAction}>
                  <Ticket size={17} aria-hidden="true" /> Mam już kod J8-
                </a>
              </div>
            </div>
            <div className={styles.art}>
              <div className={styles.mascot} aria-hidden="true"><LumiMascot mood="happy" size="xl" /></div>
              <div className={styles.ticket}>
                <p className={styles.ticketLabel}>Twój kod dostępu, przykładowy format</p>
                <p className={styles.ticketCode}>J8-XXXX-XXXX</p>
                <p className={styles.ticketMeta}><Crown size={16} aria-hidden="true" /> Pass E8 Pro na 30 dni</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="steps-title" className={styles.stepsSection}>
            <h2 id="steps-title" className={styles.sectionTitle}>Jak wejść do pierwszej fali</h2>
            <ol className={styles.steps}>
              {steps.map(({ icon: Icon, title, detail }, index) => (
                <li key={title} className={styles.step}>
                  <div className={styles.stepTop}>
                    <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
                    <span className={styles.stepIcon}><Icon size={22} aria-hidden="true" /></span>
                  </div>
                  <h3>
                    <span className="sr-only">Krok {index + 1}: </span>
                    {title}
                  </h3>
                  <p>{detail}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="plany" aria-labelledby="plans-title">
            <h2 id="plans-title" className={styles.sectionTitle}>Test teraz, plan docelowy później</h2>
            <p className={styles.sectionLead}>
              Z kodem J8- w pierwszej fali korzystasz z dodatków Pass E8 Pro za 0 zł. Docelowa oferta to 29 zł/mc,
              a bezpłatne konto zostaje dostępne.
            </p>
            <div className={styles.plans}>
              <article className={styles.card}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><BookOpen size={22} aria-hidden="true" /></span>
                </div>
                <h3>Bezpłatnie, 0 zł</h3>
                <p className={styles.cardSubtitle}>Lekcje, zadania i powtórki</p>
                <ul className={styles.features}>
                  {freeFeatures.map((feature) => (
                    <li key={feature}><Check size={19} aria-hidden="true" /><span>{feature}</span></li>
                  ))}
                </ul>
                <Link href="/" className={`${secondaryAction} mt-auto`}>
                  Wróć do aplikacji <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </article>
              <article className={`${styles.card} ${styles.proCard}`}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><Crown size={22} aria-hidden="true" /></span>
                  <span className={styles.status}>docelowo 29 zł/mc</span>
                </div>
                <h3>Pass E8 Pro</h3>
                <p className={styles.cardSubtitle}>Dodatki do bezpłatnego planu, w teście z kodem J8- za 0 zł</p>
                <ul className={styles.features}>
                  {proFeatures.map(({ icon: Icon, title, detail }) => (
                    <li key={title}>
                      <Icon size={19} aria-hidden="true" />
                      <div><strong>{title}</strong><p>{detail}</p></div>
                    </li>
                  ))}
                </ul>
                <a href="#kod" className={`${styles.jump} mt-auto`}>
                  <Ticket size={18} aria-hidden="true" /> Mam kod J8-XXXX-XXXX
                </a>
              </article>
            </div>
          </section>

          <section id="kod" aria-labelledby="code-title" className={`${styles.card} ${styles.codeCard}`}>
            <h2 id="code-title" className="font-display text-lg font-extrabold">Jak aktywować kod J8-?</h2>
            <p className={styles.cardSubtitle}>
              Kod pilotażowy J8-XXXX-XXXX odblokowuje Pass E8 Pro na 30 dni. Zaloguj się, otwórz zakładkę Profil
              i przejdź do sekcji Pass E8 Pro. Wpisz kod w polu <strong>Mam kod J8-XXXX-XXXX</strong> i wybierz{' '}
              <strong>Aktywuj kod</strong>.
            </p>
            <Link href="/" className={`${styles.jump} mt-4`}>
              Otwórz aplikację i przejdź do Profilu <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>

          <section id="opiekunowie" aria-labelledby="guardians-title" className="mt-8">
            <article className={styles.card}>
              <h2 id="guardians-title" className="text-lg font-extrabold font-display">
                Informacje dla opiekunów
              </h2>
              <p className={styles.cardSubtitle}>
                Pierwszą lekcję możesz wypróbować bez konta. Postępy zostaną na urządzeniu.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Zapis ucznia poniżej 16 lat potwierdza rodzic lub opiekun prawny. Do zakupu Pass E8 Pro trzeba mieć
                ukończone 18 lat. Dla młodszego ucznia zakupu dokonuje rodzic lub opiekun prawny.
              </p>
              <div className="flex flex-wrap items-start gap-3 pt-3">
                <ShareGuardianInfoButton />
                <Link
                  href="/prywatnosc#wiek"
                  className={secondaryAction}
                >
                  <ShieldCheck size={17} aria-hidden="true" />
                  Zasady wieku i zgody
                </Link>
              </div>
            </article>
          </section>
        </main>
        <WaitlistPageFooter />
      </div>
    </MotionConfig>
  );
}
