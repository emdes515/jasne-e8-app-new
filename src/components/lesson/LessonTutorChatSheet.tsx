'use client';

// src/components/lesson/LessonTutorChatSheet.tsx
// Czat z Lumi dla lekcji (`theory` / `tasks`) oraz trybu ogólnego (`general`).
// Konta z Pass E8 Pro i zalogowane konta darmowe (dzienny limit: 1 pytanie) wysyłają
// pytanie do BFF `/api/ai/lesson-chat`; po wyczerpaniu limitu serwer zwraca
// 403 `pro_required` i czat płynnie przechodzi na kartę Pass E8 Pro. Goście
// widzą darmową wskazówkę i zachętę do zalogowania.

import React, { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useAppState } from '../../context/AppStateContext';
import { BookOpen, Crown, Lightbulb, LogIn, MessageCircleQuestion, RotateCcw, Send } from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';
import type { LessonChatAccessState } from './useLessonChatAccess';
import {
  LESSON_CHAT_FREE_DAILY_AI_CHECKS,
  LESSON_CHAT_MAX_HISTORY_MESSAGES,
  LESSON_CHAT_MAX_HISTORY_TEXT,
  LESSON_CHAT_MAX_QUESTION_LENGTH,
  LESSON_CHAT_MIN_QUESTION_LENGTH,
  buildLessonChatRequest,
  formatFreeQuestionCount,
  formatLessonChatFreeBadge,
  getLessonChatStarterPrompts,
  getLessonChatSubjectLabel,
  type LessonChatAccess,
  type LessonChatCardContext,
  type LessonChatCardId,
  type LessonChatContext,
  type LessonChatRequest,
  type LessonChatStage,
  type LessonChatSubjectId,
  type LessonChatTaskContext,
} from '../../lib/lessonChat';
import { sendLessonChatQuestion } from '../../services/ai/lessonChatClient';

export interface LessonTutorChatSheetProps extends LessonChatAccessState {
  open: boolean;
  onClose: () => void;
  context: LessonChatContext;
  subjectId: LessonChatSubjectId;
  stage?: LessonChatStage;
  cardId?: LessonChatCardId;
  cardContext?: LessonChatCardContext;
  taskId?: string;
  taskContext?: LessonChatTaskContext;
  /** Statyczna wskazówka z bieżącej karty teorii, zadania lub przedmiotu: zawsze darmowa. */
  freeHint: string;
}

interface ChatMessage {
  id: string;
  role: 'student' | 'lumi';
  text: string;
}

function AccessNotice({
  access,
  freeHint,
  onClose,
}: {
  access: LessonChatAccess;
  freeHint: string;
  onClose: () => void;
}) {
  const { setActiveTab } = useAppState();
  const action = 'flex min-h-11 w-full touch-manipulation items-center justify-center rounded-xl px-3 py-2 text-center text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] motion-safe:transition-[translate,box-shadow] motion-safe:active:translate-y-0.5 active:shadow-none';
  return (
    <div className="space-y-3.5">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
        <div className="flex items-start gap-3">
          <LumiMascot size="xs" tutorScholarCap decorative mood="supportive" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold font-display text-[var(--accent-text)]">
              Darmowa wskazówka Lumi
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
              <MathText text={freeHint} />
            </p>
          </div>
        </div>
      </section>

      {access === 'sign_in' ? (
        <p className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
          <LogIn className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Zaloguj się, żeby zadać Lumi {formatFreeQuestionCount(LESSON_CHAT_FREE_DAILY_AI_CHECKS)} dziennie za darmo.
        </p>
      ) : (
        <section className="space-y-3 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-4 shadow-[0_4px_0_var(--border-subtle)]">
          <p role="status" className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Darmowe pytanie na dziś wykorzystane. Jutro wraca {formatFreeQuestionCount(LESSON_CHAT_FREE_DAILY_AI_CHECKS)} dziennie.
          </p>
          <h3 className="flex items-start gap-2 font-display font-extrabold text-[var(--text-primary)]">
            <Crown aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" />
            Odblokuj Lumi AI Tutora w Pass E8 Pro
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            W Pro pytasz Lumi o każdy krok i dostajesz ocenę AI zadań otwartych bez dziennego limitu.
          </p>
          <p className="text-sm font-bold text-[var(--text-primary)]">
            Na razie dostęp Pro na kod J8-
          </p>
          <Link href="/pro" className={`${action} bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_3px_0_var(--accent-primary-edge)]`}>
            Zobacz Pass E8 Pro
          </Link>
          <button
            type="button"
            onClick={() => {
              onClose();
              setActiveTab('profile', 'shop');
            }}
            className={`${action} flex-col bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_3px_0_var(--border-control)]`}
          >
            Mam kod J8-
            <span className="text-xs text-[var(--text-secondary)]">Wpisz kod w Profilu</span>
          </button>
        </section>
      )}
    </div>
  );
}

