'use client';

import React from 'react';
import type { GameTileContent } from '../../../types/games';
import { MathText } from '../../ui/MathText';

// ---------------------------------------------------------------------------
// Bezpieczny parser mini-SVG (biała lista tagów i atrybutów, zero dangerouslySetInnerHTML)
// ---------------------------------------------------------------------------

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'g',
  'text',
]);

const SVG_ATTR_MAP: Record<string, string> = {
  viewbox: 'viewBox',
  width: 'width',
  height: 'height',
  x: 'x',
  y: 'y',
  x1: 'x1',
  y1: 'y1',
  x2: 'x2',
  y2: 'y2',
  cx: 'cx',
  cy: 'cy',
  r: 'r',
  rx: 'rx',
  ry: 'ry',
  d: 'd',
  points: 'points',
  fill: 'fill',
  stroke: 'stroke',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  opacity: 'opacity',
  'fill-opacity': 'fillOpacity',
  'stroke-opacity': 'strokeOpacity',
  transform: 'transform',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-family': 'fontFamily',
  xmlns: 'xmlns',
  class: 'className',
  'aria-hidden': 'aria-hidden',
};

export interface SafeSvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<SafeSvgNode | string>;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function isSafeSvgAttrValue(value: string): boolean {
  const normalized = value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:') ||
    normalized.includes('expression(') ||
    normalized.includes('url(')
  ) {
    return false;
  }
  return true;
}

function parseSvgAttributes(rawAttrs: string): Record<string, string> | null {
  const attrs: Record<string, string> = {};
  const attrRegex = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const between = rawAttrs.slice(lastIndex, match.index).trim();
    if (between.length > 0) return null;
    lastIndex = attrRegex.lastIndex;

    const rawName = match[1].toLowerCase();
    if (rawName.startsWith('on') || rawName === 'style' || rawName === 'href' || rawName.endsWith(':href')) {
      return null;
    }
    const mappedName = SVG_ATTR_MAP[rawName];
    if (!mappedName) return null;

    const rawValue = decodeXmlEntities(match[2] ?? match[3] ?? '');
    if (!isSafeSvgAttrValue(rawValue)) return null;

    attrs[mappedName] = rawValue;
  }

  if (rawAttrs.slice(lastIndex).trim().length > 0) return null;
  return attrs;
}

/**
 * Parsuje ciąg SVG wyłącznie w oparciu o białą listę tagów i atrybutów.
 * Zwraca `null`, jeśli wykryto jakikolwiek element/atrybut spoza białej listy.
 */
export function parseSafeGameSvg(svg: string): SafeSvgNode | null {
  const trimmed = svg.trim();
  if (!trimmed || trimmed.includes('<!') || trimmed.includes('<?')) {
    return null;
  }

  const tokenRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)>/g;
  const stack: SafeSvgNode[] = [];
  let root: SafeSvgNode | null = null;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(trimmed)) !== null) {
    const textBetween = trimmed.slice(cursor, match.index);
    cursor = tokenRegex.lastIndex;

    if (textBetween.length > 0) {
      if (stack.length === 0) {
        if (textBetween.trim().length > 0) return null;
      } else {
        const current = stack[stack.length - 1];
        if (current.tag === 'text') {
          current.children.push(decodeXmlEntities(textBetween));
        } else if (textBetween.trim().length > 0) {
          return null;
        }
      }
    }

    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const rawAttrs = match[3] ?? '';
    const isSelfClosing = match[4] === '/';

    if (!ALLOWED_SVG_TAGS.has(tag)) return null;

    if (isClosing) {
      if (isSelfClosing || rawAttrs.trim().length > 0) return null;
      const top = stack.pop();
      if (!top || top.tag !== tag) return null;
      continue;
    }

    const attrs = parseSvgAttributes(rawAttrs);
    if (!attrs) return null;

    const node: SafeSvgNode = { tag, attrs, children: [] };
    if (stack.length === 0) {
      if (root !== null || tag !== 'svg') return null;
      root = node;
    } else {
      stack[stack.length - 1].children.push(node);
    }

    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  if (trimmed.slice(cursor).trim().length > 0) return null;
  if (stack.length !== 0) return null;
  return root;
}

function renderSafeSvgNode(node: SafeSvgNode, key: number): React.ReactElement {
  const children = node.children.map((child, idx) =>
    typeof child === 'string' ? child : renderSafeSvgNode(child, idx)
  );
  return React.createElement(node.tag, { ...node.attrs, key }, ...children);
}

/** Zwraca czytelny opis treści kafelka dla czytników ekranu. */
export function getTileAriaText(content: GameTileContent): string {
  if (content.ariaLabel) return content.ariaLabel;
  if (content.kind === 'svg') return 'Ilustracja matematyczna';
  return content.value.replace(/\$/g, '').trim();
}

/** Scala krótkie sąsiednie wyrażenia rozdzielone spójnikiem „i” (np. `$6$ i $10$` -> `$6\text{ i }10$`), by zachować czytelne odstępy na wąskich kafelkach. */
function normalizeTileMathText(value: string): string {
  return value.replace(
    /\$([^$\n]{1,24}?)\$\s+i\s+\$([^$\n]{1,24}?)\$/g,
    (_, left: string, right: string) => `$${left}\\text{ i }${right}$`
  );
}

/** Renderuje ustrukturyzowaną treść kafelka: `math` (KaTeX), `text` lub `svg`. */
export function GameTile({
  content,
  className = '',
}: {
  content: GameTileContent;
  className?: string;
}) {
  if (content.kind === 'math' || (content.kind === 'text' && content.value.includes('$'))) {
    const allowsScroll = className.includes('overflow-x-auto');
    const overflowClass = allowsScroll
      ? ''
      : 'overflow-hidden overflow-x-hidden overflow-y-hidden [&_.katex-display]:overflow-hidden';
    return (
      <MathText
        text={normalizeTileMathText(content.value)}
        className={`${overflowClass} leading-tight [&_.katex-display]:my-0 ${className}`.trim()}
      />
    );
  }
  if (content.kind === 'svg') {
    const parsed = parseSafeGameSvg(content.value);
    if (!parsed) return null;
    return (
      <span
        role="img"
        aria-label={content.ariaLabel ?? 'Ilustracja matematyczna'}
        className={`inline-flex max-w-full items-center justify-center overflow-hidden ${className}`}
      >
        {renderSafeSvgNode(parsed, 0)}
      </span>
    );
  }
  return (
    <span aria-label={content.ariaLabel} className={`inline-block ${className}`}>
      {content.value}
    </span>
  );
}
