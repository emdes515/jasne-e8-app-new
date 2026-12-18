import type { Metadata } from 'next';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { ArrowDown, ArrowRight, BookOpen, Check, Crown, Lightbulb, ScanLine, ShieldCheck, Ticket } from 'lucide-react';
import { LumiMascot } from '../../src/components/mascot/LumiMascot';
import { WaitlistPageFooter, WaitlistPageHeader, WaitlistThemeSync } from './FreeAccountAction';
import { ShareGuardianInfoButton } from './ShareGuardianInfoButton';
import styles from './pro.module.css';

export const metadata: Metadata = {
  title: 'Porównanie planów | JASNE E8',
  description:
    'Przygotowanie do Egzaminu Ósmoklasisty (E8): matematyka, język polski, język angielski, Lumi AI Tutor i arkusze CKE. Darmowe konto lub Pass E8 Pro 29 zł/mc.',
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

const cardDepth = 'shadow-[0_4px_0_var(--border-subtle)]';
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
              <h1 id="pro-title">Co daje <em>Pass E8 Pro?</em></h1>
              <p>
                Za darmo możesz zadać Lumi 3 pytania dziennie. W Pro za 29 zł/mc
                dopytasz o każdy krok i pokażesz Lumi zdjęcie obliczeń z zeszytu.
              </p>
              <a href="#plany" className={styles.jump}>Porównaj plany <ArrowDown size={17} aria-hidden="true" /></a>
            </div>
            <div className={styles.art} aria-hidden="true">
              <div className={styles.mascot}><LumiMascot mood="happy" size="xl" /></div>
            </div>
          </section>

          <section id="plany" aria-labelledby="plans-title">
            <h2 id="plans-title" className={styles.sectionTitle}>Porównaj plany</h2>
            <div className={styles.plans}>
              <article className={`${styles.card} ${cardDepth}`}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><BookOpen size={22} aria-hidden="true" /></span>
                </div>
                <h3>Bezpłatnie · 0 zł</h3>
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
              <article className={`${styles.card} ${styles.proCard} ${cardDepth}`}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><Crown size={22} aria-hidden="true" /></span>
                  <span className={styles.status}>29 zł/mc</span>
                </div>
                <h3>Pass E8 Pro</h3>
                <p className={styles.cardSubtitle}>Dodatki do bezpłatnego planu</p>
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

          <section id="kod" aria-labelledby="code-title" className={`${styles.card} ${cardDepth} mt-8`}>
            <h2 id="code-title" className="font-display text-lg font-extrabold">Jak aktywować kod J8-?</h2>
            <p className={styles.cardSubtitle}>
              Kod pilotażowy J8-XXXX-XXXX odblokowuje Pass E8 Pro na 30 dni. Zaloguj się, otwórz zakładkę Profil
              i przejdź do sekcji Pass E8 Pro. Wpisz kod w polu „Mam kod J8-XXXX-XXXX” i wybierz „Aktywuj kod”.
            </p>
            <Link href="/" className={`${styles.jump} mt-4`}>
              Otwórz aplikację i przejdź do Profilu <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>

          <section id="opiekunowie" aria-labelledby="guardians-title" className="mt-8">
            <article className={`${styles.card} ${cardDepth}`}>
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
