'use client';

// src/components/games/GameArtwork.tsx
// 3 modernistyczne, deterministyczne ilustracje wektorowe SVG dla flagowych gier
// (`surfer`, `memory`, `blitz`), adaptujące się przez tokeny CSS do Nocturne Dark i Solar Light.

import React, { useId } from 'react';

export type GameArtworkVariant = 'surfer' | 'memory' | 'blitz' | 'dictation' | 'timeline' | 'pairs';
/** Przedmiot z własną okładką (matematyka to wariant domyślny). */
export type GameArtworkSubject = 'polish' | 'english';

export interface GameArtworkProps {
  variant: GameArtworkVariant;
  subject?: GameArtworkSubject;
  className?: string;
}

const SURFER_PORTALS: Record<'math' | GameArtworkSubject, [string, string, string]> = {
  math: ['x²', '75%', '√9'],
  polish: ['ż', 'rz', 'h'],
  english: ['am', 'is', 'are'],
};
const MEMORY_FACES: Record<GameArtworkSubject, [string, string]> = {
  polish: ['książka', 'rzeczownik'],
  english: ['dog', 'pies'],
};
const BLITZ_CLAIMS: Record<GameArtworkSubject, string> = {
  polish: 'ogród = ogrud ?',
  english: 'I am = I is ?',
};

export function GameArtwork({ variant, subject, className = '' }: GameArtworkProps) {
  const uid = useId().replace(/:/g, '');

  switch (variant) {
    case 'surfer':
      return <SurferArtwork uid={uid} subject={subject} className={className} />;
    case 'memory':
      return <MemoryArtwork uid={uid} subject={subject} className={className} />;
    case 'blitz':
      return <BlitzArtwork uid={uid} subject={subject} className={className} />;
    case 'dictation':
      return <DictationArtwork subject={subject} className={className} />;
    case 'timeline':
      return <TimelineArtwork className={className} />;
    case 'pairs':
      return <PairsArtwork subject={subject} className={className} />;
  }
}

type LumiCoverMood = 'surfer' | 'happy' | 'hyped';

