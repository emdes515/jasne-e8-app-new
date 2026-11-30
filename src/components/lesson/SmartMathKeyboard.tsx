'use client';

import React, { useRef, useState } from 'react';
import { Keyboard, Delete } from 'lucide-react';
import { TactileButton } from '../ui/TactileButton';
import { useAppState } from '../../context/AppStateContext';
import { clampSelection, insertRawText } from '../../lib/mathEditor';

interface SmartMathKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  onSubmit?: () => void;
  variant?: 'math' | 'plain';
}

const MAX_NUMERIC_LENGTH = 28;

const DIGIT_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '⌫'];

export function SmartMathKeyboard({
  value,
  onChange,
  disabled = false,
  onSubmit,
  variant = 'math',
}: SmartMathKeyboardProps) {
  const { playSound } = useAppState();
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: value.length,
    end: value.length,
  });

  const syncSelection = () => {
    const el = inputRef.current;
    if (!el || (typeof document !== 'undefined' && document.activeElement !== el)) return;
    selectionRef.current = {
      start: el.selectionStart ?? value.length,
      end: el.selectionEnd ?? value.length,
    };
  };

  const restoreCaret = (start: number, end: number) => {
    selectionRef.current = { start, end };
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || useSystemKeyboard) return;
      el.setSelectionRange(start, end);
    });
  };

  const handleFocus = () => {
    syncSelection();
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleKeyPress = (key: string) => {
    if (disabled) return;
    playSound('tap');

    const el = inputRef.current;
    const isFocused = typeof document !== 'undefined' && el !== null && document.activeElement === el;
    const rawStart = isFocused ? el.selectionStart ?? selectionRef.current.start : selectionRef.current.start;
    const rawEnd = isFocused ? el.selectionEnd ?? selectionRef.current.end : selectionRef.current.end;
    const { start, end } = clampSelection(value, rawStart, rawEnd);

    if (key === '⌫') {
      if (start !== end) {
        const nextText = value.slice(0, start) + value.slice(end);
        onChange(nextText);
        restoreCaret(start, start);
      } else if (start > 0) {
        const nextText = value.slice(0, start - 1) + value.slice(start);
        onChange(nextText);
        restoreCaret(start - 1, start - 1);
      }
      return;
    }

    const next = insertRawText({ text: value, start, end }, key, MAX_NUMERIC_LENGTH);
    onChange(next.text);
    restoreCaret(next.start, next.end);
  };

  const isMath = variant === 'math';

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor="numeric-math-input"
          className="text-xs font-extrabold font-display text-[var(--text-secondary)]"
        >
          {isMath ? 'Twoja odpowiedź:' : 'Twoja odpowiedź liczbowa:'}
        </label>

        <TactileButton
          variant="secondary"
          size="sm"
          onClick={() => {
            playSound('tap');
            setUseSystemKeyboard((prev) => !prev);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          className="self-start sm:self-auto"
        >
          <Keyboard className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>
            {useSystemKeyboard
              ? 'Klawiatura z cyframi'
              : 'Klawiatura systemowa'}
          </span>
        </TactileButton>
      </div>

      <input
        ref={inputRef}
        id="numeric-math-input"
        type="text"
        inputMode={useSystemKeyboard ? (isMath ? 'text' : 'numeric') : 'none'}
        disabled={disabled}
        value={value}
        onFocus={handleFocus}
        onClick={syncSelection}
        onKeyUp={syncSelection}
        onSelect={syncSelection}
        onChange={(e) => {
          onChange(e.target.value);
          selectionRef.current = {
            start: e.target.selectionStart ?? e.target.value.length,
            end: e.target.selectionEnd ?? e.target.value.length,
          };
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit && !disabled) {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder="Wpisz wynik, np. 10"
        className="w-full min-h-[54px] px-4 rounded-md bg-[var(--bg-elevated)] border-[1.5px] border-[var(--border-subtle)] focus:border-[var(--ink)] focus:outline-none text-lg font-extrabold font-display tabular-nums text-[var(--text-primary)]"
      />

      {/* Same cyfry; minus i przecinek wpisuje się z klawiatury systemowej */}
      {!useSystemKeyboard && (
        <div
          role="group"
          aria-label="Klawiatura z cyframi"
          className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] grid grid-cols-3 gap-2"
        >
          {DIGIT_KEYS.map((k) => (
            <TactileButton
              key={k}
              variant={k === '⌫' ? 'danger' : 'secondary'}
              size="sm"
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleKeyPress(k)}
              aria-label={k === '⌫' ? 'Usuń znak' : `Klawisz ${k}`}
              className={`text-base font-extrabold tabular-nums ${k === '0' ? 'col-span-2' : ''}`}
            >
              {k === '⌫' ? <Delete className="w-4 h-4" /> : k}
            </TactileButton>
          ))}
        </div>
      )}
    </div>
  );
}
