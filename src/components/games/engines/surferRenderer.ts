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
  type SurferObstacle,
  type SurferSimulationState,
} from '../../../lib/surfer/engine';
import { easeInOutCubic, easeOutBack, easeRunPhase } from './surferMotion';

const PALETTE = {
  laneDivider: 'rgba(255, 255, 255, 0.45)',
  laneHighlight: 'rgba(255, 255, 255, 0.18)',
  rulerInk: '#F8FAFC',
  groundBand: 'rgba(15, 23, 42, 0.05)',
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
  {
    sky: [string, string];
    ground: [string, string];
    road: [string, string];
    rail: string;
    /** Kolor podziałki, pasów toru i podświetlenia aktywnego toru. */
    ink: string;
    divider: string;
    highlight: string;
  }
> = {
  math: {
    sky: ['#6FA8DC', '#E6F0F8'], ground: ['#E3E8F0', '#B4C0D2'], road: ['#6FB8F2', '#2563B8'], rail: '#F8FAFC',
    ink: '#F8FAFC', divider: 'rgba(255, 255, 255, 0.45)', highlight: 'rgba(255, 255, 255, 0.18)',
  },
  // Polski: kartka w linie z czerwonym marginesem zamiast linijki.
  polish: {
    sky: ['#8FA9D6', '#F6EEE0'], ground: ['#E8E1EE', '#B9AFCB'], road: ['#F8EFD8', '#DCC38E'], rail: '#7A2638',
    ink: '#7A2638', divider: 'rgba(122, 38, 56, 0.45)', highlight: 'rgba(122, 38, 56, 0.13)',
  },
  // Angielski: londyńska jezdnia z białymi pasami i czerwonym krawężnikiem.
  english: {
    sky: ['#82A5CB', '#E3ECF5'], ground: ['#D3D8E1', '#A9B1C0'], road: ['#4B5A7C', '#1B2236'], rail: '#C8102E',
    ink: '#FFFFFF', divider: 'rgba(255, 255, 255, 0.55)', highlight: 'rgba(255, 255, 255, 0.14)',
  },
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

/** Matematyka zachowuje dawne nazwy plików, pozostałe przedmioty mają własny człon. */
function subjectSprite(base: string, subject: SubjectId): HTMLImageElement | null {
  // gate-idle → gate-polish-idle, obs-books → obs-polish-books
  return sprite(subject === 'math' ? base : base.replace('-', `-${subject}-`));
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
const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻',
};

/** Odpowiedź z LaTeX-a do zwykłego tekstu rysowalnego na płótnie. shortcut: tylko konstrukcje z puli (frac, sqrt, text, circ, ^). */
export function plainAnswer(raw: string): string {
  let s = raw.replace(/\$/g, '');
  for (let i = 0; i < 4; i += 1) {
    s = s
      .replace(/\\text\{([^{}]*)\}/g, '$1')
      .replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
      .replace(/\\sqrt\{([^{}]*)\}/g, (_, x: string) => (x.length > 1 ? `√(${x})` : `√${x}`));
  }
  s = s.replace(/\^?\{?\\circ\}?/g, '°').replace(/\\cdot/g, '·').replace(/\\times/g, '×');
  s = s
    .replace(/\\%/g, '%')
    .replace(/\\[,;:! ]/g, ' ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\(?:leq?|leqslant)\b/g, '≤')
    .replace(/\\(?:geq?|geqslant)\b/g, '≥')
    .replace(/\\pm\b/g, '±')
    .replace(/\\div\b/g, ':')
    .replace(/\\approx\b/g, '≈');
  s = s.replace(/\^\{?([0-9+-]+)\}?/g, (_, e: string) => [...e].map((c) => SUPERSCRIPT[c] ?? c).join(''));
  return s.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

/** Mieści tekst w polu: najpierw zmniejsza czcionkę, potem łamie na dwa wiersze; wymiary pola gwarantują czytelność. */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  w: number,
  h: number,
  maxFont: number
): void {
  const min = Math.max(6, maxFont * 0.5);
  let font = Math.max(min, maxFont);
  const widest = (lines: string[]) => Math.max(...lines.map((l) => ctx.measureText(l).width));
  let lines = [text];
  for (;;) {
    ctx.font = gateFont(Math.round(font));
    if (widest(lines) <= w || font <= min) break;
    font -= 0.5;
  }
  if (widest(lines) > w && text.includes(' ')) {
    const words = text.split(' ');
    let best = 1;
    let bestW = Infinity;
    for (let i = 1; i < words.length; i += 1) {
      const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const pw = widest(pair);
      if (pw < bestW) { bestW = pw; best = i; }
    }
    lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    font = Math.min(font, h / 2.1);
    while (font > 5 && (ctx.font = gateFont(Math.round(font)), widest(lines) > w)) font -= 0.5;
  }
  const lh = font * 1.05;
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * lh, w));
}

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
const SCENERY_SPACING_M = 13;
const SCENERY_VARIANTS = 4;
const BAND_M = 3;
/** Długość pełnego cyklu biegu (dwa kroki) w metrach: kadencja rośnie z prędkością. */
const STRIDE_M = 4.5;
const RUN_FRAMES = 32;
/** Minimalna kadencja (cykle/s): w zwolnionym czasie nogi nadal poruszają się płynnie. */
const MIN_CADENCE_HZ = 0.55;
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
  private subject: SubjectId = 'math';
  /**
   * Miejsce paneli odpowiedzi aktywnej bramki (px płótna) — pola dotyku dla warstwy DOM, odświeżane co klatkę.
   */
  readonly gateLayout = {
    visible: false,
    lanes: [0, 1, 2].map(() => ({ x: 0, y: 0, w: 0, h: 0 })),
  };
  private crestClip = false;
  private globeR = 1;
  /** 0..1 — gęstość przyciemnienia przy zwolnionym czasie, narasta i opada płynnie. */
  private fog = 0;
  private vignette: { width: number; height: number; gradient: CanvasGradient } | null = null;
  private runPhase = 0;
  private runTick = 0;
  /** 0..1 — jak mocno Lumi jest schylona. */
  private duck = 0;
  private lane = { from: 1, to: 1, age: 1 };
  private landAge = 1;
  private wasAirborne = false;
  private reaction = { miss: false, age: 1 };
  private lastFlashTimer = 0;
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
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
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
    ctx.fillStyle = scene.divider;
    strip(-0.345, -0.322);
    strip(0.322, 0.345);

    // Atmosfera przy krawędzi globu + jasny obrys grzbietu.
    const atmosphere = ctx.createRadialGradient(center, globeCy, radius * 0.82, center, globeCy, radius);
    atmosphere.addColorStop(0, 'rgba(255, 255, 255, 0)');
    atmosphere.addColorStop(1, 'rgba(255, 255, 255, 0.4)');
    ctx.fillStyle = atmosphere;
    ctx.beginPath();
    ctx.arc(center, globeCy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(center, globeCy, radius, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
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
        // Obiekty tuż przy kamerze rozpływają się w mroku.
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

  /** Przyciemnione rogi ekranu; mocniejsze, gdy przy bramce trwa licznik. */
  private drawVignette(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    if (this.vignette?.width !== width || this.vignette.height !== height) {
      const cy = height * 0.62;
      const gradient = ctx.createRadialGradient(
        width / 2, cy, Math.min(width, height) * 0.32, width / 2, cy, Math.hypot(width / 2, cy)
      );
      gradient.addColorStop(0, 'rgba(4, 7, 14, 0)');
      gradient.addColorStop(0.55, 'rgba(4, 7, 14, 0.4)');
      gradient.addColorStop(1, 'rgba(4, 7, 14, 0.95)');
      this.vignette = { width, height, gradient };
    }
    ctx.globalAlpha = 0.3 + 0.45 * this.fog;
    ctx.fillStyle = this.vignette.gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  private preload(scheme: LumiColorSchemeId): void {
    if (this.preloadedScheme === scheme) return;
    this.preloadedScheme = scheme;
    // Najpierw bramki i przeszkody — bez nich widać zastępcze kształty.
    for (const subject of ['math', 'polish', 'english'] as const) {
      for (const visual of GATE_VISUALS) subjectSprite(`gate-${visual}`, subject);
      for (const kind of ['books', 'low', 'high']) subjectSprite(`obs-${kind}`, subject);
    }
    // Zlecamy od razu wszystkie ujęcia, żeby pierwsza zmiana toru nie czekała na sieć.
    for (const y of ['l', 'c', 'r']) {
      for (const m of ['idle', 'happy', 'miss']) sprite(`lumi-${scheme}-${m}-${y}`);
      for (let f = 0; f < RUN_FRAMES; f += 1) sprite(`legs-${f}-${y}`);
      sprite(`legs-jump-${y}`);
    }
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
    this.subject = options.subject;
    this.gateLayout.visible = false;
    const gateToAnswer = state.gates.find((g) => !g.resolved);
    const answerGate = gateToAnswer && state.playerZ >= gateToAnswer.revealZ ? gateToAnswer : null;
    this.preload(lumiScheme);
    this.globeR = globeRadius(width, height);
    this.crestClip = false;
    const scene = SCENES[options.subject];
    const travelled = reduced ? 0 : state.playerZ;
    // Faza cyklu biegu (0..1) narasta z krokami symulacji — kadencja nadąża za prędkością, pauza ją zatrzymuje.
    const ticks = Math.max(0, state.tick - this.runTick);
    this.runTick = state.tick;
    this.updateMotion(state, fx, ticks / 60);
    this.runPhase = (this.runPhase + (ticks * Math.max(state.speed / STRIDE_M, MIN_CADENCE_HZ)) / 60) % 1;
    const runPhase = reduced ? 0 : this.runPhase;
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
    this.drawRulerMarks(ctx, width, height, travelled);

    // 3. Dekoracje (zza grzbietu globu wyłaniają się przycięte łukiem)
    this.drawScenery(ctx, width, height, travelled, options.subject);

    const fogGoal = state.holdTicks > 0 ? 1 : 0;
    this.fog = reduced ? fogGoal : this.fog + (fogGoal - this.fog) * 0.08;
    // 4. Przeszkody i bramki od najdalszych do najbliższych (painter's algorithm)
    // Kurs przechowuje obie tablice w kolejności rosnącego Z.
    let gateIndex = state.gates.length - 1;
    let obstacleIndex = state.obstacles.length - 1;
    // Wysoki ołówek tuż przy Lumi rysujemy po niej — przechodzi pod spodem.
    let overhead: SurferObstacle | null = null;
    while (gateIndex >= 0 || obstacleIndex >= 0) {
      const gate = state.gates[gateIndex];
      const obstacle = state.obstacles[obstacleIndex];
      if (obstacle && (!gate || obstacle.z > gate.z)) {
        obstacleIndex -= 1;
        // Przeszkoda mija Lumi na ekranie dokładnie wtedy, gdy rozstrzyga się kolizja.
        const depth = obstacle.z - state.playerZ + PLAYER_Z;
        if (obstacle.kind === 'high' && depth < PLAYER_Z + 2 && depth > PLAYER_Z - 0.6) {
          overhead = obstacle;
        } else if (depth >= PLAYER_Z - 0.3 && depth <= SURFER_VISIBLE_DEPTH_M) {
          this.setCrestClip(ctx, depth > CREST_Z, width, height);
          this.drawObstacle(ctx, width, height, depth, obstacle, palette);
        }
      } else {
        gateIndex -= 1;
        const depth = gate.z - state.playerZ + PLAYER_Z;
        if (depth >= PLAYER_Z - 1.5 && depth <= SURFER_VISIBLE_DEPTH_M) {
          this.setCrestClip(ctx, depth > CREST_Z, width, height);
          this.drawGate(
            ctx, width, height, depth, state.lane, gate.resolved, gate.outcome, gate.correctLane, palette, pulseWave,
            gate === answerGate ? gate.options : null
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

    if (overhead) {
      this.drawObstacle(ctx, width, height, overhead.z - state.playerZ + PLAYER_Z, overhead, palette);
    }

    this.drawVignette(ctx, width, height);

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

  private updateMotion(state: SurferSimulationState, fx: SurferFxState, dt: number): void {
    this.duck += ((state.duckTicks > 0 ? 1 : 0) - this.duck) * Math.min(1, dt * 18);
    this.lane.age += dt;
    this.landAge += dt;
    this.reaction.age += dt;
    if (state.lane !== this.lane.to) {
      this.lane = { from: this.laneAt(), to: state.lane, age: 0 };
    }
    const airborne = state.jumpHeight > 0;
    if (this.wasAirborne && !airborne) this.landAge = 0;
    this.wasAirborne = airborne;
    // Świeży błysk = nowe trafienie albo pomyłka.
    if (fx.flashTimer > this.lastFlashTimer && (fx.flashKind === 'hit' || fx.flashKind === 'miss')) {
      this.reaction = { miss: fx.flashKind === 'miss', age: 0 };
    }
    this.lastFlashTimer = fx.flashTimer;
  }

  /** Pozycja toru z łagodnym startem i hamowaniem (0,22 s). */
  private laneAt(): number {
    const { from, to, age } = this.lane;
    return from + (to - from) * easeInOutCubic(Math.min(1, age / 0.22));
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

  /** Podziałka linijki na obu krawędziach drogi: kreska co 0,5 m, dłuższa z liczbą co 2,5 m. */
  private drawRulerMarks(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    travelled: number
  ): void {
    const proj = this.point;
    const cx = width / 2;
    const first = Math.ceil((travelled - 2) * 2);
    const ink = SCENES[this.subject].ink;
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    for (let mark = first; mark / 2 - travelled < CREST_Z; mark += 1) {
      projectDepth(mark / 2 - travelled, width, height, proj);
      const major = mark % 5 === 0;
      // Daleko drobne kreski zlewałyby się w plamę.
      if (!major && proj.p < 0.18) continue;
      const length = proj.halfWidth * (major ? 0.2 : 0.09);
      for (let side = -1; side <= 1; side += 2) {
        ctx.moveTo(cx + side * proj.halfWidth, proj.y);
        ctx.lineTo(cx + side * (proj.halfWidth - length), proj.y);
      }
      // Liczby na drodze mają sens tylko na linijce (matematyka).
      if (major && proj.p > 0.12 && this.subject === 'math') {
        ctx.font = gateFont(Math.max(7, Math.round(proj.halfWidth * 0.1)));
        const label = String((((mark / 5) % 100) + 100) % 100);
        ctx.fillText(label, cx - proj.halfWidth * 0.7, proj.y);
        ctx.fillText(label, cx + proj.halfWidth * 0.7, proj.y);
      }
    }
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.globalAlpha = 1;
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

    ctx.fillStyle = SCENES[this.subject].highlight;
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
    { kind, lanes }: SurferObstacle,
    palette: SurferPalette
  ): void {
    const proj = this.point;
    projectDepth(relZ, width, height, proj);
    const laneW = (proj.halfWidth * 2) / 3;
    const image = subjectSprite(`obs-${kind}`, this.subject);
    if (image) {
      // Kadr 3,2 × 4 jednostki, ziemia na 0,94 wysokości.
      const size = laneW * 0.98;
      const unit = size / 3.2;
      const badgeY = proj.y - unit * (kind === 'low' ? 1.5 : kind === 'high' ? 4 : 2.9);
      const r = Math.max(6, unit * 0.42);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = gateFont(Math.max(9, Math.round(r * 1.5)));
      for (const lane of lanes) {
        const cx = laneCenterX(lane, width, proj.halfWidth);
        ctx.drawImage(image, cx - size / 2, proj.y - size * 1.25 * 0.94, size, size * 1.25);
        // Znak mówi, co zrobić: skocz, schyl się albo zmień tor.
        ctx.fillStyle = palette.danger;
        ctx.beginPath();
        ctx.arc(cx, badgeY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(kind === 'low' ? '↑' : kind === 'high' ? '↓' : '↔', cx, badgeY);
      }
      return;
    }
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
    pulseWave: number,
    answers: readonly string[] | null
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

      const image = subjectSprite(`gate-${visual}`, this.subject);
      if (!image) {
        this.drawFallbackGate(ctx, proj, cx, lane, visual, palette, answers && relZ <= CREST_Z ? answers[lane] : null);
        continue;
      }
      ctx.drawImage(image, cx - size / 2, top, size, size);
      ctx.fillStyle = visual === 'hit' || visual === 'miss' ? '#FFFFFF' : palette.gateText;
      if (answers && relZ <= CREST_Z) {
        // Odpowiedź rysowana na tablicy (stoi w miejscu razem z bramką); pole dotyku podaje gateLayout.
        const panel = this.gateLayout.lanes[lane];
        panel.x = cx;
        panel.y = panelY + size * 0.01;
        panel.w = size * 0.74;
        panel.h = size * 0.28;
        this.gateLayout.visible = true;
        drawFittedText(ctx, plainAnswer(answers[lane]), panel.x, panel.y, panel.w, panel.h, size * 0.26);
        continue;
      }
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
    palette: SurferPalette,
    answer: string | null
  ): void {
    const laneW = (proj.halfWidth * 2) / 3;
    const gateH = Math.max(20, 72 * proj.scale);
    const gateW = laneW * 0.83;
    const thickness = Math.max(2, 6 * proj.scale);
    // Z odpowiedzią belka jest wyższa, żeby tekst był czytelny jak na tablicy grafiki.
    const lintel = Math.max(answer ? 28 : 13, (answer ? 40 : 23) * proj.scale);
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
    if (answer) {
      // Ta sama tablica dotyku co przy grafice — przyciski odpowiedzi trafiają w belkę.
      const panel = this.gateLayout.lanes[lane];
      panel.x = cx;
      panel.y = y + lintel * 0.5;
      panel.w = gateW - 2;
      panel.h = lintel;
      this.gateLayout.visible = true;
      drawFittedText(ctx, plainAnswer(answer), panel.x, panel.y, panel.w, panel.h, lintel * 0.62);
      return;
    }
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
    const cx = laneCenterX(reducedMotion ? state.lane : this.laneAt(), width, proj.halfWidth);
    const groundY = proj.y;
    const airborne = state.jumpHeight > 0;
    const jumpPx = state.jumpHeight * 74;
    // Tułów płynnie unosi się i opada dwa razy na cykl.
    const stride = Math.cos(runPhase * Math.PI * 4);
    const bobPx = reducedMotion || airborne ? 0 : -(1 - stride) * 2.5;
    const laneT = Math.min(1, this.lane.age / 0.22);
    const laneDelta = laneT < 0.85 ? this.lane.to - this.lane.from : 0;
    let tiltRad = reducedMotion ? 0 : Math.sin(Math.PI * laneT) * (this.lane.to - this.lane.from) * 0.14;
    // Squash & stretch: rozciągnięcie w locie, przysiad po lądowaniu, podskok lub zachwianie po bramce.
    let stretch = 0;
    if (!reducedMotion) {
      if (airborne) stretch = Math.min(0.12, Math.abs(state.jumpVelocity) * 0.022);
      else if (this.landAge < 0.24) stretch = -0.2 * Math.sin(Math.PI * Math.sqrt(this.landAge / 0.24));
      else stretch = stride * 0.025 * -1;
      const t = this.reaction.age / 0.6;
      if (t < 1) {
        if (this.reaction.miss) {
          tiltRad += Math.sin(t * Math.PI * 6) * 0.26 * (1 - t) ** 2;
          stretch -= 0.14 * Math.sin(Math.PI * t) * (1 - t);
        } else {
          stretch += 0.16 * Math.sin(Math.PI * 2 * t) * (1 - t);
        }
      }
    }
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
    const duck = reducedMotion ? (state.duckTicks > 0 ? 1 : 0) : this.duck;
    ctx.scale((1 - stretch * 0.7) * (1 + 0.22 * duck), (1 + stretch) * (1 - 0.45 * duck));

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
    const frame = airborne ? 'jump' : reducedMotion ? '0' : String(Math.floor(easeRunPhase(runPhase) * RUN_FRAMES) % RUN_FRAMES);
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

    // Znak nad Lumi: wyskakuje z lekkim przestrzeleniem, unosi się i gaśnie.
    const t = this.reaction.age / 0.8;
    if (!reducedMotion && t < 1) {
      const size = spriteW * 0.34 * easeOutBack(Math.min(1, t * 3));
      ctx.globalAlpha = 1 - t * t * t;
      ctx.translate(cx, groundY - spriteH * (1.02 + 0.22 * easeInOutCubic(t)));
      ctx.fillStyle = this.reaction.miss ? palette.danger : palette.success;
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = size * 0.12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (this.reaction.miss) {
        ctx.moveTo(-size * 0.16, -size * 0.16);
        ctx.lineTo(size * 0.16, size * 0.16);
        ctx.moveTo(size * 0.16, -size * 0.16);
        ctx.lineTo(-size * 0.16, size * 0.16);
      } else {
        ctx.moveTo(-size * 0.22, 0);
        ctx.lineTo(-size * 0.06, size * 0.17);
        ctx.lineTo(size * 0.23, -size * 0.16);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.translate(-cx, -(groundY - spriteH * (1.02 + 0.22 * easeInOutCubic(t))));
      ctx.globalAlpha = 1;
    }
  }
}
