'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { JasneLogo } from '../../src/components/brand/JasneLogo';
import { useWaitlistTheme } from '../../src/components/waitlist/useWaitlistTheme';
import styles from './pro.module.css';

/** Synchronizuje motyw strony z preferencją systemową (Nocturne Dark / Solar Light). */
export function WaitlistThemeSync() {
  useWaitlistTheme();
  return null;
}

interface FreeAccountActionProps {
  /** `link` to lekki odnośnik tekstowy, `primary` to główny przycisk 3D (np. w hero). */
  variant?: 'link' | 'primary';
  label?: string;
}

/** Wejście do darmowego konta w aplikacji, czyli zapis na listę startową. */
export function FreeAccountAction({ variant = 'link', label = 'Przejdź do aplikacji' }: FreeAccountActionProps) {
  return (
    <Link href="/" className={variant === 'primary' ? styles.jump : styles.freeAction}>
      {label} <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

export function WaitlistPageHeader({ page }: { page: 'pro' | 'privacy' }) {
  return (
    <header className={styles.top}>
      <div className={styles.frame}>
        <Link href="/" aria-label="Jasne. E8, aplikacja ucznia" className="shrink-0 rounded-xl">
          <JasneLogo size="sm" animated="none" showSubtitle hideSubtitleOnMobile />
        </Link>
        <nav aria-label="Nawigacja główna" className={styles.topLinks}>
          <Link href="/" className={styles.textLink}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Aplikacja</span>
          </Link>
          {page === 'privacy' ? (
            <Link href="/pro" className={styles.textLink}>Pass E8 Pro</Link>
          ) : (
            <Link href="/prywatnosc" className={styles.textLink}>Prywatność</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function WaitlistPageFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.frame}>
        <div className={styles.footerCopy}>
          <JasneLogo size="sm" animated="none" showSubtitle />
          <p>
            Krótkie lekcje Bento, zadania CKE, Bank błędów i AI Tutor do egzaminu ósmoklasisty.
          </p>
        </div>
        <nav aria-label="Linki w stopce" className={styles.footerLinks}>
          <Link href="/pro" className={styles.textLink}>Lista startowa i plany</Link>
          <Link href="/prywatnosc" className={styles.textLink}>Prywatność i RODO</Link>
          <Link href="/prywatnosc#regulamin" className={styles.textLink}>Zasady aplikacji</Link>
          <a href="mailto:kontakt@e8jasne.pl" className={styles.textLink}>kontakt@e8jasne.pl</a>
        </nav>
      </div>
    </footer>
  );
}
