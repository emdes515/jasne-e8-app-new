import type { Metadata } from 'next';
import React from 'react';
import { AppStateProvider } from '../src/context/AppStateContext';
import { AppShell } from '../src/components/layout/AppShell';
import 'katex/dist/katex.min.css';

const title = 'JASNE E8 | Przygotowanie do egzaminu ósmoklasisty';
const description =
  'Krótkie lekcje Bento, zadania CKE, Bank błędów i AI Tutor z matematyki, języka polskiego i angielskiego do egzaminu ósmoklasisty.';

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
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
