import React from 'react';

export type QuickActionBadgeKind =
  | 'games'
  | 'vault'
  | 'mini_exam'
  | 'formulas'
  | 'ranking'
  | 'requirements';

export interface QuickActionBadgeSvgProps {
  kind: QuickActionBadgeKind;
  size?: number;
  className?: string;
}

const TILE: Record<QuickActionBadgeKind, { face: string; edge: string }> = {
  games: { face: 'var(--accent-primary)', edge: 'var(--accent-primary-edge)' },
  vault: { face: 'var(--success)', edge: 'var(--success-edge)' },
  mini_exam: { face: 'var(--danger)', edge: 'var(--danger-edge)' },
  formulas: { face: 'var(--info)', edge: 'var(--info-edge)' },
  ranking: { face: 'var(--info)', edge: 'var(--info-edge)' },
  requirements: { face: 'var(--danger)', edge: 'var(--danger-edge)' },
};

/** Te same stałe kolory rekwizytów co w SubjectBadgeSvg: czytelne w Nocturne i Solar. */
const INK = '#0F172A';
const PAPER = '#FFFDF7';
const GOLD = '#F7D74C';
const SKY = '#38BDF8';
const CORAL = '#F43F5E';

const OUTLINE = 2.6;

const EMBLEM: Record<QuickActionBadgeKind, () => React.JSX.Element> = {
  games: GamepadEmblem,
  vault: VaultEmblem,
  mini_exam: MiniExamEmblem,
  formulas: FormulasEmblem,
  ranking: PodiumEmblem,
  requirements: TargetEmblem,
};

/**
 * Emblematy 3D skrótów na ekranie Start. Budowa jak w SubjectBadgeSvg: wypukła płytka,
 * jeden duży rekwizyt i jeden kolorowy akcent. Zawsze dekoracyjne, bo nazwę niesie tekst przycisku.
 */
export function QuickActionBadgeSvg({ kind, size = 40, className = '' }: QuickActionBadgeSvgProps) {
  const tile = TILE[kind];
  const Emblem = EMBLEM[kind];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 select-none ${className}`}
    >
      <rect x="3" y="9" width="58" height="53" rx="16" fill={tile.edge} />
      <rect x="3" y="9" width="58" height="53" rx="16" fill={INK} fillOpacity="0.28" />
      <rect x="3" y="2" width="58" height="53" rx="16" fill={tile.face} />
      <path
        d="M 7 17 C 7 10 11.5 6 18 6 H 46 C 52.5 6 57 10 57 17"
        stroke={PAPER}
        strokeOpacity="0.5"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <Emblem />
    </svg>
  );
}

/** Rekwizyt z konturem i grubym dolnym rantem. */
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

/** Pad do gier z krzyżakiem i dwoma przyciskami. */
function GamepadEmblem() {
  return (
    <g>
      <Prop3D d="M 20 14 H 44 C 51 14 54 20 55.5 31 C 56.5 39 55 45 50.5 45 C 46.5 45 44.5 41 42 37 H 22 C 19.5 41 17.5 45 13.5 45 C 9 45 7.5 39 8.5 31 C 10 20 13 14 20 14 Z" />
      <path
        d="M 21 20 V 31 M 15.5 25.5 H 26.5"
        stroke={INK}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <circle cx="38.5" cy="29" r="4" fill={SKY} stroke={INK} strokeWidth="2.2" />
      <circle cx="46" cy="22" r="4" fill={CORAL} stroke={INK} strokeWidth="2.2" />
    </g>
  );
}

/** Skrzynia na powtórki z zakładką zamiast zamka. */
function VaultEmblem() {
  return (
    <g>
      <Prop3D d="M 10 26 H 54 V 42 C 54 44.5 52.5 46 50 46 H 14 C 11.5 46 10 44.5 10 42 Z" />
      <path
        d="M 10 26 V 22 C 10 15 14.5 11 21 11 H 43 C 49.5 11 54 15 54 22 V 26 Z"
        fill={GOLD}
        stroke={INK}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
      />
      <Prop3D d="M 25 18 H 39 V 39 L 32 33.5 L 25 39 Z" fill={SKY} depth={2} />
    </g>
  );
}

/** Arkusz zadań i złoty stoper. */
function MiniExamEmblem() {
  return (
    <g>
      <Prop3D d="M 15 10 H 37 C 39.2 10 41 11.8 41 14 V 42 C 41 44.2 39.2 46 37 46 H 15 C 12.8 46 11 44.2 11 42 V 14 C 11 11.8 12.8 10 15 10 Z" />
      <path
        d="M 18 18.5 H 33 M 18 26.5 H 26 M 18 34.5 H 24"
        stroke={INK}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M 42 19.5 V 24" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <Prop3D d="M 30 35 A 12 12 0 1 1 54 35 A 12 12 0 1 1 30 35 Z" fill={GOLD} depth={2} />
      <path
        d="M 42 28.5 V 35 L 46.5 37.5"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Księga wzorów z pierwiastkiem i złotą zakładką. */
function FormulasEmblem() {
  return (
    <g>
      <Prop3D d="M 17 10 H 47 C 49.8 10 52 12.2 52 15 V 41 C 52 43.8 49.8 46 47 46 H 17 C 14.2 46 12 43.8 12 41 V 15 C 12 12.2 14.2 10 17 10 Z" />
      <path
        d="M 18.5 29 L 22.5 28 L 27 37.5 L 32 18.5 H 38"
        stroke={INK}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 35 27 L 42 36 M 42 27 L 35 36"
        stroke={INK}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M 41.5 10 H 48.5 V 22.5 L 45 19.5 L 41.5 22.5 Z"
        fill={GOLD}
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Podium z pucharem na najwyższym stopniu. */
function PodiumEmblem() {
  return (
    <g>
      <path
        d="M 24 12.5 H 18.5 C 18.5 18 21 20.5 25.5 20.5 M 40 12.5 H 45.5 C 45.5 18 43 20.5 38.5 20.5"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M 32 23 V 30" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <Prop3D
        d="M 23.5 9 H 40.5 V 15.5 C 40.5 21 37 24 32 24 C 27 24 23.5 21 23.5 15.5 Z"
        fill={GOLD}
        depth={1.5}
      />
      <Prop3D d="M 9 46 V 37 H 23 V 30 H 41 V 40 H 55 V 46 Z" />
      <path
        d="M 30 36.2 L 32.6 34.8 V 42.2"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Tarcza wymagań trafiona złotą strzałą. */
function TargetEmblem() {
  return (
    <g>
      <Prop3D d="M 10 29 A 18 18 0 1 1 46 29 A 18 18 0 1 1 10 29 Z" />
      <circle cx="28" cy="29" r="10.5" fill={CORAL} stroke={INK} strokeWidth="2.4" />
      <circle cx="28" cy="29" r="3.6" fill={PAPER} />
      <path d="M 28 29 L 45 15" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path
        d="M 42.5 17.5 L 43 10.5 L 49 7.5 L 50 13 L 55.5 14.5 L 51.5 20 L 44.5 19.5 Z"
        fill={GOLD}
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </g>
  );
}
