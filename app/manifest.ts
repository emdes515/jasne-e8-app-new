import type { MetadataRoute } from 'next';
import { brandThemes } from '../src/lib/brandTokens';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'JASNE E8: Egzamin Ósmoklasisty',
    short_name: 'JASNE E8',
    description:
      'Pierwszych 500 uczniów dostaje darmowy dostęp testowy do Pass E8 Pro (kod J8-XXXX-XXXX). Nauka i gry do E8.',
    lang: 'pl',
    id: '/',
    start_url: '/',
    scope: '/',
    orientation: 'portrait',
    display: 'standalone',
    background_color: brandThemes.nocturne.canvas,
    theme_color: brandThemes.nocturne.canvas,
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
