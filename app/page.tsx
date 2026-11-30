import type { Metadata } from 'next';
import React from 'react';
import { WaitlistLanding } from '../src/components/waitlist/WaitlistLanding';

const title = 'JASNE E8 — Lista startowa i Pass E8 Pro (-50% na pierwsze 2 miesiące)';
const description =
  'Zapisz się na listę startową JASNE E8 i zarezerwuj 50% zniżki na pierwsze dwa miesiące Pass E8 Pro. Przygotuj się do egzaminu ósmoklasisty z krótkimi lekcjami i zadaniami CKE.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    title,
    description,
    url: 'https://e8jasne.pl/',
    type: 'website',
    locale: 'pl_PL',
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },
};

export default function HomePage() {
  return <WaitlistLanding />;
}
