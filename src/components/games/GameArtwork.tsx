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
  const uid = useId().replace(/:/g, '');
  const auraGrad = `${uid}-lumi-aura`;
  const domeGrad = `${uid}-lumi-dome`;

  return (
    <g transform={transform}>
      <defs>
        <radialGradient id={auraGrad} cx="0.5" cy="0.45" r="0.5">
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" stopOpacity="0.34" />
          <stop offset="55%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={domeGrad} cx="0.36" cy="0.28" r="0.72">
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" />
          <stop offset="62%" stopColor="var(--accent-primary)" />
          <stop offset="100%" stopColor="var(--accent-primary)" />
        </radialGradient>
      </defs>

      {/* Wielowarstwowa poświata i pierścień energii Lumi */}
      <circle cx="0" cy="-14" r="29" fill={`url(#${auraGrad})`} />
      <circle
        cx="0"
        cy="-14"
        r="23.5"
        fill="none"
        stroke="var(--brand-logo-highlight)"
        strokeOpacity="0.24"
        strokeWidth="1.1"
      />

      {/* Rączki zależne od nastroju */}
      {mood === 'surfer' && (
        <g
          fill="none"
          stroke="var(--accent-primary-edge)"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M -14 -4 Q -21 -7 -24.5 -13.5" />
          <path d="M 14 -4 Q 21 -9.5 23.5 -15" />
          <circle cx="-25" cy="-14" r="2.7" fill="var(--brand-logo-highlight)" strokeWidth="1.7" />
          <circle cx="24" cy="-15.5" r="2.7" fill="var(--brand-logo-highlight)" strokeWidth="1.7" />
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

      {/* Gwint żarówki z 3D cieniem i górnym rantem */}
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
      <line x1="-5.5" y1="6.2" x2="5.5" y2="6.2" stroke="var(--bg-surface)" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
      <line x1="-5.5" y1="8.1" x2="5.5" y2="9.5" stroke="var(--bg-canvas)" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="-5" y1="10.9" x2="5" y2="11.9" stroke="var(--bg-canvas)" strokeWidth="1.2" strokeLinecap="round" />

      {/* Płomyk na czubku Lumi z wewnętrznym blaskiem */}
      <path
        d="M 0 -42 C 4 -36.5, 5.2 -32, 0 -28.5 C -5.2 -32, -4 -36.5, 0 -42 Z"
        fill="var(--brand-logo-highlight)"
        stroke="var(--accent-primary-edge)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M 0 -38.5 C 1.8 -35.5, 2.2 -33, 0 -31 C -2.2 -33, -1.8 -35.5, 0 -38.5 Z"
        fill="var(--accent-primary)"
        fillOpacity="0.45"
      />

      {/* Klosz żarówki Lumi — charakterystyczna kropla 3D */}
      <path
        d="M -15.2 -3.5 C -19.5 -17.5, -10.5 -27.5, 0 -33.5 C 10.5 -27.5, 19.5 -17.5, 15.2 -3.5 C 13 2, 9 4.5, 8 4.5 L -8 4.5 C -9 4.5, -13 2, -15.2 -3.5 Z"
        fill={`url(#${domeGrad})`}
        stroke="var(--accent-primary-edge)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Wewnętrzny cień 3D z prawej strony i spekularny blask na czole */}
      <path
        d="M 11.5 -21.5 C 15.2 -15.5, 15.2 -8.5, 12.2 -2.5"
        fill="none"
        stroke="var(--accent-primary-edge)"
        strokeOpacity="0.25"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M -11.8 -19.5 C -13.5 -14, -13 -8.5, -10.8 -4.5"
        fill="none"
        stroke="var(--brand-logo-highlight)"
        strokeOpacity="0.6"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <ellipse
        cx="-6.8"
        cy="-20.5"
        rx="4.3"
        ry="2.1"
        transform="rotate(-26 -6.8 -20.5)"
        fill="var(--brand-logo-highlight)"
        fillOpacity="0.78"
      />
      <path
        d="M -9.5 0.5 C -4 3.5, 4 3.5, 9.5 0.5"
        fill="none"
        stroke="var(--brand-logo-highlight)"
        strokeOpacity="0.55"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Rumieńce */}
      <ellipse cx="-9.8" cy="-9.8" rx="3.2" ry="1.8" fill="var(--combo-fire)" fillOpacity="0.34" />
      <ellipse cx="9.8" cy="-9.8" rx="3.2" ry="1.8" fill="var(--combo-fire)" fillOpacity="0.34" />

      {/* Brwi dla hyped */}
      {mood === 'hyped' && (
        <g stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round">
          <line x1="-8" y1="-20.2" x2="-3.2" y2="-18.8" />
          <line x1="8" y1="-20.2" x2="3.2" y2="-18.8" />
        </g>
      )}

      {/* Oczy z podwójnym błyskiem z palety marki */}
      <ellipse cx="-5.2" cy="-14.8" rx="2.35" ry="2.85" fill="var(--on-accent)" />
      <ellipse cx="5.2" cy="-14.8" rx="2.35" ry="2.85" fill="var(--on-accent)" />
      <circle cx="-6" cy="-16" r="1" fill="var(--brand-logo-highlight)" />
      <circle cx="4.4" cy="-16" r="1" fill="var(--brand-logo-highlight)" />
      <circle cx="-4.3" cy="-13.6" r="0.45" fill="var(--brand-logo-highlight)" fillOpacity="0.75" />
      <circle cx="6.1" cy="-13.6" r="0.45" fill="var(--brand-logo-highlight)" fillOpacity="0.75" />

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
  const centerLaneGrad = `${uid}-surfer-center-lane`;
  const railGlow = `${uid}-surfer-rail`;
  const centerPortalAura = `${uid}-surfer-portal-aura`;
  const centerPortalField = `${uid}-surfer-portal-field`;
  const sidePortalField = `${uid}-surfer-side-field`;
  const beamGrad = `${uid}-surfer-beam`;
  const boardGrad = `${uid}-surfer-board`;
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
        <radialGradient id={horizonGlow} cx="0.5" cy="0.35" r="0.52">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.24" />
          <stop offset="52%" stopColor="var(--info)" stopOpacity="0.13" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={trackGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.22" />
          <stop offset="42%" stopColor="var(--bg-elevated)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="var(--bg-surface)" />
        </linearGradient>
        <linearGradient id={centerLaneGrad} x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.18" />
          <stop offset="45%" stopColor="var(--accent-primary)" stopOpacity="0.13" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.03" />
        </linearGradient>
        <linearGradient id={railGlow} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.5" />
          <stop offset="55%" stopColor="var(--info)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id={centerPortalAura} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.36" />
          <stop offset="55%" stopColor="var(--accent-primary)" stopOpacity="0.15" />
          <stop offset="100%" stopColor="var(--success)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={centerPortalField} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.28" />
          <stop offset="58%" stopColor="var(--info)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--bg-elevated)" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id={sidePortalField} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--info)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--bg-elevated)" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id={beamGrad} x1="0.5" y1="1" x2="0.5" y2="0">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.78" />
          <stop offset="60%" stopColor="var(--info)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={boardGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
      </defs>

      {/* Niebo i poświata horyzontu */}
      <rect width="360" height="220" fill={`url(#${skyGrad})`} />
      <rect width="360" height="220" fill={`url(#${horizonGlow})`} />

      {/* Subtelne punkty gwiazd / iskier w górnej strefie */}
      <circle cx="52" cy="22" r="1.4" fill="var(--text-secondary)" fillOpacity="0.4" />
      <circle cx="112" cy="16" r="1.3" fill="var(--accent-primary)" fillOpacity="0.6" />
      <circle cx="246" cy="18" r="1.4" fill="var(--info)" fillOpacity="0.55" />
      <circle cx="312" cy="26" r="1.5" fill="var(--text-secondary)" fillOpacity="0.35" />

      {/* Linia horyzontu z miękkim pasmem głębi */}
      <rect x="0" y="75" width="360" height="6" fill="var(--info)" fillOpacity="0.1" />
      <rect x="0" y="77" width="360" height="4" fill="var(--border-3d-edge)" fillOpacity="0.32" />
      <line x1="0" y1="78" x2="360" y2="78" stroke="var(--border-subtle)" strokeWidth="1.5" />

      {/* Bryły 3D na horyzoncie zależne od przedmiotu */}
      {subject === 'polish' ? (
        <>
          {/* Stos książek 3D z grzbietami i zakładką */}
          <g>
            <rect x="16" y="61" width="48" height="15" rx="2.5" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.6" />
            <rect x="20" y="64" width="38" height="3" rx="1" fill="var(--border-subtle)" />
            <rect x="22" y="45" width="40" height="16" rx="2.5" fill="var(--bg-surface)" stroke="var(--info-edge)" strokeWidth="1.6" />
            <rect x="22" y="45" width="8" height="16" rx="2" fill="var(--info)" fillOpacity="0.28" />
            <path d="M 50 45 L 50 57 L 53.5 54 L 57 57 L 57 45 Z" fill="var(--accent-primary)" />
          </g>
          {/* Tomy literackie i stalówka */}
          <g>
            <rect x="294" y="42" width="11" height="34" rx="2" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <rect x="307" y="49" width="11" height="27" rx="2" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <rect x="320" y="45" width="11" height="31" rx="2" fill="var(--bg-surface)" stroke="var(--accent-primary-edge)" strokeWidth="1.5" />
            <path d="M 338 74 L 343 50 L 348 74 L 343 76 Z" fill="var(--accent-primary)" stroke="var(--accent-primary-edge)" strokeWidth="1.4" />
          </g>
        </>
      ) : subject === 'english' ? (
        <>
          {/* Wieża zegarowa 3D (Big Ben) */}
          <g>
            <rect x="22" y="38" width="22" height="38" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.6" />
            <polygon points="44,38 52,42 52,76 44,76" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.4" />
            <polygon points="20,38 33,18 46,38" fill="var(--accent-primary)" fillOpacity="0.3" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="33" cy="51" r="6.5" fill="var(--bg-elevated)" stroke="var(--accent-primary-edge)" strokeWidth="1.6" />
            <polyline points="33,47 33,51 36,52.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          {/* Maszt z flagą i walizką podróżną 3D */}
          <g>
            <line x1="298" y1="26" x2="298" y2="76" stroke="var(--border-3d-edge)" strokeWidth="2" />
            <rect x="298" y="28" width="32" height="20" rx="2" fill="var(--bg-surface)" stroke="var(--info-edge)" strokeWidth="1.5" />
            <line x1="298" y1="28" x2="330" y2="48" stroke="var(--danger)" strokeWidth="2" />
            <line x1="298" y1="48" x2="330" y2="28" stroke="var(--danger)" strokeWidth="2" />
            <line x1="314" y1="28" x2="314" y2="48" stroke="var(--danger)" strokeWidth="3" />
            <line x1="298" y1="38" x2="330" y2="38" stroke="var(--danger)" strokeWidth="3" />
            <rect x="310" y="59" width="26" height="17" rx="3" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <path d="M 319 59 L 319 55 L 327 55 L 327 59" fill="none" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
          </g>
        </>
      ) : (
        <>
          {/* Ostrosłup 3D po lewej */}
          <g>
            <polygon points="16,76 40,38 50,76" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="40,38 64,76 50,76" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="40" y1="38" x2="40" y2="76" stroke="var(--accent-primary)" strokeWidth="1.3" strokeDasharray="3 3" />
          </g>
          {/* Graniastosłup 3D po prawej */}
          <g>
            <polygon points="296,45 318,45 327,38 305,38" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="296" y="45" width="22" height="31" fill="var(--bg-surface)" stroke="var(--border-3d-edge)" strokeWidth="1.5" />
            <polygon points="318,45 327,38 327,69 318,76" fill="var(--info)" fillOpacity="0.18" stroke="var(--border-3d-edge)" strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="296" y1="45" x2="318" y2="76" stroke="var(--border-subtle)" strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        </>
      )}

      {/* Dynamiczne szyny prędkości 3D (krawężniki, ściany boczne i perspektywa 3-torowej bieżni) */}
      <polygon points="105,78 99,83 -7,220 0,220" fill="var(--border-3d-edge)" fillOpacity="0.72" />
      <polygon points="255,78 261,83 367,220 360,220" fill="var(--border-3d-edge)" fillOpacity="0.72" />
      <polygon points="105,78 116,78 18,220 0,220" fill="var(--bg-elevated)" stroke="var(--info-edge)" strokeOpacity="0.45" strokeWidth="1" />
      <polygon points="244,78 255,78 360,220 342,220" fill="var(--bg-elevated)" stroke="var(--info-edge)" strokeOpacity="0.45" strokeWidth="1" />

      {/* Główna powierzchnia bieżni i pas środkowy */}
      <polygon points="116,78 244,78 342,220 18,220" fill={`url(#${trackGrad})`} />
      <polygon points="158.7,78 201.3,78 233.9,220 126.1,220" fill={`url(#${centerLaneGrad})`} />

      {/* Wewnętrzne skosy 3D szyn prędkości */}
      <polygon points="116,78 120,83 25,220 18,220" fill="var(--info-edge)" fillOpacity="0.48" />
      <polygon points="244,78 240,83 335,220 342,220" fill="var(--info-edge)" fillOpacity="0.48" />

      {/* Świetliste krawędzie szyn prędkości + refleks */}
      <line x1="116" y1="78" x2="18" y2="220" stroke={`url(#${railGlow})`} strokeWidth="2.8" strokeLinecap="round" />
      <line x1="244" y1="78" x2="342" y2="220" stroke={`url(#${railGlow})`} strokeWidth="2.8" strokeLinecap="round" />
      <line x1="114.5" y1="78" x2="15" y2="220" stroke="var(--brand-logo-highlight)" strokeOpacity="0.45" strokeWidth="1" />
      <line x1="245.5" y1="78" x2="345" y2="220" stroke="var(--brand-logo-highlight)" strokeOpacity="0.45" strokeWidth="1" />

      {/* Rytmiczne znaczniki prędkości na krawężnikach szyn */}
      <g stroke="var(--info)" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round">
        <line x1="95" y1="100" x2="103" y2="100" />
        <line x1="78" y1="122" x2="88" y2="122" />
        <line x1="58" y1="148" x2="70" y2="148" />
        <line x1="34" y1="180" x2="48" y2="180" />
        <line x1="257" y1="100" x2="265" y2="100" />
        <line x1="272" y1="122" x2="282" y2="122" />
        <line x1="290" y1="148" x2="302" y2="148" />
        <line x1="312" y1="180" x2="326" y2="180" />
      </g>

      {/* Perspektywiczne linie podziału torów */}
      <line
        x1="158.7"
        y1="78"
        x2="126.1"
        y2="220"
        stroke="var(--info)"
        strokeOpacity="0.24"
        strokeWidth="2.8"
      />
      <line
        x1="201.3"
        y1="78"
        x2="233.9"
        y2="220"
        stroke="var(--info)"
        strokeOpacity="0.24"
        strokeWidth="2.8"
      />
      <line
        x1="158.7"
        y1="78"
        x2="126.1"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.6"
        strokeDasharray="7 6"
      />
      <line
        x1="201.3"
        y1="78"
        x2="233.9"
        y2="220"
        stroke="var(--border-subtle)"
        strokeWidth="1.6"
        strokeDasharray="7 6"
      />

      {/* Geometryczne żebra głębi toru i szewrony prędkości */}
      <line x1="106" y1="92" x2="254" y2="92" stroke="var(--border-subtle)" strokeOpacity="0.55" strokeWidth="1" />
      <line x1="95" y1="108" x2="265" y2="108" stroke="var(--border-subtle)" strokeOpacity="0.55" strokeWidth="1.1" />
      <line x1="81" y1="128" x2="279" y2="128" stroke="var(--border-subtle)" strokeOpacity="0.5" strokeWidth="1.2" />
      <line x1="63" y1="154" x2="297" y2="154" stroke="var(--border-subtle)" strokeOpacity="0.45" strokeWidth="1.3" />
      <line x1="41" y1="186" x2="319" y2="186" stroke="var(--border-subtle)" strokeOpacity="0.38" strokeWidth="1.4" />
      <polyline points="171,123 180,116 189,123" fill="none" stroke="var(--success)" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="168,139 180,130 192,139" fill="none" stroke="var(--accent-primary)" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* 3 geometryczne portale 3D bramek z poświatą na torze */}
      {/* Lewy portal */}
      <g>
        <ellipse cx="103" cy="105" rx="28" ry="5" fill="var(--info)" fillOpacity="0.14" />
        <rect x="78" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="120" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="73" y="61" width="60" height="42" rx="10" fill="var(--info-edge)" />
        <rect
          x="73"
          y="56"
          width="60"
          height="42"
          rx="10"
          fill="var(--bg-surface)"
          stroke="var(--info)"
          strokeWidth="2.1"
        />
        <rect
          x="78"
          y="61"
          width="50"
          height="32"
          rx="6.5"
          fill={`url(#${sidePortalField})`}
          stroke="var(--info)"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <path d="M 85 58 H 121" stroke="var(--brand-logo-highlight)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
        <text
          x="103"
          y="83"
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
        <ellipse cx="257" cy="105" rx="28" ry="5" fill="var(--info)" fillOpacity="0.14" />
        <rect x="232" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="274" y="96" width="8" height="10" rx="2" fill="var(--info-edge)" />
        <rect x="227" y="61" width="60" height="42" rx="10" fill="var(--info-edge)" />
        <rect
          x="227"
          y="56"
          width="60"
          height="42"
          rx="10"
          fill="var(--bg-surface)"
          stroke="var(--info)"
          strokeWidth="2.1"
        />
        <rect
          x="232"
          y="61"
          width="50"
          height="32"
          rx="6.5"
          fill={`url(#${sidePortalField})`}
          stroke="var(--info)"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <path d="M 239 58 H 275" stroke="var(--brand-logo-highlight)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
        <text
          x="257"
          y="83"
          textAnchor="middle"
          fontSize="15.5"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {portals[2]}
        </text>
      </g>

      {/* Środkowy portal (aktywny/poprawny) z wyraźną poświatą 3D, cokołem i belką statusu */}
      <g>
        <ellipse cx="180" cy="71" rx="58" ry="38" fill={`url(#${centerPortalAura})`} />
        <ellipse cx="180" cy="107" rx="38" ry="7.5" fill="var(--success)" fillOpacity="0.22" />
        <rect x="151" y="94" width="10" height="12" rx="2.5" fill="var(--success-edge)" />
        <rect x="199" y="94" width="10" height="12" rx="2.5" fill="var(--success-edge)" />
        <rect x="145" y="51" width="70" height="50" rx="12" fill="var(--success-edge)" />
        <rect
          x="145"
          y="45"
          width="70"
          height="50"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2.6"
        />
        <rect
          x="150"
          y="50"
          width="60"
          height="40"
          rx="8"
          fill={`url(#${centerPortalField})`}
          stroke="var(--success-text)"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path d="M 157 47.2 H 203" stroke="var(--brand-logo-highlight)" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="164" y="40" width="32" height="7" rx="3.5" fill="var(--success)" />
        <path d="M 169 42.2 H 191" stroke="var(--brand-logo-highlight)" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
        <text
          x="180"
          y="76"
          textAnchor="middle"
          fontSize="17"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {portals[1]}
        </text>
      </g>

      {/* Smuga świetlna i linie pędu za deskolotką */}
      <polygon points="164,183 196,183 216,220 144,220" fill={`url(#${beamGrad})`} />
      <line x1="172" y1="185" x2="164" y2="220" stroke="var(--brand-logo-highlight)" strokeOpacity="0.52" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="188" y1="185" x2="196" y2="220" stroke="var(--brand-logo-highlight)" strokeOpacity="0.52" strokeWidth="1.6" strokeLinecap="round" />
      <g strokeLinecap="round">
        <line x1="130" y1="152" x2="122" y2="171" stroke="var(--info)" strokeOpacity="0.5" strokeWidth="1.6" />
        <line x1="138" y1="163" x2="133" y2="179" stroke="var(--accent-primary)" strokeOpacity="0.55" strokeWidth="1.6" />
        <line x1="230" y1="152" x2="238" y2="171" stroke="var(--info)" strokeOpacity="0.5" strokeWidth="1.6" />
        <line x1="222" y1="163" x2="227" y2="179" stroke="var(--accent-primary)" strokeOpacity="0.55" strokeWidth="1.6" />
      </g>

      {/* Deskolotka 3D i sylwetka Lumi na środkowym torze */}
      <g transform="translate(180 160)">
        {/* Cień na torze */}
        <ellipse cx="0" cy="29" rx="34" ry="7" fill="var(--border-3d-edge)" fillOpacity="0.58" />
        <ellipse cx="0" cy="28" rx="22" ry="4" fill="var(--info)" fillOpacity="0.2" />

        {/* Korpus deskolotki 3D */}
        <path
          d="M -29 19 L 29 19 L 23 26 L -23 26 Z"
          fill="var(--border-3d-edge)"
        />
        <path
          d="M -29 15 L 29 15 L 23 22 L -23 22 Z"
          fill={`url(#${boardGrad})`}
          stroke="var(--info)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="-18" y1="18.5" x2="18" y2="18.5" stroke="var(--accent-primary)" strokeWidth="2.8" strokeLinecap="round" />
        <line x1="-8" y1="18.5" x2="8" y2="18.5" stroke="var(--brand-logo-highlight)" strokeWidth="1.4" strokeLinecap="round" />

        <LumiCoverMascot mood="surfer" transform="translate(0 -1) scale(1.06)" />
      </g>
    </svg>
  );
}

function MemoryArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const skyGrad = `${uid}-memory-sky`;
  const spotlightId = `${uid}-memory-spot`;
  const cardBackGrad = `${uid}-memory-back`;
  const cardFrontGrad = `${uid}-memory-front`;
  const cardMatchGrad = `${uid}-memory-match`;

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="58%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={spotlightId} cx="0.56" cy="0.44" r="0.6">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.2" />
          <stop offset="60%" stopColor="var(--success)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={cardBackGrad} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <linearGradient id={cardFrontGrad} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
        <linearGradient id={cardMatchGrad} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--success)" stopOpacity="0.12" />
        </linearGradient>
      </defs>

      {/* Miękka scena z łukiem horyzontu i punktowym światłem */}
      <rect width="280" height="176" fill={`url(#${skyGrad})`} />
      <rect width="280" height="176" fill={`url(#${spotlightId})`} />
      <path
        d="M -10 156 Q 140 132 290 156 L 290 176 L -10 176 Z"
        fill="var(--bg-canvas)"
        fillOpacity="0.72"
      />
      <circle cx="44" cy="20" r="1.4" fill="var(--accent-primary)" fillOpacity="0.5" />
      <circle cx="248" cy="24" r="1.5" fill="var(--success)" fillOpacity="0.45" />
      <circle cx="262" cy="116" r="1.2" fill="var(--text-secondary)" fillOpacity="0.35" />

      {/* Miękki cień pod wachlarzem kart */}
      <ellipse cx="164" cy="150" rx="88" ry="10" fill="var(--border-3d-edge)" fillOpacity="0.55" />

      {/* Karta rewersu 3D w tle po lewej */}
      <g transform="translate(26 28) rotate(-12)">
        <rect x="0" y="5" width="72" height="96" rx="14" fill="var(--border-3d-edge)" />
        <rect
          width="72"
          height="96"
          rx="14"
          fill={`url(#${cardBackGrad})`}
          stroke="var(--border-subtle)"
          strokeWidth="1.8"
        />
        <path
          d="M 14 4.5 H 58"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.28"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <rect
          x="9"
          y="9"
          width="54"
          height="78"
          rx="10"
          fill="none"
          stroke="var(--border-subtle)"
          strokeOpacity="0.65"
          strokeWidth="1.2"
        />
        <circle cx="36" cy="48" r="15" fill="var(--accent-primary)" fillOpacity="0.12" />
        <path
          d="M 36 33 Q 39 44 49 48 Q 39 52 36 63 Q 33 52 23 48 Q 33 44 36 33 Z"
          fill="var(--accent-primary)"
          fillOpacity="0.92"
        />
      </g>

      {/* Organiczny łuk dopasowania między parą kart */}
      <path
        d="M 122 36 C 145 11, 178 11, 200 35"
        fill="none"
        stroke="var(--success)"
        strokeOpacity="0.22"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M 122 36 C 145 11, 178 11, 200 35"
        fill="none"
        stroke="var(--success)"
        strokeWidth="2.2"
        strokeDasharray="5 4"
        strokeLinecap="round"
      />
      <circle cx="122" cy="36" r="4" fill="var(--success)" />
      <circle cx="200" cy="35" r="4" fill="var(--success)" />
      <circle cx="161" cy="17" r="3" fill="var(--brand-logo-highlight)" />

      {/* Karta awersu 1 z fazowaną głębią 3D */}
      <g transform="translate(88 35) rotate(-4.5)">
        <rect x="0" y="5.5" width="84" height="104" rx="15" fill="var(--accent-primary-edge)" />
        <rect
          width="84"
          height="104"
          rx="15"
          fill={`url(#${cardFrontGrad})`}
          stroke="var(--accent-primary)"
          strokeWidth="2.2"
        />
        <path
          d="M 15 4.5 H 69"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.52"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {subject ? (
          <>
            <rect
              x="16"
              y="16"
              width="52"
              height="18"
              rx="9"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.2"
            />
            <text
              x="42"
              y="28"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="var(--text-secondary)"
              fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
            >
              {MEMORY_FACES[subject][1]}
            </text>
            <text
              x="42"
              y="68"
              textAnchor="middle"
              fontSize="16"
              fontWeight="800"
              fill="var(--text-primary)"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {MEMORY_FACES[subject][0]}
            </text>
            <path
              d="M 24 84 Q 42 89 60 84"
              fill="none"
              stroke="var(--accent-primary)"
              strokeOpacity="0.45"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <rect
              x="14"
              y="15"
              width="56"
              height="74"
              rx="11"
              fill="var(--bg-elevated)"
              fillOpacity="0.55"
            />
            <path
              d="M 21 73 L 28 36 L 56 36 L 63 73 Z"
              fill="var(--accent-primary)"
              fillOpacity="0.24"
              stroke="var(--text-primary)"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <line
              x1="28"
              y1="36"
              x2="28"
              y2="73"
              stroke="var(--accent-text)"
              strokeWidth="2"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
            <path
              d="M 28 66 H 35 V 73"
              fill="none"
              stroke="var(--accent-text)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </>
        )}
      </g>

      {/* Karta awersu 2 z potwierdzonym dopasowaniem */}
      <g transform="translate(172 37) rotate(5)">
        <rect x="0" y="5.5" width="84" height="104" rx="15" fill="var(--success-edge)" />
        <rect
          width="84"
          height="104"
          rx="15"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="2.2"
        />
        <rect
          x="2"
          y="2"
          width="80"
          height="100"
          rx="13"
          fill={`url(#${cardMatchGrad})`}
        />
        <path
          d="M 15 4.5 H 69"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="66" cy="20" r="10" fill="var(--success)" fillOpacity="0.22" />
        <path
          d="M 61 20 L 65 23.8 L 71.5 16.5"
          fill="none"
          stroke="var(--success-text)"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="42"
          y="58"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? MEMORY_FACES[subject][2] : 'P = ½(a+b)·h'}
        </text>
        <rect
          x="20"
          y="72"
          width="44"
          height="6"
          rx="3"
          fill="var(--success)"
          fillOpacity="0.28"
        />
        <path
          d="M 27 86 Q 42 90 57 86"
          fill="none"
          stroke="var(--success)"
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      {/* Lumi kibicująca dopasowanej parze z miękkim cieniem podłoża */}
      <ellipse cx="48" cy="153" rx="22" ry="5" fill="var(--border-3d-edge)" fillOpacity="0.55" />
      <LumiCoverMascot mood="happy" transform="translate(49 133) rotate(-6) scale(1.16)" />
    </svg>
  );
}

