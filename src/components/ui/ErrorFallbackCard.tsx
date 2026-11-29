'use client';

import { TactileButton } from './TactileButton';

interface ErrorFallbackCardProps {
  description: string;
  onRetry: () => void;
}

/** Shared standalone error fallback card rendered safely outside AppStateProvider. */
export function ErrorFallbackCard({
  description,
  onRetry,
}: ErrorFallbackCardProps) {
  return (
    <main
      role="alert"
      className="min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4"
    >
      <section className="study-panel w-full max-w-md p-6 sm:p-7 space-y-5 text-center">
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight">
            Coś poszło nie tak
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <TactileButton
            variant="primary"
            size="lg"
            fullWidth
            onClick={onRetry}
          >
            Spróbuj ponownie
          </TactileButton>
          <TactileButton
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => window.location.assign('/')}
          >
            Wróć na start
          </TactileButton>
        </div>
      </section>
    </main>
  );
}
