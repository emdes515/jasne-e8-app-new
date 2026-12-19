'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  ShieldAlert,
  Play,
  Timer,
  Trash2,
  Star,
  BookOpen,
  ClipboardCheck,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  contentRegistry,
  SUBJECT_CHAPTERS,
  useContentRegistryVersion,
} from '../../services/content/contentRegistry';
import { SubjectId, TaskDefinition } from '../../types/domain';
import { MAX_FREE_RESCUE_PER_DAY, MAX_HEARTS } from '../../lib/gamification';
import type { GamesReturnContext } from '../layout/gameNavigation';
import {
  SPRING_SNAPPY,
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
} from '../../lib/motionPresets';
import { SUBJECT_META } from '../layout/SubjectSwitcher';
import { formatPolishMistakeCount } from '../layout/gameNavigation';
import { useReturnFocus } from '../layout/useReturnFocus';
import { triggerHaptic } from '../../lib/haptics';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import { TactileHeartIcon } from '../ui/TactileHeartIcon';

export interface VaultViewProps {
  returnContext?: GamesReturnContext | null;
  onReturnContextRestored?: () => void;
}

/** Tactile 3D: miękka krawędź (lip) kart i pigułek, bez poziomego wystawania. */
const CARD_LIP = 'shadow-[0_3px_0_0_var(--border-3d-edge)]';
const PILL_LIP =
  'touch-manipulation select-none shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[background-color,color,border-color,box-shadow,translate] duration-100 active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] motion-reduce:transition-none motion-reduce:active:translate-y-0';

/** Polska odmiana: 1 zadanie, 2 do 4 zadania, 5 i więcej zadań. */
function formatQuickDrillTaskCount(count: number): string {
  if (count === 1) return '1 zadanie';
  if (count >= 2 && count <= 4) return `${count} zadania`;
  return `${count} zadań`;
}

