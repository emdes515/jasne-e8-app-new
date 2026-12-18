'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type Ref } from 'react';
import Link from 'next/link';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Cloud, CloudOff, KeyRound, Loader2, LogOut, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { getFirebaseAuthClient } from '../../lib/firebase';
import {
  AGE_BRACKET_OPTIONS,
  createLegalConsentRecord,
  requiresGuardianConsent,
  validateRegistrationConsent,
  type AgeBracket,
  type ConsentPath,
} from '../../lib/legalAgeGate';
import { syncLegalConsentToCloud } from '../../services/storage/cloudUserSync';
import { LumiMascot } from '../mascot/LumiMascot';
import { BottomSheet } from '../ui/BottomSheet';
import { TactileButton } from '../ui/TactileButton';
import { MAGIC_CONSENT_KEY, MAGIC_EMAIL_KEY, useCloudAuthUser } from './useCloudAuthUser';

export { useCloudAuthUser } from './useCloudAuthUser';

const FREE_UNLOCK_BENEFITS = [
  'Wszystkie kolejne lekcje',
  'Teoria Bento i zadania CKE',
  'Zapis postępów w chmurze',
] as const;

const textButtonClass =
  'min-h-11 rounded-xl px-2 text-xs font-bold text-[var(--info-text)] hover:underline cursor-pointer touch-manipulation';
const inputClass =
  'w-full min-h-11 px-3.5 rounded-xl bg-[var(--bg-elevated)] border-[1.5px] border-[var(--border-control)] focus:border-[var(--accent-primary)] focus:outline-none text-sm text-[var(--text-primary)]';

type AuthMode = 'login' | 'register';
type EntryStep = 'age' | 'guardian' | 'adult';
type Registration = { consentPath: ConsentPath; ageBracket: AgeBracket };

type AccountModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  titleOverride?: string;
  subtitleOverride?: string;
  showPlanLink?: boolean;
  skipGuardianGate?: boolean;
  initialAgeBracket?: AgeBracket;
  initialConsentPath?: ConsentPath;
  initialMode?: 'gate' | 'login' | 'register';
};

export function CloudAccountModal(props: AccountModalProps) {
  return props.open ? <AccountEntry {...props} /> : null;
}