function BlitzArtwork({ uid, subject, className }: ArtworkInnerProps) {
  const skyGrad = `${uid}-blitz-sky`;
  const glowId = `${uid}-blitz-glow`;
  const cardFaceGrad = `${uid}-blitz-face`;
  const trueBtnGrad = `${uid}-blitz-true`;
  const tag = subject === 'polish' ? 'PL' : subject === 'english' ? 'EN' : 'E8';

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="62%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.66" cy="0.34" r="0.66">
          <stop offset="0%" stopColor="var(--combo-fire)" stopOpacity="0.24" />
          <stop offset="55%" stopColor="var(--accent-primary)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={cardFaceGrad} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
        <linearGradient id={trueBtnGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--success)" stopOpacity="0.12" />
        </linearGradient>
      </defs>

      <rect width="280" height="176" fill={`url(#${skyGrad})`} />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Miękki cień pod talią kart */}
      <ellipse cx="148" cy="148" rx="84" ry="10" fill="var(--border-3d-edge)" fillOpacity="0.58" />

      {/* Płynne łuki pędu za talią kart */}
      <path
        d="M 16 74 Q 34 68 50 72"
        fill="none"
        stroke="var(--text-secondary)"
        strokeOpacity="0.4"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M 22 86 Q 38 82 52 85"
        fill="none"
        stroke="var(--accent-primary)"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Głębia wachlarza kart 3D */}
      <g transform="rotate(-7 136 92)">
        <rect x="64" y="48" width="146" height="92" rx="16" fill="var(--border-3d-edge)" />
        <rect
          x="64"
          y="44"
          width="146"
          height="92"
          rx="16"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.6"
        />
      </g>

      {/* Aktywna karta wychylona w prawo z taktylnymi przyciskami kapsułowymi */}
      <g transform="translate(76 32) rotate(4.5)">
        <rect x="0" y="5.5" width="152" height="98" rx="16" fill="var(--accent-primary-edge)" />
        <rect
          width="152"
          height="98"
          rx="16"
          fill={`url(#${cardFaceGrad})`}
          stroke="var(--accent-primary)"
          strokeWidth="2.2"
        />
        <path
          d="M 20 4.5 H 132"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Pigułka kategorii */}
        <rect
          x="14"
          y="11"
          width="28"
          height="15"
          rx="7.5"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.1"
        />
        <text
          x="28"
          y="21.5"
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
          y="47"
          textAnchor="middle"
          fontSize="18"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {subject ? BLITZ_CLAIMS[subject] : '(-2)⁴ = 16 ?'}
        </text>

        {/* Przycisk Fałsz 3D (kapsuła) */}
        <rect x="20" y="64" width="50" height="23" rx="11.5" fill="var(--border-3d-edge)" />
        <rect
          x="20"
          y="60.5"
          width="50"
          height="23"
          rx="11.5"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.6"
        />
        <path
          d="M 30 63.5 H 60"
          stroke="var(--bg-surface)"
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text
          x="45"
          y="75.5"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="var(--text-secondary)"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          {subject === 'english' ? 'False' : 'Fałsz'}
        </text>

        {/* Przycisk Prawda 3D (aktywna kapsuła) */}
        <rect x="82" y="64" width="50" height="23" rx="11.5" fill="var(--success-edge)" />
        <rect
          x="82"
          y="60.5"
          width="50"
          height="23"
          rx="11.5"
          fill="var(--bg-surface)"
          stroke="var(--success)"
          strokeWidth="1.8"
        />
        <rect x="83.5" y="62" width="47" height="20" rx="10" fill={`url(#${trueBtnGrad})`} />
        <path
          d="M 92 63.5 H 122"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text
          x="107"
          y="75.5"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="var(--success-text)"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        >
          {subject === 'english' ? 'True' : 'Prawda'}
        </text>
      </g>

      {/* Zegar pierścieniowy 3D SVG z poświatą i błyskawicą */}
      <g transform="translate(232 39)">
        <circle cx="0" cy="0" r="28" fill="var(--combo-fire)" fillOpacity="0.14" />
        <circle cx="0" cy="3.5" r="21.5" fill="var(--border-3d-edge)" />
        <circle
          cx="0"
          cy="0"
          r="21.5"
          fill={`url(#${cardFaceGrad})`}
          stroke="var(--border-subtle)"
          strokeWidth="4"
        />
        <circle
          cx="0"
          cy="0"
          r="21.5"
          fill="none"
          stroke="var(--combo-fire)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="135"
          strokeDashoffset="32"
          transform="rotate(-90)"
        />
        <path
          d="M 2 -10.5 L -6.2 1 L 0 1 L -2 11 L 7.2 -1 L 1 -1 Z"
          fill="var(--accent-primary)"
          stroke="var(--accent-primary-edge)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </g>

      {/* Zakrzywiony łuk szybkiego przesunięcia */}
      <path
        d="M 228 118 Q 246 112 257 101"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M 250 100 L 258.5 100 L 256.5 108.5"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lumi w trybie błyskawicy */}
      <ellipse cx="42" cy="153" rx="22" ry="5" fill="var(--border-3d-edge)" fillOpacity="0.55" />
      <LumiCoverMascot mood="hyped" transform="translate(42 133) rotate(-6) scale(1.16)" />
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
  const skyGrad = `${uid}-dict-sky`;
  const spotId = `${uid}-dict-spot`;
  const sheetGrad = `${uid}-dict-sheet`;
  const stylusGrad = `${uid}-dict-stylus`;
  const isEnglish = subject === 'english';
  const before = isEnglish ? 'He' : 'Na';
  const wrong = isEnglish ? 'go' : 'stuł';
  const after = isEnglish ? 'home' : 'leży';
  const fixed = isEnglish ? 'goes' : 'stół';

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="65%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={spotId} cx="0.48" cy="0.46" r="0.62">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
          <stop offset="65%" stopColor="var(--danger)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheetGrad} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
        <linearGradient id={stylusGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" />
          <stop offset="55%" stopColor="var(--accent-primary)" />
          <stop offset="100%" stopColor="var(--accent-primary-edge)" />
        </linearGradient>
      </defs>

      <rect width="280" height="176" fill={`url(#${skyGrad})`} />
      <rect width="280" height="176" fill={`url(#${spotId})`} />

      {/* Miękki cień arkusza na scenie */}
      <ellipse cx="136" cy="151" rx="102" ry="9.5" fill="var(--border-3d-edge)" fillOpacity="0.56" />

      {/* Druga kartka w tle dla głębi stosu */}
      <g transform="rotate(-3.5 136 90)">
        <rect x="30" y="31" width="204" height="114" rx="16" fill="var(--border-3d-edge)" />
        <rect
          x="30"
          y="27"
          width="204"
          height="114"
          rx="16"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.6"
        />
      </g>

      {/* Główny arkusz korekty 3D */}
      <g>
        <rect x="30" y="27" width="206" height="118" rx="16" fill="var(--border-3d-edge)" />
        <rect
          x="30"
          y="22"
          width="206"
          height="118"
          rx="16"
          fill={`url(#${sheetGrad})`}
          stroke="var(--border-subtle)"
          strokeWidth="2"
        />
        <path
          d="M 48 26.5 H 218"
          stroke="var(--brand-logo-highlight)"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Taktylna zakładka wstążki po lewej i pigułka trybu korekty */}
        <path
          d="M 48 22 V 42 L 54 37.5 L 60 42 V 22 Z"
          fill="var(--accent-primary)"
          stroke="var(--accent-primary-edge)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect
          x="162"
          y="30"
          width="62"
          height="15"
          rx="7.5"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.1"
        />
        <text
          x="193"
          y="40.5"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="800"
          fill="var(--text-secondary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {isEnglish ? 'EDIT · EN' : 'KOREKTA'}
        </text>

        {/* Subtelne prowadnice wersu */}
        <path
          d="M 46 89 H 218"
          stroke="var(--border-subtle)"
          strokeOpacity="0.5"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Wiersz z zaznaczonym błędem w kapsułce */}
        <text
          x="48"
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
            x={isEnglish ? 80 : 79}
            y="59.5"
            width={isEnglish ? 44 : 56}
            height="27"
            rx="11"
            fill="var(--danger-edge)"
            fillOpacity="0.48"
          />
          <rect
            x={isEnglish ? 80 : 79}
            y="56"
            width={isEnglish ? 44 : 56}
            height="27"
            rx="11"
            fill="var(--danger)"
            fillOpacity="0.16"
            stroke="var(--danger)"
            strokeWidth="1.8"
          />
          <text
            x={isEnglish ? 102 : 107}
            y="75"
            textAnchor="middle"
            fontSize="17.5"
            fontWeight="800"
            fill="var(--danger-text)"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
          >
            {wrong}
          </text>
          {/* Odręczne przekreślenie łukiem */}
          <path
            d={isEnglish ? 'M 87 72 Q 102 66 117 69' : 'M 86 72 Q 107 65 128 69'}
            fill="none"
            stroke="var(--danger)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
        <text
          x={isEnglish ? 134 : 145}
          y="78"
          fontSize="18"
          fontWeight="800"
          fill="var(--text-primary)"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          {after}
        </text>

        {/* Płynna strzałka korekty z poświatą */}
        <path
          d="M 103 86 C 103 106, 113 113, 127 113"
          fill="none"
          stroke="var(--success)"
          strokeOpacity="0.22"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 103 86 C 103 106, 113 113, 127 113"
          fill="none"
          stroke="var(--success)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M 121 107.5 L 128.5 113 L 121 117.5"
          fill="none"
          stroke="var(--success)"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Pigułka poprawnej formy 3D */}
        <g transform="translate(133 98)">
          <rect x="0" y="4" width="78" height="28" rx="12" fill="var(--success-edge)" />
          <rect
            width="78"
            height="28"
            rx="12"
            fill="var(--bg-surface)"
            stroke="var(--success)"
            strokeWidth="2"
          />
          <rect x="1.5" y="1.5" width="75" height="25" rx="10.5" fill="var(--success)" fillOpacity="0.16" />
          <path
            d="M 12 4.5 H 66"
            stroke="var(--brand-logo-highlight)"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <text
            x="39"
            y="19"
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

      {/* Zaokrąglony rysik / pióro korektorskie 3D */}
      <g transform="translate(246 89) rotate(21)">
        <ellipse cx="3" cy="36" rx="8" ry="3.5" fill="var(--border-3d-edge)" fillOpacity="0.45" />
        {/* Korpus rysika */}
        <rect
          x="-6"
          y="-32"
          width="12"
          height="50"
          rx="6"
          fill={`url(#${stylusGrad})`}
          stroke="var(--accent-primary-edge)"
          strokeWidth="1.6"
        />
        {/* Pierścień i gumka na górze */}
        <rect
          x="-6"
          y="-36"
          width="12"
          height="11"
          rx="5"
          fill="var(--danger)"
          stroke="var(--danger-edge)"
          strokeWidth="1.5"
        />
        <rect x="-6.2" y="-26" width="12.4" height="4.5" rx="1.5" fill="var(--bg-elevated)" stroke="var(--border-3d-edge)" strokeWidth="1.2" />
        {/* Błyszcząca faza wzdłuż korpusu */}
        <line x1="-2.5" y1="-17" x2="-2.5" y2="12" stroke="var(--brand-logo-highlight)" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
        {/* Stożek końcówki */}
        <path
          d="M -5.5 16 Q 0 20 5.5 16 L 1.4 30 Q 0 32.5 -1.4 30 Z"
          fill="var(--bg-elevated)"
          stroke="var(--border-3d-edge)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="0" cy="30" r="1.8" fill="var(--accent-primary-edge)" />
      </g>
    </svg>
  );
}

