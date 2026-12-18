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
          <rect x="6" y="5.5" width="52" height="46" rx="14" />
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
        d="M 13.5 19.5 C 19.2 16.8 26.5 17.4 32 20.8 C 37.5 17.4 44.8 16.8 50.5 19.5 V 39.8 C 44.8 37.4 37.5 37.8 32 40.8 C 26.5 37.8 19.2 37.4 13.5 39.8 Z"
        fill="#0F172A"
        transform="translate(0, 2.2)"
      />
      {/* Strony księgi (czytelny kremowy papier w Nocturne i Solar) */}
      <path
        d="M 13.5 19.5 C 19.2 16.8 26.5 17.4 32 20.8 C 37.5 17.4 44.8 16.8 50.5 19.5 V 39.8 C 44.8 37.4 37.5 37.8 32 40.8 C 26.5 37.8 19.2 37.4 13.5 39.8 Z"
        fill="#FFFDF7"
        stroke="#0F172A"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Grzbiet księgi + zakładka humanistyczna */}
      <path
        d="M 32 20.8 V 40.4"
        stroke="var(--danger-edge)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 29.8 39.4 V 45.6 L 32 43.6 L 34.2 45.6 V 39.4 Z"
        fill="var(--accent-primary)"
        stroke="#0F172A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Zbalansowane wersy tekstu na obu stronach */}
      <path
        d="M 17.5 25 C 20.8 24 24.8 24.2 28 25.3"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 30.2 C 20.8 29.2 24.8 29.4 28 30.5"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 17.5 35.2 C 20.4 34.4 23.8 34.5 26.5 35.3"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36 25.3 C 39.2 24.2 43.2 24 46.5 25"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36 30.5 C 39.2 29.4 43.2 29.2 46.5 30.2"
        stroke="#475569"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 36 35.3 C 38.8 34.5 42.2 34.4 45 35.2"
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
        d="M 14 27.5 C 14 20.2 21.5 15 32 15 C 42.5 15 50 20.2 50 27.5 C 50 34.8 42.5 40 32 40 C 29 40 26.2 39.5 23.8 38.6 L 17.2 44.2 L 18.8 36.2 C 15.8 34.1 14 31 14 27.5 Z"
        fill="#0F172A"
        transform="translate(0, 2.3)"
      />
      {/* Główny dymek dialogowy */}
      <path
        d="M 14 27.5 C 14 20.2 21.5 15 32 15 C 42.5 15 50 20.2 50 27.5 C 50 34.8 42.5 40 32 40 C 29 40 26.2 39.5 23.8 38.6 L 17.2 44.2 L 18.8 36.2 C 15.8 34.1 14 31 14 27.5 Z"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Trzy wyraźne punkty konwersacji wyśrodkowane w dymku */}
      <circle cx="24.5" cy="27.5" r="2.5" fill="#012169" />
      <circle cx="32" cy="27.5" r="2.5" fill="#012169" />
      <circle cx="39.5" cy="27.5" r="2.5" fill="#C8102E" />
    </g>
  );
}
