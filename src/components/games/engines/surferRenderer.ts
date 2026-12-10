// src/components/games/engines/surferRenderer.ts
// Wysokowydajny renderer Canvas 2D (60 FPS, budżet <4 ms/klatkę) dla Lumi Math Surfer.
// - Limit DPR <= 2,
// - Cache statycznego tła przebudowywany przy zmianie rozmiaru, DPR lub przedmiotu,
// - „Kulisty świat”: obiekty za grzbietem globu wyłaniają się zza łuku horyzontu (przycięcie, nie zanikanie),
// - Grafiki 3D z Blendera (`scripts/blender/surfer_assets.py`) w `public/surfer/`, z zastępczym rysunkiem w kodzie,
// - Światła z buforowanych sprite'ów poświaty + kompozycja 'lighter' (bez shadowBlur w pętli),
// - Stała pula 24 cząsteczek (zero alokacji w gorącej pętli),
// - Tryb prefers-reduced-motion: bez cyklu biegu, linii pędu i pulsowania.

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
  groundBand: 'rgba(24, 16, 72, 0.08)',
  gateFrame: '#5B4BC4',
  gateFill: 'rgba(255, 255, 255, 0.95)',
  gateActiveFrame: '#C98A00',
  gateActiveFill: '#FFE14D',
  gateText: '#1E1B4B',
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
  { sky: [string, string]; ground: [string, string]; road: [string, string]; rail: string; lamp: string }
> = {
  math: { sky: ['#3FA9F5', '#CDEEFF'], ground: ['#9BE56B', '#3FB95A'], road: ['#8B7BE8', '#5546B8'], rail: '#FFE14D', lamp: '255,225,77' },
  polish: { sky: ['#8E6CFF', '#FFD6EC'], ground: ['#FFD27A', '#F0954A'], road: ['#4FB7B0', '#23807F'], rail: '#FFF3B0', lamp: '255,243,176' },
  english: { sky: ['#2F7BE0', '#BFE3FF'], ground: ['#C9D3E8', '#8E9BBC'], road: ['#58637F', '#2F3852'], rail: '#FF5A6E', lamp: '255,90,110' },
};

// Kolor ciała Lumi (zastępczy kształt) i jego poświaty (r,g,b).
const LUMI_SCHEME_COLORS: Record<LumiColorSchemeId, { body: string; glow: string }> = {
  gold_spark: { body: '#FFC61A', glow: '255,198,26' },
  blue_wave: { body: '#38BDF8', glow: '56,189,248' },
  emerald_pulse: { body: '#34D399', glow: '52,211,153' },
  ice_crystal: { body: '#9BE2FF', glow: '155,226,255' },
  crimson_comet: { body: '#FB6178', glow: '251,97,120' },
};

type GateVisual = 'idle' | 'active' | 'hit' | 'miss';
const GATE_VISUALS: GateVisual[] = ['idle', 'active', 'hit', 'miss'];
const GATE_LIGHT: Record<GateVisual, string> = {
  idle: '255,255,255',
  active: '255,225,77',
  hit: '52,211,153',
  miss: '251,113,133',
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

const glowCache = new Map<string, HTMLCanvasElement>();

/** Miękka radialna poświata 64×64 w danym kolorze, liczona raz i trzymana w cache. */
function glowSprite(rgb: string): HTMLCanvasElement | null {
  const cached = glowCache.get(rgb);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${rgb},1)`);
  gradient.addColorStop(0.35, `rgba(${rgb},0.45)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(rgb, canvas);
  return canvas;
}

