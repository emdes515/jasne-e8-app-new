'use client';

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
      <section className="study-panel w-full max-w-md p-6 sm:p-7 space-y-5 text-center shadow-[0_4px_0_0_var(--border-3d-edge),0_16px_40px_-20px_rgba(0,0,0,0.5)]">
        <div className="min-w-0 space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight">
            Coś poszło nie tak
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed [overflow-wrap:anywhere]">
            {description}
          </p>
        </div>

        <div className="flex min-w-0 flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="w-full min-h-[48px] min-w-0 px-5 py-2.5 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_5px_0_0_var(--accent-primary-edge),0_10px_24px_-12px_rgba(0,0,0,0.5)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)] active:translate-y-0.5 text-sm font-bold font-display cursor-pointer touch-manipulation transition-[background-color,border-color,color,box-shadow,translate] duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            Spróbuj ponownie
          </button>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="w-full min-h-[48px] min-w-0 px-5 py-2.5 rounded-2xl bg-[var(--bg-elevated)] text-[var(--text-primary)] border-2 border-[var(--border-subtle)] hover:border-[var(--text-secondary)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] text-sm font-bold font-display cursor-pointer touch-manipulation transition-[background-color,border-color,color,box-shadow,translate] duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            Wróć na start
          </button>
        </div>
      </section>
    </main>
  );
}
