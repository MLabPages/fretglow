import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Guitar,
  Music,
  Play,
  Sliders,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { BadgeEmblem } from './components/BadgeEmblem';
import { SparkCanvas } from './components/SparkCanvas';
import { InstallAppButton } from './components/InstallAppButton';
import { SyncAccountModal } from './components/SyncAccountModal';
import {
  CloudAuthSession,
  loadAuthSession,
  syncProgressToCloud,
} from './state/cloudSync';
import { LESSONS } from './data/lessons';
import { Lesson, UserProgress, getLevelFromXp } from './types';
import {
  BADGE_CATALOG,
  applySessionResult,
  loadProgress,
  saveProgress,
} from './state/progressStore';
import { PracticeArena } from './components/PracticeArena';
import { JamStudio } from './components/JamStudio';
import { TunerPanel } from './components/TunerPanel';

type NavTab = 'roadmap' | 'jam' | 'tuner';

const CATEGORY_META: Record<Lesson['category'], { label: string; color: string }> = {
  riff: { label: 'リフ', color: '#38bdf8' },
  chord: { label: 'コード', color: '#34d399' },
  rhythm: { label: 'リズム', color: '#fbbf24' },
  arpeggio: { label: 'アルペジオ', color: '#c084fc' },
  solo: { label: 'ソロ', color: '#fb7185' },
};

