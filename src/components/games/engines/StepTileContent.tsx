'use client';

import type { GameTileContent } from '../../../types/games';
import { GameTile, parseSafeGameSvg } from './GameTile';

export const parseSafeSvgMarkup = parseSafeGameSvg;

/** Renderuje ustrukturyzowaną treść kafelka (`math`, `text`, `svg`). */
export function TileContentView({
  content,
  className = '',
}: {
  content: GameTileContent;
  className?: string;
}) {
  return <GameTile content={content} className={className} />;
}
