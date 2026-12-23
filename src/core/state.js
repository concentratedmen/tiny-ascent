import { UPGRADES, getUpgradeCost } from './constants.js';

const STORAGE_KEY = 'tiny-ascent-save-v1';

export const DEFAULT_SETTINGS = {
  masterVolume: 0.72,
  sfxVolume: 0.85,
  muted: false,
  controlMode: 'dual', // 'dual' (Q/E + WASD hard mode) or 'standard' (auto-alternating)
  fallPenalty: 'purist', // 'purist' (always fall to ground) or 'checkpoint' (rest ledges)
  difficulty: 'classic', // 'breeze' | 'classic' | 'brutal'
  weatherIntensity: 1.0, // 0.5..1.5
  cameraMode: 'heroic', // 'heroic' | 'tight' | 'low'
  graphicsQuality: 'high', // 'high' | 'balanced' | 'low'
  reducedMotion: false,
  haptics: true,
  touchControls: 'auto', // 'auto' | 'on' | 'off'
  suitColor: 'vermilion',
  playerName: 'Climber',
};

export const DEFAULT_SAVE = {
  points: 0,
  totalPointsEarned: 0,
  bestHeight: 0, // displayed meters 0..1000
  bestTimeSec: null,
  falls: 0,
  victories: 0,
  hazardsDodged: 0,
  upgrades: {
    grip: 1,
    speed: 1,
    stamina: 1,
    chalk: 1,
    recovery: 1,
  },
  settings: { ...DEFAULT_SETTINGS },
};

function cloneDefaults() {
  return {
    ...DEFAULT_SAVE,
    upgrades: { ...DEFAULT_SAVE.upgrades },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveState() {
  const base = cloneDefaults();
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    base.settings.reducedMotion = true;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      ...base,
      points: Number.isFinite(parsed.points) ? Math.max(0, Math.floor(parsed.points)) : 0,
      totalPointsEarned: Number.isFinite(parsed.totalPointsEarned)
        ? Math.max(0, Math.floor(parsed.totalPointsEarned))
        : 0,
      bestHeight: Number.isFinite(parsed.bestHeight) ? Math.max(0, Math.min(1000, parsed.bestHeight)) : 0,
      bestTimeSec: Number.isFinite(parsed.bestTimeSec) && parsed.bestTimeSec > 0 ? parsed.bestTimeSec : null,
      falls: Number.isFinite(parsed.falls) ? Math.max(0, Math.floor(parsed.falls)) : 0,
      victories: Number.isFinite(parsed.victories) ? Math.max(0, Math.floor(parsed.victories)) : 0,
      hazardsDodged: Number.isFinite(parsed.hazardsDodged) ? Math.max(0, Math.floor(parsed.hazardsDodged)) : 0,
      upgrades: {
        grip: clampInt(parsed.upgrades?.grip, 1, 8),
        speed: clampInt(parsed.upgrades?.speed, 1, 8),
        stamina: clampInt(parsed.upgrades?.stamina, 1, 8),
        chalk: clampInt(parsed.upgrades?.chalk, 1, 6),
        recovery: clampInt(parsed.upgrades?.recovery, 1, 6),
      },
      settings: {
        ...base.settings,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
  } catch {
    return base;
  }
}

export function persistSaveState(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}

export function resetSaveState() {
  const fresh = cloneDefaults();
  persistSaveState(fresh);
  return fresh;
}

export function purchaseUpgrade(save, upgradeId) {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'Unknown upgrade' };
  const current = save.upgrades[upgradeId] ?? 1;
  const cost = getUpgradeCost(upgradeId, current);
  if (cost === null) return { ok: false, reason: 'Max level reached' };
  if (save.points < cost) return { ok: false, reason: 'Not enough Climb Points' };
  save.points -= cost;
  save.upgrades[upgradeId] = current + 1;
  persistSaveState(save);
  return { ok: true, level: current + 1, cost };
}

function clampInt(val, min, max) {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}
