import { ImageResponse } from 'next/og';
import { brandGold, brandThemes } from '../src/lib/brandTokens';

export const alt = 'Jasne. — Egzamin ósmoklasisty. Lekcje Bento i AI Tutor';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function SocialImage() {
  const { canvas, textPrimary, accentPrimary, accentText } = brandThemes.nocturne;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 88px',
        background: canvas,
        borderTop: `12px solid ${accentPrimary}`,
        color: textPrimary,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
        <svg width="112" height="112" viewBox="0 0 80 80" fill="none">
          <defs>
            <linearGradient id="appOgGold" x1="20" y1="8" x2="60" y2="72" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={brandGold.highlight} />
              <stop offset="55%" stopColor={brandGold.primary} />
              <stop offset="100%" stopColor={brandGold.shadow} />
            </linearGradient>
          </defs>
          <path
            d="M 40 9.0 C 50.8 9.0, 59.5 17.7, 59.5 28.5 C 59.5 34.8, 56.8 39.2, 53.9 43.2 C 51.4 46.7, 50.2 49.0, 49.9 51.3 C 49.7 52.8, 48.8 53.8, 47.2 53.8 L 44.2 53.8 C 43.2 53.8, 42.8 53.3, 42.8 52.3 L 42.8 46.8 C 42.8 43.4, 45.2 38.6, 47.5 32.8 C 48.1 31.4, 47.0 30.4, 45.7 31.5 L 40.9 35.8 C 40.3 36.3, 39.7 36.3, 39.1 35.8 L 34.3 31.5 C 33.0 30.4, 31.9 31.4, 32.5 32.8 C 34.8 38.6, 37.2 43.4, 37.2 46.8 L 37.2 52.3 C 37.2 53.3, 36.8 53.8, 35.8 53.8 L 32.8 53.8 C 31.2 53.8, 30.3 52.8, 30.1 51.3 C 29.8 49.0, 28.6 46.7, 26.1 43.2 C 23.2 39.2, 20.5 34.8, 20.5 28.5 C 20.5 17.7, 29.2 9.0, 40 9.0 Z"
            stroke="url(#appOgGold)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 26.5 30.2 A 13.6 13.4 0 1 1 53.5 30.2"
            stroke="url(#appOgGold)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line x1="31.0" y1="59.9" x2="49.0" y2="57.8" stroke="url(#appOgGold)" strokeWidth="3.4" strokeLinecap="round" />
          <line x1="31.5" y1="65.2" x2="48.5" y2="63.1" stroke="url(#appOgGold)" strokeWidth="3.4" strokeLinecap="round" />
          <path
            d="M 34.8 68.4 L 45.2 68.4 C 44.8 70.6, 42.6 71.8, 40 71.8 C 37.4 71.8, 35.2 70.6, 34.8 68.4 Z"
            fill="url(#appOgGold)"
          />
        </svg>
        <div style={{ color: accentText, fontSize: 112, fontWeight: 700, letterSpacing: '-0.06em' }}>
          Jasne.
        </div>
      </div>
      <div style={{ fontSize: 68, letterSpacing: '-0.04em', marginTop: 14 }}>
        — Egzamin ósmoklasisty
      </div>
      <div style={{ fontSize: 36, color: accentText, marginTop: 56 }}>
        Lekcje Bento · Zadania CKE · AI Tutor
      </div>
    </div>,
    size,
  );
}
