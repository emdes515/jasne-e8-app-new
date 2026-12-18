'use client';

import React from 'react';
import type { TaskVisualAsset } from '../../types/contentPacks';
import { AudioPromptPlayer } from './AudioPromptPlayer';

interface TaskVisualBoxProps {
  visual?: TaskVisualAsset;
}

function sanitizeInlineSvg(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('<svg')) return null;
  return trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');
}

/**
 * Bezpieczny kontener wizualizacji zadania (SVG inline lub obraz z Storage).
 */
export function TaskVisualBox({ visual }: TaskVisualBoxProps) {
  if (!visual) return null;

  if (visual.kind === 'svg_inline') {
    const safeSvg = sanitizeInlineSvg(visual.ref);
    if (!safeSvg) return null;
    return (
      <figure className="my-2 min-w-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0B1220] shadow-[0_3px_0_0_var(--border-3d-edge)] p-2">
        <div
          role="img"
          aria-label={visual.alt}
          className="mx-auto w-full min-w-0 max-w-[min(520px,100%)] [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: safeSvg }}
        />
      </figure>
    );
  }

  if (visual.kind === 'storage_image' && visual.ref) {
    return (
      <figure className="my-2 min-w-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0B1220] shadow-[0_3px_0_0_var(--border-3d-edge)] p-2">
        {/* Adresy z paczek treści mają zmienne hosty i nie zawierają wymiarów obrazu. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={visual.ref}
          alt={visual.alt}
          className="mx-auto max-h-72 w-auto max-w-full min-w-0 rounded-lg object-contain"
          loading="lazy"
        />
      </figure>
    );
  }

  if (visual.kind === 'audio_clip') {
    return (
      <AudioPromptPlayer
        src={visual.ref}
        title={visual.alt}
        transcript={visual.transcript}
      />
    );
  }

  return null;
}
