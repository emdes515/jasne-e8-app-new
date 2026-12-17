import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { CHAPTER_BENTO_GUIDES } from '../../data/bentoChapterGuides';
import { LANGUAGE_BLITZ_CARDS } from '../../data/games/languageGames';
import { buildLocalLanguageLessons } from '../../data/localLanguageLessons';
import { MATH_MINI_EXAM_TASKS, ALL_TASKS_BY_ID } from '../../data/mathExamMock';
import { findMathLesson, MATH_LESSONS } from '../../data/mathLessonMock';
import {
  findMatchingPassportsForTask,
  isPolishLekturyChapter,
  POLISH_LEKTURY_PASSPORTS,
} from '../../data/polishLekturyPassports';
import { sortCkeSheets } from '../../lib/sheetPresentation';
import {
  mapRemoteTaskToTaskDefinition,
  resolveCkeOriginMeta,
  type RemoteChapterPack,
  type RemoteCkeSheet,
  type RemoteTaskRecord,
} from '../../types/contentPacks';
import type {
  AppState,
  BentoTheoryCard,
  LessonDefinition,
  SubjectId,
  TaskDefinition,
  TaskFilter,
} from '../../types/domain';
import { contentPackService } from './contentPackService';

export interface ChapterDescriptor {
  chapterId: string;
  chapterNumber: number;
  subjectId: SubjectId;
  title: string;
  subtitle: string;
}

