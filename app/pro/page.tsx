import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowLeft, BookOpen, Check, Heart, Lightbulb, ShieldCheck, Target } from 'lucide-react';
import { LumiMascot } from '../../src/components/mascot/LumiMascot';
import { AppStateProvider } from '../../src/context/AppStateContext';
import { FreeAccountAction } from './FreeAccountAction';
import { ShareGuardianInfoButton } from './ShareGuardianInfoButton';
import styles from './pro.module.css';

export const metadata: Metadata = {
  title: 'Porównanie planów | JASNE E8',
  description:
    'Przygotowanie do Egzaminu Ósmoklasisty (E8): gotowe lekcje i zadania z matematyki oraz plany języka polskiego i angielskiego. Zobacz darmowe konto i planowany Pass E8 Pro.',
};

const freeFeatures = [
  'Gotowe lekcje i zadania z matematyki — teoria, przykłady i wskazówki',
  'Plany działów języka polskiego i angielskiego do podglądu',
  'Zapisane zadania i powtórki z Banku błędów',
  'Odzyskiwanie serc w Misji ratunkowej',
];

const proFeatures = [
  { icon: Heart, title: 'Więcej prób w jednej sesji', detail: 'Rozwiązywanie zadań bez limitu serc.' },
  { icon: Lightbulb, title: 'Pomoc w zadaniach otwartych', detail: 'Analiza toku rozwiązania i wskazówka od AI Tutora. Limit analiz ustalimy przed premierą.' },
  { icon: Target, title: 'Powtórki dopasowane do błędów', detail: 'Propozycje zadań z tematów, które sprawiają Ci trudność.' },
];

export default function ProPage() {
  return (
    <AppStateProvider>
      <main className={styles.page}>
        <header className={styles.top}>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className={styles.back}><ArrowLeft size={18} aria-hidden="true" /> Lista startowa</Link>
            <Link href="/app" className={styles.back}>Podgląd aplikacji</Link>
          </div>
          <span className="font-display font-extrabold">JASNE E8</span>
        </header>

        <section className={styles.hero} aria-labelledby="pro-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Przygotowanie do Egzaminu Ósmoklasisty (E8)</p>
            <h1 id="pro-title">Wiesz, co umiesz.<br /><em>Poćwicz to, co trudne.</em></h1>
            <p>
              Matematyka ma już gotowe lekcje, zadania i powtórki. Język polski i język angielski są w przygotowaniu —
              plany ich działów widzisz już w aplikacji. Sprawdź, co daje darmowe konto i jak planujemy rozbudować
              naukę w Pass E8 Pro.
            </p>
            <a href="#plany" className={styles.jump}>Porównaj plany <ArrowDown size={17} aria-hidden="true" /></a>
          </div>
          <div className={styles.art} aria-hidden="true">
            <div className={styles.mascot}><LumiMascot mood="happy" size="xl" /></div>
          </div>
        </section>

        <section id="plany" aria-labelledby="plans-title">
          <h2 id="plans-title" className={styles.sectionTitle}>Dwa plany nauki</h2>
          <div className={styles.plans}>
            <article className={styles.card}>
              <div className={styles.cardTop}>
                <span className={styles.icon}><BookOpen size={22} aria-hidden="true" /></span>
                <span className={styles.status}>Dostępne teraz</span>
              </div>
              <h3>Bezpłatne konto ucznia</h3>
              <p className={styles.cardSubtitle}>Lekcje, zadania i powtórki</p>
              <ul className={styles.features}>
                {freeFeatures.map((feature) => (
                  <li key={feature}><Check size={19} aria-hidden="true" /><span>{feature}</span></li>
                ))}
              </ul>
              <FreeAccountAction />
            </article>
            <article className={`${styles.card} ${styles.proCard}`}>
              <div className={styles.cardTop}>
                <span className={styles.icon}><Target size={22} aria-hidden="true" /></span>
                <span className={styles.status}>W przygotowaniu</span>
              </div>
              <h3>Pass E8 Pro</h3>
              <p className={styles.cardSubtitle}>Darmowe konto + planowane narzędzia</p>
              <ul className={styles.features}>
                {proFeatures.map(({ icon: Icon, title, detail }) => (
                  <li key={title}>
                    <Icon size={19} aria-hidden="true" />
                    <div><strong>{title}</strong><p>{detail}</p></div>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>Zakres, cena i warunki dostępu pojawią się przed premierą.</p>
            </article>
          </div>
        </section>

        <section id="opiekunowie" aria-labelledby="guardians-title" className="mt-8">
          <article className={styles.card}>
            <h2 id="guardians-title" className="text-lg font-extrabold font-display">
              Informacje dla opiekunów
            </h2>
            <p className={styles.cardSubtitle}>
              Pierwsza lekcja działa lokalnie bez zakładania konta — postępy zostają na urządzeniu.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Dla uczniów poniżej 16 lat konto zakłada rodzic lub opiekun prawny. Dotyczy to także uczniów w wieku
              13–15 lat: mimo ograniczonej zdolności do czynności prawnych w drobnych bieżących sprawach (art. 15 i 20
              Kodeksu cywilnego) próg 16 lat z art. 8 RODO w Polsce nadal obowiązuje. W aplikacji nie ma ukrytych opłat
              ani automatycznych subskrypcji.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <ShareGuardianInfoButton />
              <Link
                href="/prywatnosc"
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2.5 font-display text-sm font-bold tracking-tight text-[var(--text-primary)] transition-colors hover:border-[var(--text-secondary)]"
              >
                <ShieldCheck size={17} aria-hidden="true" />
                Polityka prywatności i zasady RODO
              </Link>
            </div>
          </article>
        </section>
      </main>
    </AppStateProvider>
  );
}