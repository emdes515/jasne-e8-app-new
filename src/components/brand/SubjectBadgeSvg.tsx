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
  const faceClipId = `subject-face-clip-${subject}-${uid}`;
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
        <clipPath id={faceClipId}>
          <rect x="6.1" y="5.6" width="51.8" height="45.8" rx="13.9" />
        </clipPath>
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

      <g clipPath={`url(#${faceClipId})`}>
        {subject === 'math' && <MathEmblem />}
        {subject === 'polish' && <PolishEmblem />}
        {subject === 'english' && <EnglishEmblem />}
      </g>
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

function PolishEmblem() {
  return (
    <g>
      {/* Motyw humanistyczny: wyśrodkowana otwarta księga 3D (ekstruzja dolna) */}
      <path
        d="M 13 18 C 19 15.2 26.5 15.8 32 19 C 37.5 15.8 45 15.2 51 18 V 39.5 C 45 36.8 37.5 37.3 32 40.2 C 26.5 37.3 19 36.8 13 39.5 Z"
        fill="#0F172A"
        transform="translate(0, 2.4)"
      />
      {/* Strony księgi (czytelny kremowy papier w Nocturne i Solar) */}
      <path
        d="M 13 18 C 19 15.2 26.5 15.8 32 19 C 37.5 15.8 45 15.2 51 18 V 39.5 C 45 36.8 37.5 37.3 32 40.2 C 26.5 37.3 19 36.8 13 39.5 Z"
        fill="#FFFDF7"
        stroke="#0F172A"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Grzbiet księgi + zakładka humanistyczna */}
      <path
        d="M 32 19 V 39.8"
        stroke="var(--danger-edge)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 29.6 38.8 V 45.2 L 32 43.2 L 34.4 45.2 V 38.8 Z"
        fill="var(--accent-primary)"
        stroke="#0F172A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Czytelne wersy tekstu na obu stronach */}
      <path
        d="M 17.5 23.2 C 20.8 22.1 24.5 22.3 27.8 23.5"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 28.4 C 20.8 27.3 24.5 27.5 27.8 28.7"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 33.6 C 20.5 32.6 23.8 32.8 26.8 33.8"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36.2 23.5 C 39.5 22.3 43.2 22.1 46.5 23.2"
        stroke="#DC143C"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 36.2 28.7 C 39.5 27.5 43.2 27.3 46.5 28.4"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36.2 33.8 C 39.2 32.8 42.5 32.6 45.5 33.6"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

function EnglishEmblem() {
  return (
    <g>
      {/* Wyśrodkowany dymek dialogowy 3D (ekstruzja dolna) */}
      <path
        d="M 14 27 C 14 19.6 22 14.5 32 14.5 C 42 14.5 50 19.6 50 27 C 50 34.4 42 39.5 32 39.5 C 29 39.5 26.2 39 23.6 38 L 16.5 43.5 L 18.4 35.6 C 15.6 33.4 14 30.4 14 27 Z"
        fill="#0F172A"
        transform="translate(0, 2.4)"
      />
      {/* Główny dymek dialogowy */}
      <path
        d="M 14 27 C 14 19.6 22 14.5 32 14.5 C 42 14.5 50 19.6 50 27 C 50 34.4 42 39.5 32 39.5 C 29 39.5 26.2 39 23.6 38 L 16.5 43.5 L 18.4 35.6 C 15.6 33.4 14 30.4 14 27 Z"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Trzy wyraźne punkty konwersacji wyśrodkowane w dymku */}
      <circle cx="24.5" cy="27.2" r="2.5" fill="#012169" />
      <circle cx="32" cy="27.2" r="2.5" fill="#012169" />
      <circle cx="39.5" cy="27.2" r="2.5" fill="#C8102E" />
    </g>
  );
}
