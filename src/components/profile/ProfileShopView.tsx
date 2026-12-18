'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  User,
  ShoppingBag,
  Shield,
  Crown,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Compass,
  Trash2,
  Check,
  Flame,
  Cloud,
  Lock,
  ShieldCheck,
  Trophy,
  BookOpen,
  Ticket,
  Coins,
  Vibrate,
  VibrateOff,
  Award,
  Zap,
  Target,
  Gamepad2,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppState } from '../../context/AppStateContext';
import { getAgeBracketRule, isValidAgeBracket } from '../../lib/legalAgeGate';
import {
  DailyGoalMinutes,
  LumiColorSchemeId,
} from '../../types/domain';
import {
  LUMI_COLOR_LABELS,
  PLAYER_TITLE_LABELS,
  PROFILE_FRAME_LABELS,
  SHOP_CATALOG,
} from '../../data/shopCatalog';
import {
  getRankForXp,
  MAX_STREAK_SHIELDS,
  RANKS_E8,
  STREAK_SHIELD_PRICE,
  validateNickname,
} from '../../lib/gamification';
import type { ShopItemDefinition } from '../../types/domain';
import {
  SPRING_SNAPPY,
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
} from '../../lib/motionPresets';
import { getFrameBorderClass } from '../../lib/frameStyles';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { BottomSheet } from '../ui/BottomSheet';
import { CloudAccountModal, useCloudAuthUser } from '../auth/CloudAccountModal';
import { StudyReminderSettings } from '../reminders/StudyReminderSettings';
import { fetchShopCatalog } from '../../services/content/shopCatalogService';
import { MascotDressingRoom } from './MascotDressingRoom';
import { getHapticsEnabled, setHapticsEnabled } from '../../services/storage/localStateRepo';
import { triggerHaptic } from '../../lib/haptics';
import {
  summarizeAchievements,
  type AchievementIconKey,
  type AchievementsSummary,
} from '../../lib/achievements';

const PROMO_CODE_PATTERN = /^J8-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

type PromoRedeemStatus =
  | { kind: 'idle' | 'loading' }
  | { kind: 'success' | 'error' | 'info'; message: string };

