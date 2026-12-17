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
      {subject === 'polish' && <PolishEmblem clipId={`pl-flag-${uid}`} />}
      {subject === 'english' && <EnglishEmblem clipId={`en-flag-${uid}`} />}
    </svg>
  );
}

export interface SubjectFlagSvgProps {
  subject: SubjectId;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Kompaktowa, wektorowa flaga SVG (biało-czerwona / Union Jack) do przełącznika przedmiotów.
 * Bezpieczna w motywach Nocturne Dark i Solar Light.
 */
export function SubjectFlagSvg({
  subject,
  width = 22,
  height = 15,
  className = '',
}: SubjectFlagSvgProps) {
  const uid = useId().replace(/:/g, '');
  if (subject === 'math') return null;

  const clipId = `subject-inline-flag-${subject}-${uid}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 16"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 rounded-[3px] select-none ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0.75" y="0.75" width="22.5" height="14.5" rx="2.75" />
        </clipPath>
      </defs>

      {subject === 'polish' ? (
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="24" height="8" fill="#FFFFFF" />
          <rect x="0" y="8" width="24" height="8" fill="#DC143C" />
        </g>
      ) : (
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="24" height="16" fill="#012169" />
          <path d="M -2 -1.5 L 26 17.5 M 26 -1.5 L -2 17.5" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M -2 -1.5 L 26 17.5 M 26 -1.5 L -2 17.5" stroke="#C8102E" strokeWidth="1.8" />
          <path d="M 12 0 V 16 M 0 8 H 24" stroke="#FFFFFF" strokeWidth="5.2" />
          <path d="M 12 0 V 16 M 0 8 H 24" stroke="#C8102E" strokeWidth="3" />
        </g>
      )}

      <rect
        x="0.75"
        y="0.75"
        width="22.5"
        height="14.5"
        rx="2.75"
        stroke="#0F172A"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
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

function PolishEmblem({ clipId }: { clipId: string }) {
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x="27" y="10" width="27" height="19.5" rx="4.5" />
        </clipPath>
      </defs>

      {/* Motyw humanistyczny: otwarta księga 3D (ekstruzja dolna) */}
      <path
        d="M 11.5 25 C 16.5 22.5 23 23 27.5 26 C 32 23 38.5 22.5 43.5 25 V 43 C 38.5 40.8 32 41.2 27.5 43.8 C 23 41.2 16.5 40.8 11.5 43 Z"
        fill="#0F172A"
        transform="translate(0, 2.2)"
      />
      {/* Strony księgi (czytelny kremowy papier w Nocturne i Solar) */}
      <path
        d="M 11.5 25 C 16.5 22.5 23 23 27.5 26 C 32 23 38.5 22.5 43.5 25 V 43 C 38.5 40.8 32 41.2 27.5 43.8 C 23 41.2 16.5 40.8 11.5 43 Z"
        fill="#FFFDF7"
        stroke="#0F172A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Grzbiet księgi + zakładka humanistyczna */}
      <path
        d="M 27.5 26 V 43.5"
        stroke="var(--danger-edge)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 25.5 42.5 V 48 L 27.5 46.2 L 29.5 48 V 42.5 Z"
        fill="var(--accent-primary)"
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Czytelne wersy tekstu na stronach */}
      <path
        d="M 15.5 30.5 C 18.2 29.6 21.5 29.8 24 30.8"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 15.5 35.5 C 18.2 34.6 21.5 34.8 24 35.8"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 31 35.8 C 33.5 34.8 36.8 34.6 39.5 35.5"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Wektorowa tarcza 3D biało-czerwonej flagi Polski */}
      <rect
        x="27"
        y="12"
        width="27"
        height="19.5"
        rx="4.5"
        fill="#0F172A"
      />
      <g clipPath={`url(#${clipId})`}>
        <rect x="27" y="10" width="27" height="10" fill="#FFFFFF" />
        <rect x="27" y="19.75" width="27" height="10" fill="#DC143C" />
      </g>
      <rect
        x="27"
        y="10"
        width="27"
        height="19.5"
        rx="4.5"
        stroke="#0F172A"
        strokeWidth="2.1"
      />
    </g>
  );
}

function EnglishEmblem({ clipId }: { clipId: string }) {
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x="26" y="10" width="28" height="20" rx="4.5" />
        </clipPath>
      </defs>

      {/* Dymek dialogowy 3D (ekstruzja dolna) */}
      <path
        d="M 11.5 32.5 C 11.5 26.2 18.2 22 27 22 C 35.8 22 42.5 26.2 42.5 32.5 C 42.5 38.8 35.8 43 27 43 C 24.4 43 22 42.5 19.8 41.7 L 13.5 45.8 L 15.2 39.4 C 12.9 37.6 11.5 35.2 11.5 32.5 Z"
        fill="#0F172A"
        transform="translate(0, 2.2)"
      />
      {/* Główny dymek dialogowy */}
      <path
        d="M 11.5 32.5 C 11.5 26.2 18.2 22 27 22 C 35.8 22 42.5 26.2 42.5 32.5 C 42.5 38.8 35.8 43 27 43 C 24.4 43 22 42.5 19.8 41.7 L 13.5 45.8 L 15.2 39.4 C 12.9 37.6 11.5 35.2 11.5 32.5 Z"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Trzy wyraźne punkty konwersacji poniżej linii flagi */}
      <circle cx="19.5" cy="35" r="2" fill="#012169" />
      <circle cx="25.5" cy="35" r="2" fill="#012169" />
      <circle cx="31.5" cy="35" r="2" fill="#C8102E" />

      {/* Wektorowa tarcza 3D flagi Wielkiej Brytanii (Union Jack) */}
      <rect
        x="26"
        y="12.2"
        width="28"
        height="20"
        rx="4.5"
        fill="#0F172A"
      />
      <g clipPath={`url(#${clipId})`}>
        <rect x="26" y="10" width="28" height="20" fill="#012169" />
        <path
          d="M 24 8.5 L 56 31.5 M 56 8.5 L 24 31.5"
          stroke="#FFFFFF"
          strokeWidth="5.4"
          strokeLinecap="butt"
        />
        <path
          d="M 24 8.5 L 56 31.5 M 56 8.5 L 24 31.5"
          stroke="#C8102E"
          strokeWidth="2.3"
          strokeLinecap="butt"
        />
        <path d="M 40 10 V 30 M 26 20 H 54" stroke="#FFFFFF" strokeWidth="6.4" />
        <path d="M 40 10 V 30 M 26 20 H 54" stroke="#C8102E" strokeWidth="3.8" />
      </g>
      <rect
        x="26"
        y="10"
        width="28"
        height="20"
        rx="4.5"
        stroke="#0F172A"
        strokeWidth="2.1"
      />
    </g>
  );
}
