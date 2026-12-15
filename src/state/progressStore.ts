import { DailyMission, UserProgress } from '../types';

const STORAGE_KEY = 'fretglow_progress_v1';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createDailyMissions(): DailyMission[] {
  return [
    {
      id: 'hit-notes',
      title: 'ノートを30回ヒットする',
      target: 30,
      progress: 0,
      xpReward: 60,
      completed: false,
    },
    {
      id: 'combo-10',
      title: '10コンボを達成する',
      target: 10,
      progress: 0,
      xpReward: 75,
      completed: false,
    },
    {
      id: 'clear-lesson',
      title: 'レッスンを1回クリアする',
      target: 1,
      progress: 0,
      xpReward: 90,
      completed: false,
    },
  ];
}

export type BadgeIconKey = 'guitar' | 'flame' | 'crown' | 'layers' | 'zap' | 'radio';

export const BADGE_CATALOG: { id: string; icon: BadgeIconKey; title: string; desc: string }[] = [
  { id: 'first-note', icon: 'guitar', title: 'はじめの一音', desc: '最初のノートをヒットした' },
  { id: 'combo-15', icon: 'flame', title: 'グルーヴ点火', desc: '15コンボ以上を達成した' },
  { id: 'perfect-star', icon: 'crown', title: 'パーフェクト演奏', desc: 'レッスンで★3（正確度90%以上）を獲得' },
  { id: 'chord-master', icon: 'layers', title: 'コードの魔法使い', desc: 'コードレッスンをクリアした' },
  { id: 'speed-demon', icon: 'zap', title: '原曲スピード突破', desc: 'スピード100%以上でレッスンをクリア' },
  { id: 'jam-explorer', icon: 'radio', title: 'アドリブデビュー', desc: 'ジャムスタジオで即興演奏を楽しんだ' },
];

export function loadProgress(): UserProgress {
  const today = todayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProgress;
      // Refresh daily missions if new day
      if (parsed.dailyDate !== today) {
        parsed.dailyDate = today;
        parsed.dailyMissions = createDailyMissions();
      }
      return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    xp: 0,
    streakDays: 1,
    lastPracticeDate: today,
    totalNotesHit: 0,
    totalPracticeSeconds: 0,
    completedLessons: {},
    unlockedBadges: [],
    dailyMissions: createDailyMissions(),
    dailyDate: today,
  };
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota error
  }
}

export function applySessionResult(
  prev: UserProgress,
  result: {
    lessonId: string;
    category: string;
    accuracy: number;
    maxCombo: number;
    notesHit: number;
    speedPct: number;
    durationSec: number;
    baseXp: number;
  }
): { next: UserProgress; earnedXp: number; newBadges: string[]; stars: number } {
  const today = todayKey();
  const stars = result.accuracy >= 90 ? 3 : result.accuracy >= 75 ? 2 : result.accuracy >= 50 ? 1 : 0;

  let streakDays = prev.streakDays;
  if (prev.lastPracticeDate !== today) {
    const prevDate = new Date(prev.lastPracticeDate);
    const curDate = new Date(today);
    const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    streakDays = diffDays === 1 ? prev.streakDays + 1 : 1;
  }

  let earnedXp = Math.round(result.baseXp * (0.4 + (result.accuracy / 100) * 0.8));
  if (stars === 3) earnedXp += 30;

  const prevLesson = prev.completedLessons[result.lessonId];
  const updatedLesson = {
    stars: Math.max(prevLesson?.stars ?? 0, stars),
    bestAccuracy: Math.max(prevLesson?.bestAccuracy ?? 0, result.accuracy),
    bestCombo: Math.max(prevLesson?.bestCombo ?? 0, result.maxCombo),
    maxSpeedPct: Math.max(prevLesson?.maxSpeedPct ?? 0, result.speedPct),
    playCount: (prevLesson?.playCount ?? 0) + 1,
  };

  // Update daily missions
  const dailyMissions = prev.dailyMissions.map((m) => {
    if (m.completed) return m;
    let nextProg = m.progress;
    if (m.id === 'hit-notes') nextProg = Math.min(m.target, m.progress + result.notesHit);
    if (m.id === 'combo-10') nextProg = Math.min(m.target, Math.max(m.progress, result.maxCombo));
    if (m.id === 'clear-lesson' && stars >= 1) nextProg = Math.min(m.target, m.progress + 1);
    const nowComplete = nextProg >= m.target;
    if (nowComplete && !m.completed) {
      earnedXp += m.xpReward;
    }
    return { ...m, progress: nextProg, completed: nowComplete };
  });

  // Check new badges
  const badgeSet = new Set(prev.unlockedBadges);
  const newBadges: string[] = [];
  const grant = (id: string) => {
    if (!badgeSet.has(id)) {
      badgeSet.add(id);
      newBadges.push(id);
    }
  };
  if (result.notesHit > 0) grant('first-note');
  if (result.maxCombo >= 15) grant('combo-15');
  if (stars === 3) grant('perfect-star');
  if (result.category === 'chord' && stars >= 1) grant('chord-master');
  if (result.speedPct >= 100 && stars >= 1) grant('speed-demon');

  const next: UserProgress = {
    ...prev,
    xp: prev.xp + earnedXp,
    streakDays,
    lastPracticeDate: today,
    totalNotesHit: prev.totalNotesHit + result.notesHit,
    totalPracticeSeconds: prev.totalPracticeSeconds + Math.round(result.durationSec),
    completedLessons: {
      ...prev.completedLessons,
      [result.lessonId]: updatedLesson,
    },
    unlockedBadges: Array.from(badgeSet),
    dailyMissions,
    dailyDate: today,
  };

  saveProgress(next);
  return { next, earnedXp, newBadges, stars };
}
