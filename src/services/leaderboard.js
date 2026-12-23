// Optional Firebase REST + LocalStorage leaderboard adapter.
// When VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_API_KEY are configured,
// runs are also synced to Cloud Firestore via the official REST endpoint
// (no bundled Firebase SDK bloat or auth wall blocking offline play).

const LOCAL_LB_KEY = 'tiny-ascent-leaderboard-v1';
const MAX_ENTRIES = 12;

const SEED_ENTRIES = [
  { name: 'BrickFox', timeSec: 168.4, falls: 0, points: 2420, difficulty: 'classic', source: 'local' },
  { name: 'ChalkKid', timeSec: 214.2, falls: 1, points: 2180, difficulty: 'classic', source: 'local' },
  { name: 'TinyTact', timeSec: 268.7, falls: 2, points: 1940, difficulty: 'breeze', source: 'local' },
];

export function isFirebaseConfigured() {
  const env = import.meta.env ?? {};
  return Boolean(env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_API_KEY);
}

export function getLeaderboard() {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return [...SEED_ENTRIES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [...SEED_ENTRIES];
    return parsed.slice(0, MAX_ENTRIES);
  } catch {
    return [...SEED_ENTRIES];
  }
}

export async function recordLeaderboardEntry({ name, timeSec, falls, points, difficulty }) {
  const cleanName = String(name || 'Climber').trim().slice(0, 18) || 'Climber';
  const entry = {
    name: cleanName,
    timeSec: Math.round(Number(timeSec) * 10) / 10,
    falls: Math.max(0, Math.floor(Number(falls) || 0)),
    points: Math.max(0, Math.floor(Number(points) || 0)),
    difficulty: String(difficulty || 'classic'),
    createdAt: Date.now(),
    source: 'local',
  };

  const list = getLeaderboard();
  list.push(entry);
  list.sort((a, b) => a.timeSec - b.timeSec || a.falls - b.falls);
  const trimmed = list.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }

  if (isFirebaseConfigured()) {
    try {
      const { VITE_FIREBASE_PROJECT_ID: pid, VITE_FIREBASE_API_KEY: key } = import.meta.env;
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents/ascents?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            name: { stringValue: entry.name },
            timeSec: { doubleValue: entry.timeSec },
            falls: { integerValue: String(entry.falls) },
            points: { integerValue: String(entry.points) },
            difficulty: { stringValue: entry.difficulty },
            createdAt: { integerValue: String(entry.createdAt) },
          },
        }),
      });
      if (res.ok) entry.source = 'firebase';
    } catch {
      // Offline / permission fallback keeps local leaderboard working
    }
  }

  return trimmed;
}

export async function fetchRemoteLeaderboard() {
  if (!isFirebaseConfigured()) return getLeaderboard();
  try {
    const { VITE_FIREBASE_PROJECT_ID: pid, VITE_FIREBASE_API_KEY: key } = import.meta.env;
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents/ascents?pageSize=20&key=${encodeURIComponent(key)}`;
    const res = await fetch(url);
    if (!res.ok) return getLeaderboard();
    const json = await res.json();
    const docs = Array.isArray(json.documents) ? json.documents : [];
    const remote = docs
      .map((d) => {
        const f = d.fields || {};
        return {
          name: f.name?.stringValue || 'Climber',
          timeSec: Number(f.timeSec?.doubleValue ?? f.timeSec?.integerValue ?? 999),
          falls: Number(f.falls?.integerValue ?? 0),
          points: Number(f.points?.integerValue ?? 0),
          difficulty: f.difficulty?.stringValue || 'classic',
          source: 'firebase',
        };
      })
      .filter((e) => Number.isFinite(e.timeSec) && e.timeSec > 0);
    if (!remote.length) return getLeaderboard();
    remote.sort((a, b) => a.timeSec - b.timeSec || a.falls - b.falls);
    return remote.slice(0, MAX_ENTRIES);
  } catch {
    return getLeaderboard();
  }
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
