import type { Metadata } from 'next';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { ArrowRight, Check, Crown, InfinityIcon, KeyRound, LockOpen, ShieldCheck, Ticket, UserPlus } from 'lucide-react';
import { LumiMascot } from '../../src/components/mascot/LumiMascot';
import { TactileHeartIcon } from '../../src/components/ui/TactileHeartIcon';
import { LESSON_CHAT_FREE_DAILY_AI_CHECKS } from '../../src/lib/lessonChat';
import { FreeAccountAction, WaitlistPageFooter, WaitlistPageHeader, WaitlistThemeSync } from './FreeAccountAction';
import { ShareGuardianInfoButton } from './ShareGuardianInfoButton';
import styles from './pro.module.css';

export const metadata: Metadata = {
  title: 'Lista startowa: 500 pierwszych uczniów | JASNE E8',
  description:
    'Pierwsza fala JASNE E8 to 500 miejsc. Na razie dostajesz dostęp Pro za darmo na indywidualny kod J8-XXXX-XXXX.',
};

const CODE_GROUPS = ['J8', 'XXXX', 'XXXX'];

const steps = [
  {
    icon: UserPlus,
    title: 'Dołącz do listy startowej',
    detail: 'Załóż darmowe konto w aplikacji. Nie podajesz karty płatniczej.',
  },
  {
    icon: Ticket,
    title: 'Odbierz kod J8-',
    detail: 'Każdy zapisany uczeń z pierwszej fali dostaje własny, jednorazowy kod.',
  },
  {
    icon: KeyRound,
    title: 'Odblokuj wszystko w aplikacji',
    detail: 'Wpisz kod w Profilu. Pass E8 Pro działa od razu przez 30 dni.',
  },
];

const freeFeatures = [
  'Matematyka, język polski i język angielski',
  'Lekcje, zadania i gry powtórkowe',
  'Bank błędów do powtórek trudnych zadań',
  `Darmowe pytania do Lumi po zalogowaniu: ${LESSON_CHAT_FREE_DAILY_AI_CHECKS} dziennie`,
];

/** Złoty bilet z przykładowym kodem. Cały bilet prowadzi do instrukcji aktywacji. */
function AccessTicket() {
  return (
    <a href="#kod" className={styles.ticket}>
      <span className={styles.ticketBody}>
        <span className={styles.ticketName}>
          <Crown size={18} aria-hidden="true" /> Pass E8 Pro na 30 dni
        </span>
        <span className="sr-only">Przykładowy format kodu: J8-XXXX-XXXX.</span>
        <span className={styles.ticketCode} aria-hidden="true">
          {CODE_GROUPS.map((group, groupIndex) => (
            <span key={groupIndex} className={styles.codeGroup} style={{ flexGrow: group.length }}>
              {Array.from(group, (char, index) => (
                <span key={index} className={styles.codeKey}>{char}</span>
              ))}
            </span>
          ))}
        </span>
      </span>
      <span className={styles.ticketStub}>
        Mam już kod J8- <ArrowRight size={17} aria-hidden="true" />
      </span>
    </a>
  );
}

