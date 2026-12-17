'use client';

// src/components/games/GameArtwork.tsx
// 6 taktylnych ilustracji wektorowych 3D SVG dla gier JASNE E8
// (`surfer`, `memory`, `blitz`, `dictation`, `timeline`, `pairs`),
// opartych wyłącznie na tokenach CSS (Nocturne Dark / Solar Light).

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
const MEMORY_FACES: Record<GameArtworkSubject, [string, string, string]> = {
  polish: ['książka', 'rzecz.', 'rzeczownik'],
  english: ['dog', 'EN', 'pies'],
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
      return <DictationArtwork uid={uid} subject={subject} className={className} />;
    case 'timeline':
      return <TimelineArtwork uid={uid} className={className} />;
    case 'pairs':
      return <PairsArtwork uid={uid} subject={subject} className={className} />;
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
      <circle cx="0" cy="-14" r="27" fill="var(--accent-primary)" fillOpacity="0.2" />

      {/* Rączki zależne od nastroju */}
      {mood === 'surfer' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M -14 -4 Q -21 -8 -23.5 -12.5" />
          <path d="M 14 -4 Q 21 -8 23.5 -12.5" />
          <circle cx="-24" cy="-13" r="2.6" fill="var(--accent-primary)" strokeWidth="1.7" />
          <circle cx="24" cy="-13" r="2.6" fill="var(--accent-primary)" strokeWidth="1.7" />
        </g>
      )}
      {mood === 'happy' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.3"
          strokeLinecap="round"
        >
          <path d="M -13 -4 Q -19 -10 -20 -15" />
          <path d="M 13 -4 Q 19 -10 20 -15" />
          <circle cx="-20.2" cy="-15.5" r="2.3" fill="var(--accent-primary)" strokeWidth="1.6" />
          <circle cx="20.2" cy="-15.5" r="2.3" fill="var(--accent-primary)" strokeWidth="1.6" />
        </g>
      )}
      {mood === 'hyped' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.4"
          strokeLinecap="round"
        >
          <path d="M 14 -4 Q 20 -10 21.5 -16" />
          <circle cx="21.5" cy="-16.5" r="2.5" fill="var(--accent-primary)" strokeWidth="1.6" />
        </g>
      )}

      {/* Gwint żarówki z 3D cieniem */}
      <rect
        x="-7.5"
        y="4.5"
        width="15"
        height="9"
        rx="3"
        fill="var(--text-secondary)"
        stroke="var(--border-3d-edge)"
        strokeWidth="1.6"
      />
      <path d="M -4.2 13.5 L 4.2 13.5 L 2.5 16.5 L -2.5 16.5 Z" fill="var(--border-3d-edge)" />
      <line x1="-5.5" y1="7.8" x2="5.5" y2="9.2" stroke="var(--bg-canvas)" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="-5" y1="10.6" x2="5" y2="11.6" stroke="var(--bg-canvas)" strokeWidth="1.2" strokeLinecap="round" />

      {/* Płomyk na czubku Lumi */}
      <path
        d="M 0 -41.5 C 3.8 -36.2, 5 -32, 0 -28.5 C -5 -32, -3.8 -36.2, 0 -41.5 Z"
        fill="var(--brand-logo-highlight)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />

      {/* Klosz żarówki Lumi — charakterystyczna kropla */}
      <path
        d="M -15.2 -3.5 C -19.5 -17.5, -10.5 -27.5, 0 -33.5 C 10.5 -27.5, 19.5 -17.5, 15.2 -3.5 C 13 2, 9 4.5, 8 4.5 L -8 4.5 C -9 4.5, -13 2, -15.2 -3.5 Z"
        fill="var(--accent-primary)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Spekularny blask 3D na czole i dolna krawędź rim-light */}
      <ellipse
        cx="-6.8"
        cy="-20.5"
        rx="4.2"
        ry="2.1"
        transform="rotate(-26 -6.8 -20.5)"
        fill="var(--brand-logo-highlight)"
        fillOpacity="0.7"
      />
      <path
        d="M -9.5 0.5 C -4 3.5, 4 3.5, 9.5 0.5"
        fill="none"
        stroke="var(--brand-logo-highlight)"
        strokeOpacity="0.5"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Rumieńce */}
      <ellipse cx="-9.8" cy="-9.8" rx="3.2" ry="1.8" fill="var(--combo-fire)" fillOpacity="0.36" />
      <ellipse cx="9.8" cy="-9.8" rx="3.2" ry="1.8" fill="var(--combo-fire)" fillOpacity="0.36" />

      {/* Brwi dla hyped */}
      {mood === 'hyped' && (
        <g stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round">
          <line x1="-8" y1="-20.2" x2="-3.2" y2="-18.8" />
          <line x1="8" y1="-20.2" x2="3.2" y2="-18.8" />
        </g>
      )}

      {/* Oczy z jasnym błyskiem z palety marki */}
      <ellipse cx="-5.2" cy="-14.8" rx="2.3" ry="2.8" fill="var(--on-accent)" />
      <ellipse cx="5.2" cy="-14.8" rx="2.3" ry="2.8" fill="var(--on-accent)" />
      <circle cx="-5.9" cy="-16" r="0.95" fill="var(--brand-logo-highlight)" />
      <circle cx="4.5" cy="-16" r="0.95" fill="var(--brand-logo-highlight)" />

      {/* Uśmiech */}
      {mood === 'happy' ? (
        <path
          d="M -4.5 -8.8 Q 0 -4.4 4.5 -8.8"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M -4.8 -9.2 Q 0 -3.2 4.8 -9.2 Z"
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
  const horizonGlow = `${uid}-surfer-horizon`;
  const trackGrad = `${uid}-surfer-track`;
  const beamGrad = `${uid}-surfer-beam`;
  const portals = SURFER_PORTALS[subject ?? 'math'];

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
          <stop offset="55%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={horizonGlow} cx="0.5" cy="0.36" r="0.48">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
          <stop offset="55%" stopColor="var(--info)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={trackGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.22" />
          <stop offset="45%" stopColor="var(--bg-elevated)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="var(--bg-surface)" />
        </linearGradient>
        <linearGradient id={beamGrad} x1="0.5" y1="1" x2="0.5" y2="0">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.72" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Niebo i poświata horyzontu */}
      <rect width="360" height="220" fill={`url(#${skyGrad})`} />
      <rect width="360" height="220" fill={`url(#${horizonGlow})`} />

      {/* Subtelne punkty gwiazd / iskier w górnej strefie */}
      <circle cx="52" cy="22" r="1.4" fill="var(--text-secondary)" fillOpacity="0.4" />
      <circle cx="112" cy="16" r="1.2" fill="var(--accent-primary)" fillOpacity="0.55" />
      <circle cx="246" cy="18" r="1.3" fill="var(--info)" fillOpacity="0.5" />
      <circle cx="312" cy="26" r="1.5" fill="var(--text-secondary)" fillOpacity="0.35" />

      {/* Linia horyzontu z miękkim pasmem głębi */}
      <rect x="0" y="76" width="360" height="5" fill="var(--border-3d-edge)" fillOpacity="0.35" />
      <line x1="0" y1="77" x2="360" y2="77" stroke="var(--border-subtle)" strokeWidth="1.5" />

      {/* Bryły 3D na horyzoncie zależne od przedmiotu */}
      {subject === 'polish' ? (
        <>
          {/* Stos książek 3D z grzbietami i zakładką */}
          <g>
            <rect x="18" y="61" width="48" height="15" rx="2.5" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.6" />
            <rect x="22" y="64" width="38" height="3" rx="1" fill="var(--border-subtle)" />
            <rect x="24" y="45" width="40" height="16" rx="2.5" fill="var(--bg-surface)" stroke="var(--info-edge)" strokeWidth="1.6" />
            <rect x="24" y="45" width="8" height="16" rx="2" fill="var(--info)" fillOpacity="0.28" />
            <path d="M 52 45 L 52 57 L 55.5 54 L 59 57 L 59 45 Z" fill="var(--accent-primary)" />
          </g>
          {/* Tomy literackie i stalówka */}
          <g>
            <rect x="292" y="42" width="11" height="34" rx="2" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <rect x="305" y="49" width="11" height="27" rx="2" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <rect x="318" y="45" width="11" height="31" rx="2" fill="var(--bg-surface)" stroke="var(--accent-primary-edge)" strokeWidth="1.5" />
            <path d="M 336 74 L 341 50 L 346 74 L 341 76 Z" fill="var(--accent-primary)" stroke="var(--accent-primary-edge)" strokeWidth="1.4" />
          </g>
        </>
      ) : subject === 'english' ? (
        <>
          {/* Wieża zegarowa 3D (Big Ben) */}
          <g>
            <rect x="24" y="38" width="22" height="38" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.6" />
            <polygon points="46,38 54,42 54,76 46,76" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.4" />
            <polygon points="22,38 35,18 48,38" fill="var(--accent-primary)" fillOpacity="0.3" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="35" cy="51" r="6.5" fill="var(--bg-elevated)" stroke="var(--accent-primary-edge)" strokeWidth="1.6" />
            <polyline points="35,47 35,51 38,52.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          {/* Maszt z flagą i walizką podróżną 3D */}
          <g>
            <line x1="296" y1="26" x2="296" y2="76" stroke="var(--border-3d-edge)" strokeWidth="2" />
            <rect x="296" y="28" width="32" height="20" rx="2" fill="var(--bg-surface)" stroke="var(--info-edge)" strokeWidth="1.5" />
            <line x1="296" y1="28" x2="328" y2="48" stroke="var(--danger)" strokeWidth="2" />
            <line x1="296" y1="48" x2="328" y2="28" stroke="var(--danger)" strokeWidth="2" />
            <line x1="312" y1="28" x2="312" y2="48" stroke="var(--danger)" strokeWidth="3" />
            <line x1="296" y1="38" x2="328" y2="38" stroke="var(--danger)" strokeWidth="3" />
            <rect x="308" y="59" width="26" height="17" rx="3" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <path d="M 317 59 L 317 55 L 325 55 L 325 59" fill="none" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
          </g>
        </>
      ) : (
        <>
          {/* Ostrosłup 3D po lewej */}
          <g>
            <polygon points="18,76 42,38 52,76" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="42,38 66,76 52,76" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="42" y1="38" x2="42" y2="76" stroke="var(--accent-primary)" strokeWidth="1.3" strokeDasharray="3 3" />
          </g>
          {/* Graniastosłup 3D po prawej */}
          <g>
            <polygon points="294,45 316,45 325,38 303,38" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="294" y="45" width="22" height="31" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <polygon points="316,45 325,38 325,69 316,76" fill="var(--info)" fillOpacity="0.18" stroke="var(--border-3d-edge)" strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="294" y1="45" x2="316" y2="76" stroke="var(--border-subtle)" strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        </>
      )}

      {/* Krawężniki 3D i perspektywa 3-torowej bieżni */}
      <polygon points="108,77 118,77 22,220 8,220" fill="var(--info-edge)" fillOpacity="0.45" />
      <polygon points="242,77 252,77 352,220 338,220" fill="var(--info-edge)" fillOpacity="0.45" />
      <polygon points="118,77 242,77 338,220 22,220" fill={`url(#${trackGrad})`} />
      <polygon points="159,77 201,77 232,220 128,220" fill="var(--accent-primary)" fillOpacity="0.1" />

      {/* Krawędzie i linie podziału torów */}
      <line x1="118" y1="77" x2="22" y2="220" stroke="var(--info)" strokeWidth="2.4" strokeOpacity="0.85" />
      <line x1="242" y1="77" x2="338" y2="220" stroke="var(--info)" strokeWidth="2.4" strokeOpacity="0.85" />
      <line
        x1="159"
        y1="77"
        x2="128"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.6"
        strokeDasharray="7 6"
      />
      <line
        x1="201"
        y1="77"
        x2="232"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.6"
        strokeDasharray="7 6"
      />

      {/* Poprzeczne znaczniki głębi i szewron prędkości na torze środkowym */}
      <line x1="94" y1="112" x2="266" y2="112" stroke="var(--border-subtle)" strokeOpacity="0.65" strokeWidth="1.1" />
      <line x1="68" y1="150" x2="292" y2="150" stroke="var(--border-subtle)" strokeOpacity="0.55" strokeWidth="1.2" />
      <line x1="38" y1="192" x2="322" y2="192" stroke="var(--border-subtle)" strokeOpacity="0.45" strokeWidth="1.3" />
      <polyline points="170,129 180,122 190,129" fill="none" stroke="var(--accent-primary)" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* 3 geometryczne portale 3D bramek z dolną podstawą i filarami */}
      {/* Lewy portal */}
      <g>
        <rect x="78" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="120" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="73" y="61" width="60" height="42" rx="10" fill="var(--info-edge)" />
        <rect
          x="73"
          y="57"
          width="60"
          height="42"
          rx="10"
          fill="var(--bg-surface)"
          stroke="var(--info)"
          strokeWidth="2"
        />
        <rect x="78" y="62" width="50" height="32" rx="6" fill="var(--bg-elevated)" fillOpacity="0.7" />
        <text
          x="103"
          y="84"
          textAnchor="middle"
          fontSize="15.5"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {portals[0]}
        </text>
      </g>

      {/* Prawy portal */}
      <g>
        <rect x="232" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="274" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="227" y="61" width="60" height="42" rx="10" fill="var(--info-edge)" />
        <rect
          x="227"
          y="57"
          width="60"
          height="42"
          rx="10"
          fill="var(--bg-surface)"
          stroke="var(--info)"
          strokeWidth="2"
        />
        <rect x="232" y="62" width="50" height="32" rx="6" fill="var(--bg-elevated)" fillOpacity="0.7" />
        <text
          x="257"
          y="84"
          textAnchor="middle"
          fontSize="15.5"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {portals[2]}
        </text>
      </g>

      {/* Środkowy portal (aktywny/poprawny) z cokołem 3D i belką statusu */}
      <g>
        <rect x="152" y="94" width="10" height="11" rx="2.5" fill="var(--success-edge)" />
        <rect x="198" y="94" width="10" height="11" rx="2.5" fill="var(--success-edge)" />
        <rect x="146" y="52" width="68" height="48" rx="11" fill="var(--success-edge)" />
        <rect
          x="146"
          y="47"
          width="68"
          height="48"
          rx="11"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2.5"
        />
        <rect
          x="151"
          y="52"
          width="58"
          height="38"
          rx="7"
          fill="var(--success)"
          fillOpacity="0.14"
        />
        <rect x="166" y="43" width="28" height="6" rx="3" fill="var(--success)" />
        <text
          x="180"
          y="77"
          textAnchor="middle"
          fontSize="16.5"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {portals[1]}
        </text>
      </g>

      {/* Smuga świetlna za deskolotką */}
      <polygon points="166,184 194,184 210,220 150,220" fill={`url(#${beamGrad})`} />

      {/* Deskolotka 3D i sylwetka Lumi na środkowym torze */}
      <g transform="translate(180 160)">
        {/* Cień na torze */}
        <ellipse cx="0" cy="29" rx="32" ry="6.5" fill="var(--border-3d-edge)" fillOpacity="0.6" />

        {/* Korpus deskolotki 3D */}
        <path
          d="M -29 19 L 29 19 L 23 26 L -23 26 Z"
          fill="var(--border-3d-edge)"
        />
        <path
          d="M -29 15 L 29 15 L 23 22 L -23 22 Z"
          fill="var(--bg-elevated)"
          stroke="var(--info)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="-17" y1="18.5" x2="17" y2="18.5" stroke="var(--accent-primary)" strokeWidth="2.8" strokeLinecap="round" />

        <LumiCoverMascot mood="surfer" transform="translate(0 -1) scale(1.06)" />
      </g>
    </svg>
  );
}

function MemoryArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const gridPattern = `${uid}-memory-grid`;
  const spotlightId = `${uid}-memory-spot`;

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
        <radialGradient id={spotlightId} cx="0.56" cy="0.46" r="0.58">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
          <stop offset="65%" stopColor="var(--success)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${gridPattern})`} />
      <rect width="280" height="176" fill={`url(#${spotlightId})`} />

      {/* Karta rewersu 3D w tle po lewej */}
      <g transform="translate(22 24) rotate(-11)">
        <rect
          x="0"
          y="4.5"
          width="74"
          height="98"
          rx="11"
          fill="var(--border-3d-edge)"
        />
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
        <path
          d="M 37 32 L 41 44 L 53 48 L 41 52 L 37 64 L 33 52 L 21 48 L 33 44 Z"
          fill="var(--accent-primary)"
          fillOpacity="0.88"
        />
      </g>

      {/* Łuk dopasowania między parą kart */}
      <path
        d="M 118 40 C 142 15, 174 15, 198 38"
        fill="none"
        stroke="var(--success)"
        strokeWidth="2.2"
        strokeDasharray="5 4"
        strokeLinecap="round"
      />
      <circle cx="118" cy="40" r="3.6" fill="var(--success)" />
      <circle cx="198" cy="38" r="3.6" fill="var(--success)" />
      <circle cx="158" cy="21" r="2.2" fill="var(--brand-logo-highlight)" />

      {/* Karta awersu 1 z głębią 3D */}
      <g transform="translate(90 36) rotate(-4)">
        <rect
          x="0"
          y="5.5"
          width="82"
          height="104"
          rx="12"
          fill="var(--accent-primary-edge)"
        />
        <rect
          width="82"
          height="104"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth="2.2"
        />
        <line x1="12" y1="6" x2="70" y2="6" stroke="var(--brand-logo-highlight)" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
        {subject ? (
          <>
            <rect x="17" y="16" width="48" height="16" rx="6" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1" />
            <text
              x="41"
              y="27"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill="var(--text-secondary)"
              fontFamily="Inter, sans-serif"
            >
              {MEMORY_FACES[subject][1]}
            </text>
            <text
              x="41"
              y="66"
              textAnchor="middle"
              fontSize="16"
              fontWeight="800"
              fill="var(--text-primary)"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {MEMORY_FACES[subject][0]}
            </text>
          </>
        ) : (
          <>
            <polygon
              points="18,74 26,35 58,35 66,74"
              fill="var(--accent-primary)"
              fillOpacity="0.22"
              stroke="var(--text-primary)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line
              x1="26"
              y1="35"
              x2="26"
              y2="74"
              stroke="var(--accent-text)"
              strokeWidth="2"
              strokeDasharray="3 3"
            />
            <polyline points="26,67 33,67 33,74" fill="none" stroke="var(--accent-text)" strokeWidth="1.4" />
          </>
        )}
      </g>

      {/* Karta awersu 2 z potwierdzonym dopasowaniem */}
      <g transform="translate(172 38) rotate(5)">
        <rect
          x="0"
          y="5.5"
          width="84"
          height="104"
          rx="12"
          fill="var(--success-edge)"
        />
        <rect
          width="84"
          height="104"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2.2"
        />
        <circle cx="68" cy="18" r="9" fill="var(--success)" fillOpacity="0.2" />
        <path
          d="M 63.5 18 L 67 21.5 L 73.5 14.5"
          fill="none"
          stroke="var(--success-text)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="42"
          y="55"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? MEMORY_FACES[subject][2] : 'P = ½(a+b)·h'}
        </text>
        <line
          x1="20"
          y1="70"
          x2="64"
          y2="70"
          stroke="var(--border-subtle)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="79"
          x2="56"
          y2="79"
          stroke="var(--success)"
          strokeOpacity="0.5"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Lumi kibicująca dopasowanej parze */}
      <LumiCoverMascot mood="happy" transform="translate(50 132) rotate(-6) scale(1.16)" />
    </svg>
  );
}

function BlitzArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const glowId = `${uid}-blitz-glow`;
  const tag = subject === 'polish' ? 'PL' : subject === 'english' ? 'EN' : 'E8';

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <radialGradient id={glowId} cx="0.68" cy="0.32" r="0.65">
          <stop offset="0%" stopColor="var(--combo-fire)" stopOpacity="0.24" />
          <stop offset="55%" stopColor="var(--accent-primary)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Głębia stosu kart 3D */}
      <g transform="rotate(-6 134 94)">
        <rect x="60" y="50" width="148" height="92" rx="14" fill="var(--border-3d-edge)" />
        <rect x="60" y="46" width="148" height="92" rx="14" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1.5" />
      </g>
      <g transform="rotate(-1.5 140 88)">
        <rect x="66" y="45" width="148" height="92" rx="14" fill="var(--border-3d-edge)" />
        <rect x="66" y="41" width="148" height="92" rx="14" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1.5" />
      </g>

      {/* Aktywna karta wychylona w prawo z taktylnymi przyciskami */}
      <g transform="translate(74 32) rotate(5)">
        <rect
          x="0"
          y="5.5"
          width="152"
          height="96"
          rx="14"
          fill="var(--accent-primary-edge)"
        />
        <rect
          width="152"
          height="96"
          rx="14"
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth="2.2"
        />
        <rect x="14" y="10" width="26" height="14" rx="5" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1" />
        <text
          x="27"
          y="20"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="var(--accent-text)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {tag}
        </text>
        <text
          x="76"
          y="46"
          textAnchor="middle"
          fontSize="18.5"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? BLITZ_CLAIMS[subject] : '(-2)⁴ = 16 ?'}
        </text>

        {/* Przycisk Fałsz 3D */}
        <rect x="24" y="63" width="46" height="22" rx="7" fill="var(--border-3d-edge)" />
        <rect
          x="24"
          y="60"
          width="46"
          height="22"
          rx="7"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <text
          x="47"
          y="74.5"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="var(--text-secondary)"
          fontFamily="Inter, sans-serif"
        >
          {subject === 'english' ? 'False' : 'Fałsz'}
        </text>

        {/* Przycisk Prawda 3D */}
        <rect x="82" y="63" width="46" height="22" rx="7" fill="var(--success-edge)" />
        <rect
          x="82"
          y="60"
          width="46"
          height="22"
          rx="7"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="1.6"
        />
        <rect x="83" y="61" width="44" height="20" rx="6" fill="var(--success)" fillOpacity="0.16" />
        <text
          x="105"
          y="74.5"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="Inter, sans-serif"
        >
          {subject === 'english' ? 'True' : 'Prawda'}
        </text>
      </g>

      {/* Zegar pierścieniowy 3D SVG z błyskawicą */}
      <g transform="translate(226 42)">
        <circle cx="0" cy="3" r="22" fill="var(--border-3d-edge)" />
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
          strokeDashoffset="34"
          transform="rotate(-90)"
        />
        <path
          d="M 2 -11 L -6.5 1 L 0 1 L -2 11.5 L 7.5 -1 L 1 -1 Z"
          fill="var(--accent-primary)"
          stroke="var(--accent-primary-edge)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </g>

      {/* Smugi wektora decyzji */}
      <line x1="22" y1="86" x2="46" y2="86" stroke="var(--text-secondary)" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="28" y1="95" x2="44" y2="95" stroke="var(--text-secondary)" strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="232" y1="108" x2="255" y2="108" stroke="var(--accent-primary)" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M 249 102.5 L 256.5 108 L 249 113.5"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lumi w trybie błyskawicy */}
      <LumiCoverMascot mood="hyped" transform="translate(40 132) rotate(-6) scale(1.16)" />
    </svg>
  );
}

