'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

type PlaybackRate = 0.85 | 1;

const PLAYBACK_RATES: ReadonlyArray<{ value: PlaybackRate; label: string }> = [
  { value: 0.85, label: '0.85x' },
  { value: 1, label: '1.0x' },
];

const EQUALIZER_BARS: ReadonlyArray<{ peak: number; duration: number; delay: number }> = [
  { peak: 1, duration: 0.7, delay: 0 },
  { peak: 0.55, duration: 0.55, delay: 0.12 },
  { peak: 0.85, duration: 0.8, delay: 0.24 },
  { peak: 0.45, duration: 0.6, delay: 0.06 },
  { peak: 0.95, duration: 0.65, delay: 0.3 },
];

interface AudioPromptPlayerProps {
  src: string;
  title?: string;
  transcript?: string;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

function AudioEqualizer({ isPlaying }: { isPlaying: boolean }) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const animated = isPlaying && !prefersReduced;

  return (
    <span aria-hidden="true" className="flex h-5 w-7 shrink-0 items-end justify-between gap-[3px]">
      {EQUALIZER_BARS.map((bar, index) => (
        <motion.span
          key={index}
          className={`block w-[3px] origin-bottom rounded-full ${
            isPlaying ? 'bg-[var(--accent-primary)]' : 'bg-[var(--text-secondary)]/45'
          }`}
          style={{ height: '100%' }}
          initial={false}
          animate={{ scaleY: animated ? [0.25, bar.peak, 0.3, bar.peak * 0.8, 0.25] : isPlaying ? bar.peak * 0.7 : 0.25 }}
          transition={
            animated
              ? { duration: bar.duration * 1.6, delay: bar.delay, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.2 }
          }
        />
      ))}
    </span>
  );
}

/**
 * Mobilny odtwarzacz audio MP3 z paskiem postępu, obsługą błędów i opcjonalną transkrypcją.
 */
export function AudioPromptPlayer({ src, ...props }: AudioPromptPlayerProps) {
  const rawSrc = src.trim();
  const trimmedSrc = /^https:\/\//i.test(rawSrc) || rawSrc.startsWith('/') ? rawSrc : '';
  return <AudioPlayback key={trimmedSrc} src={trimmedSrc} {...props} />;
}

function AudioPlayback({
  src: trimmedSrc,
  title,
  transcript,
}: AudioPromptPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const transcriptId = useId();

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasError, setHasError] = useState(!trimmedSrc);
  const [showTranscript, setShowTranscript] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1);

  const playAttemptRef = useRef(0);
  const trimmedTranscript = transcript?.trim();
  const hasTranscript = Boolean(trimmedTranscript);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || hasError || !trimmedSrc) return;

    if (isPlaying) {
      playAttemptRef.current += 1;
      audio.pause();
      setIsPlaying(false);
      return;
    }

    const attempt = ++playAttemptRef.current;
    try {
      await audio.play();
    } catch {
      if (audioRef.current === audio && attempt === playAttemptRef.current) {
        setIsPlaying(false);
        setHasError(true);
      }
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = playbackRate;
  }, [playbackRate]);

  const applyPlaybackRate = (audio: HTMLAudioElement) => {
    audio.playbackRate = playbackRate;
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio || hasError) return;
    const nextTime = Number(event.target.value);
    if (!Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleRetry = () => {
    const audio = audioRef.current;
    if (!audio || !trimmedSrc) return;
    playAttemptRef.current += 1;
    setHasError(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    audio.load();
  };

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section
      aria-label={title || 'Nagranie audio do zadania'}
      className="my-2 min-w-0 space-y-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 shadow-[0_4px_0_0_var(--border-3d-edge)] sm:p-4"
    >
      <audio
        ref={audioRef}
        src={trimmedSrc || undefined}
        preload="metadata"
        onLoadedMetadata={(e) => {
          applyPlaybackRate(e.currentTarget);
          const nextDuration = e.currentTarget.duration;
          if (Number.isFinite(nextDuration)) setDuration(nextDuration);
        }}
        onDurationChange={(e) => {
          const nextDuration = e.currentTarget.duration;
          if (Number.isFinite(nextDuration)) setDuration(nextDuration);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setIsPlaying(false)}
        onPlay={(e) => {
          applyPlaybackRate(e.currentTarget);
          setIsPlaying(true);
        }}
        onError={() => {
          setIsPlaying(false);
          setHasError(true);
        }}
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          disabled={hasError || !trimmedSrc}
          aria-label={isPlaying ? 'Wstrzymaj nagranie' : 'Odtwórz nagranie'}
          className={`shrink-0 size-12 touch-manipulation rounded-xl border-2 flex items-center justify-center transition-[transform,box-shadow,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
            hasError || !trimmedSrc
              ? 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] opacity-60 cursor-not-allowed'
              : 'bg-[var(--accent-primary)] text-[var(--on-accent)] border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] active:translate-y-[3px] active:shadow-[0_1px_0_0_var(--accent-primary-edge)] cursor-pointer'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Play className="w-5 h-5 translate-x-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)] truncate">
              <Volume2
                className="w-3.5 h-3.5 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="truncate">{title || 'Nagranie do zadania'}</span>
            </span>
            <span className="shrink-0 font-mono tabular-nums text-[var(--text-secondary)]">
              {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
            </span>
          </div>

          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 0}
              step={0.1}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={hasError || duration <= 0}
              onChange={handleSeek}
              aria-label="Postęp odtwarzania nagrania"
              style={{
                background: `linear-gradient(to right, var(--accent-primary) ${progressPercent}%, var(--bg-canvas) ${progressPercent}%)`,
              }}
              className="w-full h-2 rounded-full appearance-none cursor-pointer accent-[var(--accent-primary)] disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-between gap-2">
        <span
          className="inline-flex min-w-0 items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[var(--text-secondary)]"
          role="status"
        >
          <AudioEqualizer isPlaying={isPlaying} />
          <span className="truncate">{isPlaying ? 'Odtwarzanie…' : 'Gotowe do odsłuchu'}</span>
        </span>

        <div
          role="group"
          aria-label="Tempo odtwarzania"
          className="inline-flex shrink-0 rounded-full border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 shadow-[0_3px_0_0_var(--border-3d-edge)]"
        >
          {PLAYBACK_RATES.map((rate) => {
            const active = playbackRate === rate.value;
            return (
              <button
                key={rate.value}
                type="button"
                aria-pressed={active}
                aria-label={`Tempo ${rate.label}`}
                onClick={() => setPlaybackRate(rate.value)}
                className={`min-h-9 min-w-[3.25rem] touch-manipulation rounded-full px-3 font-mono text-xs font-extrabold tabular-nums transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {rate.label}
              </button>
            );
          })}
        </div>
      </div>

      {hasError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--danger)]" aria-hidden="true" />
            <span>Nie udało się załadować nagrania audio.</span>
          </span>
          {trimmedSrc && (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex min-h-9 touch-manipulation items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Spróbuj ponownie</span>
            </button>
          )}
        </div>
      )}

      {hasTranscript && (
        <div className="pt-1 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            aria-expanded={showTranscript}
            aria-controls={transcriptId}
            onClick={() => setShowTranscript((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer touch-manipulation min-h-9 py-1"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showTranscript ? 'Ukryj transkrypcję' : 'Pokaż transkrypcję'}</span>
            {showTranscript ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {showTranscript && (
            <div
              id={transcriptId}
              className="mt-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line"
            >
              {trimmedTranscript}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
