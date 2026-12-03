/**
 * Wspólny lekser wyrażeń matematycznych dla treści lekcji i wyjaśnień zadań.
 *
 * Obsługuje delimitery `$...$`, `$$...$$`, `\(...\)` oraz `\[...\]`,
 * z uwzględnieniem ucieczek (`\$`), bloków wielowierszowych i błędnej składni.
 * Dłuższe delimitery są zawsze sprawdzane przed krótszymi.
 */

export type MathSegment =
  | { kind: 'text'; value: string }
  | { kind: 'math'; value: string; display: boolean };

interface MathRange {
  start: number;
  end: number;
}

interface ScanResult {
  segments: MathSegment[];
  ranges: MathRange[];
}

const INLINE_DOLLAR = '$';
const BLOCK_DOLLAR = '$$';
const INLINE_PAREN_OPEN = '\\(';
const INLINE_PAREN_CLOSE = '\\)';
const BLOCK_BRACKET_OPEN = '\\[';
const BLOCK_BRACKET_CLOSE = '\\]';

/**
 * Sprawdza, czy znak na pozycji `index` jest poprzedzony nieparzystą liczbą
 * ukośników, czyli czy został w ucieczce.
 */
function isEscaped(input: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && input[i] === '\\'; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

/**
 * Szuka zamykającego `$` dla inline math. Krótszy delimiter nie przechodzi
 * przez granicę linii i nie pochłania fragmentu bloku `$$...$$`.
 */
function findInlineDollarClose(input: string, from: number): number {
  for (let i = from; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '\n' || ch === '\r') return -1;
    if (ch !== INLINE_DOLLAR || isEscaped(input, i)) continue;
    if (input[i + 1] === INLINE_DOLLAR) {
      i += 1;
      continue;
    }
    return i;
  }
  return -1;
}

function findSequenceClose(input: string, from: number, close: string): number {
  let index = input.indexOf(close, from);
  while (index !== -1 && isEscaped(input, index)) {
    index = input.indexOf(close, index + close.length);
  }
  return index;
}

/**
 * Przepuszcza tekst przez lekser i zwraca segmenty tekstowe oraz matematyczne.
 */
function scan(input: string): ScanResult {
  const segments: MathSegment[] = [];
  const ranges: MathRange[] = [];
  let textBuffer = '';

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ kind: 'text', value: textBuffer });
      textBuffer = '';
    }
  };

  const pushMath = (value: string, display: boolean, start: number, end: number) => {
    if (!value.trim()) return false;
    flushText();
    segments.push({ kind: 'math', value, display });
    ranges.push({ start, end });
    return true;
  };

  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    if (ch === '\\' && input[i + 1] === INLINE_DOLLAR) {
      textBuffer += INLINE_DOLLAR;
      i += 2;
      continue;
    }

    if (ch === INLINE_DOLLAR) {
      if (input[i + 1] === INLINE_DOLLAR) {
        const close = findSequenceClose(input, i + 2, BLOCK_DOLLAR);
        if (close !== -1) {
          const end = close + BLOCK_DOLLAR.length;
          if (pushMath(input.slice(i + 2, close), true, i, end)) {
            i = end;
            continue;
          }
        }
        textBuffer += BLOCK_DOLLAR;
        i += 2;
        continue;
      }

      const close = findInlineDollarClose(input, i + 1);
      if (close !== -1) {
        const end = close + 1;
        if (pushMath(input.slice(i + 1, close), false, i, end)) {
          i = end;
          continue;
        }
      }
      textBuffer += INLINE_DOLLAR;
      i += 1;
      continue;
    }

    if (ch === '\\' && input[i + 1] === '(') {
      const close = findSequenceClose(input, i + 2, INLINE_PAREN_CLOSE);
      if (close !== -1) {
        const end = close + INLINE_PAREN_CLOSE.length;
        if (pushMath(input.slice(i + 2, close), false, i, end)) {
          i = end;
          continue;
        }
      }
      textBuffer += INLINE_PAREN_OPEN;
      i += 2;
      continue;
    }

    if (ch === '\\' && input[i + 1] === '[') {
      const close = findSequenceClose(input, i + 2, BLOCK_BRACKET_CLOSE);
      if (close !== -1) {
        const end = close + BLOCK_BRACKET_CLOSE.length;
        if (pushMath(input.slice(i + 2, close), true, i, end)) {
          i = end;
          continue;
        }
      }
      textBuffer += BLOCK_BRACKET_OPEN;
      i += 2;
      continue;
    }

    textBuffer += ch;
    i += 1;
  }

  flushText();
  return { segments, ranges };
}

