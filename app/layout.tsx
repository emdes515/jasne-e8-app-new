import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import 'katex/dist/katex.min.css';
import './globals.css';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#181B21' },
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
  ],
};

import { PressToActivate } from '../src/components/ui/PressToActivate';

export const metadata: Metadata = {
  title: 'JASNE E8 | Przygotowanie do egzaminu ósmoklasisty',
  applicationName: 'JASNE E8',
  description:
    'Krótkie lekcje, powtórki i próbny miniarkusz z matematyki do egzaminu ósmoklasisty.',
  appleWebApp: {
    capable: true,
    title: 'JASNE E8',
    statusBarStyle: 'black-translucent',
  },
  openGraph: {
    title: 'JASNE E8 | Przygotowanie do egzaminu ósmoklasisty',
    description:
      'Krótkie lekcje, powtórki i próbny miniarkusz z matematyki do egzaminu ósmoklasisty.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JASNE E8 | Przygotowanie do egzaminu ósmoklasisty',
    description:
      'Krótkie lekcje, powtórki i próbny miniarkusz z matematyki do egzaminu ósmoklasisty.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className="dark" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <PressToActivate />
        {children}
        {process.env.NODE_ENV === 'production' && (
          <Script id="register-service-worker" strategy="lazyOnload">
            {`if (window.isSecureContext && 'serviceWorker' in navigator) {
              navigator.serviceWorker.register('/sw.js').catch((error) => {
                console.warn('Nie udało się zarejestrować Service Workera.', error);
              });
            }`}
          </Script>
        )}
      </body>
    </html>
  );
}