export function ProfileShopView() {
  const router = useRouter();
  const {
    state,
    setTheme,
    profileSection: sectionTab,
    setProfileSection: setSectionTab,
    setActiveTab,
    setSfxEnabled,
    updateProfileSettings,
    purchaseOrEquipShopItem,
    setProductTourOpen,
    resetAllLocalProgress,
    playSound,
  } = useAppState();


  const [nickInput, setNickInput] = useState(state.nickname);
  const [nickError, setNickError] = useState<string | null>(null);
  const [shopCatalog, setShopCatalog] = useState(SHOP_CATALOG);
  const [hapticsEnabled, setHapticsEnabledState] = useState(() => getHapticsEnabled());

  useEffect(() => {
    let active = true;
    void fetchShopCatalog().then((catalog) => {
      if (active) setShopCatalog(catalog);
    });
    return () => {
      active = false;
    };
  }, []);

  // Two-step Reset Local Progress modals (Master Spec Section 6.9 Part A & AC-V7)
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetConfirmWord, setResetConfirmWord] = useState('');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const { user: cloudUser } = useCloudAuthUser();

  // Pass E8 Pro promo code redemption (format J8-XXXX-XXXX)
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoStatus, setPromoStatus] = useState<PromoRedeemStatus>({
    kind: 'idle',
  });

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    if (!PROMO_CODE_PATTERN.test(code)) {
      setPromoStatus({
        kind: 'error',
        message:
          'Kod ma format J8-XXXX-XXXX. Sprawdź litery, cyfry i myślniki.',
      });
      return;
    }
    setPromoStatus({ kind: 'loading' });
    try {
      const token = await cloudUser?.getIdToken().catch(() => null);
      const res = await fetch('/api/promo/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        error?: string;
      } | null;
      if (res.ok) {
        setPromoStatus({
          kind: 'success',
          message:
            data?.message ??
            'Kod aktywny! Pass E8 Pro aktywne na 30 dni.',
        });
        setPromoCodeInput('');
        return;
      }
      if (data?.error) {
        setPromoStatus({ kind: 'error', message: data.error });
        return;
      }
      setPromoStatus({
        kind: 'error',
        message:
          'Nie udało się sprawdzić kodu. Spróbuj ponownie za chwilę.',
      });
    } catch {
      setPromoStatus({
        kind: 'error',
        message:
          'Brak połączenia z internetem. Sprawdź kod, gdy sieć wróci.',
      });
    }
  };

  const rankInfo = getRankForXp(state.xp);
  const achievementsSummary = summarizeAchievements(state);

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateNickname(nickInput);
    if (!v.valid) {
      setNickError(v.error ?? 'Nieprawidłowa ksywka');
      return;
    }
    setNickError(null);
    updateProfileSettings({ nickname: v.trimmed });
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    setHapticsEnabledState(next);
    if (next) {
      triggerHaptic('tap', { enabled: true });
    }
  };

  return (
    <>
      <motion.div
        variants={STAGGER_CONTAINER_VARIANTS}
        initial={false}
        animate="visible"
        className="space-y-5"
      >
        {/* Top Segmented Switcher: Profil | Sklep Lumi */}
        <motion.div
          variants={STAGGER_ITEM_VARIANTS}
          role="tablist"
          aria-label="Sekcje Profilu i Sklepu"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-subtle)] shadow-[0_4px_0_0_var(--border-3d-edge)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'profile'}
            onClick={() => {
              playSound('tabSwitch');
              setSectionTab('profile');
            }}
            className="relative min-h-[46px] min-w-0 px-2 min-[380px]:px-2.5 sm:px-4 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold font-display whitespace-nowrap cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            {sectionTab === 'profile' && (
              <motion.span
                layoutId="profile-shop-main-capsule"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
              />
            )}
            <User
              className={`relative z-10 w-4 h-4 shrink-0 ${
                sectionTab === 'profile'
                  ? 'text-[var(--on-accent)]'
                  : 'text-[var(--accent-text)]'
              }`}
            />
            <span
              className={`relative z-10 ${
                sectionTab === 'profile'
                  ? 'text-[var(--on-accent)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Profil
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'shop'}
            onClick={() => {
              playSound('tabSwitch');
              setSectionTab('shop');
            }}
            className="relative min-h-[46px] min-w-0 px-2 min-[380px]:px-2.5 sm:px-4 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold font-display whitespace-nowrap cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            {sectionTab === 'shop' && (
              <motion.span
                layoutId="profile-shop-main-capsule"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]"
              />
            )}
            <ShoppingBag
              className={`relative z-10 w-4 h-4 shrink-0 ${
                sectionTab === 'shop'
                  ? 'text-[var(--on-accent)]'
                  : 'text-[var(--accent-text)]'
              }`}
            />
            <span
              className={`relative z-10 ${
                sectionTab === 'shop'
                  ? 'text-[var(--on-accent)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Sklep Lumi
            </span>
            {/* Licznik monet: ukryty poniżej 380px, żeby etykieta nigdy się nie ucinała. */}
            <span
              aria-label={`${state.coins} monet`}
              className={`relative z-10 hidden min-[380px]:inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                sectionTab === 'shop'
                  ? 'bg-[var(--on-accent)]/20 text-[var(--on-accent)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {state.coins}
            </span>
          </button>
        </motion.div>

        {sectionTab === 'shop' ? (
          <div className="space-y-5">
            <StreakShieldSpotlightCard
              coins={state.coins}
              streakShields={state.streakShields}
              shieldItem={
                shopCatalog.find((it) => it.boosterKind === 'streak_shield') ??
                SHOP_CATALOG.find((it) => it.id === 'booster_streak_shield')
              }
              onBuy={(item) => purchaseOrEquipShopItem(item)}
            />
            <MascotDressingRoom catalog={shopCatalog} />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Hero Player Card */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              aria-label="Karta Gracza"
              className={`rounded-3xl bg-[var(--bg-surface)] border-2 p-4 sm:p-6 ${getFrameBorderClass(
                state.loadout.profileFrame
              )}`}
            >
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="p-3 rounded-3xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] shadow-[0_4px_0_0_var(--border-3d-edge)] shrink-0">
                  <LumiMascot
                    mood="happy"
                    loadout={state.loadout}
                    size="md"
                  />
                </div>

                <div className="flex-1 w-full min-w-0 text-center sm:text-left space-y-2">
                  <div>
                    <div className="text-xs font-extrabold font-display text-[var(--accent-text)]">
                      {PLAYER_TITLE_LABELS[state.loadout.playerTitle]}
                    </div>
                    <h1 className="text-2xl font-extrabold font-display text-[var(--text-primary)] [overflow-wrap:anywhere]">
                      {state.nickname}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span>Ramka: {PROFILE_FRAME_LABELS[state.loadout.profileFrame]}</span>
                      <span>Kolor Lumi: {LUMI_COLOR_LABELS[state.loadout.colorScheme]}</span>
                    </div>
                  </div>

                  {/* Rank E8 Progress */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold mb-1">
                      <span className="flex items-center gap-1.5 font-extrabold font-display text-[var(--text-primary)]">
                        <Crown className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                        <span>Ranga: {rankInfo.currentRank.name}</span>
                      </span>
                      <span className="tabular-nums font-extrabold text-[var(--accent-text)]">
                        {state.xp} XP
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-primary)] rounded-full transition-all"
                        style={{ width: `${rankInfo.progressPercent}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
                      {rankInfo.nextRank
                        ? `Do rangi ${rankInfo.nextRank.name} (${rankInfo.nextRank.minXp} XP) brakuje ${rankInfo.xpToNext} XP`
                        : 'Osiągnięto najwyższą rangę Legenda E8 (7000+ XP)!'}
                    </div>
                  </div>

                  {/* Streak Shields & Quick Shop CTA */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] text-xs font-bold text-[var(--info-text)] tabular-nums">
                      <Shield className="w-4 h-4 shrink-0" />
                      <span>Tarcze Serii: {state.streakShields}/{MAX_STREAK_SHIELDS}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <TactileButton
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          playSound('tap');
                          setActiveTab('ranking');
                        }}
                      >
                        <Trophy className="w-4 h-4 text-[var(--accent-text)]" />
                        <span>Ranking E8</span>
                      </TactileButton>

                      <TactileButton
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          playSound('tap');
                          setSectionTab('shop');
                        }}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>Sklep Lumi</span>
                      </TactileButton>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Odznaki E8 */}
            <motion.div variants={STAGGER_ITEM_VARIANTS}>
              <AchievementsShowcaseSection summary={achievementsSummary} />
            </motion.div>

            {/* Featured Sklep Lumi & Tarcza Serii (450 monet) */}
            <motion.div variants={STAGGER_ITEM_VARIANTS}>
              <StreakShieldSpotlightCard
                coins={state.coins}
                streakShields={state.streakShields}
                shieldItem={
                  shopCatalog.find((it) => it.boosterKind === 'streak_shield') ??
                  SHOP_CATALOG.find((it) => it.id === 'booster_streak_shield')
                }
                onBuy={(item) => purchaseOrEquipShopItem(item)}
                onOpenShop={() => {
                  playSound('tap');
                  setSectionTab('shop');
                }}
              />
            </motion.div>

            {/* Cloud Sync & Login Card */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    cloudUser
                      ? 'bg-[var(--success)]/15 text-[var(--success)]'
                      : 'bg-[var(--info)]/15 text-[var(--info)]'
                  }`}
                >
                  {cloudUser ? <ShieldCheck className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                    Konto ucznia
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed [overflow-wrap:anywhere]">
                    {cloudUser
                      ? cloudUser.email ?? 'Konto aktywne'
                      : 'Uczysz się lokalnie jako Gość. Konto ucznia odblokowuje kolejne lekcje; w pilotażu postępy zapisują się na tym urządzeniu.'}
                  </p>
                  {((state.legalConsent && (!state.legalConsent.uid || (cloudUser && state.legalConsent.uid === cloudUser.uid))) || isValidAgeBracket(state.ageBracket)) && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {state.legalConsent && (!state.legalConsent.uid || (cloudUser && state.legalConsent.uid === cloudUser.uid))
                        ? `Zgoda RODO zapisana (v${state.legalConsent.policyVersion})`
                        : isValidAgeBracket(state.ageBracket) && getAgeBracketRule(state.ageBracket).label}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <TactileButton
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push('/pro#opiekunowie')}
                >
                  Informacje dla opiekunów
                </TactileButton>
                <TactileButton
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push('/prywatnosc')}
                >
                  Prywatność i RODO
                </TactileButton>
                <TactileButton
                  variant={cloudUser ? 'secondary' : 'info'}
                  size="sm"
                  className="shrink-0"
                  onClick={() => setAccountModalOpen(true)}
                >
                  {cloudUser ? 'Zarządzaj kontem' : 'Przejdź do konta'}
                </TactileButton>
              </div>
            </motion.section>

            {/* Pass E8 Pro: Free vs Pro + promo code redemption */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              aria-label="Pass E8 Pro"
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold font-display text-[var(--text-primary)] flex items-center gap-2">
                    <Crown
                      className="w-5 h-5 text-[var(--accent-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Pass E8 Pro</span>
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Pełne wsparcie Lumi na czas przygotowań do Egzaminu
                    Ósmoklasisty
                  </p>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <div className="text-lg font-extrabold font-display text-[var(--accent-text)] tabular-nums leading-none">
                    29 zł
                    <span className="text-xs font-bold text-[var(--text-secondary)]">
                      /mc
                    </span>
                  </div>
                </div>
              </div>

              {/* Free vs Pro comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)]/60 border-2 border-dashed border-[var(--border-subtle)] space-y-2">
                  <div className="text-xs font-extrabold font-display text-[var(--text-primary)] flex items-center gap-1.5">
                    <BookOpen
                      className="w-4 h-4 text-[var(--info-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Free: 0 zł</span>
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--info-text)]"
                        aria-hidden="true"
                      />
                      <span>3 przedmioty: matematyka, polski, angielski</span>
                    </li>
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--info-text)]"
                        aria-hidden="true"
                      />
                      <span>Lekcje Bento i zadania z Banku błędów</span>
                    </li>
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--info-text)]"
                        aria-hidden="true"
                      />
                      <span>Gry 3D w ramach powtórek</span>
                    </li>
                  </ul>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)] space-y-2">
                  <div className="text-xs font-extrabold font-display text-[var(--text-primary)] flex items-center gap-1.5">
                    <Crown
                      className="w-4 h-4 text-[var(--accent-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Pro: 29 zł/mc</span>
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>
                        Nielimitowany Lumi AI Tutor: pomoc krok po kroku 24/7
                      </span>
                    </li>
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>OCR zdjęć pisma odręcznego</span>
                    </li>
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>
                        Pełne sprawdzanie wypracowań wg kryteriów CKE
                      </span>
                    </li>
                    <li className="flex gap-1.5">
                      <Check
                        className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>Brak limitów serc i prób</span>
                    </li>
                  </ul>
                </div>
              </div>

              <TactileButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  playSound('tap');
                  router.push('/pro');
                }}
              >
                <Crown className="w-4 h-4" />
                <span>Poznaj Pass E8 Pro</span>
              </TactileButton>

              {/* Promo code redemption */}
              <form
                onSubmit={handleRedeemPromo}
                className="space-y-2 pt-1 border-t border-[var(--border-subtle)]"
              >
                <label
                  htmlFor="promo-code-input"
                  className="flex items-center gap-1.5 text-sm font-extrabold font-display text-[var(--text-primary)]"
                >
                  <Ticket
                    className="w-4 h-4 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <span>Mam kod J8-XXXX-XXXX</span>
                </label>
                <div className="flex flex-col min-[380px]:flex-row gap-2">
                  <input
                    id="promo-code-input"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={14}
                    value={promoCodeInput}
                    onChange={(e) => {
                      setPromoCodeInput(e.target.value.toUpperCase());
                      setPromoStatus({ kind: 'idle' });
                    }}
                    placeholder="J8-2FK9-M4XP"
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm font-extrabold font-display uppercase tracking-wide text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] placeholder:font-bold placeholder:normal-case"
                  />
                  <TactileButton
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={promoStatus.kind === 'loading'}
                  >
                    <span>
                      {promoStatus.kind === 'loading'
                        ? 'Sprawdzam…'
                        : 'Aktywuj kod'}
                    </span>
                  </TactileButton>
                </div>
                {promoStatus.kind === 'success' && (
                  <p
                    role="status"
                    className="text-xs font-bold text-[var(--success-text)]"
                  >
                    {promoStatus.message}
                  </p>
                )}
                {promoStatus.kind === 'info' && (
                  <p
                    role="status"
                    className="text-xs font-bold text-[var(--info-text)]"
                  >
                    {promoStatus.message}
                  </p>
                )}
                {promoStatus.kind === 'error' && (
                  <p
                    role="status"
                    className="text-xs font-bold text-[var(--danger-text)]"
                  >
                    {promoStatus.message}
                  </p>
                )}
              </form>
            </motion.section>

            {/* Quick Starter Color Switcher */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-3"
            >
              <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                Kolor Lumi
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {(
                  [
                    {
                      id: 'gold_spark',
                      itemId: 'skin_gold_spark',
                      swatch: '#FFCA28',
                    },
                    {
                      id: 'blue_wave',
                      itemId: 'skin_blue_wave',
                      swatch: '#38BDF8',
                    },
                    {
                      id: 'emerald_pulse',
                      itemId: 'skin_emerald_pulse',
                      swatch: '#34D399',
                    },
                    {
                      id: 'ice_crystal',
                      itemId: 'skin_ice_crystal',
                      swatch: '#7DD3FC',
                    },
                    {
                      id: 'crimson_comet',
                      itemId: 'skin_crimson_comet',
                      swatch: '#FB7185',
                    },
                  ] as Array<{
                    id: LumiColorSchemeId;
                    itemId: string;
                    swatch: string;
                  }>
                ).map((skin) => {
                  const owned = state.ownedItemIds.includes(skin.itemId);
                  const active = state.loadout.colorScheme === skin.id;

                  return (
                    <button
                      key={skin.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={
                        owned
                          ? `Kolor Lumi: ${LUMI_COLOR_LABELS[skin.id]}`
                          : `${LUMI_COLOR_LABELS[skin.id]}: dostępny w Sklepie Lumi`
                      }
                      onClick={() => {
                        if (!owned) {
                          playSound('tap');
                          setSectionTab('shop');
                          return;
                        }
                        const catalogItem =
                          shopCatalog.find((it) => it.id === skin.itemId) ??
                          SHOP_CATALOG.find((it) => it.id === skin.itemId);
                        if (catalogItem) {
                          purchaseOrEquipShopItem(catalogItem);
                        }
                      }}
                      className={`min-h-[48px] p-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all active:translate-y-[1px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${
                        active
                          ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)] active:shadow-[0_1px_0_0_var(--accent-primary-edge)]'
                          : 'bg-[var(--bg-canvas)]/50 border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)] active:shadow-[0_1px_0_0_var(--border-3d-edge)] cursor-pointer hover:border-[var(--text-secondary)]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/30"
                        style={{ backgroundColor: skin.swatch }}
                      />
                      <span className="text-[11px] leading-tight text-center break-words">
                        {LUMI_COLOR_LABELS[skin.id]}
                      </span>
                      {!owned && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>W sklepie</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.section>

            {/* Ranks E8 Ladder Reference */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-3"
            >
              <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                Rangi i progi XP
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {RANKS_E8.map((r) => {
                  const unlocked = state.xp >= r.minXp;
                  return (
                    <div
                      key={r.id}
                      className={`p-3 rounded-2xl border-2 text-center ${
                        unlocked
                          ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                          : 'bg-[var(--bg-canvas)]/60 border-dashed border-[var(--border-subtle)]'
                      }`}
                    >
                      <div
                        className={`text-xs font-extrabold font-display ${
                          unlocked
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {r.name}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--accent-text)] tabular-nums mt-0.5">
                        {r.minXp} XP
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>

            {/* Study Settings: reminders + daily goal */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              aria-label="Ustawienia nauki"
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-5"
            >
              <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                Nauka i przypomnienia
              </h2>

              <StudyReminderSettings />

              {/* Daily Goal Selector (5 / 10 / 15 min) */}
              <div className="space-y-2">
                <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                  Dzienny cel nauki
                </div>
                <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2">
                  {([5, 10, 15] as DailyGoalMinutes[]).map((mins) => {
                    const active = state.dailyGoalMinutes === mins;
                    return (
                      <TactileButton
                        key={mins}
                        variant={active ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() =>
                          updateProfileSettings({ dailyGoalMinutes: mins })
                        }
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>{mins} min / dzień</span>
                      </TactileButton>
                    );
                  })}
                </div>
              </div>
            </motion.section>

            {/* Application Settings: theme, sounds, nickname, tour & reset */}
            <motion.section
              variants={STAGGER_ITEM_VARIANTS}
              aria-label="Ustawienia aplikacji"
              className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-5"
            >
              <h2 className="text-base font-extrabold font-display text-[var(--text-primary)]">
                Aplikacja
              </h2>

              {/* 1. Wybór motywu */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                  Motyw
                </div>

                <div className="grid grid-cols-2 gap-2 shrink-0">
                  <TactileButton
                    variant={state.theme === 'dark' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setTheme('dark')}
                  >
                    <Moon className="w-4 h-4" />
                    <span>Nocturne Dark</span>
                  </TactileButton>
                  <TactileButton
                    variant={state.theme === 'light' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setTheme('light')}
                  >
                    <Sun className="w-4 h-4" />
                    <span>Solar Light</span>
                  </TactileButton>
                </div>
              </div>

              {/* 2. SFX Web Audio Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                    Dźwięki
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Kliknięcia, poprawne odpowiedzi i awanse
                  </div>
                </div>

                <TactileButton
                  variant={state.sfxEnabled ? 'success' : 'secondary'}
                  size="sm"
                  onClick={() => setSfxEnabled(!state.sfxEnabled)}
                >
                  {state.sfxEnabled ? (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Włączone</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>Wyłączone</span>
                    </>
                  )}
                </TactileButton>
              </div>

              {/* 3. Haptics Vibration Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-sm font-extrabold font-display text-[var(--text-primary)]">
                    Haptyka (wibracje)
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Delikatne wibracje przy dotknięciach
                  </div>
                </div>

                <TactileButton
                  variant={hapticsEnabled ? 'success' : 'secondary'}
                  size="sm"
                  onClick={handleToggleHaptics}
                  aria-pressed={hapticsEnabled}
                >
                  {hapticsEnabled ? (
                    <>
                      <Vibrate className="w-4 h-4" />
                      <span>Włączone</span>
                    </>
                  ) : (
                    <>
                      <VibrateOff className="w-4 h-4" />
                      <span>Wyłączone</span>
                    </>
                  )}
                </TactileButton>
              </div>

              {/* 4. Nickname Edit (2-20 chars validation) */}
              <form
                onSubmit={handleSaveNickname}
                className="space-y-2 pb-4 border-b border-[var(--border-subtle)]"
              >
                <label
                  htmlFor="profile-nickname-input"
                  className="block text-sm font-extrabold font-display text-[var(--text-primary)]"
                >
                  Ksywka gracza (2-20 znaków)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="profile-nickname-input"
                    type="text"
                    maxLength={20}
                    value={nickInput}
                    onChange={(e) => {
                      setNickInput(e.target.value);
                      setNickError(null);
                    }}
                    className="min-w-0 flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:outline-none text-sm font-bold text-[var(--text-primary)]"
                  />
                  <TactileButton type="submit" variant="primary" size="sm">
                    <Check className="w-4 h-4" />
                    <span>Zapisz nick</span>
                  </TactileButton>
                </div>
                {nickError && (
                  <p className="text-xs font-bold text-[var(--danger)]">
                    {nickError}
                  </p>
                )}
              </form>

              {/* Repeat Intro / Product Tour & Two-Step Reset Local Progress */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <TactileButton
                  variant="secondary"
                  size="md"
                  fullWidth
                  onClick={() => {
                    playSound('tap');
                    setProductTourOpen(true);
                  }}
                >
                  <Compass className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>Pokaż przewodnik</span>
                </TactileButton>

                <TactileButton
                  variant="danger"
                  size="md"
                  fullWidth
                  onClick={() => {
                    playSound('tap');
                    setResetConfirmWord('');
                    setResetStep(1);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Zresetuj postępy</span>
                </TactileButton>
              </div>
            </motion.section>
          </div>
        )}
      </motion.div>

      {/* Two-Step Reset Confirmation Modals (Master Spec Section 6.9 Part A & AC-V7) */}
      <BottomSheet
        open={resetStep > 0}
        onClose={() => setResetStep(0)}
        title={
          resetStep === 1
            ? 'Usunąć wszystkie postępy?'
            : 'Potwierdź reset wpisując słowo RESET'
        }
        subtitle="Usuniesz postępy i zakupy z tego urządzenia. Po resecie wrócisz do kreatora profilu."
      >
        {resetStep === 1 ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Stracisz wszystkie lokalne XP, monety, serię, kupione kosmetyki
              Lumi, Zapisane zadania i historię egzaminów. Motyw i dźwięki SFX
              również wrócą do wartości domyślnych.
            </p>
            <div className="flex gap-3">
              <TactileButton
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setResetStep(0)}
              >
                Anuluj
              </TactileButton>
              <TactileButton
                variant="danger"
                size="md"
                fullWidth
                onClick={() => {
                  playSound('tap');
                  setResetStep(2);
                }}
              >
                Dalej (Krok 2/2)
              </TactileButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="reset-confirm-input"
                className="block text-xs font-extrabold font-display text-[var(--text-secondary)] mb-1.5"
              >
                Wpisz wielkimi literami słowo{' '}
                <strong className="text-[var(--danger)]">RESET</strong>, aby
                potwierdzić:
              </label>
              <input
                id="reset-confirm-input"
                type="text"
                value={resetConfirmWord}
                onChange={(e) => setResetConfirmWord(e.target.value)}
                placeholder="RESET"
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-elevated)] border-2 border-[var(--border-subtle)] focus:border-[var(--danger)] focus:outline-none text-base font-extrabold font-display text-[var(--text-primary)]"
              />
            </div>

            <div className="flex gap-3">
              <TactileButton
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setResetStep(0)}
              >
                Anuluj
              </TactileButton>
              <TactileButton
                variant="danger"
                size="md"
                fullWidth
                disabled={resetConfirmWord.trim() !== 'RESET'}
                onClick={() => {
                  if (resetConfirmWord.trim() !== 'RESET') return;
                  setResetStep(0);
                  resetAllLocalProgress();
                }}
              >
                Wyczyść wszystko
              </TactileButton>
            </div>
          </div>
        )}
      </BottomSheet>

      <CloudAccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </>
  );
}

/** Wyróżniona sekcja Tarczy Serii (450 monet) i postępu monet w Sklepie Lumi / Profilu. */
function StreakShieldSpotlightCard({
  coins,
  streakShields,
  shieldItem,
  onBuy,
  onOpenShop,
}: {
  coins: number;
  streakShields: number;
  shieldItem?: ShopItemDefinition;
  onBuy: (item: ShopItemDefinition) => void;
  onOpenShop?: () => void;
}) {
  const targetPrice = shieldItem?.price ?? STREAK_SHIELD_PRICE;
  const missingCoins = Math.max(0, targetPrice - coins);
  const canAfford = missingCoins === 0;
  const shieldLimitReached = streakShields >= MAX_STREAK_SHIELDS;
  const progressPercent = Math.min(100, Math.round((coins / targetPrice) * 100));

  return (
    <section
      aria-label={`Tarcza Serii (${targetPrice} monet)`}
      className={`rounded-3xl border-2 bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5 transition-colors ${
        !shieldLimitReached && canAfford
          ? 'border-[var(--accent-primary)] shadow-[0_5px_0_0_var(--accent-primary-edge)]'
          : 'border-[var(--border-subtle)] shadow-[0_5px_0_0_var(--border-3d-edge)]'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--info)]/50 bg-[var(--info)]/12 shadow-[0_3px_0_0_var(--info-edge)]"
          >
            <Shield className="h-6 w-6 text-[var(--info-text)]" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold font-display text-[var(--text-primary)]">
                Tarcza Serii ({targetPrice} monet)
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--info)]/40 bg-[var(--info)]/12 px-2 py-0.5 text-[11px] font-extrabold font-display tabular-nums text-[var(--info-text)]">
                Zapas: {streakShields}/{MAX_STREAK_SHIELDS}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Chroni Twoją dzienną serię przez 1 pominięty dzień. Maksymalnie 2 sztuki w zapasie.
            </p>
          </div>
        </div>

        <div className="inline-flex self-start items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-extrabold font-display tabular-nums text-[var(--accent-text)] shadow-[0_3px_0_0_var(--border-3d-edge)] shrink-0">
          <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {coins} / {targetPrice}
          </span>
        </div>
      </div>

      {/* Coin Progress Bar toward 450 coins */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold font-display">
          <span className="text-[var(--text-secondary)]">Postęp do Tarczy Serii</span>
          <span className="tabular-nums text-[var(--accent-text)]">{progressPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Postęp monet do Tarczy Serii"
          aria-valuemin={0}
          aria-valuemax={targetPrice}
          aria-valuenow={Math.min(coins, targetPrice)}
          className="h-3 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              canAfford ? 'bg-[var(--success)]' : 'bg-[var(--accent-primary)]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {shieldLimitReached
            ? 'Masz komplet Tarcz Serii (2/2). Twoja seria jest w pełni zabezpieczona.'
            : canAfford
            ? 'Masz wystarczająco monet! Kup Tarczę Serii albo sprawdź kosmetyki Lumi.'
            : `Brakuje ${missingCoins} monet do zakupu Tarczy Serii. Zdobywaj je w lekcjach i grach.`}
        </p>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenShop && (
            <TactileButton variant="secondary" size="sm" onClick={onOpenShop}>
              <ShoppingBag className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Sklep Lumi</span>
            </TactileButton>
          )}

          {shieldItem && (
            shieldLimitReached ? (
              <TactileButton variant="secondary" size="sm" disabled>
                <Check className="w-4 h-4 text-[var(--success-text)]" />
                <span>Limit tarcz (2/2)</span>
              </TactileButton>
            ) : canAfford ? (
              <TactileButton
                variant="primary"
                size="sm"
                onClick={() => onBuy(shieldItem)}
              >
                <Shield className="w-4 h-4" />
                <span className="tabular-nums">Kup Tarczę ({targetPrice})</span>
              </TactileButton>
            ) : (
              <button
                type="button"
                aria-disabled="true"
                onClick={() => onBuy(shieldItem)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-extrabold font-display tabular-nums text-[var(--text-secondary)] shadow-[0_3px_0_0_var(--border-3d-edge)] transition-all active:translate-y-[1px] active:shadow-[0_1px_0_0_var(--border-3d-edge)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Brakuje {missingCoins} monet</span>
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
}

const ACHIEVEMENT_ICONS: Record<AchievementIconKey, LucideIcon> = {
  Award,
  Flame,
  Zap,
  Shield,
  Trophy,
  Target,
  Gamepad2,
};

/** Sekcja Odznaki E8 na zakładce Profil z licznikiem postępu i kartami 3D. */
function AchievementsShowcaseSection({
  summary,
}: {
  summary: AchievementsSummary;
}) {
  return (
    <section
      aria-labelledby="profile-achievements-heading"
      className="study-panel p-4 sm:p-5 shadow-[0_4px_0_0_var(--border-3d-edge)] space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <h2
            id="profile-achievements-heading"
            className="text-base font-extrabold font-display text-[var(--text-primary)] flex items-center gap-2"
          >
            <Award
              className="w-5 h-5 text-[var(--accent-text)] shrink-0"
              aria-hidden="true"
            />
            <span>Odznaki E8</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Kamienie milowe za lekcje, serie, gry i arkusze E8.
          </p>
        </div>

        <span
          aria-label={`Odblokowane odznaki: ${summary.unlockedCount} z ${summary.totalCount}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-3 py-1 text-xs font-extrabold font-display tabular-nums text-[var(--accent-text)] shadow-[0_2px_0_0_var(--border-3d-edge)]"
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {summary.unlockedCount}/{summary.totalCount}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {summary.items.map((badge) => {
          const IconComponent = ACHIEVEMENT_ICONS[badge.icon];
          return (
            <article
              key={badge.id}
              className={`min-w-0 rounded-2xl border-2 p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                badge.unlocked
                  ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] shadow-[0_3px_0_0_var(--accent-primary-edge)]'
                  : 'bg-[var(--bg-canvas)]/60 border-dashed border-[var(--border-subtle)] shadow-[0_3px_0_0_var(--border-3d-edge)]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                    badge.unlocked
                      ? 'border-[var(--accent-primary)]/65 bg-[var(--accent-primary)]/15 text-[var(--accent-text)] shadow-[0_2px_0_0_var(--accent-primary-edge)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <IconComponent className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3 className="text-xs sm:text-sm font-extrabold font-display text-[var(--text-primary)] leading-snug">
                      {badge.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold font-display shrink-0 ${
                        badge.unlocked
                          ? 'border-[var(--success)]/40 bg-[var(--success)]/15 text-[var(--success-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {badge.unlocked ? (
                        <>
                          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Zdobyta</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          <span>W toku</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)] [overflow-wrap:anywhere]">
                    {badge.description}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold font-display tabular-nums">
                  <span className="text-[var(--text-secondary)]">Postęp</span>
                  <span
                    className={
                      badge.unlocked
                        ? 'text-[var(--success-text)]'
                        : 'text-[var(--accent-text)]'
                    }
                  >
                    {badge.progressLabel}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${badge.title}: postęp ${badge.progressLabel}`}
                  aria-valuemin={0}
                  aria-valuemax={badge.target}
                  aria-valuenow={badge.current}
                  className="h-2 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${
                      badge.unlocked
                        ? 'bg-[var(--success)]'
                        : 'bg-[var(--accent-primary)]'
                    }`}
                    style={{ width: `${badge.progressPercent}%` }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