export default function ProPage() {
  return (
    <MotionConfig reducedMotion="user">
      <WaitlistThemeSync />
      <div className={`${styles.page} [&_a]:touch-manipulation [&_button]:touch-manipulation`}>
        <a href="#main-content" className={styles.skipLink}>Przejdź do treści</a>
        <WaitlistPageHeader page="pro" />
        <main id="main-content" className={styles.content} tabIndex={-1}>
          <section className={styles.hero} aria-labelledby="pro-title">
            <div className={styles.heroCopy}>
              <h1 id="pro-title"><em>500 pierwszych uczniów</em> dostaje dostęp Pro za darmo!</h1>
              <p className={styles.wave}>Ruszamy już wkrótce. Pierwsza fala: 500 miejsc.</p>
              <p className={styles.lead}>
                <strong>Na razie dostajesz dostęp Pro bez żadnych opłat!</strong> Zapisz się, odbierz własny kod i ucz
                się do egzaminu ósmoklasisty z pełnym Pass E8 Pro.
              </p>
              <div className={styles.heroActions}>
                <FreeAccountAction variant="primary" label="Dołącz do listy startowej" />
              </div>
            </div>
            <div className={styles.stage}>
              <div className={styles.podium} aria-hidden="true">
                <div className={styles.mascot}><LumiMascot mood="happy" size="xl" decorative /></div>
                <div className={styles.podiumTop} />
                <div className={styles.podiumFront}>
                  <span className={styles.podiumCount}>500</span>
                  <span>miejsc na start</span>
                </div>
              </div>
              <AccessTicket />
            </div>
          </section>

          <section aria-labelledby="steps-title" className={styles.section}>
            <h2 id="steps-title" className={styles.sectionTitle}>Trzy kroki do Pass E8 Pro</h2>
            <ol className={styles.route}>
              {steps.map(({ icon: Icon, title, detail }, index) => (
                <li key={title} className={styles.stop}>
                  <span className={styles.stopNode} aria-hidden="true"><Icon size={28} strokeWidth={2.4} /></span>
                  <div className={styles.stopCopy}>
                    <h3>{index + 1}. {title}</h3>
                    <p>{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="plany" aria-labelledby="plans-title" className={styles.section}>
            <h2 id="plans-title" className={styles.sectionTitle}>Na razie dostajesz dostęp Pro za darmo!</h2>
            <p className={styles.sectionLead}>Z kodem J8- odblokujesz w aplikacji:</p>
            <ul className={styles.perks}>
              <li className={styles.perk}>
                <div className={styles.perkArt} aria-hidden="true">
                  <div className={styles.chapters}>
                    {[1, 2, 3, 4, 5, 6, 7].map((chapter) => <span key={chapter}>{chapter}</span>)}
                    <span className={styles.chapterOpen}><LockOpen size={18} strokeWidth={2.6} /></span>
                  </div>
                </div>
                <h3>Wszystkie działy od razu</h3>
                <p>Zaczynasz od tematu, który masz jutro na lekcji. Bez kodu działy otwierają się po kolei.</p>
              </li>
              <li className={styles.perk}>
                <div className={styles.perkArt} aria-hidden="true">
                  <div className={styles.chat}>
                    <LumiMascot mood="idle" size="sm" decorative />
                    <span className={styles.bubble}>Dobry początek. Sprawdź jeszcze znak w drugim kroku.</span>
                  </div>
                </div>
                <h3>Lumi AI Tutor i ocena zadań</h3>
                <p>Dopytujesz o kolejny krok, a Lumi ocenia Twoje rozwiązania zadań otwartych, także ze zdjęcia zeszytu.</p>
              </li>
              <li className={styles.perk}>
                <div className={styles.perkArt} aria-hidden="true">
                  <div className={styles.hearts}>
                    <TactileHeartIcon size={40} />
                    <TactileHeartIcon size={56} />
                    <TactileHeartIcon size={40} />
                    <span className={styles.heartsBadge}><InfinityIcon size={26} strokeWidth={3} /></span>
                  </div>
                </div>
                <h3>Nielimitowane serca</h3>
                <p>Pomyłka nie przerywa nauki. Ćwiczysz dalej, bez czekania na nowe serca.</p>
              </li>
            </ul>

            <div className={styles.free}>
              <div>
                <h3>Nie masz jeszcze kodu?</h3>
                <p>Ucz się już teraz w planie podstawowym. Też jest za darmo.</p>
                <Link href="/" className={styles.secondaryAction}>
                  Otwórz aplikację <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
              <ul>
                {freeFeatures.map((feature) => (
                  <li key={feature}><Check size={19} strokeWidth={3} aria-hidden="true" />{feature}</li>
                ))}
              </ul>
            </div>
          </section>

          <section id="kod" aria-labelledby="code-title" className={`${styles.section} ${styles.codeCard}`}>
            <span className={styles.codeIcon} aria-hidden="true"><KeyRound size={30} strokeWidth={2.4} /></span>
            <div>
              <h2 id="code-title" className={styles.cardTitle}>Masz kod? Aktywuj go w Profilu</h2>
              <p className={styles.cardText}>
                Zaloguj się, otwórz Profil i znajdź sekcję Pass E8 Pro. Wpisz kod w polu{' '}
                <strong>Mam kod <span className={styles.code}>J8-XXXX-XXXX</span></strong> i wybierz{' '}
                <strong>Aktywuj kod</strong>.
              </p>
            </div>
            <Link href="/" className={styles.jump}>
              Przejdź do aplikacji <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>

          <section id="opiekunowie" aria-labelledby="guardians-title" className={styles.guardians}>
            <h2 id="guardians-title" className={styles.cardTitle}>Informacje dla opiekunów</h2>
            <p className={styles.cardText}>
              Pierwszą lekcję możesz wypróbować bez konta. Postępy zostaną na urządzeniu.
            </p>
            <p className={styles.cardText}>
              Zapis ucznia poniżej 16 lat potwierdza rodzic lub opiekun prawny. Do zakupu Pass E8 Pro trzeba mieć
              ukończone 18 lat. Dla młodszego ucznia zakupu dokonuje rodzic lub opiekun prawny.
            </p>
            <div className={styles.guardianActions}>
              <ShareGuardianInfoButton />
              <Link href="/prywatnosc#wiek" className={styles.secondaryAction}>
                <ShieldCheck size={17} aria-hidden="true" />
                Zasady wieku i zgody
              </Link>
            </div>
          </section>
        </main>
        <WaitlistPageFooter />
      </div>
    </MotionConfig>
  );
}
