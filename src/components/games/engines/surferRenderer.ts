// src/components/games/engines/surferRenderer.ts
// Wysokowydajny renderer Canvas 2D (60 FPS, budżet <4 ms/klatkę) dla Lumi Math Surfer.
// - Limit DPR <= 2,
// - Cache statycznego tła przebudowywany przy zmianie rozmiaru, DPR lub przedmiotu,
// - Grafiki 3D z Blendera (`scripts/blender/surfer_assets.py`) w `public/surfer/`,
// - Stała pula 24 cząsteczek (zero alokacji w gorącej pętli),
// - Jedna kolorowa wersja dla obu motywów; tryb prefers-reduced-motion zatrzymuje scenerię.

import type { LumiColorSchemeId, LumiLoadout, SubjectId } from '../../../types/domain';
import {
  SURFER_VISIBLE_DEPTH_M,
  type SurferLane,
  type SurferSimulationState,
} from '../../../lib/surfer/engine';

const PALETTE = {
  laneDivider: 'rgba(255, 255, 255, 0.75)',
  laneHighlight: 'rgba(255, 225, 77, 0.32)',
  markerStripe: 'rgba(255, 255, 255, 0.28)',
  gateFrame: '#5B4BC4',
  gateFill: 'rgba(255, 255, 255, 0.95)',
  gateActiveFrame: '#C98A00',
  gateActiveFill: '#FFE14D',
  gateText: '#1E1B4B',
  gateActiveText: '#1E1B4B',
  obstacleFill: '#BE123C',
  obstacleStripe: '#FEF08A',
  success: '#047857',
  danger: '#BE123C',
  accent: '#FFC61A',
  shadow: 'rgba(15, 23, 42, 0.30)',
  geometryFace: '#2E2670',
};

type SurferPalette = typeof PALETTE;

const SCENES: Record<
  SubjectId,
  { sky: [string, string]; ground: [string, string]; road: [string, string]; rail: string }
> = {
  math: { sky: ['#3FA9F5', '#CDEEFF'], ground: ['#9BE56B', '#3FB95A'], road: ['#8B7BE8', '#5546B8'], rail: '#FFE14D' },
  polish: { sky: ['#8E6CFF', '#FFD6EC'], ground: ['#FFD27A', '#F0954A'], road: ['#4FB7B0', '#23807F'], rail: '#FFF3B0' },
  english: { sky: ['#2F7BE0', '#BFE3FF'], ground: ['#C9D3E8', '#8E9BBC'], road: ['#58637F', '#2F3852'], rail: '#FF5A6E' },
};

// Kolory deski i ciała Lumi (smuga + zastępczy kształt, zanim wczyta się grafika).
const LUMI_SCHEME_COLORS: Record<LumiColorSchemeId, { body: string; board: string }> = {
  gold_spark: { body: '#FFC61A', board: '#33B5FF' },
  blue_wave: { body: '#38BDF8', board: '#FFC61A' },
  emerald_pulse: { body: '#34D399', board: '#FF7AC6' },
  ice_crystal: { body: '#9BE2FF', board: '#A855F7' },
  crimson_comet: { body: '#FB6178', board: '#FFC61A' },
};

const spriteCache = new Map<string, HTMLImageElement>();

