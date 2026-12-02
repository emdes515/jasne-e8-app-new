'use client';

import React from 'react';
import { Gamepad2, Brain, Zap, Link2, ListOrdered, Scale, Grid3x3 } from 'lucide-react';

const ENGINE_PREVIEWS: Array<{
  engineType: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { engineType: 'memory_match', label: 'Memory — pary i równoważności', icon: Brain },
  { engineType: 'speed_swipe', label: 'Szybkie Prawda / Fałsz', icon: Zap },
  { engineType: 'pair_connect', label: 'Łączenie własności i figur', icon: Link2 },
  { engineType: 'step_builder', label: 'Kolejność kroków i dowody', icon: ListOrdered },
  { engineType: 'scale_and_axis', label: 'Waga algebraiczna i oś', icon: Scale },
  { engineType: 'quick_calculation_grid', label: 'Siatki obliczeniowe', icon: Grid3x3 },
];

/**
 * Placeholder widoku „Gry” (PR-01). Pełny GamesHubView z katalogiem 20 gierek
 * dołącza w PR-04 — placeholder utrzymuje kontrakt nawigacji, motywu tokenów
 * i braku poziomego overflowu przy 320px.
 */
export function GamesHubPlaceholder() {
  return (
    <section aria-labelledby="games-hub-title" className="w-full max-w-full space-y-4 overflow-x-hidden">
      <div className="rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden="true"
            className="shrink-0 w-12 h-12 rounded-2xl bg-[var(--accent-primary)]/12 border border-[var(--border-subtle)] flex items-center justify-center"
          >
            <Gamepad2 className="w-6 h-6 text-[var(--accent-text)]" />
          </span>
          <div className="min-w-0">
            <h1
              id="games-hub-title"
              className="text-xl sm:text-2xl font-extrabold font-display text-[var(--text-primary)] leading-tight"
            >
              Gry matematyczne E8
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              20 gierek treningowych w 6 silnikach — na start jedną szybką rundą
              mieszana ze wszystkich działów. Sekcja jest już w budowie.
            </p>
          </div>
        </div>
        <p
          role="status"
          className="mt-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3.5 py-3 text-xs font-bold text-[var(--text-secondary)]"
        >
          Pełny katalog gier, XP i rekordy pojawią się w najbliższej aktualizacji.
          Do tego czasu trenuj dalej w trybie Nauka i Egzamin.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ENGINE_PREVIEWS.map(({ engineType, label, icon: Icon }) => (
          <div
            key={engineType}
            className="min-h-[64px] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-3.5 flex items-center gap-3"
          >
            <Icon aria-hidden="true" className="w-5 h-5 shrink-0 text-[var(--accent-text)]" />
            <span className="text-sm font-extrabold font-display text-[var(--text-primary)] leading-snug">
              {label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
