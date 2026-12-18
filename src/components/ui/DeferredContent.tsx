import { createContext, useContext, useState, type ComponentType, type ReactNode } from 'react';

export const DeferredCancelContext = createContext<(() => void) | undefined>(undefined);

/** Po pierwszym otwarciu zachowuje stan okna i jego animację zamknięcia. */
export function MountOnDemand({ open, children }: { open: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  if (open && !opened) setOpened(true);
  return open || opened ? children : null;
}

export function DeferredContent({ label = 'Ładowanie widoku…' }: { label?: string }) {
  const onCancel = useContext(DeferredCancelContext);
  return (
    <div className="space-y-2 px-4 py-6 text-sm text-[var(--text-secondary)]">
      <p role="status">{label}</p>
      {onCancel && (
        <button type="button" className="min-h-[44px] cursor-pointer underline" onClick={onCancel}>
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
