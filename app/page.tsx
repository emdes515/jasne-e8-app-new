import type { Metadata } from 'next';
import React from 'react';
import { WaitlistLanding } from '../src/components/waitlist/WaitlistLanding';

export const metadata: Metadata = {
  title: 'JASNE E8 — Lista startowa i E8Pass (-50% na pierwsze 2 miesiące)',
  description:
    'Zapisz się na listę startową JASNE E8 i zarezerwuj -50% na pierwsze 2 miesiące E8Pass. Krótkie lekcje Bento, zadania CKE z matematyki, polskiego i angielskiego oraz pełna ścieżka zgody opiekuna RODO.',
  openGraph: {
    title: 'JASNE E8 — Lista startowa i E8Pass (-50% na start)',
    description:
      'Przygotowanie do egzaminu ósmoklasisty w 10 minut dziennie. Zarezerwuj miejsce na liście startowej i odbierz -50% na pierwsze 2 miesiące E8Pass.',
    type: 'website',
    locale: 'pl_PL',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JASNE E8 — Lista startowa i E8Pass (-50% na start)',
    description:
      'Przygotowanie do egzaminu ósmoklasisty w 10 minut dziennie. Zarezerwuj -50% na pierwsze 2 miesiące E8Pass.',
  },
};

export default function HomePage() {
  return <WaitlistLanding />;
}
