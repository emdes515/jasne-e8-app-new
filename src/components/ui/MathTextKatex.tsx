'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  escapeHtml,
  MathTextSpan,
  renderMathTextHtml,
  type MathTextProps,
} from './MathText';

function renderMath(value: string, displayMode: boolean): string {
  try {
    return katex.renderToString(value, {
      displayMode,
      throwOnError: false,
      output: 'htmlAndMathml',
    });
  } catch {
    return escapeHtml(value);
  }
}

/**
 * Dynamically loaded KaTeX renderer for strings containing LaTeX math or block equations.
 */
export default function MathTextKatex({
  text,
  block = false,
  className = '',
}: MathTextProps) {
  const htmlContent = useMemo(
    () => renderMathTextHtml(text, block, renderMath),
    [text, block]
  );

  const hasBlockTable = text.includes('|') && htmlContent.includes('<table');
  const hasDisplayMath = htmlContent.includes('katex-display');
  const needsFullWidth = block || hasBlockTable || hasDisplayMath;

  return (
    <MathTextSpan
      html={htmlContent}
      needsFullWidth={needsFullWidth}
      className={className}
    />
  );
}
