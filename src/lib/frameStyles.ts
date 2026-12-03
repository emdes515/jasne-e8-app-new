import type { LumiLoadout } from '../types/domain';

export type ProfileFrameId = LumiLoadout['profileFrame'];

/**
 * Ramka „3D" wokół karty gracza/przymierzalni — wyłącznie na tokenach CSS,
 * aby Solar Light i Nocturne Dark otrzymywały właściwe kolory bez wyjątków.
 */
export function getFrameBorderClass(frame: ProfileFrameId): string {
  switch (frame) {
    case 'emerald_impulse_frame':
      return 'border-[var(--success)] shadow-[0_6px_0_0_var(--success-edge)]';
    case 'gold_ring_frame':
      return 'border-[var(--accent-primary)] shadow-[0_6px_0_0_var(--accent-primary-edge)]';
    case 'cyber_plasma_frame':
      return 'border-[var(--info)] shadow-[0_6px_0_0_var(--info-edge)]';
    default:
      return 'border-[var(--border-subtle)] shadow-[0_6px_0_0_var(--border-3d-edge)]';
  }
}
