'use client';

import React, { useState } from 'react';
import { Calculator, BookType, Globe, ChevronDown, Check } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { SubjectId } from '../../types/domain';
import { SubjectBadgeSvg, SubjectFlagSvg } from '../brand/SubjectBadgeSvg';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';

export const SUBJECT_META: Record<
  SubjectId,
  {
    id: SubjectId;
    name: string;
    shortName: string; // below 430px: Mat., Pol., Ang.
    mediumName: string;
    accentColor: string;
    accentTextClass: string;
    statusLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  math: {
    id: 'math',
    name: 'Matematyka',
    shortName: 'Mat.',
    mediumName: 'Matma',
    accentColor: 'var(--accent-primary)',
    accentTextClass: 'text-[var(--on-accent)]',
    statusLabel: 'Lekcja i miniarkusz',
    icon: Calculator,
  },
  polish: {
    id: 'polish',
    name: 'Język polski',
    shortName: 'Pol.',
    mediumName: 'Polski',
    accentColor: 'var(--danger)',
    accentTextClass: 'text-[var(--on-danger)]',
    statusLabel: 'Plan działów',
    icon: BookType,
  },
  english: {
    id: 'english',
    name: 'Język angielski',
    shortName: 'Ang.',
    mediumName: 'Angielski',
    accentColor: 'var(--success)',
    accentTextClass: 'text-[var(--on-success)]',
    statusLabel: 'Plan działów',
    icon: Globe,
  },
};

export function SubjectSwitcher() {
  const {
    state,
    setSubject,
    lessonViewStage,
    abortActiveSession,
    playSound,
  } = useAppState();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pendingSubject, setPendingSubject] = useState<SubjectId | null>(null);

  const currentMeta = SUBJECT_META[state.activeSubject];

  const handleSelectSubject = (subId: SubjectId) => {
    if (subId === state.activeSubject) {
      setSheetOpen(false);
      return;
    }

    // If an active task session is currently open on screen, ask for confirmation (Section 6.2 & 6.5 Step C.4)
    if (lessonViewStage === 'tasks' && state.activeSession) {
      playSound('tap');
      setPendingSubject(subId);
      return;
    }

    setSubject(subId);
    setSheetOpen(false);
  };

  const confirmSwitchDuringSession = () => {
    if (!pendingSubject) return;
    setSubject(pendingSubject);
    abortActiveSession();
    setPendingSubject(null);
    setSheetOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSound('tap');
          setSheetOpen(true);
        }}
        aria-label={`Zmień przedmiot (obecnie ${currentMeta.name})`}
        className="min-h-[44px] min-w-[44px] px-1.5 min-[360px]:px-2.5 sm:px-3 rounded-xl bg-[var(--bg-elevated)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_3px_0_0_var(--border-3d-edge)] flex items-center gap-1.5 text-xs sm:text-sm font-extrabold font-display text-[var(--text-primary)] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[inset_0_0_0_2px_var(--accent-primary),0_3px_0_0_var(--border-3d-edge)] active:translate-y-[2px] active:shadow-[inset_0_0_0_2px_var(--border-subtle),0_1px_0_0_var(--border-3d-edge)] transition-[transform,box-shadow] duration-100 touch-manipulation select-none cursor-pointer shrink-0"
      >
        <SubjectBadgeSvg
          subject={state.activeSubject}
          size={22}
          className="w-[22px] h-[22px] sm:w-6 sm:h-6"
        />
        {/* Below 430px shows Mat./Pol./Ang., >= 430px shows Matma/Polski/Angielski */}
        <span className="inline min-[430px]:hidden">{currentMeta.shortName}</span>
        <span className="hidden min-[430px]:inline">{currentMeta.mediumName}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
      </button>

      <BottomSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setPendingSubject(null);
        }}
        title="Wybierz przedmiot"

      >
        {pendingSubject ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)]">
              <h3 className="text-base font-extrabold font-display mb-1">
                Zmienić przedmiot w trakcie sesji?
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Twój dotychczasowy postęp w lekcji zostanie zapisany w tle i
                będziesz mógł do niego wrócić w dowolnej chwili przyciskiem
                „Kontynuuj” na ekranie Start.
              </p>
            </div>
            <div className="flex gap-3">
              <TactileButton
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setPendingSubject(null)}
              >
                Zostań w lekcji
              </TactileButton>
              <TactileButton
                variant="primary"
                size="md"
                fullWidth
                onClick={confirmSwitchDuringSession}
              >
                Przełącz przedmiot
              </TactileButton>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {(['math', 'polish', 'english'] as SubjectId[]).map((subId) => {
              const meta = SUBJECT_META[subId];
              const isSelected = state.activeSubject === subId;

              return (
                <button
                  key={subId}
                  type="button"
                  onClick={() => handleSelectSubject(subId)}
                  aria-pressed={isSelected}
                  className={`w-full min-w-0 text-left p-3 min-[360px]:p-3.5 sm:p-4 rounded-2xl flex items-center justify-between gap-2.5 min-[360px]:gap-3 transition-[transform,box-shadow] duration-100 touch-manipulation select-none cursor-pointer active:translate-y-[2px] ${
                    isSelected
                      ? 'bg-[var(--bg-elevated)] shadow-[inset_0_0_0_2px_var(--accent-primary),0_4px_0_0_var(--accent-primary-edge)] active:shadow-[inset_0_0_0_2px_var(--accent-primary),0_2px_0_0_var(--accent-primary-edge)]'
                      : 'bg-[var(--bg-surface)] shadow-[inset_0_0_0_2px_var(--border-subtle),0_4px_0_0_var(--border-3d-edge)] active:shadow-[inset_0_0_0_2px_var(--border-subtle),0_2px_0_0_var(--border-3d-edge)] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[inset_0_0_0_2px_var(--text-secondary),0_4px_0_0_var(--border-3d-edge)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-[360px]:gap-3.5 min-w-0">
                    <SubjectBadgeSvg subject={subId} size={46} className="shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-extrabold font-display text-[var(--text-primary)] leading-tight break-words min-w-0">
                          {meta.name}
                        </span>
                        {subId !== 'math' && (
                          <span className="shrink-0 inline-flex" aria-hidden="true">
                            <SubjectFlagSvg subject={subId} width={20} height={14} />
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-[var(--text-secondary)] truncate">
                        {meta.statusLabel}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="w-7 h-7 rounded-xl bg-[var(--accent-primary)] shadow-[inset_0_0_0_2px_var(--accent-primary-edge),0_2px_0_0_var(--accent-primary-edge)] text-[var(--on-accent)] flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 stroke-[2.75]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </BottomSheet>
    </>
  );
}
