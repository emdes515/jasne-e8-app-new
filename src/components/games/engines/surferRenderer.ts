// src/components/games/engines/surferRenderer.ts
// Wysokowydajny renderer Canvas 2D (60 FPS, budżet <4 ms/klatkę) dla Lumi Math Surfer.
// - Limit DPR <= 2,
// - Cache statycznego tła przebudowywany przy zmianie rozmiaru, DPR lub motywu,
// - Stała pula 24 cząsteczek (zero alokacji w gorącej pętli),
// - Pełne wsparcie Nocturne Dark / Solar Light oraz trybu prefers-reduced-motion.

import type { LumiColorSchemeId, LumiLoadout, ThemeMode } from '../../../types/domain';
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
  geometryFace: string;
  geometryEdge: string;
  trackNear: string;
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
  geometryFace: '#1C2C47',
  geometryEdge: '#456385',
  trackNear: '#172339',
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
  geometryFace: '#E3D9BD',
  geometryEdge: '#99835C',
  trackNear: '#DED7C7',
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

const LANE_LABELS = ['1', '2', '3'];
const GATE_FONTS = Array.from({ length: 10 }, (_, index) =>
  `800 ${index + 10}px "Plus Jakarta Sans", system-ui, sans-serif`
);

function projectDepth(
  relZ: number,
  width: number,
  height: number,
  point: ProjectedPoint
): void {
  const horizonY = height * 0.23;
  const bottomY = height * 0.96;
  const clamped = Math.max(-2, Math.min(SURFER_VISIBLE_DEPTH_M, relZ));
  const u = 1 - clamped / SURFER_VISIBLE_DEPTH_M;
  const p = Math.pow(Math.max(0, u), 2.1);
  const topHalfW = width * 0.13;
  const bottomHalfW = width * 0.48;
  point.y = horizonY + (bottomY - horizonY) * p;
  point.halfWidth = topHalfW + (bottomHalfW - topHalfW) * p;
  point.scale = 0.28 + 0.72 * p;
}

function laneCenterX(lane: number, width: number, halfWidth: number): number {
  const laneWidth = (halfWidth * 2) / 3;
  return width / 2 + (lane - 1) * laneWidth;
}

export class SurferCanvasRenderer {
  private bgCache: HTMLCanvasElement | null = null;
  private cachedWidth = 0;
  private cachedHeight = 0;
  private cachedDpr = 0;
  private cachedTheme: ThemeMode | null = null;
  private readonly point: ProjectedPoint = { y: 0, halfWidth: 0, scale: 0 };
  private readonly playerPosition = { x: 0, y: 0 };

