import React from 'react';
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

const SUBJECT_TILE: Record<SubjectId, { face: string; edge: string }> = {
  math: { face: 'var(--accent-primary)', edge: 'var(--accent-primary-edge)' },
  polish: { face: 'var(--danger)', edge: 'var(--danger-edge)' },
  english: { face: 'var(--success)', edge: 'var(--success-edge)' },
};

/**
 * Wspólne kolory rekwizytów. Celowo stałe w obu motywach: kremowy rekwizyt
 * z granatowym konturem musi być czytelny na płytce w Nocturne i Solar.
 */
const INK = '#0F172A';
const PAPER = '#FFFDF7';
const GOLD = '#F7D74C';
const SKY = '#38BDF8';

const OUTLINE = 2.6;

/**
 * Rodzina emblematów 3D przedmiotów JASNE E8. Każdy emblemat ma tę samą budowę:
 * wypukła płytka w kolorze przedmiotu, jeden duży kremowy rekwizyt i jeden kolorowy akcent.
 * Kształty są na tyle grube, żeby zachować czytelność także przy 22 px.
 */
export function SubjectBadgeSvg({
  subject,
  size = 40,
  className = '',
  decorative = true,
}: SubjectBadgeSvgProps) {
  const tile = SUBJECT_TILE[subject];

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
      {/* Rant płytki: przyciemniony, żeby bryła była widoczna też w Solar Light */}
      <rect x="3" y="9" width="58" height="53" rx="16" fill={tile.edge} />
      <rect x="3" y="9" width="58" height="53" rx="16" fill={INK} fillOpacity="0.28" />

      {/* Lico płytki z jasną fazą u góry */}
      <rect x="3" y="2" width="58" height="53" rx="16" fill={tile.face} />
      <path
        d="M 7 17 C 7 10 11.5 6 18 6 H 46 C 52.5 6 57 10 57 17"
        stroke={PAPER}
        strokeOpacity="0.5"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {subject === 'math' && <MathEmblem />}
      {subject === 'polish' && <PolishEmblem />}
      {subject === 'english' && <EnglishEmblem />}
    </svg>
  );
}

/** Kremowy lub kolorowy rekwizyt z konturem i grubym dolnym rantem. */
function Prop3D({ d, fill = PAPER, depth = 3 }: { d: string; fill?: string; depth?: number }) {
  return (
    <>
      <path
        d={d}
        fill={INK}
        stroke={INK}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
        transform={`translate(0 ${depth})`}
      />
      <path d={d} fill={fill} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
    </>
  );
}

/** Ekierka i błękitny klocek z liczbą Pi. */
function MathEmblem() {
  return (
    <g>
      <Prop3D d="M 11 14 L 11 46 L 45 46 Z" />
      <path
        d="M 18.5 31 V 39 H 27 Z"
        fill="var(--accent-primary)"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <Prop3D
        d="M 35 11 H 49 C 51.8 11 54 13.2 54 16 V 28 C 54 30.8 51.8 33 49 33 H 35 C 32.2 33 30 30.8 30 28 V 16 C 30 13.2 32.2 11 35 11 Z"
        fill={SKY}
      />
      <path
        d="M 35.5 17.5 H 48.5 M 39 17.5 V 27 M 45 17.5 V 25 C 45 26.6 46 27.3 47.8 26.8"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Otwarta książka i złote pióro. */
function PolishEmblem() {
  return (
    <g>
      <Prop3D d="M 9 19 C 16 15.5 25 16 32 20.5 C 39 16 48 15.5 55 19 V 44 C 48 41 39 41.5 32 46 C 25 41.5 16 41 9 44 Z" />
      <path d="M 32 20.5 V 45" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M 15 25.5 C 18.8 24.4 22.6 24.8 26 26.4 M 15 33.5 C 18.8 32.4 22.6 32.8 26 34.4"
        stroke={INK}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <Prop3D
        d="M 36.5 39 C 35.5 27 41 14.5 54.5 9.5 C 56.5 21.5 51.5 32.5 40.5 36 Z"
        fill={GOLD}
        depth={2}
      />
      <path
        d="M 36.5 39 C 39 30 43.5 22.5 49 17"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Dymek z powitaniem „Hi” i złoty dymek odpowiedzi. */
function EnglishEmblem() {
  return (
    <g>
      <Prop3D
        d="M 37 24 H 50 C 53 24 55 26 55 29 V 40 C 55 43 53 45 50 45 V 50 L 43.5 45 H 37 Z"
        fill={GOLD}
        depth={2}
      />
      <Prop3D d="M 15 11 H 40 C 43.5 11 46 13.5 46 17 V 33 C 46 36.5 43.5 39 40 39 H 25 L 16.5 46 V 39 H 15 C 11.5 39 9 36.5 9 33 V 17 C 9 13.5 11.5 11 15 11 Z" />
      <path
        d="M 17.5 18 V 32 M 27.5 18 V 32 M 17.5 25 H 27.5 M 36 24.5 V 32"
        stroke={INK}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path d="M 36 17.9 V 18.1" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
    </g>
  );
}
