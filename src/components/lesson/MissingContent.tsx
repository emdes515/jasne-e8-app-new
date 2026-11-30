'use client';

import { useCallback, useEffect, useState } from 'react';
import { contentRegistry } from '../../services/content/contentRegistry';
import { TactileButton } from '../ui/TactileButton';

/** Treść lekcji lub zadania jeszcze się pobiera albo nie dała się pobrać. */
export function MissingContent({ onExit }: { onExit: () => void }) {
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => contentRegistry.ensureAllSubjectsLoaded().finally(() => setLoading(false)), []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="study-panel p-6 text-center space-y-5" role="status">
      <div className="space-y-2">
        <h1 className="text-xl font-extrabold">{loading ? 'Pobieram treść…' : 'Nie udało się pobrać treści'}</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {loading ? 'Zaraz wrócisz do miejsca, w którym skończyłeś.' : 'Sprawdź połączenie z internetem. Twój postęp jest zapisany.'}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        {!loading && (
          <TactileButton fullWidth onClick={() => { setLoading(true); void load(); }}>
            Spróbuj ponownie
          </TactileButton>
        )}
        <TactileButton variant="secondary" fullWidth onClick={onExit}>
          Wróć na start
        </TactileButton>
      </div>
    </section>
  );
}
