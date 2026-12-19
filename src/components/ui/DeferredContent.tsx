import { createContext, useContext, useEffect, useState, type ComponentType, type ReactNode } from 'react';

export const DeferredCancelContext = createContext<(() => void) | undefined>(undefined);

/** Po pierwszym otwarciu zachowuje stan okna i jego animację zamknięcia. */
export function MountOnDemand({ open, children }: { open: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  if (open && !opened) setOpened(true);
  return open || opened ? children : null;
}

/** Loader pokazujemy dopiero po tym czasie. Szybkie lub zbuforowane widoki przechodzą bez migania. */
const DEFERRED_SHOW_DELAY_MS = 150;
/** Przycisk anulowania pojawia się dopiero przy wyraźnie długim ładowaniu. */
const DEFERRED_CANCEL_DELAY_MS = 2500;

function SkeletonBar({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl bg-[var(--bg-elevated)] opacity-70 animate-pulse motion-reduce:animate-none ${className}`}
    />
  );
}

export function DeferredContent({ label = 'Ładowanie widoku…' }: { label?: string }) {
  const onCancel = useContext(DeferredCancelContext);
  const [visible, setVisible] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const showTimer = window.setTimeout(() => setVisible(true), DEFERRED_SHOW_DELAY_MS);
    const slowTimer = window.setTimeout(() => setSlow(true), DEFERRED_CANCEL_DELAY_MS);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(slowTimer);
    };
  }, []);

  // Przed upływem progu zajmujemy miejsce bez żadnej treści, żeby układ nie skakał.
  if (!visible) return <div aria-hidden="true" className="min-h-[60dvh]" />;

  return (
    <div className="min-h-[60dvh] space-y-4 py-2">
      <p role="status" className="sr-only">
        {label}
      </p>
      <SkeletonBar className="h-7 w-2/5" />
      <SkeletonBar className="h-28 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <SkeletonBar className="h-24" />
        <SkeletonBar className="h-24" />
      </div>
      <SkeletonBar className="h-16 w-full" />
      {onCancel && slow && (
        <button
          type="button"
          className="min-h-[44px] cursor-pointer text-sm text-[var(--text-secondary)] underline"
          onClick={onCancel}
        >
          Anuluj ładowanie
        </button>
      )}
    </div>
  );
}

function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && error.name === 'ChunkLoadError';
}

/** React.lazy zapamiętuje odrzuconą obietnicę. Ponawiamy import bez przeładowywania sesji. */
export async function retryableImport<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
): Promise<ComponentType<Props>> {
  try {
    return await load();
  } catch (error) {
    if (!isChunkLoadError(error)) throw error;
  }

  let recovered: ComponentType<Props> | null = null;

  return function RetryDeferredContent(props: Props) {
    const onCancel = useContext(DeferredCancelContext);
    const [Loaded, setLoaded] = useState<ComponentType<Props> | null>(() => recovered);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<unknown>(null);

    if (error) throw error;
    if (Loaded) return <Loaded {...props} />;

    return (
      <div className="space-y-2 px-4 py-6 text-sm text-[var(--text-secondary)]">
        <p role="status">{pending ? 'Ponawiam ładowanie…' : 'Nie udało się załadować widoku.'}</p>
        <button
          type="button"
          disabled={pending}
          className="min-h-[44px] cursor-pointer underline disabled:cursor-wait"
          onClick={async () => {
            setPending(true);
            try {
              const Component = await load();
              recovered = Component;
              setLoaded(() => Component);
            } catch (error) {
              if (!isChunkLoadError(error)) setError(() => error);
            } finally {
              setPending(false);
            }
          }}
        >
          Ponów ładowanie
        </button>
        {onCancel && (
          <button type="button" className="ml-4 min-h-[44px] cursor-pointer underline" onClick={onCancel}>
            Wróć
          </button>
        )}
      </div>
    );
  };
}
