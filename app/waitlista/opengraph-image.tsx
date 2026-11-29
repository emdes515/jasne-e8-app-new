import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import {
  JASNE_YELLOW, MARK_ARC, MARK_BODY, MARK_STROKE, MARK_THREADS, MARK_TIP, MARK_VIEWBOX as M, WORD_PATH, WORD_VIEWBOX as W,
} from '../../src/components/brand/jasneLogoPaths';

export const alt = 'Jasne. Polski na egzamin ósmoklasisty, wytłumaczony jasno';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// Generowany raz przy buildzie, więc pliki z node_modules nie są potrzebne na serwerze.
export const dynamic = 'force-static';

const file = (...path: string[]) => readFile(join(process.cwd(), ...path));

export default async function OpenGraphImage() {
  const fonts = 'node_modules/@fontsource/inter/files';
  const [latin, latinExt] = await Promise.all([
    file(fonts, 'inter-latin-700-normal.woff'),
    file(fonts, 'inter-latin-ext-700-normal.woff'),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', gap: 56, padding: '0 72px', background: '#0A0B0E', color: '#F3F4F6', fontFamily: 'Inter, InterExt' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
          <svg width={190} height={280} viewBox={`${M.x} ${M.y} ${M.w} ${M.h}`} fill="none" stroke={JASNE_YELLOW} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round">
            <path d={MARK_BODY} />
            <path d={MARK_ARC} stroke="#F7E28F" />
            <path d={MARK_THREADS} />
            <path d={MARK_TIP} fill={JASNE_YELLOW} stroke="none" />
          </svg>
          <svg width={295} height={70} viewBox={`${W.x} ${W.y} ${W.w} ${W.h}`}>
            <path d={WORD_PATH} fill={JASNE_YELLOW} fillRule="evenodd" />
          </svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 62, lineHeight: 1.14, letterSpacing: -1.5 }}>Polski na egzamin ósmoklasisty, wytłumaczony jasno</div>
          <div style={{ marginTop: 32, fontSize: 32, color: '#A5ABB5' }}>Wcześniejszy dostęp 48 h przed premierą</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Inter', data: latin, weight: 700 },
        { name: 'InterExt', data: latinExt, weight: 700 },
      ],
    },
  );
}
