// src/components/games/engines/surferRenderer.ts
// Wysokowydajny renderer Canvas 2D (60 FPS, budżet <4 ms/klatkę) dla Lumi Math Surfer.
// - Limit DPR <= 2,
// - Cache statycznego tła (offscreen canvas przebudowywany wyłącznie przy zmianie rozmiaru/motywu),
// - Stała pula 24 cząsteczek (zero alokacji w gorącej pętli),
// - Pełne wsparcie Nocturne Dark / Solar Light oraz trybu prefers-reduced-motion.

import type { LumiColorSchemeId, ThemeMode } from '../../../types/domain';
import {
  SURFER_VISIBLE_DEPTH_M,
  type SurferLane,
  type SurferSimulationState,
} from '../../../lib/surfer/engine';

export interface SurferThemePalette {
  skyTop: string;
  skyBottom: string;
  horizonGlow: string;
  gridLine: string;
  trackBg: string;
  trackEdge: string;
  laneDivider: string;
  laneHighlight: string;
  markerStripe: string;
  gateFrame: string;
  gateFill: string;
  gateActiveFrame: string;
  gateActiveFill: string;
  gateText: string;
  gateActiveText: string;
  obstacleFill: string;
  obstacleStripe: string;
  obstacleGlow: string;
  success: string;
  danger: string;
  accent: string;
  shadow: string;
}

const NOCTURNE_PALETTE: SurferThemePalette = {
  skyTop: '#060A13',
  skyBottom: '#111C33',
  horizonGlow: 'rgba(242, 202, 36, 0.20)',
  gridLine: 'rgba(56, 189, 248, 0.12)',
  trackBg: '#0D1526',
  trackEdge: '#38BDF8',
  laneDivider: 'rgba(148, 163, 184, 0.32)',
  laneHighlight: 'rgba(242, 202, 36, 0.16)',
  markerStripe: 'rgba(248, 250, 252, 0.14)',
  gateFrame: '#33486B',
  gateFill: 'rgba(25, 36, 61, 0.88)',
  gateActiveFrame: '#F2CA24',
  gateActiveFill: 'rgba(242, 202, 36, 0.24)',
  gateText: '#CBD5E1',
  gateActiveText: '#FEF08A',
  obstacleFill: '#BE123C',
  obstacleStripe: '#FDE047',
  obstacleGlow: 'rgba(244, 63, 94, 0.35)',
  success: '#10B981',
  danger: '#F43F5E',
  accent: '#F2CA24',
  shadow: 'rgba(5, 8, 17, 0.55)',
};

const SOLAR_PALETTE: SurferThemePalette = {
  skyTop: '#EAE4D3',
  skyBottom: '#FAF8F2',
  horizonGlow: 'rgba(236, 196, 42, 0.26)',
  gridLine: 'rgba(115, 88, 0, 0.10)',
  trackBg: '#EFECE2',
  trackEdge: '#9E7C00',
  laneDivider: 'rgba(71, 85, 105, 0.28)',
  laneHighlight: 'rgba(236, 196, 42, 0.22)',
  markerStripe: 'rgba(15, 23, 42, 0.10)',
  gateFrame: '#B8B09C',
  gateFill: 'rgba(255, 255, 255, 0.92)',
  gateActiveFrame: '#9E7C00',
  gateActiveFill: 'rgba(236, 196, 42, 0.30)',
  gateText: '#334155',
  gateActiveText: '#0F172A',
  obstacleFill: '#BE123C',
  obstacleStripe: '#FEF08A',
  obstacleGlow: 'rgba(190, 18, 60, 0.24)',
  success: '#047857',
  danger: '#BE123C',
  accent: '#ECC42A',
  shadow: 'rgba(15, 23, 42, 0.20)',
};

const LUMI_SCHEME_COLORS: Record<
  LumiColorSchemeId,
  { body: string; core: string; edge: string; board: string }
> = {
  gold_spark: { body: '#F2CA24', core: '#FEF9C3', edge: '#9E7C00', board: '#38BDF8' },
  blue_wave: { body: '#38BDF8', core: '#E0F2FE', edge: '#0369A1', board: '#F2CA24' },
  emerald_pulse: { body: '#34D399', core: '#D1FAE5', edge: '#065F46', board: '#F2CA24' },
  ice_crystal: { body: '#7DD3FC', core: '#F0F9FF', edge: '#075985', board: '#A855F7' },
  crimson_comet: { body: '#FB7185', core: '#FFE4E6', edge: '#9F1239', board: '#F2CA24' },
};

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const PARTICLE_POOL_SIZE = 24;