export const SUBJECT_CHAPTERS: Record<SubjectId, readonly ChapterDescriptor[]> = {
  math: [
    {
      chapterId: 'math_ch01',
      chapterNumber: 1,
      subjectId: 'math',
      title: 'Liczby, ułamki, procenty i zadania tekstowe',
      subtitle: 'Działania na ułamkach, podzielność, NWD/NWW, procenty i prędkość',
    },
    {
      chapterId: 'math_ch02',
      chapterNumber: 2,
      subjectId: 'math',
      title: 'Potęgi, pierwiastki i notacja wykładnicza',
      subtitle: 'Prawa działań na potęgach, wyłączanie czynnika i szacowanie',
    },
    {
      chapterId: 'math_ch03',
      chapterNumber: 3,
      subjectId: 'math',
      title: 'Wyrażenia algebraiczne, równania i proporcje',
      subtitle: 'Redukcja wyrazów, równania liniowe, przekształcanie wzorów',
    },
    {
      chapterId: 'math_ch04',
      chapterNumber: 4,
      subjectId: 'math',
      title: 'Kąty, trójkąty i twierdzenie Pitagorasa',
      subtitle: 'Twierdzenie Pitagorasa, trójkąty szczególne 30°-60°-90° i własności kątów',
    },
    {
      chapterId: 'math_ch05',
      chapterNumber: 5,
      subjectId: 'math',
      title: 'Czworokąty, pola figur i układ współrzędnych',
      subtitle: 'Pola i obwody czworokątów, długość i środek odcinka w układzie XY',
    },
    {
      chapterId: 'math_ch06',
      chapterNumber: 6,
      subjectId: 'math',
      title: 'Bryły — graniastosłupy i ostrosłupy',
      subtitle: 'Objętości, pola powierzchni i Pitagoras w bryłach',
    },
    {
      chapterId: 'math_ch07',
      chapterNumber: 7,
      subjectId: 'math',
      title: 'Statystyka, wykresy i prawdopodobieństwo',
      subtitle: 'Średnia arytmetyczna, odczyt diagramów i klasyczne zadania z kulami',
    },
  ],
  polish: [
    {
      chapterId: 'pol_ch01',
      chapterNumber: 1,
      subjectId: 'polish',
      title: 'Lektury obowiązkowe — część 1',
      subtitle: 'Opowieść wigilijna, Kamienie na szaniec, Mały Książę, Artysta',
    },
    {
      chapterId: 'pol_ch02',
      chapterNumber: 2,
      subjectId: 'polish',
      title: 'Lektury obowiązkowe — część 2 i liryka',
      subtitle: 'Zemsta, Balladyna, Pan Tadeusz, Kochanowski, Dziady cz. II',
    },
    {
      chapterId: 'pol_ch03',
      chapterNumber: 3,
      subjectId: 'polish',
      title: 'Lektury kl. IV–VI, mity i motywy literackie',
      subtitle: 'Chłopcy z Placu Broni, Hobbit, Kajko i Kokosz, mity greckie',
    },
    {
      chapterId: 'pol_ch04',
      chapterNumber: 4,
      subjectId: 'polish',
      title: 'Czytanie ze zrozumieniem, środki stylistyczne i gatunki',
      subtitle: 'Praca z tekstem, rodzaje i gatunki literackie, fakt a opinia, frazeologia',
    },
    {
      chapterId: 'pol_ch05',
      chapterNumber: 5,
      subjectId: 'polish',
      title: 'Części mowy, fleksja i słowotwórstwo',
      subtitle: 'Odmiana wyrazów, imiesłowy, formanty, synonimy i antonimy',
    },
    {
      chapterId: 'pol_ch06',
      chapterNumber: 6,
      subjectId: 'polish',
      title: 'Składnia, części zdania i interpunkcja',
      subtitle: 'Podmiot, orzeczenie, zdania złożone, wykresy zdań i przecinki',
    },
    {
      chapterId: 'pol_ch07',
      chapterNumber: 7,
      subjectId: 'polish',
      title: 'Formy wypowiedzi pisemnej E8',
      subtitle: 'Zaproszenie, ogłoszenie, rozprawka, argumentacja i opowiadanie',
    },
  ],
  english: [
    {
      chapterId: 'eng_ch01',
      chapterNumber: 1,
      subjectId: 'english',
      title: 'Czasy gramatyczne i struktury',
      subtitle: 'Present Simple/Continuous, Past Simple/Continuous, czasowniki nieregularne',
    },
    {
      chapterId: 'eng_ch02',
      chapterNumber: 2,
      subjectId: 'english',
      title: 'Stopniowanie i czasowniki modalne',
      subtitle: 'Stopniowanie przymiotników, must/should/can, too/enough, as…as',
    },
    {
      chapterId: 'eng_ch03',
      chapterNumber: 3,
      subjectId: 'english',
      title: 'Słownictwo i kolokacje',
      subtitle: 'Dom, szkoła, praca, zakupy, życie codzienne i phrasal verbs',
    },
    {
      chapterId: 'eng_ch04',
      chapterNumber: 4,
      subjectId: 'english',
      title: 'Środki językowe i transformacje',
      subtitle: 'Uzupełnianie luk, transformacje zdań, formy czasowników i szyk',
    },
    {
      chapterId: 'eng_ch05',
      chapterNumber: 5,
      subjectId: 'english',
      title: 'Rozumienie tekstów pisanych',
      subtitle: 'Krótkie teksty, dobieranie zdań do luk, spójność i parafrazy',
    },
    {
      chapterId: 'eng_ch06',
      chapterNumber: 6,
      subjectId: 'english',
      title: 'Funkcje i reakcje językowe',
      subtitle: 'Pytanie o informację, prośby, propozycje, zgoda i uprzejme reakcje',
    },
  ],
};

