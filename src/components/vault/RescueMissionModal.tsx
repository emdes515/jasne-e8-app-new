'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Check, Clock, Coins, Crown } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { HEART_REFILL_PRICE, MAX_FREE_RESCUE_PER_DAY, MAX_HEARTS } from '../../lib/gamification';
import { formatHeartCountdown } from '../../lib/lumiCopy';
import { getRescueTaskIds } from '../../lib/rescueMission';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';

function formatMissionsLabel(count: number): string {
  if (count === 1) return 'misja';
  if (count >= 2 && count <= 4) return 'misje';
  return 'misji';
}

export function RescueMissionModal() {
  const {
    state,
    rescueModalOpen,
    setRescueModalOpen,
    secondsToNextHeart,
    startPracticeSession,
    buyHeartWithCoins,
    openLessonTheory,
  } = useAppState();

  if (!rescueModalOpen) return null;

  const heartsFull = state.hearts >= MAX_HEARTS;
  const missionsLeft = Math.max(0, MAX_FREE_RESCUE_PER_DAY - state.rescueMissionsCompletedToday);
  const progress = state.rescueMissionCurrentProgress;
  const taskCount = getRescueTaskIds(state).length;
  const missingCoins = Math.max(0, HEART_REFILL_PRICE - state.coins);
  const nextHeart = secondsToNextHeart === null
    ? 'Serca odnawiają się automatycznie.'
    : `Kolejne serce za ${formatHeartCountdown(secondsToNextHeart)}`;

  return (
    <BottomSheet open onClose={() => setRescueModalOpen(false)} title="Serca i Misja ratunkowa" maxWidthClass="max-w-lg">
      <div className="space-y-3.5">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-[0_2px_0_0_var(--border-3d-edge)] sm:px-4">
          <div className="shrink-0" aria-hidden="true">
            <LumiMascot mood={heartsFull ? 'happy' : 'supportive'} loadout={state.loadout} size="sm" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-base font-extrabold tabular-nums font-display">
              <span aria-hidden="true"><TactileHeartIcon size={20} variant={state.hearts === 0 ? 'cracked' : 'full'} /></span>
              <span>{heartsFull ? 'Masz pełny zapas serc' : `Serca ${state.hearts}/${MAX_HEARTS}`}</span>
            </div>
            {!heartsFull && (
              <p className="flex items-center gap-1.5 text-sm tabular-nums text-[var(--text-secondary)]">
                <Clock size={15} className="shrink-0 text-[var(--info-text)]" aria-hidden="true" />
                {nextHeart}
              </p>
            )}
          </div>
        </div>

        {!heartsFull && (
          <>
            <section className="space-y-3 rounded-2xl border border-[var(--info)]/40 bg-[var(--bg-elevated)] p-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)] sm:p-4" aria-labelledby="rescue-mission-title">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 id="rescue-mission-title" className="text-lg font-extrabold tracking-tight">Odzyskaj serce w powtórce</h3>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">Rozwiąż poprawnie dwa różne zadania.</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-extrabold text-[var(--info-text)]">
                  <span aria-hidden="true"><TactileHeartIcon size={14} /></span> +1 serce
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs font-bold text-[var(--text-secondary)] tabular-nums">
                  <span>Poprawne zadania {progress}/2</span>
                  <span>Dostępne dziś: {missionsLeft}/{MAX_FREE_RESCUE_PER_DAY} {formatMissionsLabel(missionsLeft)}</span>
                </div>
                <div aria-hidden="true" className="grid grid-cols-2 gap-2">
                  {[1, 2].map((step) => (
                    <div key={step} className={`grid h-8 place-items-center rounded-xl border text-xs font-extrabold ${progress >= step
                      ? 'border-[var(--success)]/50 bg-[var(--success)]/12 text-[var(--success-text)]'
                      : 'border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}>
                      {progress >= step ? <Check size={15} /> : step}
                    </div>
                  ))}
                </div>
              </div>

              {missionsLeft === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">Na dziś to wszystkie misje. Kolejne wrócą jutro.</p>
              ) : taskCount === 0 ? (
                <>
                  <p className="text-sm text-[var(--text-secondary)]">Nie masz więcej zadań w Banku błędów ani Zapisanych. W międzyczasie powtórz teorię.</p>
                  <TactileButton variant="secondary" size="md" fullWidth onClick={() => {
                    setRescueModalOpen(false);
                    openLessonTheory();
                  }} className="touch-manipulation">
                    <BookOpen size={17} aria-hidden="true" /> Otwórz teorię
                  </TactileButton>
                </>
              ) : (
                <>
                  {taskCount < 2 - progress && (
                    <p className="text-sm text-[var(--text-secondary)]">Jedno zadanie czeka już teraz. Do pełnego serca dorzuć jeszcze jedno inne.</p>
                  )}
                  <TactileButton variant="info" size="md" fullWidth onClick={() => startPracticeSession('rescue')} className="touch-manipulation">
                    {progress ? 'Kontynuuj misję' : 'Rozpocznij darmową misję'} <ArrowRight size={18} aria-hidden="true" />
                  </TactileButton>
                  <Link
                    href="/pro"
                    className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[background-color,border-color,box-shadow,translate] duration-100 hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] motion-safe:active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none touch-manipulation"
                  >
                    <span className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
                      <Crown size={17} className="shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                      Nielimitowane serca z Pass E8 Pro
                    </span>
                    <span className="text-sm font-bold text-[var(--accent-text)]">Odbierz dostęp Pro</span>
                  </Link>
                </>
              )}
            </section>

            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 shadow-[0_2px_0_0_var(--border-3d-edge)] sm:p-4" aria-labelledby="rescue-coins-title">
              <div>
                <h3 id="rescue-coins-title" className="flex items-center gap-2 text-sm font-extrabold">
                  <Coins size={17} className="text-[var(--accent-text)]" aria-hidden="true" />
                  Serce za monety z gry
                </h3>
                <p className="mt-1 text-xs tabular-nums text-[var(--text-secondary)]">
                  Koszt: {HEART_REFILL_PRICE} monet, masz {state.coins}
                </p>
              </div>
              {missingCoins > 0 ? (
                <p className="text-xs font-bold text-[var(--text-secondary)]">Brakuje {missingCoins} monet</p>
              ) : (
                <TactileButton variant="secondary" size="sm" onClick={buyHeartWithCoins} className="touch-manipulation">
                  Wymień {HEART_REFILL_PRICE} monet
                </TactileButton>
              )}
            </section>
          </>
        )}
      </div>
    </BottomSheet>
  );
}