export function VaultView({
  returnContext,
  onReturnContextRestored,
}: VaultViewProps = {}) {
  const {
    state,
    startPracticeSession,
    removeSavedTask,
    setRescueModalOpen,
    openLessonTheory,
    setActiveTab,
    playSound,
  } = useAppState();

  const registryVersion = useContentRegistryVersion();
  useEffect(() => {
    void contentRegistry.ensureAllSubjectsLoaded();
  }, []);

  useReturnFocus(returnContext, onReturnContextRestored);

  const [vaultTab, setVaultTab] = useState<'saved' | 'bank'>('saved');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');

  const subjectSaved = [...state.savedTasks]
    .sort((a, b) => b.savedAt - a.savedAt)
    .filter(
      (entry) =>
        subjectFilter === 'all' || entry.subjectId === subjectFilter
    );

  const subjectBank = [...state.mistakeBank]
    .sort((a, b) => b.lastMistakeAt - a.lastMistakeAt)
    .filter(
      (entry) =>
        subjectFilter === 'all' || entry.subjectId === subjectFilter
    );

  // Szybkie filtry działów: pokazujemy je tylko, gdy lista aktywnej zakładki
  // obejmuje co najmniej dwa działy. Liczniki liczą się po filtrze przedmiotu.
  void registryVersion;
  const tabEntries = vaultTab === 'saved' ? subjectSaved : subjectBank;
  const chapterCounts = new Map<string, number>();
  for (const entry of tabEntries) {
    const chapterId = contentRegistry.getTaskById(entry.taskId)?.chapterId;
    if (chapterId) chapterCounts.set(chapterId, (chapterCounts.get(chapterId) ?? 0) + 1);
  }
  const chapterOrder = Object.values(SUBJECT_CHAPTERS).flat();
  const chapterChips =
    chapterCounts.size < 2
      ? []
      : [...chapterCounts]
          .map(([id, count]) => {
            const index = chapterOrder.findIndex((chapter) => chapter.chapterId === id);
            const descriptor = index >= 0 ? chapterOrder[index] : undefined;
            return {
              id,
              count,
              index: index >= 0 ? index : Number.MAX_SAFE_INTEGER,
              label: descriptor ? `Dział ${descriptor.chapterNumber}` : 'Inny dział',
              fullTitle: descriptor?.title ?? id,
            };
          })
          .sort((a, b) => a.index - b.index);
  // Wybrany dział, który zniknął z listy (np. po zmianie przedmiotu), liczy się jako „wszystkie”.
  const activeChapter = chapterChips.some((chip) => chip.id === chapterFilter)
    ? chapterFilter
    : 'all';
  const matchesChapter = (taskId: string) =>
    activeChapter === 'all' ||
    contentRegistry.getTaskById(taskId)?.chapterId === activeChapter;

  const filteredSaved = subjectSaved.filter((entry) => matchesChapter(entry.taskId));
  const filteredBank = subjectBank.filter((entry) => matchesChapter(entry.taskId));
  const filtersActive = subjectFilter !== 'all' || activeChapter !== 'all';
  const resetFilters = () => {
    setSubjectFilter('all');
    setChapterFilter('all');
  };

  // Sesja „Popraw 3 błędy”: najświeższe błędy z aktywnych filtrów
  const REVIEW_BATCH_SIZE = 3;
  const reviewCandidates = filteredBank
    .filter((entry) => contentRegistry.getTaskById(entry.taskId))
    .slice(0, REVIEW_BATCH_SIZE);
  const reviewTaskIds = reviewCandidates.map((entry) => entry.taskId);
  const reviewMasterySum = reviewCandidates.reduce(
    (sum, entry) => sum + entry.correctStreak,
    0
  );
  const reviewMasteryTarget = reviewCandidates.length * 2;

  const handleStartReviewSession = () => {
    triggerHaptic('tap');
    startPracticeSession('bank', subjectFilter, reviewTaskIds);
  };

  // „Szybka powtórka (3)”: błędy mają pierwszeństwo, resztę dopełniają zapisane
  // zadania. Działa też, gdy Bank Błędów jest pusty, a zakładki nie.
  const SPRINT_SIZE = 3;
  const sprintIds: string[] = [];
  let sprintMistakes = 0;
  for (const [entries, isMistake] of [
    [filteredBank, true],
    [filteredSaved, false],
  ] as const) {
    for (const entry of entries) {
      if (sprintIds.length >= SPRINT_SIZE) break;
      if (sprintIds.includes(entry.taskId) || !contentRegistry.getTaskById(entry.taskId)) continue;
      sprintIds.push(entry.taskId);
      if (isMistake) sprintMistakes += 1;
    }
  }
  // Gdy sprint to dokładnie te same zadania co „Popraw błędy”, drugi przycisk byłby dublem.
  const sprintDuplicatesReview =
    sprintIds.length === reviewTaskIds.length &&
    sprintIds.every((id, index) => id === reviewTaskIds[index]);
  const showSprint = sprintIds.length > 0 && !sprintDuplicatesReview;

  const handleStartSprint = () => {
    triggerHaptic('tap');
    startPracticeSession(sprintMistakes > 0 ? 'bank' : 'saved', subjectFilter, sprintIds);
  };

  // „Rozgrzewka 60 s”: 5 zadań zamkniętych z działów aktywnego przedmiotu.
  // Pula jest czysta (bez losowania), tasowanie i wybór 5 zadań dzieją się
  // w momencie kliknięcia, dzięki czemu każda rozgrzewka ma świeży zestaw.
  const QUICK_DRILL_SIZE = 5;
  const quickDrillPool = useMemo(() => {
    void registryVersion; // wymuś przebudowanie puli po doładowaniu paczek treści
    const subjects: readonly SubjectId[] =
      subjectFilter === 'all' ? ['math', 'polish', 'english'] : [subjectFilter];
    return subjects
      .filter((subject) => contentRegistry.isSubjectLoaded(subject))
      .flatMap((subject) => contentRegistry.getFilteredTasks(subject, {}))
      .filter((task) => task.type !== 'open');
  }, [subjectFilter, registryVersion]);

  const handleStartQuickDrill = () => {
    triggerHaptic('tap');
    const byChapter = new Map<string, TaskDefinition[]>();
    for (const task of quickDrillPool) {
      const bucket = byChapter.get(task.chapterId ?? task.id);
      if (bucket) bucket.push(task);
      else byChapter.set(task.chapterId ?? task.id, [task]);
    }
    const chapterGroups = [...byChapter.values()];
    for (const group of chapterGroups) {
      for (let i = group.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [group[i], group[j]] = [group[j], group[i]];
      }
    }
    const picked: string[] = [];
    let cursor = 0;
    while (picked.length < QUICK_DRILL_SIZE && chapterGroups.length > 0) {
      const task = chapterGroups[cursor % chapterGroups.length].shift();
      if (task) picked.push(task.id);
      cursor += 1;
    }
    startPracticeSession('saved', subjectFilter, picked);
  };

  const subjectScopeLabel =
    subjectFilter === 'all' ? 'Wszystkie przedmioty' : SUBJECT_META[subjectFilter].name;
  const drillCount = Math.min(QUICK_DRILL_SIZE, quickDrillPool.length);
  const reviewLabel =
    reviewCandidates.length === 1 ? 'Popraw błąd' : `Popraw ${reviewCandidates.length} błędy`;
  const sprintLabel = `Szybka powtórka (${sprintIds.length})`;
  // Jeden dominujący cel biletu: błędy, potem sprint, na końcu rozgrzewka.
  const heroMode: 'review' | 'sprint' | 'drill' =
    reviewCandidates.length > 0 ? 'review' : showSprint ? 'sprint' : 'drill';
  const heroTitle =
    reviewCandidates.length === 1
      ? 'Popraw 1 błąd'
      : reviewCandidates.length > 1
        ? `Popraw ${reviewCandidates.length} błędy`
        : filteredBank.length > 0
          ? 'Zadania są chwilowo niedostępne'
          : showSprint
            ? 'Bank błędów jest czysty, czas na sprint'
            : 'Bank błędów jest czysty, czas na rozgrzewkę';
  const heroPrimary =
    heroMode === 'review'
      ? { label: reviewLabel, onClick: handleStartReviewSession, disabled: false }
      : heroMode === 'sprint'
        ? { label: sprintLabel, onClick: handleStartSprint, disabled: false }
        : {
            label: 'Rozgrzewka 60 s',
            onClick: handleStartQuickDrill,
            disabled: quickDrillPool.length === 0,
          };
  const vaultTabs = [
    {
      id: 'saved',
      label: 'Zapisane',
      Icon: Bookmark,
      iconIdle: 'text-[var(--accent-text)]',
      count: state.savedTasks.length,
      ariaLabel: `Zapisane: ${state.savedTasks.length} zadań`,
      countAria: `${state.savedTasks.length} zapisanych`,
    },
    {
      id: 'bank',
      label: 'Bank błędów',
      Icon: ShieldAlert,
      iconIdle: 'text-[var(--danger)]',
      count: state.mistakeBank.length,
      ariaLabel: `Bank błędów: ${state.mistakeBank.length} zadań`,
      countAria: `${state.mistakeBank.length} błędów`,
    },
  ] as const;

  return (
    <motion.div
      variants={STAGGER_CONTAINER_VARIANTS}
      initial={false}
      animate="visible"
      className="space-y-5"
    >
      {/* Top 2-state Switcher with Shared layoutId Capsule: Zapisane (N) | Bank błędów (M) */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        className={`study-panel p-4 sm:p-5 space-y-4 min-w-0 ${CARD_LIP}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="page-heading">
              Powtórki
            </h1>
          </div>

          {state.hearts < MAX_HEARTS && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                role="status"
                aria-label={`Serca: ${state.hearts} z ${MAX_HEARTS}. Misja ratunkowa: ${state.rescueMissionCurrentProgress} z 2 zadań, dziś ukończono ${state.rescueMissionsCompletedToday} z ${MAX_FREE_RESCUE_PER_DAY}.`}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums ${state.hearts === 0 ? 'bg-[var(--danger)]/15 border-2 border-[var(--danger)]/45 text-[var(--danger-text)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'}`}
              >
                <TactileHeartIcon
                  size={16}
                  variant={state.hearts > 0 ? 'full' : 'cracked'}
                />
                <span>
                  Serca {state.hearts}/{MAX_HEARTS}, misja{' '}
                  {state.rescueMissionCurrentProgress}/2
                </span>
              </span>

              <TactileButton
                variant={state.hearts === 0 ? 'danger' : 'info'}
                size={state.hearts === 0 ? 'md' : 'sm'}
                onClick={() => setRescueModalOpen(true)}
                className="touch-manipulation"
              >
                <span>{state.hearts === 0 ? 'Odzyskaj serca' : 'Misja ratunkowa'}</span>
              </TactileButton>
            </div>
          )}
        </div>

        {/* Segmented Control: aktywna zakładka to wypukły klawisz 3D z twardą dolną krawędzią */}
        <div
          role="tablist"
          aria-label="Tryb powtórek"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 pb-2"
        >
          {vaultTabs.map((tab) => {
            const active = vaultTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={tab.ariaLabel}
                onClick={() => {
                  triggerHaptic('tap');
                  playSound('tabSwitch');
                  setVaultTab(tab.id);
                  setChapterFilter('all');
                }}
                className="relative flex min-h-[46px] min-w-0 cursor-pointer touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 font-display text-xs font-extrabold transition-[translate] duration-100 active:translate-y-[2px] motion-reduce:transition-none motion-reduce:active:translate-y-0 min-[380px]:px-3 sm:gap-2 sm:px-4 sm:text-sm"
              >
                {active && (
                  <motion.span
                    layoutId="vault-main-capsule"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
                  />
                )}
                <tab.Icon
                  aria-hidden="true"
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active ? 'text-[var(--on-accent)]' : tab.iconIdle
                  }`}
                />
                <span
                  className={`relative z-10 ${
                    active ? 'text-[var(--on-accent)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </span>
                {/* Licznik: ukryty poniżej 380px, żeby etykieta nigdy się nie ucinała. */}
                <span
                  aria-label={tab.countAria}
                  className={`relative z-10 hidden min-[380px]:inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                    active
                      ? 'bg-[var(--on-accent)]/20 text-[var(--on-accent)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subject Filter Pills */}
        <div
          role="group"
          aria-label="Filtr przedmiotu"
          className="flex flex-wrap items-center gap-x-1.5 gap-y-2 pb-0.5"
        >
          {(
            [
              { id: 'all', label: 'Wszystkie' },
              { id: 'math', label: 'Matematyka' },
              { id: 'polish', label: 'Polski' },
              { id: 'english', label: 'Angielski' },
            ] as const
          ).map((f) => {
            const active = subjectFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  triggerHaptic('tap');
                  playSound('tap');
                  setSubjectFilter(f.id);
                  setChapterFilter('all');
                }}
                className={`min-h-[44px] max-w-full px-3.5 rounded-xl border text-center text-xs font-extrabold font-display cursor-pointer ${PILL_LIP} ${
                  active
                    ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg-canvas)]/40 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Szybkie filtry działów (tylko gdy lista obejmuje 2 lub więcej działów) */}
        {chapterChips.length > 0 && (
          <div
            role="group"
            aria-label="Filtr działu"
            className="flex flex-wrap items-center gap-x-1.5 gap-y-2 pb-0.5"
          >
            {[{ id: 'all', label: 'Wszystkie działy', count: tabEntries.length, fullTitle: 'Wszystkie działy' }, ...chapterChips].map(
              (chip) => {
                const active = activeChapter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${chip.fullTitle}: ${chip.count} zadań`}
                    title={chip.fullTitle}
                    onClick={() => {
                      triggerHaptic('tap');
                      playSound('tap');
                      setChapterFilter(chip.id);
                    }}
                    className={`min-h-[44px] max-w-full px-3 rounded-xl border text-center text-xs font-extrabold font-display tabular-nums cursor-pointer [overflow-wrap:anywhere] ${PILL_LIP} ${
                      active
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary-edge)] text-[var(--on-accent)]'
                        : 'bg-[var(--bg-canvas)]/40 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {chip.label} ({chip.count})
                  </button>
                );
              }
            )}
          </div>
        )}

        <p
          role="status"
          className="text-xs font-bold text-[var(--text-secondary)] tabular-nums [overflow-wrap:anywhere]"
        >
          {vaultTab === 'saved' ? 'Zapisane' : 'Błędy'}:{' '}
          {filtersActive
            ? `${(vaultTab === 'saved' ? filteredSaved : filteredBank).length} z ${
                vaultTab === 'saved' ? state.savedTasks.length : state.mistakeBank.length
              }`
            : tabEntries.length}
        </p>
      </motion.section>

      {/* Bilet powtórek: jeden dominujący cel (błędy, sprint albo rozgrzewka) i jeden główny CTA.
          Styl jak bilet „Następny krok” na Starcie: obrys 2 px, twarda dolna krawędź, perforacja. */}
      <motion.section
        variants={STAGGER_ITEM_VARIANTS}
        aria-labelledby="vault-review-session-heading"
        className="relative min-w-0 overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-primary)_12%,var(--bg-surface))_0%,var(--bg-surface)_62%)] shadow-[inset_0_0_0_2px_var(--accent-primary),inset_0_4px_0_0_rgb(255_255_255/0.07),0_6px_0_0_var(--accent-primary-edge)]"
      >
        <div className="min-w-0 space-y-3 p-4 sm:p-5 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)]/70 px-2.5 py-1 text-xs font-extrabold font-display text-[var(--text-primary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
              <ShieldAlert
                className="h-3.5 w-3.5 shrink-0 text-[var(--danger)]"
                aria-hidden="true"
              />
              <span className="min-w-0">{subjectScopeLabel}</span>
            </span>
            <span className="inline-flex min-w-0 items-center rounded-xl px-2 py-1 text-xs font-bold tabular-nums text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]">
              {formatPolishMistakeCount(filteredBank.length)}
            </span>
          </div>

          <h2
            id="vault-review-session-heading"
            className="font-display text-[1.3125rem] font-extrabold leading-[1.18] tracking-[-0.025em] text-balance text-[var(--text-primary)] min-[390px]:text-[1.4375rem] sm:text-[1.75rem]"
          >
            {heroTitle}
          </h2>

          <p className="text-sm leading-snug text-[var(--text-secondary)]">
            {heroMode === 'review'
              ? 'Zacznij od najnowszych. Dwie dobre odpowiedzi z rzędu i zadanie znika z Banku.'
              : filteredBank.length > 0
                ? 'Treść zadań z Banku wczytuje się dłużej. Spróbuj za chwilę albo zrób rozgrzewkę.'
                : heroMode === 'sprint'
                  ? 'Trzy szybkie zadania z zapisanych. Bez presji, w kilka minut.'
                  : quickDrillPool.length > 0
                    ? `${formatQuickDrillTaskCount(drillCount)} z działów wybranego przedmiotu. Krótka rozgrzewka, zanim wrócisz do nauki.`
                    : 'Zadania się jeszcze wczytują. Spróbuj za chwilę.'}
          </p>

          {heroMode === 'review' && (
            <div
              role="status"
              aria-label={`Postęp opanowania wybranych zadań: ${reviewMasterySum} z ${reviewMasteryTarget} poprawnych z rzędu.`}
              className="flex flex-wrap items-center gap-1.5"
            >
              {reviewCandidates.map((entry) => {
                const task = contentRegistry.getTaskById(entry.taskId);
                return (
                  <span
                    key={entry.key}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-extrabold tabular-nums text-[var(--text-secondary)] shadow-[inset_0_0_0_1.5px_var(--border-subtle)]"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        entry.correctStreak > 0
                          ? 'fill-[var(--success)] text-[var(--success)]'
                          : 'text-[var(--text-secondary)]/35'
                      }`}
                      aria-hidden="true"
                    />
                    {entry.correctStreak}/2
                    <span className="sr-only">{task ? ` ${task.topicTag}` : ''}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Odcinek biletu: linia perforacji oddziela informację od akcji. */}
        <div className="relative space-y-2.5 border-t-2 border-dashed border-[color-mix(in_srgb,var(--accent-primary)_45%,transparent)] px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
          <span
            aria-hidden="true"
            className="absolute -left-3 -top-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--accent-primary)]"
          />
          <span
            aria-hidden="true"
            className="absolute -right-3 -top-3 size-6 rounded-full bg-[var(--bg-canvas)] shadow-[inset_0_0_0_2px_var(--accent-primary)]"
          />
          <TactileButton
            variant="primary"
            size="lg"
            disabled={heroPrimary.disabled}
            onClick={heroPrimary.onClick}
            className="min-h-[44px] w-full touch-manipulation sm:w-auto sm:min-w-[16rem]"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>{heroPrimary.label}</span>
          </TactileButton>

          {heroMode !== 'drill' && (
            <div className="flex flex-col gap-2 min-[390px]:flex-row min-[390px]:flex-wrap">
              {heroMode === 'review' && showSprint && (
                <TactileButton
                  variant="secondary"
                  size="sm"
                  onClick={handleStartSprint}
                  className="w-full touch-manipulation min-[390px]:w-auto"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>{sprintLabel}</span>
                </TactileButton>
              )}
              <TactileButton
                variant="secondary"
                size="sm"
                disabled={quickDrillPool.length === 0}
                onClick={handleStartQuickDrill}
                className="w-full touch-manipulation min-[390px]:w-auto"
              >
                <Timer className="h-4 w-4" aria-hidden="true" />
                <span>Rozgrzewka 60 s</span>
              </TactileButton>
            </div>
          )}
        </div>
      </motion.section>

      {/* Tab 1: Saved Tasks View */}
      {vaultTab === 'saved' && (
        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="space-y-4"
        >
          {filteredSaved.length > 0 ? (
            <>
              <div className={`p-4 study-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 ${CARD_LIP}`}>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                    Trening z zapisanych zadań
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Trenujesz wyłącznie na zapisanych zadaniach (50% zwykłego XP).
                  </p>
                </div>
                <TactileButton
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    startPracticeSession('saved', subjectFilter);
                  }}
                  className="shrink-0 w-full sm:w-auto touch-manipulation"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Rozwiąż zapisane ({filteredSaved.length})</span>
                </TactileButton>
              </div>

              <div className="space-y-3.5 pb-[3px]">
                {filteredSaved.map((entry) => {
                  const task = contentRegistry.getTaskById(entry.taskId);
                  if (!task) return null;
                  const subMeta = SUBJECT_META[entry.subjectId];

                  return (
                    <div
                      key={entry.key}
                      className={`p-4 study-panel flex items-start justify-between gap-3 min-w-0 ${CARD_LIP}`}
                    >
                      <div className="space-y-1.5 min-w-0 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="text-[var(--accent-text)]">
                            {subMeta.name}
                          </span>
                          <span>{task.topicTag}</span>
                        </div>
                        <div className="text-sm font-bold text-[var(--text-primary)] leading-relaxed">
                          <MathText text={task.prompt} />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeSavedTask(entry.key)}
                        aria-label={`Usuń zakładkę zadania ${task.topicTag}`}
                        className={`min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer shrink-0 ${PILL_LIP}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : state.savedTasks.length > 0 ? (
            <div className={`study-panel p-5 sm:p-8 text-center space-y-4 min-w-0 ${CARD_LIP}`}>
              <div>
                <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  Brak zapisanych zadań w tym filtrze
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-sm mx-auto">
                  Masz {state.savedTasks.length} zapisanych w sumie. Pokaż wszystkie, żeby je zobaczyć.
                </p>
              </div>
              <TactileButton
                variant="primary"
                size="md"
                onClick={() => {
                  triggerHaptic('tap');
                  resetFilters();
                }}
                className="w-full sm:w-auto touch-manipulation"
              >
                <span>Pokaż wszystkie</span>
              </TactileButton>
            </div>
          ) : (
            <div className={`study-panel p-5 sm:p-8 text-center space-y-4 min-w-0 ${CARD_LIP}`}>
              <div className="flex justify-center">
                <LumiMascot
                  mood="supportive"
                  loadout={state.loadout}
                  size="md"
                />
              </div>
              <div>
                <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  Nic tu jeszcze nie ma
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-sm mx-auto">
                  Gdy trafisz na trudne zadanie w lekcji albo mini-arkuszu,
                  kliknij „Zapisz do powtórki”. Wrócisz do niego tutaj.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <TactileButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    setActiveTab('learn');
                    openLessonTheory();
                  }}
                  className="w-full sm:w-auto touch-manipulation"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Otwórz lekcję</span>
                </TactileButton>
                <TactileButton
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    setActiveTab('exam');
                  }}
                  className="w-full sm:w-auto touch-manipulation"
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Zrób mini-arkusz</span>
                </TactileButton>
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* Tab 2: Mistake Bank View */}
      {vaultTab === 'bank' && (
        <motion.section
          variants={STAGGER_ITEM_VARIANTS}
          className="space-y-4"
        >
          {filteredBank.length > 0 ? (
            <>
              <div className={`p-4 study-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 ${CARD_LIP}`}>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                    Opanuj swoje błędy (2 dobre odpowiedzi z rzędu)
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Dwa trafienia z rzędu usuwają błąd z Banku. Jedno potknięcie
                    cofa licznik danego zadania do 0/2.
                  </p>
                </div>
                <TactileButton
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    startPracticeSession('bank', subjectFilter);
                  }}
                  className="shrink-0 w-full sm:w-auto touch-manipulation"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Wyczyść błędy ({filteredBank.length})</span>
                </TactileButton>
              </div>

              <div className="space-y-3.5 pb-[3px]">
                {filteredBank.map((entry) => {
                  const task = contentRegistry.getTaskById(entry.taskId);
                  if (!task) return null;
                  const subMeta = SUBJECT_META[entry.subjectId];

                  return (
                    <div
                      key={entry.key}
                      className={`p-4 study-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0 ${CARD_LIP}`}
                    >
                      <div className="space-y-1.5 min-w-0 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-[var(--text-secondary)]">
                          <span className="text-[var(--danger)]">
                            {subMeta.name}
                          </span>
                          <span>{task.topicTag}</span>
                        </div>
                        <div className="text-sm font-bold text-[var(--text-primary)] leading-relaxed">
                          <MathText text={task.prompt} />
                        </div>
                      </div>

                      {/* Visual mastery counter: 2 stars/dots correctStreak (0/2 -> 1/2 -> Mastered!) */}
                      <div className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] self-start sm:self-center">
                        <div className="flex items-center gap-1">
                          {[1, 2].map((step) => (
                            <Star
                              key={step}
                              className={`w-4 h-4 ${
                                entry.correctStreak >= step
                                  ? 'text-[var(--success)] fill-[var(--success)]'
                                  : 'text-[var(--text-secondary)]/35'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-extrabold font-display tabular-nums text-[var(--text-primary)]">
                          {entry.correctStreak}/2
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : state.mistakeBank.length > 0 ? (
            <div className={`study-panel p-5 sm:p-8 text-center space-y-4 min-w-0 ${CARD_LIP}`}>
              <div>
                <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  Brak błędów w tym filtrze
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-sm mx-auto">
                  W Banku masz {formatPolishMistakeCount(state.mistakeBank.length)} w sumie.
                  Pokaż wszystkie, żeby je zobaczyć.
                </p>
              </div>
              <TactileButton
                variant="primary"
                size="md"
                onClick={() => {
                  triggerHaptic('tap');
                  resetFilters();
                }}
                className="w-full sm:w-auto touch-manipulation"
              >
                <span>Pokaż wszystkie</span>
              </TactileButton>
            </div>
          ) : (
            <div className={`study-panel p-5 sm:p-8 text-center space-y-4 min-w-0 ${CARD_LIP}`}>
              <div className="flex justify-center">
                <LumiMascot
                  mood="celebrate"
                  loadout={state.loadout}
                  size="md"
                />
              </div>
              <div>
                <h2 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                  Bank błędów jest czysty!
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-sm mx-auto">
                  Nie masz żadnych zaległych błędów. Każde potknięcie w lekcji
                  albo mini-arkuszu trafi tu automatycznie, żebyś mógł je
                  spokojnie przećwiczyć.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <TactileButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    setActiveTab('exam');
                  }}
                  className="w-full sm:w-auto touch-manipulation"
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Zrób mini-arkusz</span>
                </TactileButton>
                <TactileButton
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    triggerHaptic('tap');
                    setActiveTab('learn');
                    openLessonTheory();
                  }}
                  className="w-full sm:w-auto touch-manipulation"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Trenuj w lekcji</span>
                </TactileButton>
              </div>
            </div>
          )}
        </motion.section>
      )}
    </motion.div>
  );
}