export function App() {
  const [tab, setTab] = useState<NavTab>('roadmap');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [authSession, setAuthSession] = useState<CloudAuthSession | null>(() => loadAuthSession());
  const [syncing, setSyncing] = useState(false);

  // Sync on initial load if already logged in
  useEffect(() => {
    if (!authSession) return;
    let cancelled = false;
    setSyncing(true);
    syncProgressToCloud(authSession, progress).then((res) => {
      if (!cancelled && res?.progress) {
        saveProgress(res.progress);
        setProgress(res.progress);
      }
      if (!cancelled) setSyncing(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token]);

  const triggerCloudSync = (nextProgress: UserProgress) => {
    if (!authSession) return;
    setSyncing(true);
    syncProgressToCloud(authSession, nextProgress).then((res) => {
      if (res?.progress) {
        saveProgress(res.progress);
        setProgress(res.progress);
      }
      setSyncing(false);
    });
  };

  const levelInfo = useMemo(() => getLevelFromXp(progress.xp), [progress.xp]);

  const stages = useMemo(() => {
    const map = new Map<number, { stage: number; title: string; lessons: Lesson[] }>();
    for (const l of LESSONS) {
      if (!map.has(l.stage)) {
        map.set(l.stage, { stage: l.stage, title: l.stageTitle, lessons: [] });
      }
      map.get(l.stage)!.lessons.push(l);
    }
    return Array.from(map.values()).sort((a, b) => a.stage - b.stage);
  }, []);

  // Recommend the first lesson with < 2 stars
  const recommendedLesson = useMemo(() => {
    return (
      LESSONS.find((l) => (progress.completedLessons[l.id]?.stars ?? 0) < 2) ?? LESSONS[0]
    );
  }, [progress.completedLessons]);

  const totalStarsEarned = useMemo(
    () =>
      Object.values(progress.completedLessons).reduce((sum, item) => sum + (item.stars ?? 0), 0),
    [progress.completedLessons]
  );
  const maxPossibleStars = LESSONS.length * 3;

  const handleSessionComplete = (result: {
    lessonId: string;
    category: string;
    accuracy: number;
    maxCombo: number;
    notesHit: number;
    speedPct: number;
    durationSec: number;
    baseXp: number;
  }) => {
    const applied = applySessionResult(progress, result);
    setProgress(applied.next);
    triggerCloudSync(applied.next);
    return {
      earnedXp: applied.earnedXp,
      newBadges: applied.newBadges,
      stars: applied.stars,
    };
  };

  const handleJamPlayed = () => {
    if (!progress.unlockedBadges.includes('jam-explorer')) {
      const next: UserProgress = {
        ...progress,
        xp: progress.xp + 50,
        unlockedBadges: [...progress.unlockedBadges, 'jam-explorer'],
      };
      saveProgress(next);
      setProgress(next);
      triggerCloudSync(next);
    }
  };

  const openNextLesson = () => {
    if (!activeLesson) return;
    const idx = LESSONS.findIndex((l) => l.id === activeLesson.id);
    if (idx >= 0 && idx < LESSONS.length - 1) {
      setActiveLesson(LESSONS[idx + 1]);
    } else {
      setActiveLesson(null);
    }
  };

  return (
    <div className="app-shell">
      <SparkCanvas />
      {/* Top Navigation Bar */}
      <header className="top-nav">
        <div className="nav-brand" onClick={() => { setActiveLesson(null); setTab('roadmap'); }}>
          <div className="brand-logo-orb">
            <Guitar size={22} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1>FRETGLOW</h1>
              <span className="amp-power-led" title="AMP POWER ON" />
            </div>
            <span>ROCK GUITAR STUDIO · VOL 11</span>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            className={`nav-tab-btn ${!activeLesson && tab === 'roadmap' ? 'is-active' : ''}`}
            onClick={() => { setActiveLesson(null); setTab('roadmap'); }}
          >
            <Compass size={17} />
            <span>成長マップ</span>
          </button>
          <button
            className={`nav-tab-btn ${!activeLesson && tab === 'jam' ? 'is-active' : ''}`}
            onClick={() => { setActiveLesson(null); setTab('jam'); }}
          >
            <Music size={17} />
            <span>ジャムスタジオ</span>
          </button>
          <button
            className={`nav-tab-btn ${!activeLesson && tab === 'tuner' ? 'is-active' : ''}`}
            onClick={() => { setActiveLesson(null); setTab('tuner'); }}
          >
            <Sliders size={17} />
            <span>チューナー</span>
          </button>
        </nav>

        {/* Player Level & Streak Pill */}
        <div className="player-status-bar">
          <SyncAccountModal
            session={authSession}
            progress={progress}
            syncing={syncing}
            onAuthSuccess={(newSession, mergedProgress) => {
              setAuthSession(newSession);
              saveProgress(mergedProgress);
              setProgress(mergedProgress);
            }}
            onLogout={() => setAuthSession(null)}
            onManualSync={() => triggerCloudSync(progress)}
          />
          <InstallAppButton />
          <div className="streak-pill" title="連続練習日数">
            <Flame size={16} />
            <span>{progress.streakDays}日連続</span>
          </div>
          <div className="level-pill">
            <div className="level-top-row">
              <strong>Lv.{levelInfo.level}</strong>
              <span className="rank-title">{levelInfo.title}</span>
              <span className="xp-text">{progress.xp} XP</span>
            </div>
            <div className="xp-bar-track">
              <div className="xp-bar-fill" style={{ width: `${levelInfo.progressPct}%` }} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-container">
        {activeLesson ? (
          <PracticeArena
            lesson={activeLesson}
            onBack={() => setActiveLesson(null)}
            onSessionComplete={handleSessionComplete}
            onNextLesson={
              LESSONS.findIndex((l) => l.id === activeLesson.id) < LESSONS.length - 1
                ? openNextLesson
                : undefined
            }
          />
        ) : tab === 'jam' ? (
          <JamStudio onJamPlayed={handleJamPlayed} />
        ) : tab === 'tuner' ? (
          <TunerPanel />
        ) : (
          <div className="roadmap-view">
            {/* Hero Spotlight Card */}
            <section className="hero-banner">
              <div className="hero-left">
                <span className="hero-eyebrow">
                  <Zap size={13} strokeWidth={2.4} /> LIVE STAGE MODE · タブ譜いらずの直感ロック練習
                </span>
                <h2>アンプにつなげ！今日のイチオシ</h2>
                <p className="hero-lesson-name">{recommendedLesson.title}</p>
                <p className="hero-lesson-desc">{recommendedLesson.description}</p>
                <div className="hero-actions">
                  <button
                    className="btn-primary-glow"
                    onClick={() => setActiveLesson(recommendedLesson)}
                  >
                    <Play size={18} />
                    <span>今すぐかき鳴らす！</span>
                  </button>
                  <button className="btn-secondary" onClick={() => setTab('jam')}>
                    <Music size={17} />
                    <span>セッション＆アドリブ</span>
                  </button>
                </div>
              </div>

              {/* Daily Missions & Stats Panel */}
              <div className="hero-right-panel">
                <div className="missions-header">
                  <h3>
                    <Trophy size={16} /> 今日のミッション
                  </h3>
                  <span className="stars-counter">
                    <Star size={14} fill="#fbbf24" color="#fbbf24" /> {totalStarsEarned} / {maxPossibleStars}
                  </span>
                </div>
                <div className="missions-list">
                  {progress.dailyMissions.map((m) => (
                    <div key={m.id} className={`mission-row ${m.completed ? 'is-done' : ''}`}>
                      <div className="mission-info">
                        <span className="mission-title">
                          {m.completed && <CheckCircle2 size={14} className="done-check" />}
                          {m.title}
                        </span>
                        <span className="mission-xp">+{m.xpReward} XP</span>
                      </div>
                      <div className="mission-bar-track">
                        <div
                          className="mission-bar-fill"
                          style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Skill Tree Stages */}
            <section className="stages-container">
              {stages.map((st) => (
                <div key={st.stage} className="stage-section">
                  <div className="stage-header">
                    <span className="stage-badge">STAGE {st.stage}</span>
                    <h3>{st.title.replace(/^STAGE \d+ · /, '')}</h3>
                  </div>

                  <div className="lesson-cards-grid">
                    {st.lessons.map((lesson) => {
                      const stats = progress.completedLessons[lesson.id];
                      const stars = stats?.stars ?? 0;
                      const cat = CATEGORY_META[lesson.category];
                      const isRecommended = recommendedLesson.id === lesson.id;

                      return (
                        <div
                          key={lesson.id}
                          className={`lesson-card ${isRecommended ? 'is-recommended' : ''} ${
                            stars === 3 ? 'is-mastered' : ''
                          }`}
                          onClick={() => setActiveLesson(lesson)}
                        >
                          <div className="lesson-card-top">
                            <span
                              className="cat-pill"
                              style={{
                                color: cat.color,
                                borderColor: `${cat.color}44`,
                                backgroundColor: `${cat.color}18`,
                              }}
                            >
                              {cat.label}
                            </span>
                            <div className="card-stars">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  size={15}
                                  className={n <= stars ? 'star-svg-lit' : 'star-svg-dim'}
                                  fill={n <= stars ? 'currentColor' : 'none'}
                                />
                              ))}
                            </div>
                          </div>

                          <h4>{lesson.title}</h4>
                          <p className="lesson-subtitle">{lesson.subtitle}</p>

                          <div className="lesson-meta-row">
                            <span className="meta-chip">
                              <Activity size={13} /> {lesson.bpm} BPM
                            </span>
                            <span className="meta-chip">
                              <Zap size={13} /> +{lesson.xpReward} XP
                            </span>
                            {stats && (
                              <span className="meta-chip meta-gold">
                                <Trophy size={13} /> {stats.bestAccuracy}%
                              </span>
                            )}
                          </div>

                          <div className="lesson-card-footer">
                            <span className="tip-preview">
                              <Crosshair size={12} /> {lesson.unlockTip.slice(0, 30)}…
                            </span>
                            <span className="play-cta">PLAY →</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            {/* Badges Showcase */}
            <section className="badges-section">
              <div className="stage-header">
                <Award size={20} color="#fbbf24" />
                <h3>獲得バッジコレクション ({progress.unlockedBadges.length}/{BADGE_CATALOG.length})</h3>
              </div>
              <div className="badges-grid">
                {BADGE_CATALOG.map((b) => {
                  const unlocked = progress.unlockedBadges.includes(b.id);
                  return (
                    <div key={b.id} className={`badge-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
                      <span className="badge-medallion">
                        <BadgeEmblem icon={b.icon} size={20} />
                      </span>
                      <div>
                        <strong>{b.title}</strong>
                        <p>{b.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
