'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { TactileButton } from '../../src/components/ui/TactileButton';
import { WAITLIST_SITE_URL } from '../../src/lib/waitlist';

const MESSAGE = `Cześć! Znalazłem(-am) aplikację do polskiego na egzamin ósmoklasisty. Możesz zapisać się po wcześniejszy dostęp: ${WAITLIST_SITE_URL || '[TODO: DOMENA]'}/waitlista`;

export function SendToParentButton() {
  const [status, setStatus] = useState('');

  const send = async () => {
    setStatus('');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: MESSAGE });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return; // zamknięte okno udostępniania
      }
    }
    try {
      await navigator.clipboard.writeText(MESSAGE);
      setStatus('Skopiowano. Wklej wiadomość do rodzica.');
    } catch {
      setStatus('Nie udało się skopiować. Zaznacz wiadomość powyżej i skopiuj ją ręcznie.');
    }
  };

  return (
    <>
      <p className="mt-4 select-text rounded-md bg-[var(--bg-inset)] p-3.5 text-sm leading-relaxed [overflow-wrap:anywhere]">
        {MESSAGE}
      </p>
      <TactileButton
        variant="secondary"
        size="lg"
        fullWidth
        data-press="release"
        className="mt-3"
        onClick={send}
        disabled={!WAITLIST_SITE_URL}
      >
        <Share2 size={18} aria-hidden="true" />
        Wyślij rodzicowi
      </TactileButton>
      {!WAITLIST_SITE_URL && <p className="mt-2 text-sm font-semibold">TODO: ustaw domenę, wtedy przycisk się włączy.</p>}
      <p role="status" className="mt-2 text-sm font-semibold empty:mt-0">{status}</p>
    </>
  );
}
