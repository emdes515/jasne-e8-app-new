import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { GuardianConfirmView } from '../../../src/components/waitlist/GuardianConfirmView';

export const metadata: Metadata = {
  title: 'Potwierdzenie opiekuna i rezerwacja E8Pass | JASNE E8',
  description:
    'Strona potwierdzenia zapisu ucznia poniżej 16 lat na listę startową JASNE E8 zgodnie z art. 8 RODO oraz rezerwacji zniżki -50% na E8Pass.',
  robots: {
    index: false,
    follow: false,
  },
};

function ConfirmFallback() {
  return (
    <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)] grid place-items-center px-4">
      <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-6 py-8 text-sm font-bold text-[var(--text-secondary)]">
        Wczytuję stronę potwierdzenia…
      </div>
    </div>
  );
}

export default function GuardianConfirmPage() {
  return (
    <Suspense fallback={<ConfirmFallback />}>
      <GuardianConfirmView />
    </Suspense>
  );
}