function AccountEntry(props: AccountModalProps) {
  const { user, loading, configured } = useCloudAuthUser();
  const { state, setAgeBracket, recordLegalConsent, cloudSyncStatus, lastCloudSyncAt, syncNow } = useAppState();
  const [selectedAgeBracket, setSelectedAgeBracket] = useState(props.initialAgeBracket);
  const effectiveAgeBracket = selectedAgeBracket ?? state.ageBracket;
  const needsGuardian = Boolean(effectiveAgeBracket && requiresGuardianConsent(effectiveAgeBracket));
  const [consentPath, setConsentPath] = useState(() => {
    if (props.initialMode === 'gate') return undefined;
    if (needsGuardian && props.initialConsentPath === 'self_16_plus') return undefined;
    return props.initialConsentPath;
  });
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    if (props.initialMode === 'login') return 'login';
    if (props.initialMode === 'gate' || props.initialMode === 'register' || consentPath) return 'register';
    return props.skipGuardianGate ? 'login' : 'register';
  });
  const [chosenEntryStep, setEntryStep] = useState<EntryStep>();
  const entryStep = chosenEntryStep ?? (needsGuardian ? 'guardian' : 'age');
  const [shareStatus, setShareStatus] = useState('');
  const [signOutError, setSignOutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const entryHeading = useRef<HTMLHeadingElement>(null);
  const registration = consentPath && effectiveAgeBracket && (!needsGuardian || consentPath === 'guardian_for_minor')
    ? { consentPath, ageBracket: effectiveAgeBracket }
    : undefined;
  const flow = authMode === 'login' || registration ? 'form' : entryStep;
  const previousFlow = useRef(flow);

  useEffect(() => {
    if (previousFlow.current !== flow) {
      entryHeading.current?.focus();
    }
    previousFlow.current = flow;
  }, [flow]);

  const chooseAge = (bracket: AgeBracket) => {
    setSelectedAgeBracket(bracket);
    setAgeBracket(bracket);
    setShareStatus('');

    if (requiresGuardianConsent(bracket)) {
      setConsentPath(consentPath === 'guardian_for_minor' ? consentPath : undefined);
      setEntryStep('guardian');
    } else if (bracket === 'age_16_17') {
      setConsentPath('self_16_plus');
    } else {
      setConsentPath(undefined);
      setEntryStep('adult');
    }
  };

  const returnToAgeGate = () => {
    setConsentPath(undefined);
    setEntryStep('age');
  };

  const shareGuardianLink = async () => {
    const url = new URL('/prywatnosc#wiek', window.location.origin).href;
    setShareStatus('');
    if (navigator.share) {
      try {
        await navigator.share({ title: 'JASNE E8: zasady dla uczniów i opiekunów', url });
        setShareStatus('Udostępniono link dla opiekuna.');
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus('Skopiowano link dla opiekuna.');
    } catch {
      setShareStatus('Nie udało się skopiować linku. Otwórz zasady prywatności.');
    }
  };

  const saveConsent = async (account: User, { consentPath, ageBracket }: Registration) => {
    const consent = createLegalConsentRecord({ consentPath, ageBracket, uid: account.uid });
    recordLegalConsent(consent);
    await syncLegalConsentToCloud(account, { ...state, ageBracket, legalConsent: consent }, consent);
  };

  const handleSignOut = async () => {
    const auth = getFirebaseAuthClient();
    if (!auth) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      await signOut(auth);
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <BottomSheet
      open
      onClose={props.onClose}
      title={user ? 'Konto ucznia' : props.titleOverride ?? 'Konto ucznia'}
      subtitle={user ? 'Twoje darmowe konto jest aktywne.' : props.subtitleOverride}
      maxWidthClass="max-w-md"
    >
      {!configured ? (
        <div className="space-y-3">
          <div className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--text-secondary)]">
            <p className="flex items-start gap-2.5">
              <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              Brak konfiguracji Firebase w tym środowisku. Postępy zapisują się lokalnie.
            </p>
            <Link href="/prywatnosc" className={'inline-flex items-center ' + textButtonClass}>
              Prywatność i RODO
            </Link>
          </div>
          <TactileButton variant="secondary" fullWidth onClick={props.onClose}>
            Wróć do nauki
          </TactileButton>
        </div>
      ) : loading ? (
        <p role="status" className="flex items-center gap-2 py-2 text-sm text-[var(--text-secondary)]">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Sprawdzamy konto…
        </p>
      ) : user ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--success)]/40 bg-[var(--success)]/10 p-3.5">
            <ShieldCheck className="size-5 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-[var(--text-primary)]">
                {user.email ?? user.displayName ?? 'Konto zalogowane'}
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Wszystkie lekcje i zadania zamknięte są odblokowane.
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              {cloudSyncStatus === 'syncing' ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-[var(--info)] motion-reduce:animate-none" aria-hidden="true" />
              ) : cloudSyncStatus === 'error' ? (
                <CloudOff className="size-4 shrink-0 text-[var(--danger)]" aria-hidden="true" />
              ) : cloudSyncStatus === 'synced' ? (
                <Cloud className="size-4 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
              ) : (
                <Cloud className="size-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
              <span role="status" className="truncate font-semibold text-[var(--text-secondary)]">
                {cloudSyncStatus === 'syncing'
                  ? 'Synchronizowanie…'
                  : cloudSyncStatus === 'error'
                    ? 'Błąd synchronizacji'
                    : cloudSyncStatus === 'synced'
                      ? `Zsynchronizowano${lastCloudSyncAt ? ` (${new Date(lastCloudSyncAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })})` : ''}`
                      : 'Gotowe do synchronizacji'}
              </span>
            </div>
          </div>
          <TactileButton
            variant="secondary"
            fullWidth
            disabled={cloudSyncStatus === 'syncing' || signingOut}
            onClick={() => void syncNow()}
          >
            <RefreshCw className={`size-4 ${cloudSyncStatus === 'syncing' ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            Synchronizuj teraz
          </TactileButton>
          <TactileButton variant="secondary" fullWidth disabled={signingOut} onClick={handleSignOut}>
            <LogOut className="size-4" aria-hidden="true" />
            Wyloguj się
          </TactileButton>
          {signOutError && (
            <p role="alert" className="text-sm text-[var(--danger-text)]">
              Nie udało się wylogować. Spróbuj ponownie.
            </p>
          )}
        </div>
      ) : flow === 'form' ? (
        <AccountForm
          authMode={authMode}
          registration={registration}
          onModeChange={setAuthMode}
          onChangePath={returnToAgeGate}
          onRegister={saveConsent}
          onSuccess={() => {
            props.onSuccess?.();
            props.onClose();
          }}
          headingRef={entryHeading}
          showPlanLink={props.showPlanLink}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <div aria-hidden="true" className="shrink-0">
              <LumiMascot size="xs" mood="supportive" loadout={state.loadout} />
            </div>
            <div className="min-w-0">
              <h3 ref={entryHeading} tabIndex={-1} className="text-sm font-extrabold text-[var(--text-primary)]">
                {entryStep === 'guardian'
                  ? 'Potrzebny rodzic lub opiekun'
                  : entryStep === 'adult'
                    ? 'Dla kogo zakładasz konto?'
                    : 'Wybierz przedział wieku'}
              </h3>
              <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)]">
                {entryStep === 'guardian'
                  ? 'Do 16. roku życia darmowe konto zakłada rodzic lub opiekun (art. 8 RODO).'
                  : entryStep === 'adult'
                    ? 'Darmowe konto odblokowuje kolejne lekcje i zapis w chmurze.'
                    : 'Dopasujemy zasady konta bez pytania o datę urodzenia.'}
              </p>
            </div>
          </div>

          {entryStep === 'guardian' ? (
            <div className="space-y-2">
              <TactileButton fullWidth onClick={() => setConsentPath('guardian_for_minor')}>
                Rodzic jest obok: załóż konto
              </TactileButton>
              <TactileButton fullWidth variant="secondary" onClick={shareGuardianLink}>
                Wyślij link dla rodzica
              </TactileButton>
              <p role="status" className="empty:hidden text-xs text-[var(--text-secondary)]">
                {shareStatus}
              </p>
              {shareStatus.startsWith('Nie udało') && (
                <Link href="/pro#opiekunowie" className={'inline-flex items-center ' + textButtonClass}>
                  Informacje dla opiekunów
                </Link>
              )}
            </div>
          ) : entryStep === 'adult' ? (
            <div className="space-y-2">
              <TactileButton fullWidth variant="secondary" onClick={() => setConsentPath('guardian_for_minor')}>
                Dla ucznia (&lt; 16 lat)
              </TactileButton>
              <TactileButton fullWidth variant="secondary" onClick={() => setConsentPath('self_16_plus')}>
                Dla siebie (18+)
              </TactileButton>
              <button type="button" className={'w-full ' + textButtonClass} onClick={returnToAgeGate}>
                Zmień przedział wieku
              </button>
            </div>
          ) : (
            <div className="grid gap-2">
              {AGE_BRACKET_OPTIONS.map(({ id, label }) => (
                <TactileButton key={id} fullWidth size="sm" variant="secondary" onClick={() => chooseAge(id)}>
                  {label}
                </TactileButton>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5 border-t border-[var(--border-subtle)] pt-2">
            <button type="button" onClick={() => setAuthMode('login')} className={'w-full ' + textButtonClass}>
              Mam już konto
            </button>
            <TactileButton fullWidth size="sm" variant="secondary" onClick={props.onClose}>
              Wróć do nauki
            </TactileButton>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

function AccountForm({
  authMode,
  registration,
  onModeChange,
  onChangePath,
  onRegister,
  onSuccess,
  headingRef,
  showPlanLink = true,
}: {
  authMode: AuthMode;
  registration?: Registration;
  onModeChange: (mode: AuthMode) => void;
  onChangePath: () => void;
  onRegister: (user: User, registration: Registration) => Promise<void>;
  onSuccess: () => void;
  headingRef: Ref<HTMLHeadingElement>;
  showPlanLink?: boolean;
}) {
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageOrGuardianConfirmed, setAgeOrGuardianConfirmed] = useState(false);
  const [privacyAndTermsAccepted, setPrivacyAndTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const isRegistering = authMode === 'register';
  const isGuardian = registration?.consentPath === 'guardian_for_minor';

  const changeMode = (mode: AuthMode) => {
    if (mode === authMode) return;
    setAgeOrGuardianConfirmed(false);
    setPrivacyAndTermsAccepted(false);
    setPassword('');
    setError(null);
    setInfo(null);
    onModeChange(mode);
  };

  const validateConsent = (): Registration | undefined => {
    setInfo(null);
    if (!registration) {
      setError('Wybierz, kto zakłada konto.');
      return;
    }
    const result = validateRegistrationConsent({
      consentPath: registration.consentPath,
      ageOrGuardianConfirmed,
      privacyAndTermsAccepted,
    });
    if (!result.ok) {
      setError(result.error ?? 'Potwierdź wymagane zgody.');
      return;
    }
    return registration;
  };

  const getEmail = () => {
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setInfo(null);
      setError('Podaj poprawny adres e-mail.');
      return;
    }
    return cleaned;
  };

  const handleGoogleSignIn = async () => {
    const consent = isRegistering ? validateConsent() : undefined;
    if (isRegistering && !consent) return;
    const auth = getFirebaseAuthClient();
    if (!auth) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const isNewUser = Boolean(getAdditionalUserInfo(cred)?.isNewUser);
      if (!isRegistering && isNewUser) {
        await deleteUser(cred.user).catch(() => signOut(auth));
        onChangePath();
        onModeChange('register');
        setError('To konto Google nie ma jeszcze profilu. Wybierz przedział wieku i potwierdź zasady.');
        return;
      }
      if (consent) await onRegister(cred.user, consent);
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/operation-not-allowed')) {
        setError('Logowanie przez Google jest teraz niedostępne. Użyj e-maila.');
      } else if (msg.includes('auth/popup-closed-by-user')) {
        setError('Zamknięto okno logowania Google.');
      } else {
        setError('Nie udało się połączyć z Google. Spróbuj ponownie lub użyj e-maila.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>, mode: AuthMode) => {
    event.preventDefault();
    const consent = mode === 'register' ? validateConsent() : undefined;
    if (mode === 'register' && !consent) return;
    const auth = getFirebaseAuthClient();
    const address = getEmail();
    if (!auth || !address || !password) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (consent) {
        const cred = await createUserWithEmailAndPassword(auth, address, password);
        await onRegister(cred.user, consent);
      } else {
        await signInWithEmailAndPassword(auth, address, password);
      }
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/email-already-in-use')) {
        changeMode('login');
        setError('Ten e-mail ma już konto. Przełączamy na logowanie hasłem.');
      } else if (msg.includes('auth/weak-password')) {
        setError('Hasło musi mieć co najmniej 6 znaków.');
      } else if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
        setError('Nie udało się zalogować. Sprawdź dane lub wyślij link bez hasła.');
      } else {
        setError('Nie udało się połączyć z kontem. Sprawdź dane i spróbuj ponownie.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendMagicLink = async () => {
    const consent = isRegistering ? validateConsent() : undefined;
    if (isRegistering && !consent) return;
    const auth = getFirebaseAuthClient();
    const address = getEmail();
    if (!auth || !address) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await sendSignInLinkToEmail(auth, address, {
        url: window.location.origin,
        handleCodeInApp: true,
      });
      window.localStorage.setItem(MAGIC_EMAIL_KEY, address);
      if (consent) {
        window.localStorage.setItem(
          MAGIC_CONSENT_KEY,
          JSON.stringify({
            email: address,
            ageBracket: consent.ageBracket,
            consentPath: consent.consentPath,
            expiresAt: Date.now() + 30 * 60 * 1000,
          }),
        );
      } else {
        window.localStorage.removeItem(MAGIC_CONSENT_KEY);
      }
      setInfo('Wysłaliśmy link na ' + address + '. Kliknij go na tym urządzeniu w ciągu 30 minut.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg.includes('auth/operation-not-allowed')
        ? 'Logowanie linkiem nie jest jeszcze aktywne. Wpisz hasło.'
        : 'Nie udało się wysłać linku logowania.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    const auth = getFirebaseAuthClient();
    const address = getEmail();
    if (!auth || !address) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await sendPasswordResetEmail(auth, address);
      setInfo('Jeśli dla tego adresu istnieje konto, wyślemy link do zmiany hasła.');
    } catch {
      setError('Nie udało się wysłać linku resetu hasła.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <h3 ref={headingRef} tabIndex={-1} className="sr-only">Logowanie i rejestracja</h3>

      <div
        role="group"
        aria-label="Sposób dostępu do konta"
        className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
      >
        {(['register', 'login'] as const).map((mode) => {
          const active = authMode === mode;
          return (
            <button
              key={mode}
              type="button"
              disabled={busy}
              aria-pressed={active}
              onClick={() => changeMode(mode)}
              className={
                'min-h-[44px] cursor-pointer touch-manipulation rounded-lg px-2 text-xs font-extrabold font-display transition-colors ' +
                (active
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]')
              }
            >
              {mode === 'register' ? 'Załóż konto' : 'Mam już konto'}
            </button>
          );
        })}
      </div>

      {isRegistering && registration && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1">
            <p className="min-w-0 truncate text-xs font-bold text-[var(--text-primary)]">
              {isGuardian ? 'Konto z opiekunem (< 16 lat)' : 'Konto samodzielne (16+)'}
            </p>
            <button
              type="button"
              disabled={busy}
              className={textButtonClass + ' shrink-0'}
              onClick={onChangePath}
              aria-label="Zmień ścieżkę rejestracji"
            >
              Zmień
            </button>
          </div>

          <fieldset disabled={busy} className="space-y-2">
            <legend className="sr-only">Oświadczenie i zasady pilotażu</legend>
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5 text-xs leading-snug text-[var(--text-primary)]">
              <input
                type="checkbox"
                required
                checked={ageOrGuardianConfirmed}
                onChange={(event) => setAgeOrGuardianConfirmed(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--accent-primary)]"
              />
              <span>
                {isGuardian
                  ? 'Jestem rodzicem lub opiekunem prawnym ucznia (< 16 lat) i wyrażam zgodę na konto (art. 8 RODO, art. 17 i 18 KC).'
                  : 'Mam ukończone 16 lat i samodzielnie zakładam bezpłatne konto ucznia (art. 8 RODO).'}
              </span>
            </label>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5 text-xs leading-snug text-[var(--text-primary)]">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  required
                  checked={privacyAndTermsAccepted}
                  onChange={(event) => setPrivacyAndTermsAccepted(event.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--accent-primary)]"
                />
                <span>
                  Akceptuję{' '}
                  <Link href="/prywatnosc#regulamin" target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--info-text)] underline">
                    Zasady pilotażu (v2026-11-24)
                  </Link>{' '}
                  oraz{' '}
                  <Link href="/prywatnosc" target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--info-text)] underline">
                    Politykę prywatności (art. 13 RODO)
                  </Link>.
                </span>
              </label>
            </div>
          </fieldset>

          <details className="rounded-xl border border-[var(--border-subtle)] px-3 text-xs">
            <summary className="min-h-11 cursor-pointer py-3 font-bold text-[var(--text-secondary)]">
              Informacja o danych (art. 13 RODO)
            </summary>
            <p className="pb-3 leading-relaxed text-[var(--text-secondary)]">
              Do obsługi konta używamy adresu e-mail, ksywki i zgody. Nie wyświetlamy reklam.
              Baza Firestore działa w regionie europe-central2 (Warszawa), a Firebase Auth (Google LLC)
              przetwarza dane w USA na podstawie standardowych klauzul umownych (SCC). Masz prawo żądać
              usunięcia danych i złożyć skargę do Prezesa UODO.
            </p>
          </details>
        </div>
      )}

      <TactileButton size="lg" fullWidth disabled={busy} onClick={handleGoogleSignIn}>
        {busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Cloud className="size-4" aria-hidden="true" />}
        Kontynuuj z Google
      </TactileButton>

      <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
        <span>lub e-mail</span>
        <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
      </div>

      <form onSubmit={(event) => handlePasswordSubmit(event, authMode)} className="space-y-2">
        <div>
          <label htmlFor={emailId} className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
            Adres e-mail
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            required
            disabled={busy}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor={passwordId} className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
            Hasło{isRegistering && ' (min. 6 znaków)'}
          </label>
          <input
            id={passwordId}
            type="password"
            autoComplete={isRegistering ? 'new-password' : 'current-password'}
            required
            minLength={isRegistering ? 6 : undefined}
            disabled={busy}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
          />
        </div>

        <div className="pt-1">
          <TactileButton type="submit" variant="secondary" fullWidth disabled={busy}>
            <KeyRound className="size-4" aria-hidden="true" />
            {isRegistering ? 'Załóż konto ucznia' : 'Zaloguj się'}
          </TactileButton>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <button type="button" disabled={busy} onClick={handleSendMagicLink} className={'inline-flex items-center gap-1.5 ' + textButtonClass}>
          <Mail className="size-3.5" aria-hidden="true" />
          Wyślij link bez hasła
        </button>
        {!isRegistering && (
          <button type="button" disabled={busy} onClick={handleResetPassword} className={textButtonClass}>
            Nie pamiętam hasła
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/12 px-3 py-2 text-xs font-semibold text-[var(--danger-text)]">
          {error}
        </p>
      )}
      {info && (
        <p role="status" className="rounded-xl border border-[var(--success)]/40 bg-[var(--success)]/12 px-3 py-2 text-xs font-semibold text-[var(--success-text)]">
          {info}
        </p>
      )}

      {isRegistering && (
        <ul className="space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5">
          {FREE_UNLOCK_BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <CheckCircle2 className="size-3.5 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      )}

      {showPlanLink && (
        <div className="border-t border-[var(--border-subtle)] pt-1 text-center">
          <Link href="/pro" className={'inline-flex items-center gap-1.5 ' + textButtonClass}>
            Porównaj darmowe konto i Pro <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
