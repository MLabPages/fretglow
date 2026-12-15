export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6; // 1 = High E (thin), 6 = Low E (thick)
export type FingerNumber = 0 | 1 | 2 | 3 | 4; // 0 = Open, 1 = Index, 2 = Middle, 3 = Ring, 4 = Pinky

export interface StringNote {
  string: GuitarString;
  fret: number;
  finger: FingerNumber;
  technique?: 'normal' | 'hammer' | 'pull' | 'slide' | 'mute';
}

export interface BeatEvent {
  id: string;
  beat: number; // 0-indexed beat in the song/loop
  duration: number; // in beats
  notes: StringNote[];
  chordName?: string;
  strum?: 'down' | 'up' | 'pick' | 'arp';
  tip?: string;
}

export type LessonCategory = 'riff' | 'chord' | 'rhythm' | 'arpeggio' | 'solo';
export type BackingStyle = 'rock' | 'acoustic' | 'lofi' | 'blues' | 'funk';

export interface Lesson {
  id: string;
  stage: number;
  stageTitle: string;
  title: string;
  subtitle: string;
  description: string;
  bpm: number;
  totalBeats: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  category: LessonCategory;
  focusFrets: [number, number]; // Visible fret window [minFret, maxFret]
  xpReward: number;
  unlockTip: string;
  backingStyle: BackingStyle;
  prerequisiteIds?: string[];
  events: BeatEvent[];
}

export interface LessonStats {
  stars: number; // 0-3
  bestAccuracy: number; // 0-100
  bestCombo: number;
  maxSpeedPct: number;
  playCount: number;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  xpReward: number;
  completed: boolean;
}

export interface UserProgress {
  xp: number;
  streakDays: number;
  lastPracticeDate: string;
  totalNotesHit: number;
  totalPracticeSeconds: number;
  completedLessons: Record<string, LessonStats>;
  unlockedBadges: string[];
  dailyMissions: DailyMission[];
  dailyDate: string;
}

export interface JamTrack {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  keyName: string;
  scaleName: string;
  rootPc: number; // 0=C, 1=C#, ..., 11=B
  scaleIntervals: number[];
  chords: { name: string; rootMidi: number; durationBeats: number; chordTones: number[] }[];
  style: BackingStyle;
  description: string;
}

// Standard Tuning EADGBE: index 0 = String 1 (High E4=64), index 5 = String 6 (Low E2=40)
export const STANDARD_TUNING_MIDI: Record<GuitarString, number> = {
  1: 64, // E4
  2: 59, // B3
  3: 55, // G3
  4: 50, // D3
  5: 45, // A2
  6: 40, // E2
};

export const STRING_NAMES: Record<GuitarString, string> = {
  1: '1弦 (E)',
  2: '2弦 (B)',
  3: '3弦 (G)',
  4: '4弦 (D)',
  5: '5弦 (A)',
  6: '6弦 (E)',
};

export const STRING_SHORT_NAMES: Record<GuitarString, string> = {
  1: 'e',
  2: 'B',
  3: 'G',
  4: 'D',
  5: 'A',
  6: 'E',
};

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const FINGER_INFO: Record<
  FingerNumber,
  { label: string; short: string; color: string; glow: string; bg: string }
> = {
  0: {
    label: '開放弦',
    short: '開',
    color: '#f8fafc',
    glow: 'rgba(248, 250, 252, 0.55)',
    bg: '#334155',
  },
  1: {
    label: '人差し指',
    short: '1',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.6)',
    bg: '#0284c7',
  },
  2: {
    label: '中指',
    short: '2',
    color: '#34d399',
    glow: 'rgba(52, 211, 153, 0.6)',
    bg: '#059669',
  },
  3: {
    label: '薬指',
    short: '3',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.6)',
    bg: '#d97706',
  },
  4: {
    label: '小指',
    short: '4',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.6)',
    bg: '#9333ea',
  },
};

export function getMidiNote(string: GuitarString, fret: number): number {
  return STANDARD_TUNING_MIDI[string] + fret;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pc]}${octave}`;
}

export function midiToPitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function getLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentXpInLevel: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const levels = [
    { xp: 0, title: 'ストリング見習い' },
    { xp: 120, title: 'はじめてのギタリスト' },
    { xp: 280, title: 'リフの開拓者' },
    { xp: 500, title: 'コードの旅人' },
    { xp: 780, title: 'リズムマスター見習い' },
    { xp: 1120, title: 'グルーヴ職人' },
    { xp: 1550, title: 'アルペジオの魔法使い' },
    { xp: 2100, title: 'ペンタトニック探検家' },
    { xp: 2750, title: 'ステージパフォーマー' },
    { xp: 3500, title: 'フレットボードの支配者' },
    { xp: 4500, title: 'ギターヒーロー' },
  ];

  let idx = 0;
  for (let i = 0; i < levels.length; i++) {
    if (xp >= levels[i].xp) idx = i;
  }
  const current = levels[idx];
  const next = levels[idx + 1];
  if (!next) {
    return {
      level: idx + 1,
      title: current.title,
      currentXpInLevel: xp - current.xp,
      nextLevelXp: 1000,
      progressPct: 100,
    };
  }
  const span = next.xp - current.xp;
  const gained = xp - current.xp;
  return {
    level: idx + 1,
    title: current.title,
    currentXpInLevel: gained,
    nextLevelXp: span,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
  };
}
