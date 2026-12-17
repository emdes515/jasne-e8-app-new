'use client';

import React, { useId } from 'react';
import type { SubjectId } from '../../types/domain';

export interface SubjectBadgeSvgProps {
  subject: SubjectId;
  size?: number;
  className?: string;
  decorative?: boolean;
}

const SUBJECT_BADGE_LABELS: Record<SubjectId, string> = {
  math: 'Matematyka',
  polish: 'Język polski',
  english: 'Język angielski',
};

const SUBJECT_PALETTE: Record<
  SubjectId,
  {
    faceTop: string;
    faceBottom: string;
    edge: string;
    rim: string;
  }
> = {
  math: {
    faceTop: 'var(--brand-logo-highlight)',
    faceBottom: 'var(--accent-primary)',
    edge: 'var(--accent-primary-edge)',
    rim: 'var(--brand-logo-highlight)',
  },
  polish: {
    faceTop: 'var(--danger)',
    faceBottom: 'var(--danger-edge)',
    edge: 'var(--danger-edge)',
    rim: 'var(--danger-text)',
  },
  english: {
    faceTop: 'var(--success)',
    faceBottom: 'var(--success-edge)',
    edge: 'var(--success-edge)',
    rim: 'var(--success-text)',
  },
};

/**
 * Taktylny emblemat 3D SVG dla przedmiotów JASNE E8 (Matematyka, Język polski, Język angielski).
 * Oparty wyłącznie na tokenach CSS, z wysokim kontrastem w Nocturne Dark i Solar Light.
 */
export function SubjectBadgeSvg({
  subject,
  size = 40,
  className = '',
  decorative = true,
}: SubjectBadgeSvgProps) {
  const uid = useId().replace(/:/g, '');
  const faceGradId = `subject-face-${subject}-${uid}`;
  const palette = SUBJECT_PALETTE[subject];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : SUBJECT_BADGE_LABELS[subject]}
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={faceGradId} x1="12" y1="4" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.faceTop} />
          <stop offset="100%" stopColor={palette.faceBottom} />
        </linearGradient>
      </defs>

      {/* Miękki cień podstawy */}
      <ellipse
        cx="32"
        cy="58.5"
        rx="21"
        ry="3.2"
        fill="var(--border-3d-edge)"
        fillOpacity="0.45"
      />

      {/* Ekstruzja 3D płytki (dolny rant) */}
      <rect
        x="5"
        y="9.5"
        width="54"
        height="48"
        rx="15"
        fill={palette.edge}
        stroke="var(--border-3d-edge)"
        strokeWidth="2.2"
      />

      {/* Główna płytka czołowa */}
      <rect
        x="5"
        y="4.5"
        width="54"
        height="48"
        rx="15"
        fill={`url(#${faceGradId})`}
        stroke={palette.edge}
        strokeWidth="2.2"
      />

      {/* Górny blask fazy 3D */}
      <path
        d="M 16 8.5 H 48"
        stroke="var(--bg-surface)"
        strokeOpacity="0.42"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M 16 48.5 H 48"
        stroke={palette.edge}
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {subject === 'math' && <MathEmblem />}
      {subject === 'polish' && <PolishEmblem />}
      {subject === 'english' && <EnglishEmblem />}
    </svg>
  );
}

function MathEmblem() {
  return (
    <g>
      {/* Ekierka 3D (podstawa + płyta główna) */}
      <path
        d="M 14 43.5 L 14 17.5 L 40 43.5 Z"
        fill="var(--accent-primary-edge)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="2"
        strokeLinejoin="round"
        transform="translate(0, 2)"
      />
      <path
        d="M 14 42 L 14 16 L 40 42 Z"
        fill="var(--bg-surface)"
        stroke="var(--border-3d-edge)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Wycięcie wewnątrz ekierki */}
      <path
        d="M 19.5 36.5 L 19.5 27.2 L 28.8 36.5 Z"
        fill="var(--accent-primary)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Niebieski znacznik kąta prostego */}
      <rect
        x="14"
        y="37.5"
        width="4.5"
        height="4.5"
        rx="0.8"
        fill="var(--info)"
      />

      {/* Płytka z symbolem Pi w prawym górnym narożniku */}
      <rect
        x="30"
        y="12.5"
        width="21"
        height="21"
        rx="6.5"
        fill="var(--accent-primary-edge)"
        transform="translate(0, 2)"
      />
      <rect
        x="30"
        y="12.5"
        width="21"
        height="21"
        rx="6.5"
        fill="var(--bg-surface)"
        stroke="var(--border-3d-edge)"
        strokeWidth="2"
      />
      {/* Symbol Pi */}
      <path
        d="M 35 19.5 H 46.2"
        stroke="var(--accent-text)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M 38.2 19.5 V 28.5"
        stroke="var(--accent-text)"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <path
        d="M 43.2 19.5 V 26.8 C 43.2 28.1 44.1 28.8 45.3 28.4"
        stroke="var(--accent-text)"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
    </g>
  );
}

