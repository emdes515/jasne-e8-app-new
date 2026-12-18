'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { TaskOption } from '../../types/domain';
import { MathText } from '../ui/MathText';

interface AnswerOptionCardProps {
  option: TaskOption;
  selected: boolean;
  checkedState: 'idle' | 'correct' | 'wrong' | 'missed_correct';
  disabled: boolean;
  onSelect: (optionId: string) => void;
}

export function AnswerOptionCard({
  option,
  selected,
  checkedState,
  disabled,
  onSelect,
}: AnswerOptionCardProps) {
  const prefersReduced = useReducedMotion();

  // Tactile 3D: pierścień (inset) + dolna "warga" (0 3px 0) sterowane zmiennymi stanu.
  const getCardStyle = () => {
    if (checkedState === 'correct') {
      return 'bg-[var(--success)]/15 [--tile-ring:var(--success)] [--tile-edge:var(--success-edge)]';
    }
    if (checkedState === 'wrong') {
      return 'bg-[var(--danger)]/15 [--tile-ring:var(--danger)] [--tile-edge:var(--danger-edge)]';
    }
    if (checkedState === 'missed_correct') {
      return 'bg-[var(--success)]/10 [--tile-ring:var(--success)] [--tile-edge:var(--success-edge)]';
    }
    if (selected) {
      return 'bg-[var(--bg-elevated)] [--tile-ring:var(--accent-primary)] [--tile-edge:var(--accent-primary-edge)]';
    }
    return 'bg-[var(--bg-surface)] [--tile-ring:var(--border-subtle)] [--tile-edge:var(--border-3d-edge)] hover:[--tile-ring:var(--border-control)]';
  };

  const getBadgeStyle = () => {
    if (checkedState === 'correct' || checkedState === 'missed_correct') {
      return 'bg-[var(--success)] text-[var(--on-success)] border-[var(--success-edge)]';
    }
    if (checkedState === 'wrong') {
      return 'bg-[var(--danger)] text-[var(--on-danger)] border-[var(--danger-edge)]';
    }
    if (selected) {
      return 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)]';
    }
    return 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]';
  };

  const badgeLabel =
    option.id === 'TRUE'
      ? 'P'
      : option.id === 'FALSE'
      ? 'F'
      : option.id;

  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={() => !disabled && onSelect(option.id)}
      className={`relative w-full min-h-[52px] max-w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3.5 text-left select-none touch-manipulation shadow-[inset_0_0_0_2px_var(--tile-ring),0_3px_0_0_var(--tile-edge)] transition-[background-color,box-shadow,translate] duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none ${getCardStyle()} ${
        disabled
          ? 'cursor-default'
          : 'cursor-pointer active:translate-y-[2px] active:shadow-[inset_0_0_0_2px_var(--tile-ring),0_1px_0_0_var(--tile-edge)] motion-reduce:active:translate-y-0'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Letter / Check / X Square Badge */}
        <span
          className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center font-extrabold font-display text-sm shrink-0 transition-colors ${getBadgeStyle()}`}
        >
          {checkedState === 'correct' || checkedState === 'missed_correct' ? (
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 stroke-current"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <motion.path
                d="M5 13l4 4L19 7"
                initial={{ pathLength: prefersReduced ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.25 }}
              />
            </svg>
          ) : checkedState === 'wrong' ? (
            <X className="w-5 h-5" />
          ) : (
            badgeLabel
          )}
        </span>

        <div className="text-base font-bold text-[var(--text-primary)] min-w-0 [overflow-wrap:anywhere]">
          <MathText text={option.label} />
        </div>
      </div>

      {/* Golden +XP Particles flying up on correct answer (Choreography #4) */}
    </motion.button>
  );
}
