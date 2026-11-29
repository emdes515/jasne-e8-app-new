'use client';

import React, { useRef, useState } from 'react';
import { Keyboard, Delete } from 'lucide-react';
import { TactileButton } from '../ui/TactileButton';
import { useAppState } from '../../context/AppStateContext';

interface SmartMathKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  onSubmit?: () => void;
}

const DIGIT_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '⌫'];

export function SmartMathKeyboard({
  value,
  onChange,
  disabled = false,
  onSubmit,
}: SmartMathKeyboardProps) {
  const { playSound } = useAppState();
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFocus = () => {
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleKeyPress = (key: string) => {
    if (disabled) return;
    playSound('tap');
    if (key === '⌫') {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length < 24) {
      onChange(value + key);
    }
  };

  return (
    <div className="space-y-3">
      {/* Numeric Answer Input + System Keyboard Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor="numeric-math-input"
          className="text-xs font-extrabold font-display text-[var(--text-secondary)]"
        >
          Twoja odpowiedź liczbowa:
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
        inputMode={useSystemKeyboard ? 'text' : 'none'}
        disabled={disabled}
        value={value}
        onFocus={handleFocus}
        onChange={(e) => onChange(e.target.value)}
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
