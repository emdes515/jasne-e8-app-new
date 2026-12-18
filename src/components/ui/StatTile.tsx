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
      className={`min-w-0 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] px-2 py-2.5 text-center ${className}`}
    >
      {icon && (
        <div className="flex justify-center mb-0.5 text-[var(--accent-text)]">
          {icon}
        </div>
      )}
      <div className="min-w-0 text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)] tabular-nums leading-tight break-words">
        {value}
      </div>
      <div className="min-w-0 text-[11px] font-semibold text-[var(--text-secondary)] mt-0.5 break-words">
        {label}
      </div>
    </div>
  );
}