function formatContextBadge(
  stage: LessonChatStage,
  subjectId: LessonChatSubjectId,
  context: LessonChatContext,
  taskContext?: LessonChatTaskContext
): string {
  if (stage === 'general') {
    return `Tryb ogólny E8: ${getLessonChatSubjectLabel(subjectId)}`;
  }
  if (stage === 'tasks') {
    const detail = taskContext?.topicTag || context.chapterTitle;
    return detail ? `${context.activeTabTitle}: ${detail}` : context.activeTabTitle;
  }
  return context.chapterTitle
    ? `${context.activeTabTitle}: ${context.chapterTitle}`
    : context.activeTabTitle;
}

export function LessonTutorChatSheet(props: LessonTutorChatSheetProps) {
  const stage = props.stage ?? 'theory';
  return (
    <LessonTutorConversation
      key={JSON.stringify([props.uid, stage, props.context.lessonId ?? props.subjectId])}
      {...props}
    />
  );
}

function LessonTutorConversation({
  open,
  onClose,
  context,
  subjectId,
  stage = 'theory',
  cardId,
  cardContext,
  taskId,
  taskContext,
  uid,
  access,
  checking,
  hasProPass,
  dailyFreeChecksRemaining,
  freeHint,
}: LessonTutorChatSheetProps) {
  const inputId = useId();
  const counterId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<LessonChatRequest | null>(null);
  const [serverUpgrade, setServerUpgrade] = useState(false);
  // Optymistyczne odjęcie wykorzystanego darmowego pytania po udanej odpowiedzi,
  // żeby licznik na plakietce był uczciwy w obrębie jednej rozmowy.
  const [extraUsed, setExtraUsed] = useState(0);
  const nextMessageId = useRef(0);

  const freeChecksRemaining =
    hasProPass || dailyFreeChecksRemaining === null
      ? null
      : Math.max(0, dailyFreeChecksRemaining - extraUsed);
  const canChat = uid !== null && access === 'pro_chat' && !serverUpgrade && freeChecksRemaining !== 0;
  const trimmedLength = question.trim().length;
  const tooShort = trimmedLength > 0 && trimmedLength < LESSON_CHAT_MIN_QUESTION_LENGTH;
  const submitDisabled =
    !canChat ||
    checking ||
    pending ||
    trimmedLength < LESSON_CHAT_MIN_QUESTION_LENGTH ||
    trimmedLength > LESSON_CHAT_MAX_QUESTION_LENGTH;

  const contextBadge = formatContextBadge(stage, subjectId, context, taskContext);
  const starterPrompts = getLessonChatStarterPrompts(subjectId, stage);
  const placeholderText =
    stage === 'general'
      ? `Np. Jak rozpoznać najważniejsze wymagania CKE z przedmiotu ${getLessonChatSubjectLabel(subjectId).toLowerCase()}?`
      : stage === 'tasks'
        ? 'Np. Od którego równania lub warunku zacząć w tym zadaniu?'
        : 'Np. Skąd bierze się wspólny mianownik w tym kroku?';

  const pushMessage = (role: ChatMessage['role'], text: string) => {
    nextMessageId.current += 1;
    const message = { id: `msg-${nextMessageId.current}`, role, text };
    messagesRef.current = [...messagesRef.current, message];
    setMessages(messagesRef.current);
    return message;
  };

  const sendRequest = async (request: LessonChatRequest) => {
    if (!uid) return;
    const result = await sendLessonChatQuestion(request, uid);

    if (result.status === 'ok') {
      setFailedRequest(null);
      setExtraUsed((count) => count + 1);
      pushMessage('lumi', result.answer);
    } else if (result.status === 'upgrade_required') {
      setFailedRequest(null);
      setServerUpgrade(true);
    } else if (result.status === 'unauthenticated') {
      setFailedRequest(request);
      setError('Sesja wygasła. Zaloguj się ponownie, żeby Lumi mogła odpowiedzieć.');
    } else {
      setFailedRequest(request);
      setError(result.message);
    }

    setPending(false);
  };

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (submitDisabled) return;

    const request = buildLessonChatRequest({
      lessonId: stage === 'general' ? undefined : context.lessonId,
      chapterTitle: context.chapterTitle,
      activeTabTitle: context.activeTabTitle,
      subjectId,
      stage,
      cardId: stage === 'theory' ? cardId : undefined,
      cardContext: stage === 'theory' ? cardContext : undefined,
      taskId: stage === 'tasks' ? taskId : undefined,
      taskContext: stage === 'tasks' ? taskContext : undefined,
      question,
      history: messagesRef.current
        .slice(-LESSON_CHAT_MAX_HISTORY_MESSAGES)
        .map((message) => ({
          role: message.role === 'student' ? ('user' as const) : ('assistant' as const),
          text: [...message.text].slice(0, LESSON_CHAT_MAX_HISTORY_TEXT).join(''),
        })),
    });
    if (!request) {
      setError('Wpisz pytanie do Lumi: co najmniej 3 znaki.');
      return;
    }

    setError(null);
    setFailedRequest(null);
    setPending(true);
    setQuestion('');
    pushMessage('student', request.question);

    await sendRequest(request);
  };

  const retry = async () => {
    if (!failedRequest || pending || !canChat || checking) return;
    setError(null);
    setPending(true);
    await sendRequest(failedRequest);
  };

  const handleSelectStarter = (promptText: string) => {
    setQuestion(promptText);
    if (error) setError(null);
    textareaRef.current?.focus();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Zapytaj Lumi"
      subtitle={stage === 'general' ? contextBadge : context.chapterTitle}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 pb-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold font-display text-[var(--accent-text)]">
            <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{contextBadge}</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {stage === 'general' ? (
              <>
                Pytaj o pojęcia, wzory, lektury i strategie E8 z przedmiotu{' '}
                <strong className="text-[var(--text-primary)]">
                  {getLessonChatSubjectLabel(subjectId)}
                </strong>
                . Nie podawaj danych osobowych.
              </>
            ) : stage === 'tasks' ? (
              <>
                Lumi zna treść zadania (<strong className="text-[var(--text-primary)]">{context.activeTabTitle}</strong>) bez klucza odpowiedzi i poprowadzi Cię krok po kroku. Nie podawaj danych osobowych.
              </>
            ) : (
              <>
                Lumi widzi tę kartę lekcji:{' '}
                <strong className="text-[var(--text-primary)]">{context.activeTabTitle}</strong>.
                Nie podawaj danych osobowych.
              </>
            )}
          </p>
        </div>

        {checking ? (
          <p role="status" className="text-sm text-[var(--text-secondary)]">
            Sprawdzamy dostęp do czatu Lumi…
          </p>
        ) : (
          <>
            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Rozmowa z Lumi"
              className="space-y-2.5 [overflow-wrap:anywhere] empty:hidden"
            >
              {canChat && messages.length === 0 && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                    <div className="flex items-start gap-3">
                      <LumiMascot size="xs" tutorScholarCap decorative mood="supportive" />
                      <p className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
                        {stage === 'general'
                          ? 'Napisz, z jakim tematem E8 chcesz ruszyć z miejsca, albo wybierz jedno z pytań startowych poniżej.'
                          : 'Pytaj o konkretny krok, wzór albo dlaczego wynik wychodzi inny. Odpowiedź pojawi się tutaj, z czytelnym zapisem działań.'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5" role="group" aria-label="Przykładowe pytania do Lumi">
                    {starterPrompts.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        disabled={pending}
                        onClick={() => handleSelectStarter(starter)}
                        className="flex w-full min-h-[44px] touch-manipulation cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs sm:text-sm font-semibold leading-snug text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/45 hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] disabled:opacity-50"
                      >
                        <MessageCircleQuestion
                          className="size-4 shrink-0 text-[var(--accent-text)]"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">{starter}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) =>
                message.role === 'student' ? (
                  <div key={message.id} className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--accent-primary)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--on-accent)]">
                      {message.text}
                    </p>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-start gap-2.5">
                    <LumiMascot
                      size="xs"
                      tutorScholarCap
                      decorative
                      mood="thinking"
                      className="mt-0.5 size-8 shrink-0"
                    />
                    <div className="min-w-0 max-w-[85%] rounded-2xl rounded-bl-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                      <MathText text={message.text} className="whitespace-pre-line" />
                    </div>
                  </div>
                )
              )}

              {pending && (
                <p className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                  <Lightbulb className="size-4 text-[var(--accent-text)]" aria-hidden="true" />
                  Lumi układa wyjaśnienie…
                </p>
              )}
            </div>

            {canChat && freeChecksRemaining !== null && (
              <p className="px-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {formatLessonChatFreeBadge(freeChecksRemaining)}
              </p>
            )}

            {!canChat && <AccessNotice access={access} freeHint={freeHint} onClose={onClose} />}
            <form hidden={!canChat} onSubmit={submit} className="space-y-2">
              <label
                htmlFor={inputId}
                className="block text-xs font-extrabold font-display text-[var(--text-primary)]"
              >
                Twoje pytanie
              </label>
              <textarea
                ref={textareaRef}
                id={inputId}
                value={question}
                onChange={(event) => {
                  setQuestion(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    void submit();
                  }
                }}
                rows={3}
                maxLength={LESSON_CHAT_MAX_QUESTION_LENGTH}
                placeholder={placeholderText}
                aria-describedby={`${counterId}${error ? ` ${errorId}` : ''}`}
                aria-invalid={error ? true : undefined}
                className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
              />
              <div className="flex items-center justify-between gap-3">
                <p
                  id={counterId}
                  className={`text-[11px] tabular-nums ${tooShort ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}
                >
                  {trimmedLength}/{LESSON_CHAT_MAX_QUESTION_LENGTH} znaków
                  {tooShort ? ', dopisz jeszcze chwilę' : ''}
                </p>
                <TactileButton type="submit" size="sm" disabled={submitDisabled}>
                  <Send className="size-4 shrink-0" aria-hidden="true" />
                  <span>{pending ? 'Wysyłam…' : 'Wyślij'}</span>
                </TactileButton>
              </div>
              {error && (
                <div
                  id={errorId}
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/8 px-3 py-2 text-xs leading-relaxed text-[var(--danger)]"
                >
                  <p className="min-w-0 flex-1">{error}</p>
                  {failedRequest && (
                    <button
                      type="button"
                      disabled={pending || !canChat || checking}
                      onClick={() => void retry()}
                      className="inline-flex min-h-11 touch-manipulation shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-extrabold font-display text-[var(--text-primary)] hover:border-[var(--danger)] disabled:opacity-50"
                    >
                      <RotateCcw className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Ponów</span>
                    </button>
                  )}
                </div>
              )}
            </form>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
