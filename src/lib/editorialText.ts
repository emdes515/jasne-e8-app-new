// src/lib/editorialText.ts
// Pomocnicze czyszczenie notatek redakcyjnych: usuwa opakowania `\text{...}`
// i typowe odstępy LaTeX-a, zostawiając inline math `$...$` dla `MathText`.

function stripTextWrappers(segment: string): string {
  let result = '';
  let i = 0;

  while (i < segment.length) {
    if (segment.startsWith('\\text{', i)) {
      i += 6;
      let depth = 1;
      let inner = '';
      while (i < segment.length && depth > 0) {
        if (segment[i] === '{') depth += 1;
        else if (segment[i] === '}') depth -= 1;
        if (depth > 0) inner += segment[i];
        i += 1;
      }
      result += stripTextWrappers(inner);
      continue;
    }
    result += segment[i];
    i += 1;
  }

  return result
    .replace(/\\qquad/g, '  ')
    .replace(/\\quad/g, ' ')
    .replace(/\\[,;:]/g, ' ')
    .replace(/\\(?:implies|Rightarrow|rightarrow|to)\b/g, '→')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\\\(?![a-zA-Z])/g, '\n')
    .replace(/[ \t]{2,}/g, ' ');
}

/**
 * Czyści redakcyjną notatkę poza segmentami `$...$`, zachowując wzory inline.
 */
export function cleanEditorialText(raw: string): string {
  if (!raw) return '';
  return raw
    .split(/(\$[^$]+\$)/g)
    .map((part) => (part.startsWith('$') && part.endsWith('$') ? part : stripTextWrappers(part)))
    .join('')
    .trim();
}