export interface SurferFxState {
  flashKind: 'none' | 'hit' | 'miss' | 'jump';
  flashTimer: number;
  shakeTimer: number;
  particles: Particle[];
}

export function createSurferFxState(): SurferFxState {
  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
    particles.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: '#F2CA24',
    });
  }
  return {
    flashKind: 'none',
    flashTimer: 0,
    shakeTimer: 0,
    particles,
  };
}

export function triggerSurferBurst(
  fx: SurferFxState,
  kind: 'hit' | 'miss' | 'jump',
  originX: number,
  originY: number,
  color: string,
  reducedMotion: boolean
): void {
  fx.flashKind = kind;
  fx.flashTimer = kind === 'miss' ? 0.34 : 0.24;
  fx.shakeTimer = reducedMotion ? 0 : kind === 'miss' ? 0.22 : 0;
  if (reducedMotion) return;

  const count = kind === 'hit' ? 12 : 8;
  let spawned = 0;
  for (let i = 0; i < fx.particles.length && spawned < count; i += 1) {
    const p = fx.particles[i];
    if (p.active) continue;
    const angle = (Math.PI * 2 * spawned) / count + (spawned % 2) * 0.2;
    const speed = 65 + (spawned % 4) * 35;
    p.active = true;
    p.x = originX;
    p.y = originY;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 45;
    p.life = 0.42;
    p.maxLife = 0.42;
    p.size = 3 + (spawned % 3);
    p.color = color;
    spawned += 1;
  }
}