function formatSkillTag(tag: string): string {
  const cleaned = tag.replace(/[_-]+/g, ' ').trim();
  if (!cleaned) return 'Zadania egzaminacyjne';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatNodeNumber(lessonId: string): string {
  return lessonId.replace(/^lesson:/, '').replace(/^[pe](?=\d)/, '');
}

function compareLessonIds(a: string, b: string): number {
  return a.localeCompare(b, 'pl', { numeric: true });
}

/**
 * Czysty filtr Bazy Zadań i Mini-Arkusza (cke-audit-and-data-plan.md §5.2).
 * Filtry są łączone operatorem AND; zadanie bez `origin` (trening lokalny)
 * nigdy nie przechodzi filtru pochodzenia ani rocznika CKE.
 */
export function applyTaskFilter(
  tasks: readonly TaskDefinition[],
  filter?: TaskFilter
): TaskDefinition[] {
  const active = filter ?? {};
  return tasks.filter((task) => {
    if (active.origin && task.origin?.kind !== active.origin) return false;
    if (active.chapterId && task.chapterId !== active.chapterId) return false;
    if (active.year !== undefined) {
      const targetYear = active.year;
      const matchesFlatYear = task.year === targetYear;
      const matchesOccurrenceYear =
        task.origin?.kind === 'cke_official' &&
        resolveCkeOriginMeta(task.origin).occurrenceYears.includes(targetYear);
      if (!matchesFlatYear && !matchesOccurrenceYear) return false;
    }
    return true;
  });
}

function buildGeneratedTheory(
  chapterId: string,
  title: string,
  chapterTitle: string,
  tasks: RemoteTaskRecord[]
): BentoTheoryCard[] {
  const uniqueTags = Array.from(
    new Set(tasks.flatMap((t) => t.taxonomy.skillTags).map(formatSkillTag))
  ).slice(0, 4);

  const hintBullets = tasks
    .flatMap((t) => t.staticHints ?? [])
    .map((h) => `${h.title}: ${h.body}`)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .slice(0, 2);

  const sampleTask = tasks.find((t) => (t.explanation?.steps?.length ?? 0) > 0) ?? tasks[0];
  const sampleSteps = (sampleTask?.explanation?.steps ?? []).slice(0, 3).map((step, i) => ({
    stepNumber: i + 1,
    title: `Krok ${i + 1}`,
    content: step,
  }));

  const chapterGuide = CHAPTER_BENTO_GUIDES[chapterId];
  if (chapterGuide && chapterGuide.length > 0) {
    return chapterGuide.map((card) => {
      if (card.id === 'essence') {
        const extraBullets: string[] = [];
        if (uniqueTags.length > 0) {
          extraBullets.push(`**Zakres tej lekcji:** ${uniqueTags.join(', ')}.`);
        }
        if (hintBullets.length > 0) {
          extraBullets.push(...hintBullets);
        }
        return {
          ...card,
          title: `${title} — w pigułce`,
          subtitle: `${chapterTitle} · ${tasks.length} zadań CKE i treningowych`,
          bullets: [...(card.bullets ?? []), ...extraBullets],
        };
      }

      if (card.id === 'example' && sampleTask && sampleSteps.length > 0) {
        return {
          ...card,
          title: 'Przykładowy tok rozumowania z tej lekcji',
          subtitle: sampleTask.prompt.slice(0, 120) + (sampleTask.prompt.length > 120 ? '…' : ''),
          steps: sampleSteps,
        };
      }

      return { ...card };
    });
  }

  const cards: BentoTheoryCard[] = [
    {
      id: 'essence',
      title: `${title} — w pigułce`,
      subtitle: `${chapterTitle} · ${tasks.length} zadań CKE i treningowych`,
      bullets:
        uniqueTags.length > 0
          ? [
              `Zakres lekcji: ${uniqueTags.join(', ')}.`,
              ...(hintBullets.length > 0
                ? hintBullets
                : ['Przeczytaj uważnie polecenie i zwróć uwagę na szczegóły w treści zadania.']),
            ]
          : ['Lekcja zawiera zestaw zadań przygotowujących do egzaminu ósmoklasisty.'],
    },
  ];

  if (sampleSteps.length > 0) {
    cards.push({
      id: 'example',
      title: 'Przykładowy tok rozumowania',
      subtitle: sampleTask.prompt.slice(0, 120) + (sampleTask.prompt.length > 120 ? '…' : ''),
      steps: sampleSteps,
    });
  }

  return cards;
}

const LOCAL_BLITZ_CARD_IDS: Partial<Record<string, string>> = {
  pol_ch06: 'pl_b11',
  eng_ch01: 'en_b1',
  eng_ch02: 'en_b5',
  eng_ch03: 'en_b8',
};

const CLOUD_CONTENT_UNAVAILABLE = 'Paczki treści w chmurze są niedostępne.';

/** Zachowuje treść zadań :check z zapisanych sesji i Banku błędów sprzed rozszerzenia puli. */
function buildLegacyLocalLessons(chapter: ChapterDescriptor): LessonDefinition[] {
  const { chapterId, chapterNumber, subjectId, title } = chapter;
  if (subjectId === 'math') return [];

  const passports = POLISH_LEKTURY_PASSPORTS.filter((passport) => passport.chapterId === chapterId);
  const materials = passports.length > 0
    ? passports
    : [{ id: chapterId, title, theory: CHAPTER_BENTO_GUIDES[chapterId] ?? [] }];
  const blitz = LANGUAGE_BLITZ_CARDS[subjectId].find((card) => card.id === LOCAL_BLITZ_CARD_IDS[chapterId]);

  return materials.flatMap((material, index) => {
    const trap = material.theory.find((card) => card.id === 'trap')?.trap;
    if (!trap) return [];

    const nodeNumber = `${chapterNumber}.${index + 1}`;
    const starterId = subjectId === 'polish' ? 'lesson:p1.1' : 'lesson:e1.1';
    const task: TaskDefinition = {
      id: `local:${material.id}:check`,
      subjectId,
      chapterId,
      type: 'abcd',
      topicTag: material.title,
      prompt: blitz?.prompt ?? 'Wybierz trafniejsze sformułowanie.',
      options: [
        { id: 'A', label: blitz?.leftChoice ?? trap.wrongMath },
        { id: 'B', label: blitz?.rightChoice ?? trap.rightMath },
      ],
      correctAnswer: blitz?.correctSide === 'left' ? 'A' : 'B',
      explanation: blitz?.trapNote ?? trap.rightNote,
      hints: [
        'Przypomnij sobie przykład z lekcji.',
        'Zwróć uwagę, czym różnią się odpowiedzi.',
        'Porównaj obie odpowiedzi z zasadą omawianą w lekcji.',
      ],
    };

    return [{
      id: nodeNumber === '1.1' ? starterId : `local:${material.id}`,
      nodeNumber,
      subjectId,
      chapterNumber,
      chapterTitle: title,
      title: material.title,
      subtitle: `${CLOUD_CONTENT_UNAVAILABLE} Trening lokalny z 1 zadaniem.`,
      rewardCoins: 0,
      theory: material.theory,
      tasks: [task],
    }];
  });
}

const languageChapters = [...SUBJECT_CHAPTERS.polish, ...SUBJECT_CHAPTERS.english];
const LOCAL_LESSONS_BY_CHAPTER = new Map(
  languageChapters.map((chapter) =>
    [chapter.chapterId, buildLocalLanguageLessons(chapter)]
  )
);
// Starsze materiały są dostępne tylko po ID. Dla wspólnych ID pierwszeństwo ma nowa lekcja.
const LOCAL_LANGUAGE_LESSONS = [
  ...languageChapters.flatMap(buildLegacyLocalLessons),
  ...[...LOCAL_LESSONS_BY_CHAPTER.values()].flat(),
];
const LOCAL_LESSONS_BY_ID = new Map(LOCAL_LANGUAGE_LESSONS.map((lesson) => [lesson.id, lesson]));
const LOCAL_TASKS_BY_ID = new Map(LOCAL_LANGUAGE_LESSONS.flatMap((lesson) =>
  lesson.tasks.map((task) => [task.id, task] as const)
));

class ContentRegistryStore {
  private tasksById: Record<string, TaskDefinition> = { ...ALL_TASKS_BY_ID };
  private remoteTasksById: Record<string, TaskDefinition> = {};
  private lessonsById: Record<string, LessonDefinition> = Object.fromEntries(
    MATH_LESSONS.map((l) => [l.id, l])
  );
  private chapterLessonIds: Record<string, string[]> = {
    math_ch01: MATH_LESSONS.map((l) => l.id),
  };
  private chapterTasks: Record<string, TaskDefinition[]> = {};
  private ckeSheetsBySubject: Partial<Record<SubjectId, RemoteCkeSheet[]>> = {};
  private loadedSubjects = new Set<SubjectId>();
  private loadingSubjects = new Set<SubjectId>();
  private subjectErrors: Partial<Record<SubjectId, string>> = {};
  private version = 0;
  private listeners = new Set<() => void>();
  private inFlightBySubject: Partial<
    Record<SubjectId, { promise: Promise<void>; forceManifest: boolean }>
  > = {};

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): number => this.version;

  private notify() {
    this.version += 1;
    for (const listener of this.listeners) {
      listener();
    }
  }

  getTaskById(taskId: string): TaskDefinition | undefined {
    return this.tasksById[taskId] ?? ALL_TASKS_BY_ID[taskId] ?? LOCAL_TASKS_BY_ID.get(taskId);
  }

  getLessonById(lessonId: string): LessonDefinition | undefined {
    return this.lessonsById[lessonId] ?? findMathLesson(lessonId) ?? LOCAL_LESSONS_BY_ID.get(lessonId);
  }

  getLessonsForChapter(subjectId: SubjectId, chapterId: string): LessonDefinition[] {
    const ids = this.chapterLessonIds[chapterId] ?? [];
    if (ids.length > 0) {
      return ids.flatMap((id) => this.getLessonById(id) ?? []);
    }
    if (subjectId === 'math' && chapterId === 'math_ch01') {
      return MATH_LESSONS;
    }
    return [];
  }

  getLessonsForSubject(subjectId: SubjectId): LessonDefinition[] {
    const chapters = SUBJECT_CHAPTERS[subjectId];
    return chapters.flatMap((ch) => this.getLessonsForChapter(subjectId, ch.chapterId));
  }

  getChapterTaskCount(chapterId: string): number {
    return this.chapterTasks[chapterId]?.length ?? 0;
  }

  getRecommendedLesson(state: AppState, subjectId: SubjectId): LessonDefinition {
    const lessons = this.getLessonsForSubject(subjectId);
    const fallback = lessons[0] ?? MATH_LESSONS[0];
    if (lessons.length === 0) return MATH_LESSONS[0];

    const openId = state.openTheory?.lessonId;
    if (openId) {
      const openLesson = lessons.find((l) => l.id === openId);
      if (openLesson) return openLesson;
    }

    const activeId = state.activeSession?.source === 'lesson' ? state.activeSession.contentId : '';
    if (activeId) {
      const activeLesson = lessons.find((l) => l.id === activeId);
      if (activeLesson) return activeLesson;
    }

    const pausedOrTheory = lessons.find(
      (l) =>
        Boolean(state.pausedLessons?.[l.id]) ||
        state.pausedLessonSession?.contentId === l.id ||
        Boolean(state.theoryCards?.[l.id])
    );
    if (pausedOrTheory) return pausedOrTheory;

    return lessons.find((l) => !state.completedLessonIds.includes(l.id)) ?? fallback;
  }

  getCkeSheetsForSubject(subjectId: SubjectId): RemoteCkeSheet[] {
    return this.ckeSheetsBySubject[subjectId] ?? [];
  }

  getResolvedTasksForSheet(sheet: RemoteCkeSheet): TaskDefinition[] {
    return sheet.taskIds
      .map((id) => this.remoteTasksById[id])
      .filter((task): task is TaskDefinition => Boolean(task));
  }

  private getSubjectTaskPool(subjectId: SubjectId): TaskDefinition[] {
    const chapters = SUBJECT_CHAPTERS[subjectId];
    return chapters.flatMap((ch) => this.chapterTasks[ch.chapterId] ?? []);
  }

  /**
   * Pula zadań danego przedmiotu po filtrach (origin / chapterId / year).
   * Działa w 100% lokalnie na załadowanych paczkach — zero odczytów Firestore.
   */
  getFilteredTasks(subjectId: SubjectId, filter: TaskFilter): TaskDefinition[] {
    return applyTaskFilter(this.getSubjectTaskPool(subjectId), filter);
  }

  getMiniExamTasksForSubject(subjectId: SubjectId): TaskDefinition[] {
    const pool = this.getSubjectTaskPool(subjectId);
    if (pool.length < 5) {
      return subjectId === 'math' ? MATH_MINI_EXAM_TASKS : pool;
    }

    const closed = pool.filter((t) => t.type !== 'open');
    const open = pool.filter((t) => t.type === 'open');
    const selected: TaskDefinition[] = [];

    const stepClosed = Math.max(1, Math.floor(closed.length / 4));
    for (let i = 0; i < closed.length && selected.length < 4; i += stepClosed) {
      selected.push(closed[i]);
    }
    if (open.length > 0) {
      selected.push(open[0]);
    }
    for (const t of pool) {
      if (selected.length >= 5) break;
      if (!selected.some((s) => s.id === t.id)) selected.push(t);
    }
    return selected.slice(0, 5);
  }

  isSubjectLoaded(subjectId: SubjectId): boolean {
    return this.loadedSubjects.has(subjectId);
  }

  isSubjectLoading(subjectId: SubjectId): boolean {
    return this.loadingSubjects.has(subjectId);
  }

  getSubjectError(subjectId: SubjectId): string | undefined {
    return this.subjectErrors[subjectId];
  }

  private ingestPolishLekturyChapter(
    chapter: ChapterDescriptor,
    eligibleTasks: RemoteTaskRecord[]
  ): string[] {
    const byPassport = new Map<string, RemoteTaskRecord[]>();
    const unassignedTasks: RemoteTaskRecord[] = [];

    for (const remote of eligibleTasks) {
      const matches = findMatchingPassportsForTask(
        chapter.chapterId,
        remote.taxonomy.skillTags
      );
      if (matches.length === 0) {
        unassignedTasks.push(remote);
        continue;
      }
      const primaryPassport = matches[0];
      const list = byPassport.get(primaryPassport.id) ?? [];
      list.push(remote);
      byPassport.set(primaryPassport.id, list);
    }

    const finalLessonIds: string[] = [];
    const chapterPassports = POLISH_LEKTURY_PASSPORTS.filter(
      (p) => p.chapterId === chapter.chapterId
    );

    for (const passport of chapterPassports) {
      const rawTasks = byPassport.get(passport.id) ?? [];
      if (rawTasks.length === 0) continue;

      const lessonTasks = rawTasks.map((r) => this.tasksById[r.id]).filter(Boolean);
      const totalSec = rawTasks.reduce((sum, r) => sum + (r.estimatedSec || 60), 0);
      const estMin = Math.max(3, Math.round(totalSec / 60));
      const nodeNumber = `${chapter.chapterNumber}.${finalLessonIds.length + 1}`;

      this.lessonsById[passport.id] = {
        id: passport.id,
        nodeNumber,
        subjectId: chapter.subjectId,
        chapterNumber: chapter.chapterNumber,
        chapterTitle: chapter.title,
        title: passport.title,
        subtitle: `${lessonTasks.length} zadań · ok. ${estMin} min`,
        rewardCoins: 20,
        theory: passport.theory,
        tasks: lessonTasks,
      };
      finalLessonIds.push(passport.id);
    }

    if (unassignedTasks.length > 0) {
      const fallbackId = `${chapter.chapterId}_inne`;
      const lessonTasks = unassignedTasks.map((r) => this.tasksById[r.id]).filter(Boolean);
      const totalSec = unassignedTasks.reduce((sum, r) => sum + (r.estimatedSec || 60), 0);
      const estMin = Math.max(3, Math.round(totalSec / 60));
      const nodeNumber = `${chapter.chapterNumber}.${finalLessonIds.length + 1}`;
      const title = 'Zadania przekrojowe i motywy';

      this.lessonsById[fallbackId] = {
        id: fallbackId,
        nodeNumber,
        subjectId: chapter.subjectId,
        chapterNumber: chapter.chapterNumber,
        chapterTitle: chapter.title,
        title,
        subtitle: `${lessonTasks.length} zadań · ok. ${estMin} min`,
        rewardCoins: 20,
        theory: buildGeneratedTheory(chapter.chapterId, title, chapter.title, unassignedTasks),
        tasks: lessonTasks,
      };
      finalLessonIds.push(fallbackId);
    }

    return finalLessonIds;
  }

  private ingestChapterPack(chapter: ChapterDescriptor, pack: RemoteChapterPack) {
    const mappedTasks: TaskDefinition[] = [];
    const eligibleTasks: RemoteTaskRecord[] = [];
    const byLesson = new Map<string, RemoteTaskRecord[]>();

    for (const remote of pack.tasks) {
      const mapped = mapRemoteTaskToTaskDefinition(remote);
      this.remoteTasksById[mapped.id] = mapped;
      this.tasksById[mapped.id] = mapped;
      mappedTasks.push(mapped);

      if (remote.lessonEligible === false) continue;
      eligibleTasks.push(remote);

      const lessonIds =
        remote.taxonomy.lessonIds.length > 0
          ? remote.taxonomy.lessonIds
          : [`lesson:${chapter.chapterNumber}.1`];

      for (const lid of lessonIds) {
        const list = byLesson.get(lid) ?? [];
        list.push(remote);
        byLesson.set(lid, list);
      }
    }

    this.chapterTasks[chapter.chapterId] = mappedTasks;

    if (chapter.subjectId === 'polish' && isPolishLekturyChapter(chapter.chapterId)) {
      const finalLessonIds = this.ingestPolishLekturyChapter(chapter, eligibleTasks);
      if (finalLessonIds.length > 0) {
        this.chapterLessonIds[chapter.chapterId] = finalLessonIds;
      }
      return;
    }

    const sortedLessonIds = Array.from(byLesson.keys()).sort(compareLessonIds);
    const finalLessonIds: string[] = [];

    for (const lid of sortedLessonIds) {
      const existingStatic = findMathLesson(lid);
      if (existingStatic) {
        // Zachowujemy bogate lekcje Bento 1.1–1.3 jako kanoniczne lekcje startowe
        this.lessonsById[lid] = existingStatic;
        finalLessonIds.push(lid);
        continue;
      }

      const rawTasks = byLesson.get(lid) ?? [];
      if (rawTasks.length === 0) continue;

      const lessonTasks = rawTasks.map((r) => this.tasksById[r.id]).filter(Boolean);
      const totalSec = rawTasks.reduce((sum, r) => sum + (r.estimatedSec || 60), 0);
      const estMin = Math.max(3, Math.round(totalSec / 60));
      const firstTag = rawTasks[0]?.taxonomy.skillTags[0] ?? '';
      const nodeNumber = formatNodeNumber(lid);
      const title = firstTag ? formatSkillTag(firstTag) : `Lekcja ${nodeNumber}`;

      this.lessonsById[lid] = {
        id: lid,
        nodeNumber,
        subjectId: chapter.subjectId,
        chapterNumber: chapter.chapterNumber,
        chapterTitle: chapter.title,
        title,
        subtitle: `${lessonTasks.length} zadań · ok. ${estMin} min`,
        rewardCoins: 20,
        theory: buildGeneratedTheory(chapter.chapterId, title, chapter.title, rawTasks),
        tasks: lessonTasks,
      };
      finalLessonIds.push(lid);
    }

    if (finalLessonIds.length > 0) {
      this.chapterLessonIds[chapter.chapterId] = finalLessonIds;
    }
  }

  private async loadSubject(subjectId: SubjectId, forceManifest: boolean): Promise<void> {
    if (!forceManifest && this.loadedSubjects.has(subjectId)) return;
    const existing = this.inFlightBySubject[subjectId];
    if (existing) {
      if (!forceManifest || existing.forceManifest) {
        return existing.promise;
      }
      await existing.promise;
      return this.loadSubject(subjectId, true);
    }

    this.loadingSubjects.add(subjectId);
    delete this.subjectErrors[subjectId];
    this.notify();

    let task: Promise<void> | undefined;
    const promise = (async () => {
      try {
        const chapters = SUBJECT_CHAPTERS[subjectId];
        const [sheets, ...chapterPacks] = await Promise.allSettled([
          contentPackService.loadCkeSheetsPack(subjectId, forceManifest),
          ...chapters.map((chapter) => contentPackService.loadChapterPack(chapter.chapterId, forceManifest)),
        ] as const);
        const anyChapterLoaded = chapterPacks.some((result) => result.status === 'fulfilled' && result.value);
        const useLocalLanguageContent = subjectId !== 'math' && !anyChapterLoaded;

        chapterPacks.forEach((result, index) => {
          const chapter = chapters[index];
          if (result.status === 'fulfilled' && result.value) {
            this.ingestChapterPack(chapter, result.value);
          } else if (subjectId !== 'math' && (result.status === 'rejected' || useLocalLanguageContent)) {
            const { chapterId } = chapter;
            const fallbackLessons = LOCAL_LESSONS_BY_CHAPTER.get(chapterId) ?? [];
            this.chapterLessonIds[chapterId] ??= fallbackLessons.map((lesson) => lesson.id);
            // Fallback zadań: Mini-Egzamin i Baza Zadań działają również bez paczek chmurowych
            this.chapterTasks[chapterId] ??= fallbackLessons.flatMap((lesson) => lesson.tasks);
          }
        });

        const sheetsPack = sheets.status === 'fulfilled' ? sheets.value : null;
        if (sheetsPack) {
          const publishedWithTasks = sheetsPack.sheets.filter(
            (sheet) =>
              sheet.status === 'published' &&
              this.getResolvedTasksForSheet(sheet).length > 0
          );
          this.ckeSheetsBySubject[subjectId] = sortCkeSheets(publishedWithTasks);
        }

        const failure = [...chapterPacks, sheets].find((result) => result.status === 'rejected');
        if (failure) {
          this.subjectErrors[subjectId] = failure.reason instanceof Error
            ? failure.reason.message
            : CLOUD_CONTENT_UNAVAILABLE;
        } else if (useLocalLanguageContent) {
          console.warn(CLOUD_CONTENT_UNAVAILABLE, { subjectId });
          this.subjectErrors[subjectId] = CLOUD_CONTENT_UNAVAILABLE;
        } else if (
          !anyChapterLoaded &&
          !sheetsPack &&
          typeof navigator !== 'undefined' &&
          navigator.onLine === false &&
          (this.ckeSheetsBySubject[subjectId]?.length ?? 0) === 0
        ) {
          this.subjectErrors[subjectId] =
            'Brak połączenia z internetem. Połącz się z siecią, aby pobrać arkusze.';
        } else {
          this.loadedSubjects.add(subjectId);
        }
      } catch (err) {
        this.subjectErrors[subjectId] =
          err instanceof Error ? err.message : 'Nie udało się pobrać arkuszy z chmury.';
      } finally {
        this.loadingSubjects.delete(subjectId);
        if (this.inFlightBySubject[subjectId]?.promise === task) {
          delete this.inFlightBySubject[subjectId];
        }
        this.notify();
      }
    })();

    task = promise;
    this.inFlightBySubject[subjectId] = { promise, forceManifest };
    return promise;
  }

  async ensureSubjectLoaded(subjectId: SubjectId): Promise<void> {
    return this.loadSubject(subjectId, false);
  }

  async refreshSubject(subjectId: SubjectId): Promise<void> {
    return this.loadSubject(subjectId, true);
  }

  async ensureAllSubjectsLoaded(): Promise<void> {
    await Promise.all([
      this.ensureSubjectLoaded('math'),
      this.ensureSubjectLoaded('polish'),
      this.ensureSubjectLoaded('english'),
    ]);
  }
}

export const contentRegistry = new ContentRegistryStore();

export function useContentRegistryVersion(): number {
  return useSyncExternalStore(
    contentRegistry.subscribe,
    contentRegistry.getSnapshot,
    contentRegistry.getSnapshot
  );
}

export function useSubjectContent(subjectId: SubjectId) {
  useContentRegistryVersion();

  useEffect(() => {
    void contentRegistry.ensureSubjectLoaded(subjectId);
  }, [subjectId]);

  const refresh = useCallback(
    () => contentRegistry.refreshSubject(subjectId),
    [subjectId]
  );

  return {
    loaded: contentRegistry.isSubjectLoaded(subjectId),
    loading: contentRegistry.isSubjectLoading(subjectId),
    error: contentRegistry.getSubjectError(subjectId),
    chapters: SUBJECT_CHAPTERS[subjectId],
    lessons: contentRegistry.getLessonsForSubject(subjectId),
    sheets: contentRegistry.getCkeSheetsForSubject(subjectId),
    refresh,
  };
}