function LumiCoverMascot({
  mood,
  transform,
}: {
  mood: LumiCoverMood;
  transform: string;
}) {
  return (
    <g transform={transform}>
      {/* Miękka poświata Lumi */}
      <circle cx="0" cy="-14" r="26" fill="var(--accent-primary)" fillOpacity="0.18" />

      {/* Rączki dla wersji surfer / hyped */}
      {mood === 'surfer' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M -14 -4 Q -21 -8 -23 -12" />
          <path d="M 14 -4 Q 21 -8 23 -12" />
          <circle cx="-23.5" cy="-12.5" r="2.4" fill="var(--accent-primary)" strokeWidth="1.6" />
          <circle cx="23.5" cy="-12.5" r="2.4" fill="var(--accent-primary)" strokeWidth="1.6" />
        </g>
      )}
      {mood === 'hyped' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <path d="M 14 -4 Q 20 -9 21 -15" />
          <circle cx="21" cy="-15.5" r="2.3" fill="var(--accent-primary)" strokeWidth="1.5" />
        </g>
      )}

      {/* Gwint żarówki */}
      <rect
        x="-7.5"
        y="4"
        width="15"
        height="9"
        rx="3"
        fill="var(--text-secondary)"
        stroke="var(--border-3d-edge)"
        strokeWidth="1.5"
      />
      <path d="M -4 13 L 4 13 L 2.5 16 L -2.5 16 Z" fill="var(--border-3d-edge)" />
      <line x1="-5.5" y1="7.5" x2="5.5" y2="9" stroke="var(--bg-canvas)" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="-5" y1="10.5" x2="5" y2="11.5" stroke="var(--bg-canvas)" strokeWidth="1.2" strokeLinecap="round" />

      {/* Klosz żarówki Lumi */}
      <path
        d="M -15 -4 C -20 -20, -12 -33, 0 -33 C 12 -33, 20 -20, 15 -4 C 13 2, 9 4, 8 4 L -8 4 C -9 4, -13 2, -15 -4 Z"
        fill="var(--accent-primary)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="2"
      />

      {/* Odbłysk na szkle */}
      <path
        d="M -8 -25 C -4 -28, 4 -28, 8 -25"
        fill="none"
        stroke="var(--on-accent)"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Rumieńce */}
      <ellipse cx="-9.5" cy="-10" rx="3.1" ry="1.7" fill="var(--combo-fire)" fillOpacity="0.34" />
      <ellipse cx="9.5" cy="-10" rx="3.1" ry="1.7" fill="var(--combo-fire)" fillOpacity="0.34" />

      {/* Brwi dla hyped */}
      {mood === 'hyped' && (
        <g stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round">
          <line x1="-7.8" y1="-20.5" x2="-3.2" y2="-19.2" />
          <line x1="7.8" y1="-20.5" x2="3.2" y2="-19.2" />
        </g>
      )}

      {/* Oczy z białym błyskiem */}
      <ellipse cx="-5.2" cy="-15.2" rx="2.3" ry="2.8" fill="var(--on-accent)" />
      <ellipse cx="5.2" cy="-15.2" rx="2.3" ry="2.8" fill="var(--on-accent)" />
      <circle cx="-5.9" cy="-16.4" r="0.95" fill="#FFFFFF" />
      <circle cx="4.5" cy="-16.4" r="0.95" fill="#FFFFFF" />

      {/* Uśmiech */}
      {mood === 'happy' ? (
        <path
          d="M -4.5 -9.2 Q 0 -4.8 4.5 -9.2"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M -4.8 -9.5 Q 0 -3.4 4.8 -9.5 Z"
          fill="var(--on-accent)"
          stroke="var(--on-accent)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

type ArtworkInnerProps = { uid: string; subject?: GameArtworkSubject; className?: string };

function SurferArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const skyGrad = `${uid}-surfer-sky`;
  const trackGrad = `${uid}-surfer-track`;
  const beamGrad = `${uid}-surfer-beam`;

  return (
    <svg
      viewBox="0 0 360 220"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <linearGradient id={trackGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--bg-surface)" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={beamGrad} x1="0.5" y1="1" x2="0.5" y2="0">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Tło nieba i horyzont */}
      <rect width="360" height="220" fill={`url(#${skyGrad})`} />
      <ellipse cx="180" cy="76" rx="140" ry="26" fill="var(--info)" fillOpacity="0.1" />
      <line
        x1="0"
        y1="78"
        x2="360"
        y2="78"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />

      {/* Dekoracje na horyzoncie zależne od przedmiotu */}
      {subject === 'polish' ? (
        <>
          <rect x="22" y="62" width="46" height="16" rx="2" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <rect x="28" y="46" width="36" height="16" rx="2" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <rect x="294" y="42" width="10" height="36" rx="1.5" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <rect x="306" y="50" width="10" height="28" rx="1.5" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <rect x="318" y="46" width="10" height="32" rx="1.5" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
        </>
      ) : subject === 'english' ? (
        <>
          <rect x="28" y="40" width="24" height="38" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <polygon points="26,40 40,22 54,40" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <circle cx="40" cy="52" r="6" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <line x1="300" y1="30" x2="300" y2="78" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <rect x="300" y="32" width="28" height="18" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <line x1="300" y1="32" x2="328" y2="50" stroke="var(--danger)" strokeWidth="1.5" />
          <line x1="300" y1="50" x2="328" y2="32" stroke="var(--danger)" strokeWidth="1.5" />
        </>
      ) : (
        <>
      <polygon
        points="24,78 44,44 64,78"
        fill="var(--bg-surface)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <rect
        x="294"
        y="46"
        width="28"
        height="32"
        rx="2"
        fill="var(--bg-surface)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <line
        x1="294"
        y1="46"
        x2="322"
        y2="78"
        stroke="var(--border-subtle)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

        </>
      )}

      {/* Perspektywa 3-torowej bieżni */}
      <polygon points="118,78 242,78 338,220 22,220" fill={`url(#${trackGrad})`} />
      <polygon points="159,78 201,78 232,220 128,220" fill="var(--accent-primary)" fillOpacity="0.08" />

      {/* Linie podziału i krawędzie torów */}
      <line x1="118" y1="78" x2="22" y2="220" stroke="var(--info)" strokeWidth="2" strokeOpacity="0.7" />
      <line x1="242" y1="78" x2="338" y2="220" stroke="var(--info)" strokeWidth="2" strokeOpacity="0.7" />
      <line
        x1="159"
        y1="78"
        x2="128"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <line
        x1="201"
        y1="78"
        x2="232"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />

      {/* Poprzeczne znaczniki głębi */}
      <line x1="94" y1="112" x2="266" y2="112" stroke="var(--border-subtle)" strokeOpacity="0.6" strokeWidth="1" />
      <line x1="68" y1="150" x2="292" y2="150" stroke="var(--border-subtle)" strokeOpacity="0.55" strokeWidth="1" />
      <line x1="38" y1="192" x2="322" y2="192" stroke="var(--border-subtle)" strokeOpacity="0.45" strokeWidth="1" />

      {/* 3 geometryczne portale bramek z zapisem E8 */}
      {/* Lewy portal: x² */}
      <g>
        <rect
          x="74"
          y="58"
          width="58"
          height="42"
          rx="9"
          fill="var(--bg-surface)"
          fillOpacity="0.92"
          stroke="var(--info)"
          strokeWidth="2"
        />
        <text
          x="103"
          y="85"
          textAnchor="middle"
          fontSize="16"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {SURFER_PORTALS[subject ?? 'math'][0]}
        </text>
      </g>

      {/* Środkowy portal (aktywny/poprawny): 75% */}
      <g>
        <rect
          x="148"
          y="50"
          width="64"
          height="46"
          rx="10"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2.5"
        />
        <rect
          x="152"
          y="54"
          width="56"
          height="38"
          rx="7"
          fill="var(--success)"
          fillOpacity="0.12"
        />
        <text
          x="180"
          y="79"
          textAnchor="middle"
          fontSize="16"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {SURFER_PORTALS[subject ?? 'math'][1]}
        </text>
      </g>

      {/* Prawy portal: √9 */}
      <g>
        <rect
          x="228"
          y="58"
          width="58"
          height="42"
          rx="9"
          fill="var(--bg-surface)"
          fillOpacity="0.92"
          stroke="var(--info)"
          strokeWidth="2"
        />
        <text
          x="257"
          y="85"
          textAnchor="middle"
          fontSize="16"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {SURFER_PORTALS[subject ?? 'math'][2]}
        </text>
      </g>

      {/* Smuga świetlna za deskolotką */}
      <polygon points="168,184 192,184 206,220 154,220" fill={`url(#${beamGrad})`} />

      {/* Deskolotka i sylwetka Lumi na środkowym torze */}
      <g transform="translate(180 160)">
        {/* Cień na torze */}
        <ellipse cx="0" cy="28" rx="30" ry="6" fill="var(--bg-canvas)" fillOpacity="0.55" />

        {/* Deskolotka */}
        <path
          d="M -28 16 L 28 16 L 22 23 L -22 23 Z"
          fill="var(--bg-elevated)"
          stroke="var(--info)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="-16" y1="19.5" x2="16" y2="19.5" stroke="var(--accent-primary)" strokeWidth="2.5" strokeLinecap="round" />

        <LumiCoverMascot mood="surfer" transform="translate(0 0) scale(1.06)" />
      </g>
    </svg>
  );
}

function MemoryArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const gridPattern = `${uid}-memory-grid`;

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <pattern id={gridPattern} width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1"
            strokeOpacity="0.45"
          />
        </pattern>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${gridPattern})`} />

      {/* Karta rewersu w tle po lewej */}
      <g transform="translate(24 22) rotate(-11)">
        <rect
          width="74"
          height="98"
          rx="11"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />
        <rect
          x="8"
          y="8"
          width="58"
          height="82"
          rx="7"
          fill="none"
          stroke="var(--border-subtle)"
          strokeDasharray="3 3"
          strokeWidth="1.2"
        />
        {/* Geometryczna iskra JASNE */}
        <path
          d="M 37 32 L 41 44 L 53 48 L 41 52 L 37 64 L 33 52 L 21 48 L 33 44 Z"
          fill="var(--accent-primary)"
          fillOpacity="0.85"
        />
      </g>

      {/* Łuk dopasowania między parą kart */}
      <path
        d="M 116 44 C 140 20, 174 20, 196 42"
        fill="none"
        stroke="var(--success)"
        strokeWidth="2"
        strokeDasharray="5 4"
        strokeLinecap="round"
      />
      <circle cx="116" cy="44" r="3.5" fill="var(--success)" />
      <circle cx="196" cy="42" r="3.5" fill="var(--success)" />

      {/* Karta awersu 1: trapez geometryczny */}
      <g transform="translate(90 38) rotate(-4)">
        <rect
          x="0"
          y="4"
          width="82"
          height="104"
          rx="12"
          fill="var(--accent-primary-edge)"
          fillOpacity="0.55"
        />
        <rect
          width="82"
          height="104"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth="2"
        />
        {subject ? (
          <text
            x="41"
            y="60"
            textAnchor="middle"
            fontSize="17"
            fontWeight="800"
            fill="var(--text-primary)"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
          >
            {MEMORY_FACES[subject][0]}
          </text>
        ) : (
          <>
            <polygon
              points="18,72 25,36 59,36 66,72"
              fill="var(--accent-primary)"
              fillOpacity="0.22"
              stroke="var(--text-primary)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line
              x1="25"
              y1="36"
              x2="25"
              y2="72"
              stroke="var(--accent-text)"
              strokeWidth="2"
              strokeDasharray="3 3"
            />
          </>
        )}
      </g>

      {/* Karta awersu 2: wzór pola trapezu */}
      <g transform="translate(172 40) rotate(5)">
        <rect
          x="0"
          y="4"
          width="84"
          height="104"
          rx="12"
          fill="var(--success-edge)"
          fillOpacity="0.5"
        />
        <rect
          width="84"
          height="104"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2"
        />
        <circle cx="68" cy="18" r="8" fill="var(--success)" fillOpacity="0.18" />
        <path
          d="M 64 18 L 67 21 L 73 15"
          fill="none"
          stroke="var(--success-text)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="42"
          y="53"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? MEMORY_FACES[subject][1] : 'P = ½(a+b)·h'}
        </text>
        <line
          x1="20"
          y1="68"
          x2="64"
          y2="68"
          stroke="var(--border-subtle)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Lumi kibicująca dopasowanej parze */}
      <LumiCoverMascot mood="happy" transform="translate(52 130) rotate(-6) scale(1.2)" />
    </svg>
  );
}

function BlitzArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const glowId = `${uid}-blitz-glow`;

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <radialGradient id={glowId} cx="0.7" cy="0.3" r="0.65">
          <stop offset="0%" stopColor="var(--combo-fire)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Stos kart z głębią */}
      <rect
        x="62"
        y="46"
        width="148"
        height="92"
        rx="14"
        fill="var(--bg-elevated)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        transform="rotate(-5 136 92)"
      />
      <rect
        x="66"
        y="42"
        width="148"
        height="92"
        rx="14"
        fill="var(--bg-surface)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        transform="rotate(-1 140 88)"
      />

      {/* Aktywna karta wychylona w prawo */}
      <g transform="translate(74 34) rotate(5)">
        <rect
          x="0"
          y="4"
          width="152"
          height="94"
          rx="14"
          fill="var(--accent-primary-edge)"
          fillOpacity="0.5"
        />
        <rect
          width="152"
          height="94"
          rx="14"
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth="2"
        />
        <text
          x="76"
          y="45"
          textAnchor="middle"
          fontSize="19"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? BLITZ_CLAIMS[subject] : '(-2)⁴ = 16 ?'}
        </text>
        <rect
          x="26"
          y="60"
          width="44"
          height="20"
          rx="6"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <text
          x="48"
          y="74"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="var(--text-secondary)"
          fontFamily="Inter, sans-serif"
        >
          {subject === 'english' ? 'False' : 'Fałsz'}
        </text>
        <rect
          x="82"
          y="60"
          width="44"
          height="20"
          rx="6"
          fill="var(--success)"
          fillOpacity="0.18"
          stroke="var(--success)"
          strokeWidth="1.5"
        />
        <text
          x="104"
          y="74"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="Inter, sans-serif"
        >
          {subject === 'english' ? 'True' : 'Prawda'}
        </text>
      </g>

      {/* Zegar pierścieniowy SVG z błyskawicą */}
      <g transform="translate(226 44)">
        <circle
          cx="0"
          cy="0"
          r="22"
          fill="var(--bg-surface)"
          stroke="var(--border-subtle)"
          strokeWidth="4"
        />
        <circle
          cx="0"
          cy="0"
          r="22"
          fill="none"
          stroke="var(--combo-fire)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="138"
          strokeDashoffset="36"
          transform="rotate(-90)"
        />
        <path
          d="M 2 -11 L -6 1 L 0 1 L -2 11 L 7 -1 L 1 -1 Z"
          fill="var(--accent-primary)"
        />
      </g>

      {/* Smugi wektora decyzji */}
      <line
        x1="28"
        y1="88"
        x2="46"
        y2="88"
        stroke="var(--text-secondary)"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="232"
        y1="108"
        x2="254"
        y2="108"
        stroke="var(--accent-primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M 248 103 L 255 108 L 248 113"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lumi w trybie błyskawicy */}
      <LumiCoverMascot mood="hyped" transform="translate(40 130) rotate(-6) scale(1.18)" />
    </svg>
  );
}

function DictationArtwork({ subject, className }: { subject?: GameArtworkSubject; className?: string }) {
  if (subject === 'english') {
    return (
      <svg
        viewBox="0 0 280 176"
        aria-hidden="true"
        focusable="false"
        className={`block h-auto w-full select-none ${className ?? ''}`}
      >
        <rect width="280" height="176" fill="var(--bg-canvas)" />
        <rect x="40" y="36" width="200" height="104" rx="14" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
        <text x="60" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">He</text>
        <rect x="92" y="54" width="46" height="30" rx="8" fill="var(--accent-primary)" fillOpacity="0.25" />
        <text x="100" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">go</text>
        <text x="148" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">home</text>
        <text x="60" y="116" fontSize="20" fontWeight="700" fill="var(--accent-text)">goes ✓</text>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect x="40" y="36" width="200" height="104" rx="14" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
      <text x="60" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">Na</text>
      <rect x="88" y="54" width="62" height="30" rx="8" fill="var(--accent-primary)" fillOpacity="0.25" />
      <text x="96" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">stuł</text>
      <text x="160" y="76" fontSize="20" fontWeight="700" fill="var(--text-primary)">leży</text>
      <text x="60" y="116" fontSize="20" fontWeight="700" fill="var(--accent-text)">stół ✓</text>
    </svg>
  );
}

function TimelineArtwork({ className }: { className?: string }) {
  const stops: Array<[number, string]> = [[50, '1580'], [115, '1834'], [180, '1924'], [245, '1943']];
  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <line x1="30" y1="88" x2="255" y2="88" stroke="var(--border-subtle)" strokeWidth="4" strokeLinecap="round" />
      {stops.map(([x, year], i) => (
        <g key={year}>
          <circle cx={x} cy="88" r="9" fill={i === 1 ? 'var(--accent-primary)' : 'var(--bg-surface)'} stroke="var(--accent-primary)" strokeWidth="3" />
          <rect x={x - 26} y={i % 2 === 0 ? 40 : 108} width="52" height="28" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <text x={x} y={i % 2 === 0 ? 59 : 127} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--text-primary)">{year}</text>
        </g>
      ))}
    </svg>
  );
}

function PairsArtwork({ subject, className }: { subject?: GameArtworkSubject; className?: string }) {
  const rows: Array<[string, string]> =
    subject === 'polish'
      ? [['Lalka', 'Prus'], ['morze', 'morski'], ['Zemsta', 'Fredro']]
      : [['go', 'went'], ['buy', 'bought'], ['see', 'saw']];
  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <rect width="280" height="176" fill="var(--bg-canvas)" />
      {rows.map(([l, r], i) => (
        <g key={l}>
          <rect x="30" y={34 + i * 40} width="82" height="30" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <text x="71" y={54 + i * 40} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-primary)">{l}</text>
          <rect x="168" y={34 + i * 40} width="82" height="30" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
          <text x="209" y={54 + i * 40} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-primary)">{r}</text>
          {i < 2 && <line x1="112" y1={49 + i * 40} x2="168" y2={49 + i * 40} stroke="var(--success)" strokeWidth="3" strokeLinecap="round" />}
        </g>
      ))}
    </svg>
  );
}
