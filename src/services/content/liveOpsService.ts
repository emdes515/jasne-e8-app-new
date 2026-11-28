import { doc, getDoc } from 'firebase/firestore';
import { getDb } from '../../lib/firebase';

export interface LiveOpsConfig {
  bannerEnabled: boolean;
  bannerTitlePl?: string;
  bannerBodyPl?: string;
  examDateIso?: string;
  examLabelPl?: string;
  doubleXpWeekend?: boolean;
}

const SESSION_CACHE_KEY = 'jasne-e8:live-ops-v1';

export async function fetchLiveOpsConfig(): Promise<LiveOpsConfig | null> {
  if (typeof window === 'undefined') return null;

  try {
    const cached = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached) as LiveOpsConfig;
    }
  } catch {
    // sessionStorage is optional
  }

  const db = getDb();
  if (!db) return null;

  try {
    const snap = await getDoc(doc(db, 'config', 'live_ops'));
    if (!snap.exists()) return null;
    const data = snap.data() as LiveOpsConfig;
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
    return data;
  } catch {
    return null;
  }
}

export function computeDaysUntilExam(examDateIso?: string): number | null {
  if (!examDateIso) return null;
  const target = new Date(examDateIso);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days >= 0 ? days : null;
}
