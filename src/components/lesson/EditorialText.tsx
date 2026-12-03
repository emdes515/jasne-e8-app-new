'use client';

import React from 'react';
import { cleanEditorialText } from '../../lib/editorialText';
import { MathText } from '../ui/MathText';

/** Redakcyjna notatka (humanistyka) z zachowanymi wzorami inline. */
export function EditorialText({ text }: { text: string }) {
  const cleaned = cleanEditorialText(text);
  return <MathText text={cleaned} className="leading-relaxed whitespace-pre-line" />;
}