  private ensureBackdrop(
    width: number,
    height: number,
    dpr: number,
    theme: ThemeMode,
    palette: SurferThemePalette
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (
      this.bgCache && this.cachedWidth === width && this.cachedHeight === height &&
      this.cachedDpr === dpr && this.cachedTheme === theme
    ) return this.bgCache;

    const canvas = this.bgCache ?? document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const horizonY = height * 0.23;
    const bottomY = height * 0.96;
    const center = width / 2;

    // Niebo
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtelne gwiazdki / pyłki światła w niebie (cache'owane w backdropie)
    ctx.fillStyle = theme === 'light' ? 'rgba(158, 124, 0, 0.16)' : 'rgba(224, 242, 254, 0.35)';
    for (let s = 0; s < 18; s += 1) {
      const sx = ((s * 73 + 19) % 97) / 97 * width;
      const sy = ((s * 41 + 7) % 83) / 83 * (horizonY * 0.9);
      const sr = (s % 3 === 0 ? 1.8 : 1.1);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // Zbieżne linie podłoża i poprzeczne poziomy zagęszczają się przy horyzoncie.
    ctx.strokeStyle = palette.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let column = -8; column <= 8; column += 1) {
      ctx.moveTo(center + column * width * 0.027, horizonY);
      ctx.lineTo(center + column * width * 0.18, height);
    }
    for (let row = 1; row <= 13; row += 1) {
      const y = horizonY + (height - horizonY) * (row / 13) ** 2.4;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    this.drawHorizonGeometry(ctx, width, height, horizonY, palette);

    // Tor i wąskie szyny prowadzące wzrok w głąb sceny.
    const topHalfW = width * 0.13;
    const bottomHalfW = width * 0.48;
    const bottomEdge = bottomHalfW + (bottomHalfW - topHalfW) * (height - bottomY) / (bottomY - horizonY);
    const trackGradient = ctx.createLinearGradient(0, horizonY, 0, height);
    trackGradient.addColorStop(0, palette.trackBg);
    trackGradient.addColorStop(1, palette.trackNear);
    ctx.fillStyle = trackGradient;
    ctx.beginPath();
    ctx.moveTo(center - topHalfW, horizonY);
    ctx.lineTo(center + topHalfW, horizonY);
    ctx.lineTo(center + bottomEdge, height);
    ctx.lineTo(center - bottomEdge, height);
    ctx.closePath();
    ctx.fill();

    const rail = ctx.createLinearGradient(0, horizonY, 0, height);
    rail.addColorStop(0, palette.accent);
    rail.addColorStop(0.35, palette.trackEdge);
    rail.addColorStop(1, palette.geometryEdge);
    ctx.strokeStyle = rail;
    for (const inset of [1, 0.96]) {
      ctx.lineWidth = inset === 1 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(center - topHalfW * inset, horizonY);
      ctx.lineTo(center - bottomEdge * inset, height);
      ctx.moveTo(center + topHalfW * inset, horizonY);
      ctx.lineTo(center + bottomEdge * inset, height);
      ctx.stroke();
    }

    // Linie podziału 3 torów
    ctx.strokeStyle = palette.laneDivider;
    ctx.lineWidth = 1.5;
    for (const split of [-1 / 3, 1 / 3]) {
      ctx.beginPath();
      ctx.moveTo(center + topHalfW * split, horizonY);
      ctx.lineTo(center + bottomEdge * split, height);
      ctx.stroke();
    }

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
    this.cachedWidth = width;
    this.cachedHeight = height;
    this.cachedDpr = dpr;
    this.cachedTheme = theme;
    return canvas;
  }

  private drawHorizonGeometry(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    horizonY: number,
    palette: SurferThemePalette
  ): void {
    const unit = Math.min(width * 0.054, height * 0.064);
    ctx.save();
    ctx.translate(0, horizonY);
    ctx.lineWidth = 1.25;
    ctx.fillStyle = palette.geometryFace;
    ctx.strokeStyle = palette.geometryEdge;

    // Stożek i elipsa podstawy.
    const coneX = width * 0.15;
    ctx.beginPath();
    ctx.moveTo(coneX - unit, 0);
    ctx.lineTo(coneX, -2.7 * unit);
    ctx.lineTo(coneX + unit, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(coneX, 0, unit, unit * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Graniastosłup i jego widoczne krawędzie.
    const prismX = width * 0.78;
    ctx.beginPath();
    ctx.moveTo(prismX, 0);
    ctx.lineTo(prismX, -unit * 1.65);
    ctx.lineTo(prismX + unit * 0.8, -unit * 2.45);
    ctx.lineTo(prismX + unit * 2.05, -unit * 2.45);
    ctx.lineTo(prismX + unit * 2.05, -unit * 0.8);
    ctx.lineTo(prismX + unit * 1.25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(prismX, -unit * 1.65);
    ctx.lineTo(prismX + unit * 1.25, -unit * 1.65);
    ctx.lineTo(prismX + unit * 2.05, -unit * 2.45);
    ctx.moveTo(prismX + unit * 1.25, -unit * 1.65);
    ctx.lineTo(prismX + unit * 1.25, 0);
    ctx.stroke();

    // Osie układu współrzędnych.
    const axisX = width * 0.31;
    ctx.beginPath();
    ctx.moveTo(axisX, -unit * 2.2);
    ctx.lineTo(axisX, -unit * 0.22);
    ctx.moveTo(axisX - unit * 0.7, -unit * 0.75);
    ctx.lineTo(axisX + unit, -unit * 0.75);
    ctx.moveTo(axisX - unit * 0.35, -unit * 1.2);
    ctx.lineTo(axisX + unit * 0.6, -unit * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  public getPlayerScreenPosition(
    lane: number,
    width: number,
    height: number
  ): { x: number; y: number } {
    projectDepth(4, width, height, this.point);
    this.playerPosition.x = laneCenterX(lane, width, this.point.halfWidth);
    this.playerPosition.y = this.point.y;
    return this.playerPosition;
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
      loadout?: Partial<LumiLoadout>;
      reducedMotion: boolean;
      dpr: number;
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
    const backdrop = this.ensureBackdrop(width, height, options.dpr, options.theme, palette);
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
      const proj = this.point;
      projectDepth(d, width, height, proj);
      ctx.strokeStyle = palette.markerStripe;
      ctx.lineWidth = Math.max(1, 2 * proj.scale);
      ctx.beginPath();
      ctx.moveTo(width / 2 - proj.halfWidth * 0.96, proj.y);
      ctx.lineTo(width / 2 + proj.halfWidth * 0.96, proj.y);
      ctx.stroke();
    }

    // 3b. Linie pędu przy serii >= 3 (wyłączane w reduced-motion)
    if (!options.reducedMotion && state.streak >= 3) {
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = Math.min(0.42, 0.16 + state.streak * 0.03);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i += 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const laneFrac = 0.78 + (i % 3) * 0.1;
        const speedY = ((state.tick * 11 + i * 47) % (height * 0.78)) + height * 0.22;
        const startX = width / 2 + side * (width * 0.2 + (speedY / height) * width * 0.26 * laneFrac);
        ctx.beginPath();
        ctx.moveTo(startX, speedY);
        ctx.lineTo(startX + side * 6, speedY + 18);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // 4. Rysowanie przeszkód i bramek od najdalszych do najbliższych (painter's algorithm)
    // Kurs przechowuje obie tablice w kolejności rosnącego Z.
    let gateIndex = state.gates.length - 1;
    let obstacleIndex = state.obstacles.length - 1;
    while (gateIndex >= 0 || obstacleIndex >= 0) {
      const gate = state.gates[gateIndex];
      const obstacle = state.obstacles[obstacleIndex];
      if (obstacle && (!gate || obstacle.z > gate.z)) {
        obstacleIndex -= 1;
        const depth = obstacle.z - state.playerZ;
        if (depth >= -1 && depth <= SURFER_VISIBLE_DEPTH_M) {
          this.drawObstacle(ctx, width, height, depth, obstacle.lanes, palette);
        }
      } else {
        gateIndex -= 1;
        const depth = gate.z - state.playerZ;
        if (depth >= -1.5 && depth <= SURFER_VISIBLE_DEPTH_M) {
          this.drawGate(ctx, width, height, depth, state.lane, gate.resolved, gate.outcome, gate.correctLane, palette);
        }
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
      fx,
      options.loadout,
      options.reducedMotion
    );

    // 6. Cząsteczki z puli (bez alokacji)
    for (let i = 0; i < fx.particles.length; i += 1) {
      const p = fx.particles[i];
      if (options.reducedMotion || !p.active) continue;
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
    const proj = this.point;
    projectDepth(relZ, width, height, proj);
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
    const proj = this.point;
    projectDepth(relZ, width, height, proj);
    const laneW = (proj.halfWidth * 2) / 3;
    const gateH = Math.max(20, 72 * proj.scale);
    const gateW = laneW * 0.83;
    const fontSize = Math.max(10, Math.round(16 * proj.scale));
    const thickness = Math.max(2, 6 * proj.scale);
    const bevel = Math.max(1.5, 6 * proj.scale);
    const lintel = Math.max(13, 23 * proj.scale);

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

      // Nowoczesny zaokrąglony portal łukowy z prześwitem na tor
      const r = Math.max(4, 10 * proj.scale);
      ctx.fillStyle = palette.geometryFace;
      ctx.beginPath();
      ctx.roundRect(x + bevel, y - bevel, gateW, lintel, r);
      ctx.fill();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.roundRect(x, y + lintel * 0.5, thickness, gateH - lintel * 0.5, thickness * 0.5);
      ctx.roundRect(x + gateW - thickness, y + lintel * 0.5, thickness, gateH - lintel * 0.5, thickness * 0.5);
      ctx.fill();

      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = isSelected ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, gateW, lintel, r);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.shadow;
      ctx.fillRect(x - thickness * 0.6, proj.y - thickness * 0.5, thickness * 2.2, thickness);
      ctx.fillRect(x + gateW - thickness * 1.6, proj.y - thickness * 0.5, thickness * 2.2, thickness);
      if (isSelected) {
        ctx.fillStyle = stroke;
        ctx.globalAlpha = 0.26;
        ctx.fillRect(x + thickness, proj.y - thickness * 0.4, gateW - 2 * thickness, thickness * 0.8);
        ctx.globalAlpha = 1;
        ctx.fillRect(x + thickness, proj.y, gateW - 2 * thickness, Math.max(1, proj.scale * 2));
      }

      ctx.fillStyle = textColor;
      ctx.font = GATE_FONTS[fontSize - 10];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(LANE_LABELS[lane], cx, y + lintel * 0.53, gateW - 2);
    }
  }

  private drawLumiSurfer(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: SurferSimulationState,
    lumiColors: { body: string; core: string; edge: string; board: string },
    palette: SurferThemePalette,
    fx: SurferFxState,
    loadout: Partial<LumiLoadout> | undefined,
    reducedMotion: boolean
  ): void {
    const proj = this.point;
    projectDepth(4, width, height, proj);
    const cx = laneCenterX(reducedMotion ? state.lane : state.visualLane, width, proj.halfWidth);
    const groundY = proj.y;
    const jumpPx = state.jumpHeight * 74;
    const bobPx = reducedMotion
      ? 0
      : state.jumpHeight > 0
        ? 0
        : Math.sin(state.tick * 0.22) * 2.5;
    const lumiY = groundY - jumpPx + bobPx;
    const tiltRad = reducedMotion
      ? 0
      : Math.max(-0.24, Math.min(0.24, (state.lane - state.visualLane) * 0.36));

    // Cień na torze (maleje przy skoku)
    const shadowScale = Math.max(0.45, 1 - state.jumpHeight * 0.55);
    ctx.fillStyle = palette.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 4, 26 * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, lumiY);
    ctx.rotate(tiltRad);
    ctx.scale(1.12, 1.12);

    // Aura żarówki Lumi (silniejsza przy serii >= 3)
    const auraRadius = state.streak >= 3 ? 34 : 26;
    ctx.fillStyle = lumiColors.body;
    ctx.globalAlpha = state.streak >= 3 ? 0.2 : 0.11;
    ctx.beginPath();
    ctx.arc(0, -26, auraRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (!reducedMotion) {
      const trailLength = 22 + state.jumpHeight * 22 + (state.streak >= 3 ? 8 : 0);
      ctx.fillStyle = state.streak >= 3 ? palette.accent : lumiColors.board;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(-21, 4);
      ctx.quadraticCurveTo(-15, trailLength * 0.65, -5, trailLength);
      ctx.quadraticCurveTo(13, trailLength * 0.58, 21, 4);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.moveTo(-9, 5);
      ctx.quadraticCurveTo(-4, trailLength * 0.64, -3, trailLength * 0.79);
      ctx.quadraticCurveTo(7, trailLength * 0.44, 11, 5);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Deskolotka Lumi
    ctx.fillStyle = lumiColors.board;
    ctx.strokeStyle = lumiColors.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jasna krawędź pokładu.
    ctx.fillStyle = lumiColors.core;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Szklana bańka przechodzi w szyjkę nad gwintem.
    ctx.fillStyle = lumiColors.body;
    ctx.strokeStyle = lumiColors.edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, -7);
    ctx.bezierCurveTo(-7, -15, -17, -16, -17, -28);
    ctx.bezierCurveTo(-17, -37, -10, -44, 0, -44);
    ctx.bezierCurveTo(10, -44, 17, -37, 17, -28);
    ctx.bezierCurveTo(17, -16, 7, -15, 7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wewnętrzne światło
    ctx.fillStyle = lumiColors.core;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(-6, -34, 3.2, 5.2, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Gwint i żarnik.
    ctx.fillStyle = lumiColors.edge;
    ctx.beginPath();
    ctx.roundRect(-8, -9, 16, 9, 2);
    ctx.fill();
    ctx.strokeStyle = lumiColors.core;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(5, -7);
    ctx.moveTo(-5, -2);
    ctx.lineTo(5, -4);
    ctx.moveTo(-3, -10);
    ctx.lineTo(-5, -16);
    ctx.lineTo(-2, -14);
    ctx.lineTo(2, -16);
    ctx.lineTo(5, -14);
    ctx.lineTo(3, -10);
    ctx.stroke();

    // Policzki Lumi
    const eyeShift = Math.max(-2.5, Math.min(2.5, (state.lane - state.visualLane) * 5));
    ctx.fillStyle = '#FB7185';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(-10 + eyeShift * 0.7, -23.5, 2.8, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(10 + eyeShift * 0.7, -23.5, 2.8, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Mimika oczu i buzi reagująca na trafienie / pomyłkę / skok
    const isHappyFlash = fx.flashTimer > 0 && fx.flashKind === 'hit';
    const isMissFlash = fx.flashTimer > 0 && fx.flashKind === 'miss';
    const isJumping = state.jumpHeight > 0.18;

    if (isHappyFlash) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-5.5 + eyeShift, -26, 2.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5.5 + eyeShift, -26, 2.6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-5.5 + eyeShift, -27, isJumping ? 2.6 : 2.4, 0, Math.PI * 2);
      ctx.moveTo(7.9 + eyeShift, -27);
      ctx.arc(5.5 + eyeShift, -27, isJumping ? 2.6 : 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-6.2 + eyeShift, -28, 0.95, 0, Math.PI * 2);
      ctx.moveTo(5.7 + eyeShift, -28);
      ctx.arc(4.8 + eyeShift, -28, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Okulary z wyposażenia Lumi
    if (loadout?.eyewear && loadout.eyewear !== 'none') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-10.5 + eyeShift, -30, 8.5, 5.5, 1.6);
      ctx.roundRect(2 + eyeShift, -30, 8.5, 5.5, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2 + eyeShift, -27.5);
      ctx.lineTo(2 + eyeShift, -27.5);
      ctx.stroke();
    }

    // Usta
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    if (isMissFlash) {
      ctx.beginPath();
      ctx.arc(eyeShift * 0.5, -22.5, 2.1, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(eyeShift * 0.5, -23.5, isJumping || isHappyFlash ? 4.2 : 3.6, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    }

    // Nakrycie głowy z wyposażenia Lumi (korona / czapka / opaska)
    if (loadout?.headgear && loadout.headgear !== 'none') {
      if (loadout.headgear.includes('crown') || loadout.headgear.includes('korona')) {
        ctx.fillStyle = '#F2CA24';
        ctx.strokeStyle = '#9E7C00';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, -42);
        ctx.lineTo(-9, -51);
        ctx.lineTo(-3, -46);
        ctx.lineTo(0, -53);
        ctx.lineTo(3, -46);
        ctx.lineTo(9, -51);
        ctx.lineTo(8, -42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -41, 11, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-12, -42, 24, 3);
      }
    }

    // Iskierka towarzysząca przy deskolotce (aura)
    if (loadout?.aura && loadout.aura !== 'none') {
      const orbBob = reducedMotion ? 0 : Math.sin(state.tick * 0.3) * 3;
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(24, -18 + orbBob, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(23, -19 + orbBob, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
