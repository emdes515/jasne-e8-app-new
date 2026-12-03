import React from 'react';

export interface StatTileProps {
  /** Wartość główna, np. „14", „32 pkt", „15 min". */
  value: React.ReactNode;
  /** Krótka etykieta pod wartością, np. „zadań". */
  label: string;
  /** Opcjonalna ikona nad wartością. */
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Wspólny kafelek statystyki (liczba + etykieta) dla arkuszy CKE,
 * mini-arkusza, podsumowania egzaminu i rankingu.
 */
export function StatTile({ value, label, icon, className = '' }: StatTileProps) {
  return (
    <div
      className={`rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-2.5 text-center ${className}`}
    >
      {icon && (
        <div className="flex justify-center mb-0.5 text-[var(--accent-text)]">
          {icon}
        </div>
      )}
      <div className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] tabular-nums leading-tight">
        {value}
      </div>
      <div className="text-[11px] font-semibold text-[var(--text-secondary)] mt-0.5">
        {label}
      </div>
    </div>
  );
}