function TimelineArtwork({ uid, className }: { uid: string; className?: string }) {
  const skyGrad = `${uid}-timeline-sky`;
  const glowId = `${uid}-timeline-glow`;
  const cardGrad = `${uid}-timeline-card`;
  const stops: Array<{
    x: number;
    axisY: number;
    year: string;
    roman: string;
    active?: boolean;
    top: boolean;
  }> = [
    { x: 46, axisY: 88, year: '1580', roman: 'I', top: true },
    { x: 108, axisY: 84, year: '1834', roman: 'II', active: true, top: false },
    { x: 172, axisY: 91, year: '1924', roman: 'III', top: true },
    { x: 234, axisY: 86, year: '1943', roman: 'IV', top: false },
  ];

  return (
    <svg
      viewBox="0 0 280 176"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full select-none ${className ?? ''}`}
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="62%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.38" cy="0.52" r="0.55">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
          <stop offset="60%" stopColor="var(--info)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={cardGrad} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
      </defs>

      <rect width="280" height="176" fill={`url(#${skyGrad})`} />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Delikatne iskry kontekstowe w tle */}
      <circle cx="24" cy="34" r="1.3" fill="var(--accent-primary)" fillOpacity="0.45" />
      <circle cx="256" cy="40" r="1.4" fill="var(--info)" fillOpacity="0.4" />
      <circle cx="144" cy="148" r="1.2" fill="var(--text-secondary)" fillOpacity="0.3" />

      {/* Płynna, lekko falująca wstęga osi czasu 3D */}
      <path
        d="M 18 99 C 82 74, 188 106, 260 83"
        fill="none"
        stroke="var(--border-3d-edge)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M 18 96 C 82 71, 188 103, 260 80"
        fill="none"
        stroke="var(--bg-elevated)"
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <path
        d="M 18 96 C 82 71, 188 103, 260 80"
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Aktywny odcinek postępu z poświatą */}
      <path
        d="M 20 95 C 54 83, 82 81, 108 84"
        fill="none"
        stroke="var(--accent-primary)"
        strokeOpacity="0.24"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M 20 95 C 54 83, 82 81, 108 84"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="4.8"
        strokeLinecap="round"
      />

      {/* Grot kierunku czasu */}
      <path
        d="M 253 75 L 263 80 L 254.5 87"
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {stops.map(({ x, axisY, year, roman, active, top }) => {
        const cardY = top ? 22 : 116;
        const stemStart = top ? 56 : axisY + 9;
        const stemEnd = top ? axisY - 9 : 116;
        const ctrlX = top ? x - 7 : x + 7;
        const ctrlY = (stemStart + stemEnd) / 2;

        return (
          <g key={year}>
            {/* Zakrzywiony łącznik między węzłem a kapsułą roku */}
            <path
              d={`M ${x} ${stemStart} Q ${ctrlX} ${ctrlY} ${x} ${stemEnd}`}
              fill="none"
              stroke={active ? 'var(--accent-primary)' : 'var(--border-subtle)'}
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Poświata i węzeł 3D na osi */}
            {active && (
              <circle cx={x} cy={axisY} r="15.5" fill="var(--accent-primary)" fillOpacity="0.2" />
            )}
            <circle cx={x} cy={axisY + 2.5} r="9.8" fill="var(--border-3d-edge)" />
            <circle
              cx={x}
              cy={axisY}
              r="9.4"
              fill={active ? 'var(--accent-primary)' : 'var(--bg-surface)'}
              stroke={active ? 'var(--accent-primary-edge)' : 'var(--accent-primary)'}
              strokeWidth="2.4"
            />
            <text
              x={x}
              y={axisY + 3.4}
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={active ? 'var(--on-accent)' : 'var(--text-primary)'}
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {roman}
            </text>

            {/* Zaokrąglona kapsuła roku 3D */}
            <rect
              x={x - 29}
              y={cardY + 4.5}
              width="58"
              height="34"
              rx="13"
              fill={active ? 'var(--accent-primary-edge)' : 'var(--border-3d-edge)'}
            />
            <rect
              x={x - 29}
              y={cardY}
              width="58"
              height="34"
              rx="13"
              fill={`url(#${cardGrad})`}
              stroke={active ? 'var(--accent-primary)' : 'var(--border-subtle)'}
              strokeWidth={active ? '2.2' : '1.7'}
            />
            <path
              d={`M ${x - 16} ${cardY + 3.8} H ${x + 16}`}
              stroke="var(--brand-logo-highlight)"
              strokeOpacity={active ? '0.6' : '0.28'}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <text
              x={x}
              y={cardY + 22}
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
  const skyGrad = `${uid}-pairs-sky`;
  const glowId = `${uid}-pairs-glow`;
  const tileGrad = `${uid}-pairs-tile`;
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
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bg-elevated)" />
          <stop offset="60%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-canvas)" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.5" cy="0.46" r="0.6">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.16" />
          <stop offset="55%" stopColor="var(--accent-primary)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={tileGrad} x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="var(--bg-surface)" />
          <stop offset="100%" stopColor="var(--bg-elevated)" />
        </linearGradient>
      </defs>

      <rect width="280" height="176" fill={`url(#${skyGrad})`} />
      <rect width="280" height="176" fill={`url(#${glowId})`} />

      {/* Miękkie cienie pod dwiema kolumnami kapsuł (bez ciężkiej ramki pudełka) */}
      <ellipse cx="66" cy="156" rx="46" ry="7.5" fill="var(--border-3d-edge)" fillOpacity="0.5" />
      <ellipse cx="214" cy="156" rx="46" ry="7.5" fill="var(--border-3d-edge)" fillOpacity="0.5" />

      {/* Organiczne łączniki Beziera z miękką poświatą między gniazdami */}
      {connections.map(({ from, to, solved }) => {
        const yFrom = 22 + from * 44 + 17;
        const yTo = 22 + to * 44 + 17;
        const pathD = `M 110 ${yFrom} C 138 ${yFrom}, 142 ${yTo}, 170 ${yTo}`;
        const strokeColor = solved ? 'var(--success)' : 'var(--accent-primary)';
        return (
          <g key={`${from}-${to}`}>
            <path
              d={pathD}
              fill="none"
              stroke={strokeColor}
              strokeOpacity="0.2"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d={pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={solved ? '2.6' : '2.3'}
              strokeDasharray={solved ? undefined : '5 4'}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Świetlna iskra na aktywnym łączniku */}
      <circle cx="140" cy="127" r="3.2" fill="var(--brand-logo-highlight)" />

      {/* Kapsułowe kafelki 3D lewej i prawej kolumny */}
      {leftItems.map((left, i) => {
        const y = 22 + i * 44;
        const solved = i < 2;
        const edgeColor = solved ? 'var(--success-edge)' : 'var(--accent-primary-edge)';
        const strokeColor = solved ? 'var(--success)' : 'var(--accent-primary)';
        const right = rightItems[i];
        const pinY = y + 17;

        return (
          <g key={left}>
            {/* Lewy kafelek 3D */}
            <rect x="20" y={y + 4.5} width="90" height="34" rx="14" fill={edgeColor} />
            <rect
              x="20"
              y={y}
              width="90"
              height="34"
              rx="14"
              fill={`url(#${tileGrad})`}
              stroke={strokeColor}
              strokeWidth="1.9"
            />
            <path
              d={`M 34 ${y + 3.8} H 94`}
              stroke="var(--brand-logo-highlight)"
              strokeOpacity="0.4"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="109" cy={pinY} r="4.8" fill="var(--bg-surface)" stroke={strokeColor} strokeWidth="2" />
            <circle cx="109" cy={pinY} r="2.1" fill={strokeColor} />
            <text
              x="63"
              y={y + 22}
              textAnchor="middle"
              fontSize="14"
              fontWeight="800"
              fill="var(--text-primary)"
              fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            >
              {left}
            </text>

            {/* Prawy kafelek 3D */}
            <rect x="170" y={y + 4.5} width="90" height="34" rx="14" fill={edgeColor} />
            <rect
              x="170"
              y={y}
              width="90"
              height="34"
              rx="14"
              fill={`url(#${tileGrad})`}
              stroke={strokeColor}
              strokeWidth="1.9"
            />
            <path
              d={`M 186 ${y + 3.8} H 246`}
              stroke="var(--brand-logo-highlight)"
              strokeOpacity="0.4"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="171" cy={pinY} r="4.8" fill="var(--bg-surface)" stroke={strokeColor} strokeWidth="2" />
            <circle cx="171" cy={pinY} r="2.1" fill={strokeColor} />
            <text
              x="217"
              y={y + 22}
              textAnchor="middle"
              fontSize="14"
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