export function updateSurferFx(fx: SurferFxState, dt: number): void {
  if (fx.flashTimer > 0) {
    fx.flashTimer = Math.max(0, fx.flashTimer - dt);
    if (fx.flashTimer === 0) fx.flashKind = 'none';
  }
  if (fx.shakeTimer > 0) {
    fx.shakeTimer = Math.max(0, fx.shakeTimer - dt);
  }
  for (let i = 0; i < fx.particles.length; i += 1) {
    const p = fx.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
}

interface ProjectedPoint {
  y: number;
  halfWidth: number;
  scale: number;
}

function projectDepth(
  relZ: number,
  width: number,
  height: number
): ProjectedPoint {
  const horizonY = height * 0.23;
  const bottomY = height * 0.96;
  const clamped = Math.max(-2, Math.min(SURFER_VISIBLE_DEPTH_M, relZ));
  const u = 1 - clamped / SURFER_VISIBLE_DEPTH_M;
  const p = Math.pow(Math.max(0, u), 2.1);
  const y = horizonY + (bottomY - horizonY) * p;
  const topHalfW = width * 0.13;
  const bottomHalfW = width * 0.48;
  const halfWidth = topHalfW + (bottomHalfW - topHalfW) * p;
  const scale = 0.28 + 0.72 * p;
  return { y, halfWidth, scale };
}

function laneCenterX(lane: number, width: number, halfWidth: number): number {
  const laneWidth = (halfWidth * 2) / 3;
  return width / 2 + (lane - 1) * laneWidth;
}

export class SurferCanvasRenderer {
  private bgCache: HTMLCanvasElement | null = null;
  private cachedKey = '';

  private ensureBackdrop(
    width: number,
    height: number,
    theme: ThemeMode,
    palette: SurferThemePalette
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${width}x${height}:${theme}`;
    if (this.bgCache && this.cachedKey === key) return this.bgCache;

    const canvas = this.bgCache ?? document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const horizonY = height * 0.23;
    const bottomY = height * 0.96;

    // Niebo
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Poświata na horyzoncie
    const glowGrad = ctx.createRadialGradient(
      width / 2,
      horizonY,
      4,
      width / 2,
      horizonY,
      width * 0.45
    );
    glowGrad.addColorStop(0, palette.horizonGlow);
    glowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, width, horizonY * 2.2);

    // Geometria horyzontu (minimalistyczne pasmo brył JASNE)
    ctx.fillStyle = palette.gridLine;
    const peaks = [
      [0, horizonY, width * 0.14, horizonY - 22, width * 0.28, horizonY],
      [width * 0.22, horizonY, width * 0.38, horizonY - 14, width * 0.54, horizonY],
      [width * 0.62, horizonY, width * 0.78, horizonY - 24, width * 0.94, horizonY],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of peaks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }

    // Trapez toru (3 pasy)
    const topHalfW = width * 0.13;
    const bottomHalfW = width * 0.48;
    ctx.fillStyle = palette.trackBg;
    ctx.beginPath();
    ctx.moveTo(width / 2 - topHalfW, horizonY);
    ctx.lineTo(width / 2 + topHalfW, horizonY);
    ctx.lineTo(width / 2 + bottomHalfW, bottomY + height * 0.06);
    ctx.lineTo(width / 2 - bottomHalfW, bottomY + height * 0.06);
    ctx.closePath();
    ctx.fill();

    // Krawędzie zewnętrzne toru
    ctx.strokeStyle = palette.trackEdge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - topHalfW, horizonY);
    ctx.lineTo(width / 2 - bottomHalfW, bottomY + height * 0.06);
    ctx.moveTo(width / 2 + topHalfW, horizonY);
    ctx.lineTo(width / 2 + bottomHalfW, bottomY + height * 0.06);
    ctx.stroke();

    // Linie podziału 3 torów
    ctx.strokeStyle = palette.laneDivider;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    for (const split of [-1 / 3, 1 / 3]) {
      ctx.beginPath();
      ctx.moveTo(width / 2 + topHalfW * split, horizonY);
      ctx.lineTo(width / 2 + bottomHalfW * split, bottomY + height * 0.06);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Linia horyzontu
    ctx.strokeStyle = palette.trackEdge;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();
    ctx.globalAlpha = 1;

    this.bgCache = canvas;
    this.cachedKey = key;
    return canvas;
  }

  public getPlayerScreenPosition(
    lane: number,
    width: number,
    height: number
  ): { x: number; y: number } {
    const p = projectDepth(4, width, height);
    return {
      x: laneCenterX(lane, width, p.halfWidth),
      y: p.y,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: SurferSimulationState,
    fx: SurferFxState,
    options: {
      theme: ThemeMode;
      colorScheme: LumiColorSchemeId;
      reducedMotion: boolean;
    }
  ): void {
    const palette =
      options.theme === 'light' ? SOLAR_PALETTE : NOCTURNE_PALETTE;
    const lumiColors =
      LUMI_SCHEME_COLORS[options.colorScheme] ?? LUMI_SCHEME_COLORS.gold_spark;

    ctx.save();
    if (!options.reducedMotion && fx.shakeTimer > 0) {
      const mag = (fx.shakeTimer / 0.22) * 5;
      const sx = Math.sin(state.tick * 1.9) * mag;
      const sy = Math.cos(state.tick * 2.3) * mag * 0.5;
      ctx.translate(sx, sy);
    }

    // 1. Cache statycznego tła
    const backdrop = this.ensureBackdrop(width, height, options.theme, palette);
    if (backdrop) {
      ctx.drawImage(backdrop, 0, 0, width, height);
    } else {
      ctx.fillStyle = palette.skyTop;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Podświetlenie aktywnego toru Lumi (czytelny kontrast bez koloru: szeroki pas + strzałka)
    this.drawActiveLaneHighlight(ctx, width, height, state.lane, palette);

    // 3. Pasy dystansu na torze (nieruchome w trybie reduced-motion)
    const stripeOffset = options.reducedMotion ? 0 : state.playerZ % 6;
    for (let d = 6 - stripeOffset; d < SURFER_VISIBLE_DEPTH_M; d += 6) {
      const proj = projectDepth(d, width, height);
      ctx.strokeStyle = palette.markerStripe;
      ctx.lineWidth = Math.max(1, 2 * proj.scale);
      ctx.beginPath();
      ctx.moveTo(width / 2 - proj.halfWidth * 0.96, proj.y);
      ctx.lineTo(width / 2 + proj.halfWidth * 0.96, proj.y);
      ctx.stroke();
    }

    // 4. Rysowanie przeszkód i bramek od najdalszych do najbliższych (painter's algorithm)
    const drawItems: Array<
      | { kind: 'gate'; relZ: number; gateIndex: number }
      | { kind: 'obs'; relZ: number; obsIndex: number }
    > = [];

    for (let i = 0; i < state.gates.length; i += 1) {
      const relZ = state.gates[i].z - state.playerZ;
      if (relZ >= -1.5 && relZ <= SURFER_VISIBLE_DEPTH_M) {
        drawItems.push({ kind: 'gate', relZ, gateIndex: i });
      }
    }
    for (let i = 0; i < state.obstacles.length; i += 1) {
      const relZ = state.obstacles[i].z - state.playerZ;
      if (relZ >= -1 && relZ <= SURFER_VISIBLE_DEPTH_M) {
        drawItems.push({ kind: 'obs', relZ, obsIndex: i });
      }
    }
    drawItems.sort((a, b) => b.relZ - a.relZ);

    for (const item of drawItems) {
      if (item.kind === 'obs') {
        const obs = state.obstacles[item.obsIndex];
        this.drawObstacle(ctx, width, height, item.relZ, obs.lanes, palette);
      } else {
        const gate = state.gates[item.gateIndex];
        this.drawGate(
          ctx,
          width,
          height,
          item.relZ,
          state.lane,
          gate.resolved,
          gate.outcome,
          gate.correctLane,
          palette
        );
      }
    }

    // 5. Lumi na deskolotce
    this.drawLumiSurfer(
      ctx,
      width,
      height,
      state,
      lumiColors,
      palette,
      options.reducedMotion
    );

    // 6. Cząsteczki z puli (bez alokacji)
    for (let i = 0; i < fx.particles.length; i += 1) {
      const p = fx.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Delikatny błysk obramowania przy trafieniu / pomyłce
    if (fx.flashTimer > 0 && fx.flashKind !== 'none') {
      const alpha = (fx.flashTimer / 0.34) * 0.22;
      ctx.fillStyle =
        fx.flashKind === 'miss'
          ? palette.danger
          : fx.flashKind === 'hit'
            ? palette.success
            : palette.accent;
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawActiveLaneHighlight(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    lane: SurferLane,
    palette: SurferThemePalette
  ): void {
    const horizonY = height * 0.23;
    const bottomY = height * 0.96 + height * 0.06;
    const topHalfW = width * 0.13;
    const bottomHalfW = width * 0.48;
    const leftEdgeFrac = -1 + (lane * 2) / 3;
    const rightEdgeFrac = -1 + ((lane + 1) * 2) / 3;

    ctx.fillStyle = palette.laneHighlight;
    ctx.beginPath();
    ctx.moveTo(width / 2 + topHalfW * leftEdgeFrac, horizonY);
    ctx.lineTo(width / 2 + topHalfW * rightEdgeFrac, horizonY);
    ctx.lineTo(width / 2 + bottomHalfW * rightEdgeFrac, bottomY);
    ctx.lineTo(width / 2 + bottomHalfW * leftEdgeFrac, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    relZ: number,
    lanes: SurferLane[],
    palette: SurferThemePalette
  ): void {
    const proj = projectDepth(relZ, width, height);
    const laneW = (proj.halfWidth * 2) / 3;
    const barH = Math.max(8, 22 * proj.scale);
    const barW = laneW * 0.78;

    for (const lane of lanes) {
      const cx = laneCenterX(lane, width, proj.halfWidth);
      const x = cx - barW / 2;
      const y = proj.y - barH;

      // Cień
      ctx.fillStyle = palette.shadow;
      ctx.fillRect(x - 2, proj.y - 2, barW + 4, Math.max(3, 5 * proj.scale));

      // Korpus przeszkody
      ctx.fillStyle = palette.obstacleFill;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, Math.max(3, 6 * proj.scale));
      ctx.fill();

      // Paski ostrzegawcze (kształt + kontrast, nie sam kolor)
      ctx.strokeStyle = palette.obstacleStripe;
      ctx.lineWidth = Math.max(1.5, 2.5 * proj.scale);
      ctx.beginPath();
      ctx.moveTo(x + barW * 0.22, y + barH * 0.72);
      ctx.lineTo(cx, y + barH * 0.24);
      ctx.lineTo(x + barW * 0.78, y + barH * 0.72);
      ctx.stroke();
    }
  }

  private drawGate(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    relZ: number,
    playerLane: SurferLane,
    resolved: boolean,
    outcome: 'hit' | 'miss' | undefined,
    correctLane: SurferLane,
    palette: SurferThemePalette
  ): void {
    const proj = projectDepth(relZ, width, height);
    const laneW = (proj.halfWidth * 2) / 3;
    const gateH = Math.max(20, 62 * proj.scale);
    const gateW = laneW * 0.86;
    const fontSize = Math.max(10, Math.round(16 * proj.scale));

    for (let lane = 0; lane < 3; lane += 1) {
      const cx = laneCenterX(lane, width, proj.halfWidth);
      const x = cx - gateW / 2;
      const y = proj.y - gateH;
      const isSelected = lane === playerLane;

      let fill = isSelected ? palette.gateActiveFill : palette.gateFill;
      let stroke = isSelected ? palette.gateActiveFrame : palette.gateFrame;
      let textColor = isSelected ? palette.gateActiveText : palette.gateText;

      if (resolved) {
        if (lane === correctLane) {
          fill = palette.success;
          stroke = palette.success;
          textColor = '#FFFFFF';
        } else if (outcome === 'miss' && isSelected) {
          fill = palette.danger;
          stroke = palette.danger;
          textColor = '#FFFFFF';
        }
      }

      // Portal bramki
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = isSelected ? Math.max(2, 3 * proj.scale) : Math.max(1.2, 2 * proj.scale);
      ctx.beginPath();
      ctx.roundRect(x, y, gateW, gateH, Math.max(4, 10 * proj.scale));
      ctx.fill();
      ctx.stroke();

      // Numer toru (1 / 2 / 3) — zsynchronizowany z kartami DOM z KaTeX
      ctx.fillStyle = textColor;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = resolved
        ? lane === correctLane
          ? '✓'
          : outcome === 'miss' && isSelected
            ? '✕'
            : String(lane + 1)
        : String(lane + 1);
      ctx.fillText(label, cx, y + gateH * 0.48);
    }
  }

  private drawLumiSurfer(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: SurferSimulationState,
    lumiColors: { body: string; core: string; edge: string; board: string },
    palette: SurferThemePalette,
    reducedMotion: boolean
  ): void {
    const proj = projectDepth(4, width, height);
    const cx = laneCenterX(state.visualLane, width, proj.halfWidth);
    const groundY = proj.y;
    const jumpPx = state.jumpHeight * 72;
    const bobPx = reducedMotion
      ? 0
      : state.jumpHeight > 0
        ? 0
        : Math.sin(state.tick * 0.22) * 2.5;
    const lumiY = groundY - jumpPx + bobPx;
    const tiltRad = reducedMotion
      ? 0
      : Math.max(-0.22, Math.min(0.22, (state.lane - state.visualLane) * 0.35));

    // Cień na torze (maleje przy skoku)
    const shadowScale = Math.max(0.45, 1 - state.jumpHeight * 0.55);
    ctx.fillStyle = palette.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 4, 24 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, lumiY);
    ctx.rotate(tiltRad);

    // Deskolotka Lumi
    ctx.fillStyle = lumiColors.board;
    ctx.strokeStyle = lumiColors.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Smuga świetlna pod deską
    ctx.fillStyle = lumiColors.core;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Korpus żarówki Lumi
    ctx.fillStyle = lumiColors.body;
    ctx.strokeStyle = lumiColors.edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -19, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wewnętrzne światło
    ctx.fillStyle = lumiColors.core;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(-4, -24, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Czubek iskry nad głową
    ctx.fillStyle = lumiColors.body;
    ctx.beginPath();
    ctx.moveTo(-4, -35);
    ctx.lineTo(0, -44);
    ctx.lineTo(4, -35);
    ctx.closePath();
    ctx.fill();

    // Oczy (patrzą w stronę aktywnego skrętu)
    const eyeShift = Math.max(-2.5, Math.min(2.5, (state.lane - state.visualLane) * 5));
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-5.5 + eyeShift, -20, 2.4, 0, Math.PI * 2);
    ctx.arc(5.5 + eyeShift, -20, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Błysk w oczach
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6.2 + eyeShift, -21, 0.9, 0, Math.PI * 2);
    ctx.arc(4.8 + eyeShift, -21, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Uśmiech
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(eyeShift * 0.5, -16.5, 3.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }
}