function PolishEmblem() {
  return (
    <g>
      {/* Okładka otwartej księgi (cień 3D) */}
      <path
        d="M 13 22 C 19 19 27 19.5 32 23 C 37 19.5 45 19 51 22 V 42.5 C 45 40 37 40.5 32 43.5 C 27 40.5 19 40 13 42.5 Z"
        fill="var(--danger-edge)"
        transform="translate(0, 2.5)"
      />
      {/* Strony księgi */}
      <path
        d="M 13 21.5 C 19 18.5 27 19 32 22.5 C 37 19 45 18.5 51 21.5 V 41.5 C 45 39 37 39.5 32 42.5 C 27 39.5 19 39 13 41.5 Z"
        fill="var(--bg-surface)"
        stroke="var(--border-3d-edge)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Grzbiet księgi + wersy tekstu */}
      <path
        d="M 32 22.5 V 42.5"
        stroke="var(--danger-edge)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 26.5 C 21 25.5 25 25.7 28 27"
        stroke="var(--text-secondary)"
        strokeOpacity="0.65"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 31.8 C 21 30.8 25 31 28 32.3"
        stroke="var(--text-secondary)"
        strokeOpacity="0.65"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36 27 C 39 25.7 43 25.5 46.5 26.5"
        stroke="var(--text-secondary)"
        strokeOpacity="0.65"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Złote pióro do pisania nachylone po prawej */}
      <path
        d="M 35 34.5 L 48.5 12 C 51.5 14 51.8 19.5 48 25.2 C 44.8 29.8 40 32.8 35 34.5 Z"
        fill="var(--accent-primary)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M 35 34.5 L 45.5 17.5"
        stroke="var(--accent-primary-edge)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="33.5" cy="36" r="1.8" fill="var(--accent-primary)" />
    </g>
  );
}

function EnglishEmblem() {
  return (
    <g>
      {/* Dymek dialogowy 3D (podstawa) */}
      <path
        d="M 14 26.5 C 14 18.2 22 13 32 13 C 42 13 50 18.2 50 26.5 C 50 34.8 42 40 32 40 C 28.8 40 25.8 39.4 23.2 38.4 L 16 43.2 L 17.8 35.4 C 15.4 33 14 29.9 14 26.5 Z"
        fill="var(--success-edge)"
        transform="translate(0, 2.4)"
      />
      {/* Główny dymek dialogowy */}
      <path
        d="M 14 26 C 14 17.7 22 12.5 32 12.5 C 42 12.5 50 17.7 50 26 C 50 34.3 42 39.5 32 39.5 C 28.8 39.5 25.8 38.9 23.2 37.9 L 16 42.7 L 17.8 34.9 C 15.4 32.5 14 29.4 14 26 Z"
        fill="var(--bg-surface)"
        stroke="var(--border-3d-edge)"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Globus w centrum dymka */}
      <circle
        cx="32"
        cy="26"
        r="9.2"
        fill="var(--info)"
        fillOpacity="0.18"
        stroke="var(--info)"
        strokeWidth="2.1"
      />
      <ellipse
        cx="32"
        cy="26"
        rx="4.3"
        ry="9.2"
        stroke="var(--info)"
        strokeWidth="1.8"
      />
      <path
        d="M 23 26 H 41"
        stroke="var(--info)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Złota gwiazdka akcentu na rogu dymka */}
      <path
        d="M 46.5 10.5 L 48.1 13.7 L 51.6 14.2 L 49 16.7 L 49.6 20.2 L 46.5 18.5 L 43.4 20.2 L 44 16.7 L 41.4 14.2 L 44.9 13.7 Z"
        fill="var(--accent-primary)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </g>
  );
}