function DictationArtwork({
  uid,
  subject,
  className,
}: {
  uid: string;
  subject?: GameArtworkSubject;
  className?: string;
}) {
  const spotId = `${uid}-dict-spot`;
  const isEnglish = subject === 'english';
  const before = isEnglish ? 'He' : 'Na';
  const wrong = isEnglish ? 'go' : 'stuł';
  const after = isEnglish ? 'home' : 'leży';
  const fixed = isEnglish ? 'goes ✓' : 'stół ✓';

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <radialGradient id={spotId} cx="0.48" cy="0.45" r="0.6">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.14" />
          <stop offset="70%" stopColor="var(--danger)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${spotId})`} />

      {/* Druga kartka w tle dla efektu stosu */}
      <g transform="rotate(-3.5 140 92)">
        <rect x="34" y="34" width="206" height="114" rx="14" fill="var(--border-3d-edge)" />
        <rect x="34" y="30" width="206" height="114" rx="14" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1.5" />
      </g>

      {/* Główny arkusz korekty 3D */}
      <g>
        <rect x="34" y="29" width="208" height="118" rx="14" fill="var(--border-3d-edge)" />
        <rect
          x="34"
          y="24"
          width="208"
          height="118"
          rx="14"
          fill="var(--bg-surface)"
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />

        {/* Pasek nagłówka arkusza */}
        <rect x="35" y="25" width="206" height="22" rx="12" fill="var(--bg-elevated)" />
        <circle cx="49" cy="36" r="2.6" fill="var(--danger)" fillOpacity="0.7" />
        <circle cx="58" cy="36" r="2.6" fill="var(--accent-primary)" />
        <circle cx="67" cy="36" r="2.6" fill="var(--success)" />
        <rect x="172" y="30" width="58" height="12" rx="6" fill="var(--bg-surface)" stroke="var(--border-subtle)" strokeWidth="1" />
        <text
          x="201"
          y="39"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="800"
          fill="var(--text-secondary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {isEnglish ? 'EDIT · EN' : 'KOREKTA'}
        </text>

        {/* Delikatne linie tekstu */}
        <line x1="48" y1="88" x2="226" y2="88" stroke="var(--border-subtle)" strokeOpacity="0.6" strokeWidth="1" />
        <line x1="48" y1="126" x2="226" y2="126" stroke="var(--border-subtle)" strokeOpacity="0.45" strokeWidth="1" />

        {/* Wiersz z zaznaczonym błędem */}
        <text
          x="52"
          y="78"
          fontSize="18"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {before}
        </text>
        <g>
          <rect
            x={isEnglish ? 84 : 83}
            y="59"
            width={isEnglish ? 42 : 55}
            height="27"
            rx="8"
            fill="var(--danger-edge)"
            fillOpacity="0.55"
          />
          <rect
            x={isEnglish ? 84 : 83}
            y="56"
            width={isEnglish ? 42 : 55}
            height="27"
            rx="8"
            fill="var(--danger)"
            fillOpacity="0.16"
            stroke="var(--danger)"
            strokeWidth="1.8"
          />
          <text
            x={isEnglish ? 105 : 110.5}
            y="75"
            textAnchor="middle"
            fontSize="17.5"
            fontWeight="800"
            fill="var(--danger-text)"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
          >
            {wrong}
          </text>
          <line
            x1={isEnglish ? 91 : 90}
            y1="70"
            x2={isEnglish ? 119 : 131}
            y2="70"
            stroke="var(--danger)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
        <text
          x={isEnglish ? 136 : 148}
          y="78"
          fontSize="18"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {after}
        </text>

        {/* Strzałka korekty */}
        <path
          d="M 108 87 Q 108 106 124 111"
          fill="none"
          stroke="var(--success)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M 119 106 L 126 111.5 L 119 115.5"
          fill="none"
          stroke="var(--success)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Pigułka poprawnej formy 3D */}
        <g transform="translate(131 98)">
          <rect x="0" y="3.5" width="76" height="26" rx="9" fill="var(--success-edge)" />
          <rect
            width="76"
            height="26"
            rx="9"
            fill="var(--bg-surface)"
            stroke="var(--success)"
            strokeWidth="2"
          />
          <rect x="1.5" y="1.5" width="73" height="23" rx="7.5" fill="var(--success)" fillOpacity="0.16" />
          <text
            x="38"
            y="18"
            textAnchor="middle"
            fontSize="14.5"
            fontWeight="800"
            fill="var(--success-text)"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
          >
            {fixed}
          </text>
        </g>
      </g>

      {/* Ołówek / pióro korektorskie po prawej */}
      <g transform="translate(248 92) rotate(24)">
        <rect x="-5" y="-34" width="10" height="52" rx="3" fill="var(--accent-primary)" stroke="var(--accent-primary-edge)" strokeWidth="1.6" />
        <polygon points="-5,18 5,18 0,30" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="0" cy="29" r="1.4" fill="var(--accent-primary-edge)" />
        <rect x="-5" y="-34" width="10" height="9" rx="2" fill="var(--danger)" stroke="var(--danger-edge)" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

function TimelineArtwork({ uid, className }: { uid: string; className?: string }) {
  const glowId = `${uid}-timeline-glow`;
  const stops: Array<{ x: number; year: string; roman: string; active?: boolean; top: boolean }> = [
    { x: 46, year: '1580', roman: 'I', top: true },
    { x: 108, year: '1834', roman: 'II', active: true, top: false },
    { x: 172, year: '1924', roman: 'III', top: true },
    { x: 234, year: '1943', roman: 'IV', top: false },
  ];

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <radialGradient id={glowId} cx="0.4" cy="0.52" r="0.55">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Kanał osi czasu 3D */}
      <rect x="20" y="85.5" width="240" height="8" rx="4" fill="var(--border-3d-edge)" />
      <rect x="20" y="83" width="240" height="8" rx="4" fill="var(--bg-elevated)" stroke="var(--border-subtle)" strokeWidth="1.4" />
      {/* Aktywny odcinek postępu na osi */}
      <rect x="22" y="84.5" width="88" height="5" rx="2.5" fill="var(--accent-primary)" />

      {/* Grot kierunku czasu */}
      <path
        d="M 254 81 L 263 87 L 254 93"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {stops.map(({ x, year, roman, active, top }) => {
        const cardY = top ? 26 : 112;
        const stemStart = top ? 62 : 98;
        const stemEnd = top ? 78 : 112;
        return (
          <g key={year}>
            <line
              x1={x}
              y1={stemStart}
              x2={x}
              y2={stemEnd}
              stroke={active ? 'var(--accent-primary)' : 'var(--border-subtle)'}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Węzeł 3D na osi */}
            <circle cx={x} cy="89" r="9.5" fill="var(--border-3d-edge)" />
            <circle
              cx={x}
              cy="87"
              r="9"
              fill={active ? 'var(--accent-primary)' : 'var(--bg-surface)'}
              stroke={active ? 'var(--accent-primary-edge)' : 'var(--accent-primary)'}
              strokeWidth="2.6"
            />
            <text
              x={x}
              y="90.5"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={active ? 'var(--on-accent)' : 'var(--text-primary)'}
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {roman}
            </text>

            {/* Karta epoki / roku 3D */}
            <rect
              x={x - 27}
              y={cardY + 4}
              width="54"
              height="32"
              rx="9"
              fill={active ? 'var(--accent-primary-edge)' : 'var(--border-3d-edge)'}
            />
            <rect
              x={x - 27}
              y={cardY}
              width="54"
              height="32"
              rx="9"
              fill="var(--bg-surface)"
              stroke={active ? 'var(--accent-primary)' : 'var(--border-subtle)'}
              strokeWidth={active ? '2' : '1.6'}
            />
            <text
              x={x}
              y={cardY + 21}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="800"
              fill={active ? 'var(--accent-text)' : 'var(--text-primary)'}
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {year}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PairsArtwork({
  uid,
  subject,
  className,
}: {
  uid: string;
  subject?: GameArtworkSubject;
  className?: string;
}) {
  const glowId = `${uid}-pairs-glow`;
  const leftItems: [string, string, string] =
    subject === 'polish' ? ['Lalka', 'morze', 'Zemsta'] : ['go', 'buy', 'see'];
  const rightItems: [string, string, string] =
    subject === 'polish' ? ['morski', 'Prus', 'Fredro'] : ['bought', 'went', 'saw'];
  // Pierwsza para łączy się krzyżowo (0->1 i 1->0), trzecia w trakcie łączenia (2->2)
  const connections: Array<{ from: number; to: number; solved: boolean }> = [
    { from: 0, to: 1, solved: true },
    { from: 1, to: 0, solved: true },
    { from: 2, to: 2, solved: false },
  ];

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <radialGradient id={glowId} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="280" height="176" fill="var(--bg-canvas)" />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Ramka planszy 3D */}
      <rect x="16" y="18" width="248" height="144" rx="16" fill="var(--border-3d-edge)" />
      <rect
        x="16"
        y="14"
        width="248"
        height="144"
        rx="16"
        fill="var(--bg-elevated)"
        stroke="var(--border-subtle)"
        strokeWidth="1.6"
      />

      {/* Łączniki Beziera między gniazdami */}
      {connections.map(({ from, to, solved }) => {
        const yFrom = 26 + from * 42 + 16;
        const yTo = 26 + to * 42 + 16;
        return (
          <path
            key={`${from}-${to}`}
            d={`M 114 ${yFrom} C 138 ${yFrom}, 142 ${yTo}, 166 ${yTo}`}
            fill="none"
            stroke={solved ? 'var(--success)' : 'var(--accent-primary)'}
            strokeWidth={solved ? '2.8' : '2.4'}
            strokeDasharray={solved ? undefined : '5 4'}
            strokeLinecap="round"
          />
        );
      })}

      {/* Kafelki 3D lewej i prawej kolumny */}
      {leftItems.map((left, i) => {
        const y = 26 + i * 42;
        const solved = i < 2;
        const edgeColor = solved ? 'var(--success-edge)' : 'var(--accent-primary-edge)';
        const strokeColor = solved ? 'var(--success)' : 'var(--accent-primary)';
        const right = rightItems[i];
        const pinY = y + 16;

        return (
          <g key={left}>
            {/* Lewy kafelek 3D */}
            <rect x="28" y={y + 4} width="84" height="32" rx="9" fill={edgeColor} />
            <rect
              x="28"
              y={y}
              width="84"
              height="32"
              rx="9"
              fill="var(--bg-surface)"
              stroke={strokeColor}
              strokeWidth="1.8"
            />
            <circle cx="112" cy={pinY} r="3.4" fill={strokeColor} />
            <text
              x="69"
              y={y + 21}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="800"
              fill="var(--text-primary)"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {left}
            </text>

            {/* Prawy kafelek 3D */}
            <rect x="168" y={y + 4} width="84" height="32" rx="9" fill={edgeColor} />
            <rect
              x="168"
              y={y}
              width="84"
              height="32"
              rx="9"
              fill="var(--bg-surface)"
              stroke={strokeColor}
              strokeWidth="1.8"
            />
            <circle cx="168" cy={pinY} r="3.4" fill={strokeColor} />
            <text
              x="211"
              y={y + 21}
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="800"
              fill="var(--text-primary)"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {right}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
