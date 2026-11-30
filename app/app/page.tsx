import type { Metadata } from 'next';
import React from 'react';
import { AppStateProvider } from '../../src/context/AppStateContext';
import { AppShell } from '../../src/components/layout/AppShell';
import 'katex/dist/katex.min.css';

export const metadata: Metadata = {
  title: 'Aplikacja ucznia | JASNE E8',
  description:
    'Krótkie lekcje Bento, zadania CKE, Bank błędów i próbny miniarkusz z matematyki do egzaminu ósmoklasisty.',
};

export default function StudentAppPage() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