/**
 * Dzieli tekst na segmenty tekstowe i matematyczne. Niedomknięte delimitery
 * pozostają zwykłym tekstem, więc błędna składnia nie ukrywa dalszej treści.
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input) return [];
  return scan(input).segments;
}

const ABBREVIATIONS = new Set([
  'al',
  'art',
  'cm',
  'dn',
  'dr',
  'gen',
  'godz',
  'gr',
  'itd',
  'itp',
  'kg',
  'km',
  'ks',
  'max',
  'mg',
  'min',
  'ml',
  'mld',
  'mln',
  'mm',
  'np',
  'nr',
  'ok',
  'plk',
  'pkt',
  'por',
  'proc',
  'prof',
  'r',
  'rys',
  'sek',
  'str',
  'sw',
  'tj',
  'tys',
  'tzn',
  'tzw',
  'ul',
  'ust',
  'w',
  'wg',
  'z',
  'zad',
  'zg',
  'zl',
  'zm',
  'zob',
]);

const STEP_PREFIX =
  /^(?:krok|etap|punkt|część|czesc)\s*\d+[.):]?$|^\d+[.)]$|^[a-z]\)$/i;

const NEXT_STEP_START = /[A-ZĄĆĘŁŃÓŚŹŻ0-9$\\„"'([]/;

function wordBefore(input: string, index: number): string {
  let start = index;
  while (start > 0 && /[0-9A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż.]/.test(input[start - 1])) {
    start -= 1;
  }
  return input.slice(start, index).toLowerCase().replace(/\./g, '');
}

function isAbbreviation(input: string, index: number): boolean {
  const word = wordBefore(input, index);
  return word.length > 0 && ABBREVIATIONS.has(word);
}

/**
 * Dzieli wyjaśnienie na czytelne kroki. Granice wyznaczane są wyłącznie
 * w segmentach tekstowych, więc kropki i średniki wewnątrz wzorów oraz
 * przecinki dziesiętne nie rozcinają zadania.
 */
export function splitExplanationIntoSteps(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const { ranges } = scan(trimmed);
  const parts: string[] = [];

  let rangeIndex = 0;
  const isInsideMath = (index: number): boolean => {
    while (rangeIndex < ranges.length && ranges[rangeIndex].end <= index) {
      rangeIndex += 1;
    }
    const range = ranges[rangeIndex];
    return Boolean(range && range.start <= index && index < range.end);
  };

  let stepStart = 0;
  const pushStep = (end: number) => {
    const candidate = trimmed.slice(stepStart, end).trim();
    if (candidate) parts.push(candidate);
    stepStart = end;
  };

  let i = 0;
  while (i < trimmed.length) {
    if (isInsideMath(i)) {
      i += 1;
      continue;
    }

    const ch = trimmed[i];

    if (ch === '\n' || ch === '\r') {
      pushStep(i);
      i += 1;
      while (i < trimmed.length && (trimmed[i] === '\n' || trimmed[i] === '\r')) {
        i += 1;
      }
      stepStart = i;
      continue;
    }

    const isTerminator = ch === '.' || ch === ';' || ch === '!' || ch === '?';
    if (!isTerminator) {
      i += 1;
      continue;
    }

    const next = trimmed[i + 1];
    if (next !== undefined && !/\s/.test(next)) {
      i += 1;
      continue;
    }

    if (ch === '.' && isAbbreviation(trimmed, i)) {
      i += 1;
      continue;
    }

    let nextIndex = i + 1;
    while (nextIndex < trimmed.length && /\s/.test(trimmed[nextIndex])) {
      nextIndex += 1;
    }

    if (nextIndex >= trimmed.length) {
      i += 1;
      continue;
    }

    const nextChar = trimmed[nextIndex];
    const startsNewStep = NEXT_STEP_START.test(nextChar);
    const decimalContinuation =
      ch === '.' &&
      /\d/.test(trimmed[i - 1] ?? '') &&
      /\d/.test(nextChar);

    if (!startsNewStep || decimalContinuation) {
      i += 1;
      continue;
    }

    pushStep(i + 1);
    i = nextIndex;
  }

  pushStep(trimmed.length);

  // Numeracja typu „Krok 1.” należy do treści kolejnego kroku.
  const merged: string[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (STEP_PREFIX.test(part) && index + 1 < parts.length) {
      parts[index + 1] = `${part} ${parts[index + 1]}`;
      continue;
    }
    merged.push(part);
  }

  return merged.length > 0 ? merged : [trimmed];
}