/** Zwraca grafikę, gdy jest już wczytana; w przeciwnym razie zleca pobranie. */
function sprite(name: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let image = spriteCache.get(name);
  if (!image) {
    image = new Image();
    image.src = `/surfer/${name}.webp`;
    spriteCache.set(name, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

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

const HORIZON = 0.42;
const BOTTOM = 0.96;
const TOP_HALF_W = 0.07;
const BOTTOM_HALF_W = 0.37;
const SCENERY_SPACING_M = 7;
const SCENERY_VARIANTS = 4;

function projectDepth(
  relZ: number,
  width: number,
  height: number,
  point: ProjectedPoint,
  minZ = -2
): void {
  const horizonY = height * HORIZON;
  const clamped = Math.max(minZ, Math.min(SURFER_VISIBLE_DEPTH_M, relZ));
  const u = 1 - clamped / SURFER_VISIBLE_DEPTH_M;
  const p = Math.pow(Math.max(0, u), 2.1);
  point.y = horizonY + (height * BOTTOM - horizonY) * p;
  point.halfWidth = width * (TOP_HALF_W + (BOTTOM_HALF_W - TOP_HALF_W) * p);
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
  private cachedKey = '';
  private readonly point: ProjectedPoint = { y: 0, halfWidth: 0, scale: 0 };
  private readonly playerPosition = { x: 0, y: 0 };

  private ensureBackdrop(
    width: number,
    height: number,
    dpr: number,
    subject: SubjectId
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const skyline = sprite(`${subject}-skyline`);
    const key = `${subject}:${skyline ? 1 : 0}`;
    if (
      this.bgCache && this.cachedWidth === width && this.cachedHeight === height &&
      this.cachedDpr === dpr && this.cachedKey === key
    ) return this.bgCache;

    const canvas = this.bgCache ?? document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const scene = SCENES[subject];
    const horizonY = height * HORIZON;
    const center = width / 2;
    const vertical = (from: number, to: number, [top, bottom]: [string, string]) => {
      const gradient = ctx.createLinearGradient(0, from, 0, to);
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      return gradient;
    };

    ctx.fillStyle = vertical(0, horizonY, scene.sky);
    ctx.fillRect(0, 0, width, horizonY);

    // Chmurki.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (const [cx, cy, r] of [[0.16, 0.42, 0.05], [0.68, 0.28, 0.065], [0.92, 0.55, 0.04]]) {
      ctx.beginPath();
      for (const [dx, dy, k] of [[-1.1, 0.25, 0.7], [0, 0, 1], [1.1, 0.3, 0.75]]) {
        ctx.moveTo(width * (cx + dx * r) + width * r * k, horizonY * cy + width * r * dy);
        ctx.arc(width * (cx + dx * r), horizonY * cy + width * r * dy, width * r * k, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Daleki plan: panorama lekko przygaszona mgiełką, żeby odsunęła się w głąb.
    if (skyline) {
      const skylineW = Math.max(width * 1.5, 520);
      const skylineH = skylineW / 4;
      ctx.globalAlpha = 0.62;
      ctx.drawImage(skyline, center - skylineW / 2, horizonY - skylineH * 0.93, skylineW, skylineH);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = vertical(horizonY, height, scene.ground);
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Tor: przedłużony pod dolną krawędź tą samą linią perspektywy.
    const topHalfW = width * TOP_HALF_W;
    const bottomHalfW = width * BOTTOM_HALF_W;
    const edge = bottomHalfW + (bottomHalfW - topHalfW) * (1 - BOTTOM) / (BOTTOM - HORIZON);
    const strip = (fromFrac: number, toFrac: number) => {
      ctx.beginPath();
      ctx.moveTo(center + topHalfW * fromFrac, horizonY);
      ctx.lineTo(center + topHalfW * toFrac, horizonY);
      ctx.lineTo(center + edge * toFrac, height);
      ctx.lineTo(center + edge * fromFrac, height);
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillStyle = scene.rail;
    strip(-1.1, 1.1);
    ctx.fillStyle = vertical(horizonY, height, scene.road);
    strip(-1, 1);
    ctx.fillStyle = PALETTE.laneDivider;
    strip(-0.345, -0.322);
    strip(0.322, 0.345);

    // Mgiełka na horyzoncie.
    const haze = ctx.createLinearGradient(0, horizonY - height * 0.04, 0, horizonY + height * 0.12);
    haze.addColorStop(0, 'rgba(255, 255, 255, 0)');
    haze.addColorStop(0.3, 'rgba(255, 255, 255, 0.55)');
    haze.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - height * 0.04, width, height * 0.16);

    this.bgCache = canvas;
    this.cachedWidth = width;
    this.cachedHeight = height;
    this.cachedDpr = dpr;
    this.cachedKey = key;
    return canvas;
  }

  /** Dekoracje po obu stronach toru, od najdalszych; prawa strona to lustrzane odbicie. */
  private drawScenery(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    travelled: number,
    subject: SubjectId
  ): void {
    const base = Math.floor(travelled / SCENERY_SPACING_M);
    const offset = travelled - base * SCENERY_SPACING_M;
    const count = Math.ceil(SURFER_VISIBLE_DEPTH_M / SCENERY_SPACING_M);
    const proj = this.point;

    for (let i = count; i >= 0; i -= 1) {
      for (let side = 1; side >= 0; side -= 1) {
        const relZ = i * SCENERY_SPACING_M - offset + side * (SCENERY_SPACING_M / 2);
        if (relZ > SURFER_VISIBLE_DEPTH_M) continue;
        const image = sprite(`${subject}-${(base + i + side * 2) % SCENERY_VARIANTS}`);
        if (!image) continue;
        projectDepth(relZ, width, height, proj, -SCENERY_SPACING_M);
        // Na szerokim ekranie wysokość dekoracji ogranicza wysokość sceny, nie jej szerokość.
        const imageH = proj.halfWidth * 1.9 * Math.min(1, (height * 1.05) / width);
        const imageW = (imageH * 2) / 3;

        ctx.save();
        ctx.globalAlpha = Math.min(1, (SURFER_VISIBLE_DEPTH_M - relZ) / 8);
        ctx.translate(width / 2, proj.y);
        if (side === 1) ctx.scale(-1, 1);
        ctx.translate(-proj.halfWidth * 1.15 - imageW * 0.42, 0);
        ctx.fillStyle = PALETTE.shadow;
        ctx.beginPath();
        ctx.ellipse(0, 0, imageW * 0.36, imageW * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(image, -imageW / 2, -imageH * 0.97, imageW, imageH);
        ctx.restore();
      }
    }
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
      subject: SubjectId;
      colorScheme: LumiColorSchemeId;
      loadout?: Partial<LumiLoadout>;
      reducedMotion: boolean;
      dpr: number;
    }
  ): void {
    const palette = PALETTE;
    const lumiScheme: LumiColorSchemeId =
      options.colorScheme in LUMI_SCHEME_COLORS ? options.colorScheme : 'gold_spark';

    ctx.save();
    if (!options.reducedMotion && fx.shakeTimer > 0) {
      const mag = (fx.shakeTimer / 0.22) * 5;
      const sx = Math.sin(state.tick * 1.9) * mag;
      const sy = Math.cos(state.tick * 2.3) * mag * 0.5;
      ctx.translate(sx, sy);
    }

    // 1. Cache statycznego tła
    const backdrop = this.ensureBackdrop(width, height, options.dpr, options.subject);
    if (backdrop) {
      ctx.drawImage(backdrop, 0, 0, width, height);
    } else {
      ctx.fillStyle = SCENES[options.subject].sky[0];
      ctx.fillRect(0, 0, width, height);
    }

    this.drawScenery(ctx, width, height, options.reducedMotion ? 0 : state.playerZ, options.subject);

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
        const startX = width / 2 + side * (width * 0.12 + (speedY / height) * width * 0.26 * laneFrac);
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
      lumiScheme,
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
    palette: SurferPalette
  ): void {
    const horizonY = height * HORIZON;
    const bottomY = height;
    const topHalfW = width * TOP_HALF_W;
    const bottomHalfW =
      width * (BOTTOM_HALF_W + (BOTTOM_HALF_W - TOP_HALF_W) * (1 - BOTTOM) / (BOTTOM - HORIZON));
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
    palette: SurferPalette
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
    palette: SurferPalette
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
    scheme: LumiColorSchemeId,
    palette: SurferPalette,
    fx: SurferFxState,
    loadout: Partial<LumiLoadout> | undefined,
    reducedMotion: boolean
  ): void {
    const colors = LUMI_SCHEME_COLORS[scheme];
    const proj = this.point;
    projectDepth(4, width, height, proj);
    const cx = laneCenterX(reducedMotion ? state.lane : state.visualLane, width, proj.halfWidth);
    const groundY = proj.y;
    const jumpPx = state.jumpHeight * 74;
    const bobPx = reducedMotion || state.jumpHeight > 0 ? 0 : Math.sin(state.tick * 0.22) * 2.5;
    const laneDelta = state.lane - state.visualLane;
    const tiltRad = reducedMotion ? 0 : Math.max(-0.2, Math.min(0.2, laneDelta * 0.3));
    const spriteH = Math.max(96, Math.min(140, height * 0.31));
    const spriteW = spriteH * 0.8;

    // Cień na torze (maleje przy skoku)
    const shadowScale = Math.max(0.45, 1 - state.jumpHeight * 0.55);
    ctx.fillStyle = palette.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 5, spriteW * 0.38 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, groundY - jumpPx + bobPx);
    ctx.rotate(tiltRad);

    if (!reducedMotion) {
      const trailLength = 22 + state.jumpHeight * 22 + (state.streak >= 3 ? 8 : 0);
      ctx.fillStyle = state.streak >= 3 ? palette.accent : colors.board;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(-spriteW * 0.34, 3);
      ctx.quadraticCurveTo(-12, trailLength * 0.7, 0, trailLength);
      ctx.quadraticCurveTo(12, trailLength * 0.7, spriteW * 0.34, 3);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Aura z wyposażenia i poświata serii.
    if (state.streak >= 3 || (loadout?.aura && loadout.aura !== 'none')) {
      ctx.strokeStyle = loadout?.aura === 'plasma_ring' ? '#37F0E0' : palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -spriteH * 0.38, spriteW * 0.52, spriteH * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const flash = fx.flashTimer > 0 ? fx.flashKind : 'none';
    const mood = flash === 'miss' ? 'miss' : flash === 'hit' || state.jumpHeight > 0.18 ? 'happy' : 'idle';
    const yaw = reducedMotion || Math.abs(laneDelta) < 0.15 ? 'c' : laneDelta < 0 ? 'l' : 'r';
    // Zlecamy od razu wszystkie ujęcia, żeby pierwsza zmiana toru nie czekała na sieć.
    for (const m of ['idle', 'happy', 'miss']) for (const y of ['l', 'c', 'r']) sprite(`lumi-${scheme}-${m}-${y}`);
    const body = sprite(`lumi-${scheme}-${mood}-${yaw}`) ?? sprite(`lumi-${scheme}-idle-c`);
    const top = -spriteH * 0.877;

    if (body) {
      ctx.drawImage(body, -spriteW / 2, top, spriteW, spriteH);
      const headgear = loadout?.headgear ?? 'none';
      const eyewear = loadout?.eyewear ?? 'none';
      // Płomyk chowa się pod czapką i koroną, tak jak w `LumiMascot`.
      const layers = [
        headgear === 'street_cap' || headgear === 'master_crown' ? 'none' : `crest-${scheme}`,
        eyewear,
        headgear,
      ];
      for (const layer of layers) {
        const image = layer === 'none' ? null : sprite(`acc-${layer}-${yaw}`);
        if (image) ctx.drawImage(image, -spriteW / 2, top, spriteW, spriteH);
      }
    } else {
      ctx.fillStyle = colors.body;
      ctx.beginPath();
      ctx.arc(0, -spriteH * 0.35, spriteW * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