/** Rysuje poświatę addytywnie ('lighter'); przywraca domyślną kompozycję i alfę. */
function drawGlow(
  ctx: CanvasRenderingContext2D,
  rgb: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number
): void {
  const image = glowSprite(rgb);
  if (!image || alpha <= 0.01) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(image, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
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
  /** 0 na grzbiecie globu, 1 przy kamerze (> 1 za kamerą). */
  p: number;
}

const LANE_LABELS = ['1', '2', '3'];
const gateFonts: string[] = [];
function gateFont(size: number): string {
  return (gateFonts[size] ??= `800 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`);
}

const HORIZON = 0.46;
const BOTTOM = 0.96;
const TOP_HALF_W = 0.11;
const BOTTOM_HALF_W = 0.37;
/** Odległość grzbietu globu: dalej obiekty chowają się za łukiem horyzontu. */
const CREST_Z = 36;
/** Jak głęboko (w połówkach szerokości toru) obiekt na końcu widoczności tonie za grzbietem. */
const CREST_SINK = 1.15;
const PLAYER_Z = 4;
const SCENERY_SPACING_M = 7;
const SCENERY_VARIANTS = 4;
const LAMP_SPACING_M = 9;
const BAND_M = 3;
/** Długość pełnego cyklu biegu (dwa kroki) w metrach: kadencja rośnie z prędkością. */
const STRIDE_M = 4.5;
const RUN_FRAMES = 16;
function projectDepth(
  relZ: number,
  width: number,
  height: number,
  point: ProjectedPoint,
  minZ = -2
): void {
  const horizonY = height * HORIZON;
  const z = Math.max(minZ, Math.min(SURFER_VISIBLE_DEPTH_M, relZ));
  if (z <= CREST_Z) {
    const p = Math.pow(1 - z / CREST_Z, 1.9);
    point.p = p;
    point.y = horizonY + (height * BOTTOM - horizonY) * p;
    point.halfWidth = width * (TOP_HALF_W + (BOTTOM_HALF_W - TOP_HALF_W) * p);
    point.scale = 0.3 + 0.7 * p;
    return;
  }
  // Za grzbietem: podstawa obiektu opada pod łuk (spadek ~ t², jak na kuli) i jest przycinana.
  const t = (z - CREST_Z) / (SURFER_VISIBLE_DEPTH_M - CREST_Z);
  point.p = 0;
  point.halfWidth = width * TOP_HALF_W * (1 - 0.3 * t);
  point.y = horizonY + point.halfWidth * CREST_SINK * t * t;
  point.scale = 0.3 * (1 - 0.3 * t);
}

/** Połowa szerokości toru na wysokości ekranu `y` (krawędzie toru są prostymi). */
function roadHalfWidthAt(y: number, width: number, height: number): number {
  const horizonY = height * HORIZON;
  return width * (TOP_HALF_W + (BOTTOM_HALF_W - TOP_HALF_W) * (y - horizonY) / (height * BOTTOM - horizonY));
}

function globeRadius(width: number, height: number): number {
  return Math.max(width * 0.58, height * 0.6);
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
  private preloadedScheme = '';
  private crestClip = false;
  private globeR = 1;
  /** 0..1 — gęstość mgły zwolnionego czasu, narasta i opada płynnie. */
  private fog = 0;
  private sideHaze: { width: number; left: CanvasGradient; right: CanvasGradient } | null = null;
  private readonly point: ProjectedPoint = { y: 0, halfWidth: 0, scale: 0, p: 0 };
  private readonly farPoint: ProjectedPoint = { y: 0, halfWidth: 0, scale: 0, p: 0 };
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
    const sx = canvas.width / width;
    const sy = canvas.height / height;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const scene = SCENES[subject];
    const horizonY = height * HORIZON;
    const center = width / 2;
    const radius = globeRadius(width, height);
    const globeCy = horizonY + radius;
    const bend = (dx: number) => (dx * dx) / (2 * radius);
    const vertical = (from: number, to: number, [top, bottom]: [string, string]) => {
      const gradient = ctx.createLinearGradient(0, from, 0, to);
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      return gradient;
    };

    ctx.fillStyle = vertical(0, horizonY + bend(center), scene.sky);
    ctx.fillRect(0, 0, width, height);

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

    // Daleki plan: panorama w pionowych paskach opuszczonych wzdłuż łuku globu, potem mgiełka.
    if (skyline) {
      const skylineW = Math.max(width * 1.5, 520);
      const skylineH = skylineW / 4;
      const left = center - skylineW / 2;
      const slices = 24;
      const sliceW = skylineW / slices;
      const srcW = skyline.naturalWidth / slices;
      for (let i = 0; i < slices; i += 1) {
        const x = left + i * sliceW;
        ctx.drawImage(
          skyline,
          i * srcW, 0, srcW, skyline.naturalHeight,
          x, horizonY - skylineH * 0.93 + bend(x + sliceW / 2 - center), sliceW + 0.6, skylineH
        );
      }
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = scene.sky[1];
      ctx.fillRect(0, horizonY - skylineH, width, skylineH + bend(center) + 2);
      ctx.globalAlpha = 1;
    }

    // Glob: wypukły grunt z łukiem horyzontu.
    ctx.fillStyle = vertical(horizonY, height, scene.ground);
    ctx.beginPath();
    ctx.arc(center, globeCy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Tor: przedłużony pod dolną krawędź tą samą linią perspektywy.
    const topHalfW = width * TOP_HALF_W;
    const edge = roadHalfWidthAt(height, width, height);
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

    // Atmosfera przy krawędzi globu + jasny obrys grzbietu.
    const atmosphere = ctx.createRadialGradient(center, globeCy, radius * 0.82, center, globeCy, radius);
    atmosphere.addColorStop(0, 'rgba(255, 255, 255, 0)');
    atmosphere.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
    ctx.fillStyle = atmosphere;
    ctx.beginPath();
    ctx.arc(center, globeCy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center, globeCy, radius, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = height * 0.03;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    this.bgCache = canvas;
    this.cachedWidth = width;
    this.cachedHeight = height;
    this.cachedDpr = dpr;
    this.cachedKey = key;
    return canvas;
  }

  /** Włącza/wyłącza przycięcie do nieba nad łukiem globu (dla obiektów za grzbietem). */
  private setCrestClip(ctx: CanvasRenderingContext2D, on: boolean, width: number, height: number): void {
    if (on === this.crestClip) return;
    this.crestClip = on;
    if (!on) {
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    // Osobna podścieżka koła (bez łącznika od prostokąta), żeby evenodd wycięło sam glob.
    ctx.moveTo(width / 2 + this.globeR, height * HORIZON + this.globeR);
    ctx.arc(width / 2, height * HORIZON + this.globeR, this.globeR, 0, Math.PI * 2);
    ctx.clip('evenodd');
  }

  /** Opadanie gruntu na boki (łuk globu), zanikające ku kamerze. */
  private bendAt(dx: number, p: number): number {
    return ((dx * dx) / (2 * this.globeR)) * Math.max(0, 1 - p);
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
        // Obiekty tuż przy kamerze rozpływają się we mgle.
        const visibility = Math.min(1, (relZ - 2) / 14);
        if (relZ > SURFER_VISIBLE_DEPTH_M || visibility <= 0) continue;
        const image = sprite(`${subject}-${(base + i + side * 2) % SCENERY_VARIANTS}`);
        if (!image) continue;
        this.setCrestClip(ctx, relZ > CREST_Z, width, height);
        projectDepth(relZ, width, height, proj, -SCENERY_SPACING_M);
        // Na szerokim ekranie wysokość dekoracji ogranicza wysokość sceny, nie jej szerokość.
        const imageH = proj.halfWidth * 1.9 * Math.min(1, (height * 1.05) / width);
        const imageW = (imageH * 2) / 3;
        const dx = proj.halfWidth * 1.15 + imageW * 0.42;

        ctx.save();
        ctx.globalAlpha = visibility;
        ctx.translate(width / 2, proj.y + this.bendAt(dx, proj.p));
        if (side === 1) ctx.scale(-1, 1);
        ctx.translate(-dx, 0);
        // Dekoracje stoją prostopadle do kuli, więc na horyzoncie odchylają się na zewnątrz.
        ctx.rotate(-Math.asin(Math.min(0.85, dx / this.globeR)) * Math.max(0, 1 - proj.p));
        ctx.fillStyle = PALETTE.shadow;
        ctx.beginPath();
        ctx.ellipse(0, 0, imageW * 0.36, imageW * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(image, -imageW / 2, -imageH * 0.97, imageW, imageH);
        ctx.restore();
      }
    }
    this.setCrestClip(ctx, false, width, height);
  }

  /** Latarnie wzdłuż krawędzi toru: przesuwające się słupki z pulsującą poświatą. */
  private drawLamps(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    travelled: number,
    rgb: string,
    pulse: number
  ): void {
    const offset = travelled % LAMP_SPACING_M;
    const proj = this.point;
    for (let i = Math.ceil(SURFER_VISIBLE_DEPTH_M / LAMP_SPACING_M); i >= 0; i -= 1) {
      const relZ = i * LAMP_SPACING_M - offset + 2;
      if (relZ > SURFER_VISIBLE_DEPTH_M || relZ < -2) continue;
      this.setCrestClip(ctx, relZ > CREST_Z, width, height);
      projectDepth(relZ, width, height, proj);
      const postH = proj.halfWidth * 0.55;
      const lampR = Math.max(1.5, proj.halfWidth * 0.035);
      ctx.strokeStyle = PALETTE.geometryFace;
      ctx.lineWidth = Math.max(1, proj.halfWidth * 0.018);
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        const x = width / 2 + side * proj.halfWidth * 1.16;
        ctx.moveTo(x, proj.y);
        ctx.lineTo(x, proj.y - postH);
      }
      ctx.stroke();
      const flicker = 0.55 + 0.25 * Math.sin(pulse * Math.PI * 2 + (i + Math.floor(travelled / LAMP_SPACING_M)) * 1.7);
      for (let side = -1; side <= 1; side += 2) {
        const x = width / 2 + side * proj.halfWidth * 1.16;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x, proj.y - postH, lampR, 0, Math.PI * 2);
        ctx.fill();
        drawGlow(ctx, rgb, x, proj.y - postH, lampR * 7, lampR * 7, flicker);
        drawGlow(ctx, rgb, x, proj.y, lampR * 6, lampR * 1.6, flicker * 0.5);
      }
    }
    this.setCrestClip(ctx, false, width, height);
  }

  /** Naprzemienne pasy gruntu i toru (wygięte jak łuk globu) — główne źródło wrażenia prędkości. */
  private drawGroundBands(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    travelled: number
  ): void {
    const near = this.point;
    const far = this.farPoint;
    const cx = width / 2;
    const edgeBend = cx * cx / (2 * this.globeR);
    const left = 0;
    const right = width;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, height * HORIZON + this.globeR, this.globeR, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    for (let d = -(travelled % (BAND_M * 2)); d < CREST_Z; d += BAND_M * 2) {
      const z0 = Math.max(d, -2);
      const z1 = Math.min(d + BAND_M, CREST_Z);
      if (z1 <= z0) continue;
      projectDepth(z0, width, height, near);
      projectDepth(z1, width, height, far);
      const b0 = edgeBend * Math.max(0, 1 - near.p);
      const b1 = edgeBend * Math.max(0, 1 - far.p);
      ctx.moveTo(left, far.y + b1);
      ctx.quadraticCurveTo(cx, far.y - b1, right, far.y + b1);
      ctx.lineTo(right, near.y + b0);
      ctx.quadraticCurveTo(cx, near.y - b0, left, near.y + b0);
      ctx.closePath();
    }
    ctx.fillStyle = PALETTE.groundBand;
    ctx.fill();
    ctx.restore();
  }

  /** Stała mgiełka przy bokach oraz gęstsza, dryfująca mgła podczas licznika. */
  private drawFog(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    drift: number
  ): void {
    const edge = width * 0.24;
    if (this.sideHaze?.width !== width) {
      const make = (from: number, to: number) => {
        const gradient = ctx.createLinearGradient(from, 0, to, 0);
        gradient.addColorStop(0, 'rgba(234, 244, 255, 0.7)');
        gradient.addColorStop(1, 'rgba(234, 244, 255, 0)');
        return gradient;
      };
      this.sideHaze = { width, left: make(0, edge), right: make(width, width - edge) };
    }
    const top = height * HORIZON;
    ctx.fillStyle = this.sideHaze.left;
    ctx.fillRect(0, top, edge, height - top);
    ctx.fillStyle = this.sideHaze.right;
    ctx.fillRect(width - edge, top, edge, height - top);

    if (this.fog < 0.01) return;
    ctx.globalAlpha = this.fog * 0.3;
    ctx.fillStyle = '#EAF4FF';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i += 1) {
      const x = width * (((i * 0.31 + drift * 0.0006 * (i % 2 ? 1 : -1)) % 1 + 1) % 1);
      const y = height * (0.52 + i * 0.12);
      drawGlow(ctx, '255,255,255', x, y, width * 0.45, height * 0.09, this.fog * 0.32);
    }
  }

  private preload(scheme: LumiColorSchemeId): void {
    if (this.preloadedScheme === scheme) return;
    this.preloadedScheme = scheme;
    // Zlecamy od razu wszystkie ujęcia, żeby pierwsza zmiana toru nie czekała na sieć.
    for (const y of ['l', 'c', 'r']) {
      for (const m of ['idle', 'happy', 'miss']) sprite(`lumi-${scheme}-${m}-${y}`);
      for (let f = 0; f < RUN_FRAMES; f += 1) sprite(`legs-${f}-${y}`);
      sprite(`legs-jump-${y}`);
    }
    for (const visual of GATE_VISUALS) sprite(`gate-${visual}`);
  }

  public getPlayerScreenPosition(
    lane: number,
    width: number,
    height: number
  ): { x: number; y: number } {
    projectDepth(PLAYER_Z, width, height, this.point);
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
    const reduced = options.reducedMotion;
    const lumiScheme: LumiColorSchemeId =
      options.colorScheme in LUMI_SCHEME_COLORS ? options.colorScheme : 'gold_spark';
    this.preload(lumiScheme);
    this.globeR = globeRadius(width, height);
    this.crestClip = false;
    const scene = SCENES[options.subject];
    const travelled = reduced ? 0 : state.playerZ;
    // Faza cyklu biegu (0..1) liczona z przebytej drogi — kadencja nadąża za prędkością.
    const runPhase = reduced ? 0 : (state.playerZ / STRIDE_M) % 1;
    const pulse = reduced ? 0 : (state.tick / 90) % 1;
    const pulseWave = reduced ? 0 : 0.5 + 0.5 * Math.sin(pulse * Math.PI * 2);

    // 1. Cache statycznego tła
    const backdrop = this.ensureBackdrop(width, height, options.dpr, options.subject);
    if (backdrop) {
      ctx.drawImage(backdrop, 0, 0, width, height);
    } else {
      ctx.fillStyle = scene.sky[0];
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Płynące pasy gruntu, podświetlenie toru Lumi i pasy dystansu
    this.drawGroundBands(ctx, width, height, travelled);
    this.drawActiveLaneHighlight(ctx, width, height, state.lane, palette);
    const proj = this.point;
    ctx.strokeStyle = palette.markerStripe;
    ctx.beginPath();
    for (let d = 6 - (travelled % 6); d < CREST_Z; d += 6) {
      projectDepth(d, width, height, proj);
      ctx.moveTo(width / 2 - proj.halfWidth * 0.96, proj.y);
      ctx.lineTo(width / 2 + proj.halfWidth * 0.96, proj.y);
    }
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Dekoracje i latarnie (zza grzbietu globu wyłaniają się przycięte łukiem)
    this.drawScenery(ctx, width, height, travelled, options.subject);
    this.drawLamps(ctx, width, height, travelled, scene.lamp, pulse);

    const fogGoal = state.holdTicks > 0 ? 1 : 0;
    this.fog = reduced ? fogGoal : this.fog + (fogGoal - this.fog) * 0.08;
    this.drawFog(ctx, width, height, reduced ? 0 : state.tick);

    // 4. Przeszkody i bramki od najdalszych do najbliższych (painter's algorithm)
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
          this.setCrestClip(ctx, depth > CREST_Z, width, height);
          this.drawObstacle(ctx, width, height, depth, obstacle.lanes, palette);
        }
      } else {
        gateIndex -= 1;
        const depth = gate.z - state.playerZ;
        if (depth >= -1.5 && depth <= SURFER_VISIBLE_DEPTH_M) {
          this.setCrestClip(ctx, depth > CREST_Z, width, height);
          this.drawGate(
            ctx, width, height, depth, state.lane, gate.resolved, gate.outcome, gate.correctLane, palette, pulseWave
          );
        }
      }
    }
    this.setCrestClip(ctx, false, width, height);

    // 4b. Linie pędu: liczba i jasność rosną z prędkością i serią
    if (!reduced) this.drawSpeedLines(ctx, width, height, state);

    // 5. Biegnąca Lumi
    this.drawLumi(
      ctx, width, height, state, lumiScheme, palette, fx, options.loadout, reduced, runPhase, pulseWave
    );

    // 6. Cząsteczki z puli (bez alokacji)
    for (let i = 0; i < fx.particles.length; i += 1) {
      const p = fx.particles[i];
      if (reduced || !p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Delikatny błysk przy trafieniu / pomyłce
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
  }

  private drawSpeedLines(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: SurferSimulationState
  ): void {
    const { baseSpeed, maxSpeed } = state.config;
    const speedNorm = Math.max(0, Math.min(1, (state.speed - baseSpeed) / Math.max(0.1, maxSpeed - baseSpeed)));
    const intensity = Math.min(1, 0.15 + speedNorm * 0.7 + (state.streak >= 3 ? 0.2 : 0));
    const count = 4 + Math.round(intensity * 14);
    const vx = width / 2;
    const vy = height * HORIZON;
    const reach = Math.hypot(width, height) * 0.8;
    const flow = state.playerZ * 0.06;

    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      // Promienie od punktu zbiegu na boki (omijamy pas pod Lumi).
      const a = -0.35 + ((i * 0.618034) % 1) * 1.55;
      const angle = i % 2 === 0 ? a : Math.PI - a;
      const r = (flow + i * 0.37) % 1;
      const r0 = reach * (0.3 + 0.7 * r);
      const len = reach * (0.04 + 0.1 * intensity) * (0.5 + r);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      ctx.moveTo(vx + cos * r0, vy + sin * r0);
      ctx.lineTo(vx + cos * (r0 + len), vy + sin * (r0 + len));
    }
    ctx.strokeStyle = state.streak >= 3 ? PALETTE.accent : '#FFFFFF';
    ctx.globalAlpha = 0.12 + 0.35 * intensity;
    ctx.lineWidth = 1.2 + intensity * 1.3;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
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
    const bottomHalfW = roadHalfWidthAt(bottomY, width, height);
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
    palette: SurferPalette,
    pulseWave: number
  ): void {
    const proj = this.point;
    projectDepth(relZ, width, height, proj);
    const laneW = (proj.halfWidth * 2) / 3;
    // Brama zajmuje 87,5% szerokości grafiki i ~0,95 szerokości toru.
    const size = (laneW * 0.95) / 0.875;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let lane = 0; lane < 3; lane += 1) {
      const cx = laneCenterX(lane, width, proj.halfWidth);
      const isSelected = lane === playerLane;
      const visual: GateVisual =
        resolved && lane === correctLane
          ? 'hit'
          : resolved && outcome === 'miss' && isSelected
            ? 'miss'
            : isSelected
              ? 'active'
              : 'idle';

      const light =
        visual === 'idle' ? 0.12 + 0.08 * pulseWave : visual === 'active' ? 0.38 + 0.22 * pulseWave : 0.75;
      const top = proj.y - size * 0.94;
      const panelY = top + size * 0.24;
      drawGlow(ctx, GATE_LIGHT[visual], cx, proj.y, size * 0.62, size * 0.16, light * 0.9);
      drawGlow(ctx, GATE_LIGHT[visual], cx, panelY, size * 0.72, size * 0.4, light);

      const image = sprite(`gate-${visual}`);
      if (!image) {
        this.drawFallbackGate(ctx, proj, cx, lane, visual, palette);
        continue;
      }
      ctx.drawImage(image, cx - size / 2, top, size, size);
      ctx.fillStyle = visual === 'hit' || visual === 'miss' ? '#FFFFFF' : palette.gateText;
      ctx.font = gateFont(Math.max(7, Math.round(size * 0.19)));
      ctx.fillText(LANE_LABELS[lane], cx, panelY + size * 0.01, size * 0.55);
    }
  }

  /** Portal rysowany w kodzie, gdy grafika bramki jeszcze się nie wczytała. */
  private drawFallbackGate(
    ctx: CanvasRenderingContext2D,
    proj: ProjectedPoint,
    cx: number,
    lane: number,
    visual: GateVisual,
    palette: SurferPalette
  ): void {
    const laneW = (proj.halfWidth * 2) / 3;
    const gateH = Math.max(20, 72 * proj.scale);
    const gateW = laneW * 0.83;
    const thickness = Math.max(2, 6 * proj.scale);
    const lintel = Math.max(13, 23 * proj.scale);
    const r = Math.max(4, 10 * proj.scale);
    const x = cx - gateW / 2;
    const y = proj.y - gateH;
    const fill =
      visual === 'hit' ? palette.success : visual === 'miss' ? palette.danger
        : visual === 'active' ? palette.gateActiveFill : palette.gateFill;
    const stroke =
      visual === 'hit' ? palette.success : visual === 'miss' ? palette.danger
        : visual === 'active' ? palette.gateActiveFrame : palette.gateFrame;

    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.roundRect(x, y + lintel * 0.5, thickness, gateH - lintel * 0.5, thickness * 0.5);
    ctx.roundRect(x + gateW - thickness, y + lintel * 0.5, thickness, gateH - lintel * 0.5, thickness * 0.5);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = visual === 'active' ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, gateW, lintel, r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = visual === 'hit' || visual === 'miss' ? '#FFFFFF' : palette.gateText;
    ctx.font = gateFont(Math.max(10, Math.round(16 * proj.scale)));
    ctx.fillText(LANE_LABELS[lane], cx, y + lintel * 0.53, gateW - 2);
  }

  private drawLumi(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: SurferSimulationState,
    scheme: LumiColorSchemeId,
    palette: SurferPalette,
    fx: SurferFxState,
    loadout: Partial<LumiLoadout> | undefined,
    reducedMotion: boolean,
    runPhase: number,
    pulseWave: number
  ): void {
    const colors = LUMI_SCHEME_COLORS[scheme];
    const proj = this.point;
    projectDepth(PLAYER_Z, width, height, proj);
    const cx = laneCenterX(reducedMotion ? state.lane : state.visualLane, width, proj.halfWidth);
    const groundY = proj.y;
    const airborne = state.jumpHeight > 0;
    const jumpPx = state.jumpHeight * 74;
    // Podskok tułowia przy każdym kroku (dwa na cykl).
    const bobPx = reducedMotion || airborne ? 0 : -Math.abs(Math.sin(runPhase * Math.PI * 2)) * 3;
    const laneDelta = state.lane - state.visualLane;
    const tiltRad = reducedMotion ? 0 : Math.max(-0.2, Math.min(0.2, laneDelta * 0.3));
    const spriteH = Math.max(96, Math.min(140, height * 0.31));
    const spriteW = spriteH * 0.8;
    const shadowScale = Math.max(0.45, 1 - state.jumpHeight * 0.55);

    const flash = fx.flashTimer > 0 ? fx.flashKind : 'none';
    const flashBoost = flash === 'hit' || flash === 'miss' ? fx.flashTimer / 0.34 : 0;
    const glowRgb = flash === 'hit' ? GATE_LIGHT.hit : flash === 'miss' ? GATE_LIGHT.miss : colors.glow;

    // Plama światła pod Lumi + cień kontaktowy
    drawGlow(
      ctx, glowRgb, cx, groundY + 3, spriteW * 0.8, spriteW * 0.24,
      (0.45 + 0.15 * pulseWave + flashBoost * 0.6) * shadowScale
    );
    ctx.fillStyle = palette.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 4, spriteW * 0.3 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kurz spod stóp
    if (!reducedMotion && !airborne) {
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 3; i += 1) {
        const k = (runPhase * 2 + i / 3) % 1;
        ctx.globalAlpha = 0.45 * (1 - k);
        ctx.beginPath();
        ctx.arc(cx + (i - 1) * spriteW * 0.16, groundY + 2 - k * 12, spriteW * (0.03 + 0.06 * k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(cx, groundY - jumpPx + bobPx);
    ctx.rotate(tiltRad);

    // Aureola za postacią
    drawGlow(
      ctx, glowRgb, 0, -spriteH * 0.45, spriteW * 0.78, spriteH * 0.6,
      0.22 + 0.1 * pulseWave + flashBoost * 0.7
    );

    // Aura z wyposażenia i poświata serii.
    if (state.streak >= 3 || (loadout?.aura && loadout.aura !== 'none')) {
      ctx.strokeStyle = loadout?.aura === 'plasma_ring' ? '#37F0E0' : palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -spriteH * 0.45, spriteW * 0.52, spriteH * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const mood = flash === 'miss' ? 'miss' : flash === 'hit' || state.jumpHeight > 0.18 ? 'happy' : 'idle';
    const yaw = reducedMotion || Math.abs(laneDelta) < 0.15 ? 'c' : laneDelta < 0 ? 'l' : 'r';
    const body = sprite(`lumi-${scheme}-${mood}-${yaw}`) ?? sprite(`lumi-${scheme}-idle-c`);
    // Wszystkie warstwy Lumi stykają się z ziemią w punkcie (0,5; 0,954) grafiki.
    const top = -spriteH * 0.954;
    const frame = airborne ? 'jump' : reducedMotion ? '0' : String(Math.floor(runPhase * RUN_FRAMES) % RUN_FRAMES);
    const legs = sprite(`legs-${frame}-${yaw}`) ?? sprite(`legs-${frame}-c`);

    if (legs) {
      ctx.drawImage(legs, -spriteW / 2, top, spriteW, spriteH);
    } else {
      // Zastępcze nóżki, dopóki nie ma grafik cyklu biegu.
      const swing = airborne ? 0.6 : Math.sin(runPhase * Math.PI * 2);
      ctx.strokeStyle = palette.geometryFace;
      ctx.lineCap = 'round';
      ctx.lineWidth = spriteW * 0.08;
      ctx.beginPath();
      for (let s = -1; s <= 1; s += 2) {
        const hipX = s * spriteW * 0.09;
        const lift = airborne ? spriteH * 0.06 : Math.max(0, swing * s) * spriteH * 0.07;
        ctx.moveTo(hipX, -spriteH * 0.24);
        ctx.lineTo(hipX + swing * s * spriteW * 0.12, -lift - spriteW * 0.04);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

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
      ctx.arc(0, -spriteH * 0.45, spriteW * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
