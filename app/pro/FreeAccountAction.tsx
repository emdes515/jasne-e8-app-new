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

export function FreeAccountAction() {
  return (
    <Link href="/#rezerwacja" className={styles.freeAction}>
      Dołącz do listy startowej <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

export function WaitlistPageHeader({ page }: { page: 'pro' | 'privacy' }) {
  return (
    <header className={styles.top}>
      <div className={styles.frame}>
        <JasneLogo size="sm" animated="none" showSubtitle hideSubtitleOnMobile />
        <nav aria-label="Nawigacja główna" className={styles.topLinks}>
          <Link href="/" className={styles.textLink}>
            <ArrowLeft size={16} aria-hidden="true" />
            Lista startowa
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
          <p>Zapis jest bezpłatny. Kod daje 50% zniżki na pierwsze 2 miesiące Pass E8 Pro po premierze.</p>
        </div>
        <nav aria-label="Linki w stopce" className={styles.footerLinks}>
          <Link href="/pro" className={styles.textLink}>Porównanie planów</Link>
          <Link href="/prywatnosc" className={styles.textLink}>Prywatność i RODO</Link>
          <Link href="/prywatnosc#regulamin" className={styles.textLink}>Regulamin listy</Link>
        </nav>
      </div>
    </footer>
  );
}
