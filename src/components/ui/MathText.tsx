'use client';

import React, { useEffect, useMemo, useState, type ComponentType } from 'react';
import { parseMathSegments, type MathSegment } from '../../lib/mathDelimiters';

export interface MathTextProps {
  text: string;
  block?: boolean;
  className?: string;
}

type MathSegmentRenderer = (value: string, displayMode: boolean) => string;
type KatexComponentType = ComponentType<MathTextProps>;

let cachedKatexComponent: KatexComponentType | null = null;
let katexLoadPromise: Promise<KatexComponentType> | null = null;

function loadMathTextKatex(): Promise<KatexComponentType> {
  if (cachedKatexComponent) {
    return Promise.resolve(cachedKatexComponent);
  }
  if (!katexLoadPromise) {
    katexLoadPromise = import('./MathTextKatex')
      .then((mod) => {
        cachedKatexComponent = mod.default;
        return mod.default;
      })
      .catch((error) => {
        katexLoadPromise = null;
        throw error;
      });
  }
  return katexLoadPromise;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderTextSegment(segment: string): string {
  const escaped = escapeHtml(segment);
  return escaped
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(\S(?:[^*\n]*\S)?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br />');
}

function renderInlineSegments(
  segments: MathSegment[],
  renderMathSegment: MathSegmentRenderer
): string {
  return segments
    .map((segment) =>
      segment.kind === 'text'
        ? renderTextSegment(segment.value)
        : renderMathSegment(segment.value, segment.display)
    )
    .join('');
}

function renderInlineWithMath(
  text: string,
  renderMathSegment: MathSegmentRenderer
): string {
  if (!text) return '';
  return renderInlineSegments(parseMathSegments(text), renderMathSegment);
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isSeparatorLine(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderMarkdownTablesAndMath(
  text: string,
  renderMathSegment: MathSegmentRenderer
): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    if (
      i + 1 < lines.length &&
      lines[i].trim().startsWith('|') &&
      lines[i + 1].trim().startsWith('|') &&
      isSeparatorLine(lines[i + 1])
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseTableRow(lines[i]));
        i += 1;
      }

      const thead = headers
        .map(
          (h) =>
            `<th class="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-extrabold text-[var(--text-primary)]">${renderInlineWithMath(h, renderMathSegment)}</th>`
        )
        .join('');

      const tbody = bodyRows
        .map(
          (row) =>
            `<tr>${headers
              .map(
                (_, colIdx) =>
                  `<td class="border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--text-primary)]">${renderInlineWithMath(row[colIdx] ?? '', renderMathSegment)}</td>`
              )
              .join('')}</tr>`
        )
        .join('');

      out.push(
        `<div class="my-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]"><table class="w-full border-collapse text-left"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`
      );
      continue;
    }

    const textBlock: string[] = [];
    while (
      i < lines.length &&
      !(
        i + 1 < lines.length &&
        lines[i].trim().startsWith('|') &&
        lines[i + 1].trim().startsWith('|') &&
        isSeparatorLine(lines[i + 1])
      )
    ) {
      textBlock.push(lines[i]);
      i += 1;
    }
    if (textBlock.length > 0) {
      out.push(renderInlineWithMath(textBlock.join('\n'), renderMathSegment));
    }
  }

  return out.join('');
}

/**
 * Converts text mixed with LaTeX, bold/italic markdown, and tables into HTML
 * using the supplied math segment renderer.
 */
export function renderMathTextHtml(
  text: string,
  block: boolean,
  renderMathSegment: MathSegmentRenderer
): string {
  if (!text) return '';

  const segments = parseMathSegments(text);
  const hasMath = segments.some((segment) => segment.kind === 'math');

  if (block && !hasMath) {
    return renderMathSegment(text, true);
  }

  if (text.includes('|')) {
    return renderMarkdownTablesAndMath(text, renderMathSegment);
  }

  return renderInlineSegments(segments, renderMathSegment);
}

/**
 * Shared container span preserving inline vs block layout for MathText output.
 */
export function MathTextSpan({
  html,
  needsFullWidth,
  className = '',
}: {
  html: string;
  needsFullWidth: boolean;
  className?: string;
}) {
  return (
    <span
      className={`${
        needsFullWidth
          ? 'block max-w-full overflow-x-auto py-1'
          : 'inline leading-relaxed'
      } ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Renders plain text with bold/italic/tables immediately without KaTeX overhead,
 * and lazily loads MathTextKatex only when LaTeX delimiters or block formulas appear.
 */
export function MathText({ text, block = false, className = '' }: MathTextProps) {
  const { needsKatex, hasDisplayMath } = useMemo(() => {
    if (!text) {
      return { needsKatex: false, hasDisplayMath: false };
    }

    const segments = parseMathSegments(text);
    const hasMath = segments.some((segment) => segment.kind === 'math');
    const displayMath = segments.some(
      (segment) => segment.kind === 'math' && segment.display
    );

    return {
      needsKatex: block || hasMath,
      hasDisplayMath: displayMath,
    };
  }, [text, block]);

  const [KatexComponent, setKatexComponent] = useState<KatexComponentType | null>(
    () => cachedKatexComponent
  );

  const ActiveKatex = KatexComponent ?? cachedKatexComponent;

  useEffect(() => {
    if (!needsKatex || ActiveKatex) {
      return;
    }

    let cancelled = false;
    loadMathTextKatex()
      .then((LoadedComponent) => {
        if (!cancelled) {
          setKatexComponent(() => LoadedComponent);
        }
      })
      .catch(() => {
        // Zachowujemy czytelny fallback tekstowy przy błędzie pobrania chunka.
      });

    return () => {
      cancelled = true;
    };
  }, [needsKatex, ActiveKatex]);

  const fallbackHtml = useMemo(() => {
    if (!text || (needsKatex && ActiveKatex)) {
      return '';
    }
    return renderMathTextHtml(text, block, (value) => escapeHtml(value));
  }, [text, block, needsKatex, ActiveKatex]);

  if (needsKatex && ActiveKatex) {
    return <ActiveKatex text={text} block={block} className={className} />;
  }

  const hasBlockTable = text.includes('|') && fallbackHtml.includes('<table');
  const needsFullWidth = block || hasBlockTable || hasDisplayMath;

  return (
    <MathTextSpan
      html={fallbackHtml}
      needsFullWidth={needsFullWidth}
      className={className}
    />
  );
}
