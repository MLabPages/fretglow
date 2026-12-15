import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Crosshair,
  Disc3,
  Flame,
  Gauge,
  Mic,
  MicOff,
  Pause,
  PauseCircle,
  Play,
  Repeat,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BadgeEmblem } from './BadgeEmblem';
import { emitSparks } from './SparkCanvas';
import {
  BeatEvent,
  FINGER_INFO,
  GuitarString,
  Lesson,
  getMidiNote,
  midiToPitchClass,
} from '../types';
import { GuitarTone, guitarAudio } from '../audio/guitarSynth';
import { PitchReading, pitchDetector } from '../audio/pitchDetector';
import { FretboardHighway } from './FretboardHighway';
import { BADGE_CATALOG } from '../state/progressStore';

interface PracticeArenaProps {
  lesson: Lesson;
  onBack: () => void;
  onSessionComplete: (result: {
    lessonId: string;
    category: string;
    accuracy: number;
    maxCombo: number;
    notesHit: number;
    speedPct: number;
    durationSec: number;
    baseXp: number;
  }) => { earnedXp: number; newBadges: string[]; stars: number };
  onNextLesson?: () => void;
}

export const PracticeArena: React.FC<PracticeArenaProps> = ({
  lesson,
  onBack,
  onSessionComplete,
  onNextLesson,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [speedPct, setSpeedPct] = useState(85);
  const [waitMode, setWaitMode] = useState(false);
  const [autoSpeedUp, setAutoSpeedUp] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [guideAudio, setGuideAudio] = useState(true);
  const [backingDrums, setBackingDrums] = useState(true);
  const [invertStrings, setInvertStrings] = useState(false);
  const [tone, setTone] = useState<GuitarTone>('acoustic');

  // Mic state
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [pitchReading, setPitchReading] = useState<PitchReading | null>(null);

  // Scoring state
  const [hitIds, setHitIds] = useState<Set<string>>(() => new Set());
  const [missedIds, setMissedIds] = useState<Set<string>>(() => new Set());
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [waitingForHit, setWaitingForHit] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<{
    text: string;
    type: 'perfect' | 'good' | 'miss';
    id: number;
  } | null>(null);
  const [speedUpBanner, setSpeedUpBanner] = useState<string | null>(null);

  // Summary modal
  const [summary, setSummary] = useState<{
    accuracy: number;
    maxCombo: number;
    earnedXp: number;
    stars: number;
    newBadges: string[];
  } | null>(null);

  // Refs for 60fps animation loop
  const beatRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const lastMetronomeBeatRef = useRef(-1);
  const autoPlayedIdsRef = useRef<Set<string>>(new Set());
  const hitIdsRef = useRef<Set<string>>(new Set());
  const missedIdsRef = useRef<Set<string>>(new Set());
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const sessionStartRef = useRef<number>(Date.now());
  const feedbackSeqRef = useRef(0);
  const micCooldownRef = useRef<number>(0);

  // Reset when lesson changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentBeat(0);
    beatRef.current = 0;
    lastMetronomeBeatRef.current = -1;
    autoPlayedIdsRef.current = new Set();
    hitIdsRef.current = new Set();
    missedIdsRef.current = new Set();
    setHitIds(new Set());
    setMissedIds(new Set());
    setCombo(0);
    setMaxCombo(0);
    comboRef.current = 0;
    maxComboRef.current = 0;
    setWaitingForHit(false);
    setSummary(null);
    setSpeedUpBanner(null);
    sessionStartRef.current = Date.now();
  }, [lesson.id]);

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      pitchDetector.stop();
    };
  }, []);

  const triggerFeedback = useCallback((text: string, type: 'perfect' | 'good' | 'miss') => {
    feedbackSeqRef.current += 1;
    setLastFeedback({ text, type, id: feedbackSeqRef.current });
  }, []);

  // Active & next event derived from currentBeat
  const { activeEvent, nextEvent, currentTip } = useMemo(() => {
    let active: BeatEvent | null = null;
    let next: BeatEvent | null = null;

    for (let i = 0; i < lesson.events.length; i++) {
      const ev = lesson.events[i];
      const diff = ev.beat - currentBeat;
      if (diff >= -0.45 && diff <= 0.45 && !hitIds.has(ev.id)) {
        active = ev;
        next = lesson.events[i + 1] ?? lesson.events[0] ?? null;
        break;
      }
      if (diff > 0.45) {
        if (!active) {
          active = ev;
          next = lesson.events[i + 1] ?? lesson.events[0] ?? null;
        }
        break;
      }
    }
    if (!active && lesson.events.length > 0) {
      active = lesson.events[lesson.events.length - 1];
    }

    // Find most recent coaching tip
    let tip = lesson.unlockTip;
    for (const ev of lesson.events) {
      if (ev.beat <= currentBeat + 0.5 && ev.tip) {
        tip = ev.tip;
      }
    }
    return { activeEvent: active, nextEvent: next, currentTip: tip };
  }, [lesson.events, lesson.unlockTip, currentBeat, hitIds]);

  const registerHit = useCallback(
    (ev: BeatEvent, playSound = true) => {
      if (hitIdsRef.current.has(ev.id)) return;
      hitIdsRef.current.add(ev.id);
      setHitIds(new Set(hitIdsRef.current));

      const delta = Math.abs(ev.beat - beatRef.current);
      const isPerfect = delta <= 0.22 || waitMode;

      comboRef.current += 1;
      setCombo(comboRef.current);
      if (comboRef.current > maxComboRef.current) {
        maxComboRef.current = comboRef.current;
        setMaxCombo(comboRef.current);
      }

      if (playSound) {
        guitarAudio.playChordOrNotes(ev.notes, ev.strum ?? 'down', 1.25, 0.72);
      }
      if (comboRef.current > 0 && comboRef.current % 10 === 0) {
        guitarAudio.playFeedbackChime('combo');
        triggerFeedback(`${comboRef.current} COMBO!!`, 'perfect');
        emitSparks({ intensity: 'combo', count: 48 });
      } else {
        guitarAudio.playFeedbackChime('perfect');
        triggerFeedback(isPerfect ? 'PERFECT!' : 'GOOD!', isPerfect ? 'perfect' : 'good');
        emitSparks({ intensity: 'normal', count: isPerfect ? 26 : 14 });
      }

      setWaitingForHit(false);
    },
    [triggerFeedback, waitMode]
  );

  const handleRestart = useCallback((keepPlaying = false) => {
    beatRef.current = 0;
    setCurrentBeat(0);
    lastFrameRef.current = null;
    lastMetronomeBeatRef.current = -1;
    autoPlayedIdsRef.current = new Set();
    hitIdsRef.current = new Set();
    missedIdsRef.current = new Set();
    setHitIds(new Set());
    setMissedIds(new Set());
    comboRef.current = 0;
    maxComboRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    setWaitingForHit(false);
    setSummary(null);
    sessionStartRef.current = Date.now();
    setIsPlaying(keepPlaying);
  }, []);

  // Main 60fps playback & mic detection loop
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      // Poll mic if active
      if (micActive) {
        const reading = pitchDetector.detect();
        setPitchReading(reading);

        // Check if detected pitch matches active target event!
        if (reading && isPlaying && now - micCooldownRef.current > 180) {
          const target = lesson.events.find(
            (ev) => !hitIdsRef.current.has(ev.id) && Math.abs(ev.beat - beatRef.current) <= 0.5
          );
          if (target) {
            const targetPcs = new Set(
              target.notes.map((n) => midiToPitchClass(getMidiNote(n.string, n.fret)))
            );
            const isMute = target.notes.some((n) => n.technique === 'mute');
            if (isMute || targetPcs.has(reading.pitchClass)) {
              micCooldownRef.current = now;
              registerHit(target, false);
            }
          }
        }
      }

      if (isPlaying) {
        if (lastFrameRef.current === null) {
          lastFrameRef.current = now;
        }
        const dtSec = Math.min((now - lastFrameRef.current) / 1000, 0.1);
        lastFrameRef.current = now;

        const effectiveBpm = (lesson.bpm * speedPct) / 100;
        const beatsPerSec = effectiveBpm / 60;

        // Check Wait Mode pause condition
        let shouldWait = false;
        if (waitMode) {
          const pending = lesson.events.find(
            (ev) => !hitIdsRef.current.has(ev.id) && ev.beat <= beatRef.current + 0.04
          );
          if (pending) {
            shouldWait = true;
            beatRef.current = pending.beat;
            setWaitingForHit(true);
          }
        }

        if (!shouldWait) {
          setWaitingForHit(false);
          beatRef.current += dtSec * beatsPerSec;

          // Backing drums / metronome on integer beats
          const intBeat = Math.floor(beatRef.current);
          if (backingDrums && intBeat > lastMetronomeBeatRef.current && intBeat < lesson.totalBeats) {
            lastMetronomeBeatRef.current = intBeat;
            guitarAudio.playMetronomeBeat(intBeat % 4 === 0, lesson.backingStyle, intBeat % 4);
          }

          // Guide guitar playback (or auto-demo when user listens)
          for (const ev of lesson.events) {
            if (!autoPlayedIdsRef.current.has(ev.id) && beatRef.current >= ev.beat) {
              autoPlayedIdsRef.current.add(ev.id);
              if (guideAudio && !hitIdsRef.current.has(ev.id)) {
                guitarAudio.playChordOrNotes(
                  ev.notes,
                  ev.strum ?? 'down',
                  Math.max(0.45, (ev.duration / beatsPerSec) * 0.95),
                  0.45
                );
              }
            }
            // Mark missed if passed window without hit (when not in waitMode)
            if (
              !waitMode &&
              !hitIdsRef.current.has(ev.id) &&
              !missedIdsRef.current.has(ev.id) &&
              beatRef.current > ev.beat + 0.45
            ) {
              missedIdsRef.current.add(ev.id);
              setMissedIds(new Set(missedIdsRef.current));
              comboRef.current = 0;
              setCombo(0);
            }
          }

          // End of lesson / loop
          if (beatRef.current >= lesson.totalBeats) {
            const total = lesson.events.length;
            const hits = hitIdsRef.current.size;
            const accuracy = total > 0 ? Math.round((hits / total) * 100) : 100;

            if (loopEnabled) {
              // Auto-speed-up if user nailed the loop!
              if (autoSpeedUp && accuracy >= 80 && speedPct < 110) {
                const nextSpd = Math.min(110, speedPct + 5);
                setSpeedPct(nextSpd);
                setSpeedUpBanner(`SPEED UP! 自動でスピード ${nextSpd}% にレベルアップ！`);
                guitarAudio.playFeedbackChime('levelup');
                setTimeout(() => setSpeedUpBanner(null), 3000);
              }
              // Reset loop seamlessly
              beatRef.current = 0;
              lastMetronomeBeatRef.current = -1;
              autoPlayedIdsRef.current = new Set();
              hitIdsRef.current = new Set();
              missedIdsRef.current = new Set();
              setHitIds(new Set());
              setMissedIds(new Set());
            } else {
              setIsPlaying(false);
              const durationSec = (Date.now() - sessionStartRef.current) / 1000;
              const res = onSessionComplete({
                lessonId: lesson.id,
                category: lesson.category,
                accuracy,
                maxCombo: maxComboRef.current,
                notesHit: hits,
                speedPct,
                durationSec,
                baseXp: lesson.xpReward,
              });
              guitarAudio.playFeedbackChime('levelup');
              setSummary({
                accuracy,
                maxCombo: maxComboRef.current,
                earnedXp: res.earnedXp,
                stars: res.stars,
                newBadges: res.newBadges,
              });
            }
          }
        }

        setCurrentBeat(beatRef.current);
      } else {
        lastFrameRef.current = null;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    micActive,
    lesson,
    speedPct,
    waitMode,
    backingDrums,
    guideAudio,
    loopEnabled,
    autoSpeedUp,
    registerHit,
    onSessionComplete,
  ]);

  // Interactive Fret Click (plays guitar + registers hit if matching active event)
  const handleFretClick = useCallback(
    (string: GuitarString, fret: number) => {
      guitarAudio.ensureContext();
      const target = lesson.events.find(
        (ev) => !hitIdsRef.current.has(ev.id) && Math.abs(ev.beat - beatRef.current) <= 0.65
      );
      if (target && target.notes.some((n) => n.string === string && n.fret === fret)) {
        registerHit(target, true);
      } else {
        guitarAudio.playStringNote(string, fret, { duration: 1.4, velocity: 0.72 });
      }
    },
    [lesson.events, registerHit]
  );

  // Strum Current Target (Button or Spacebar)
  const handleStrumCurrent = useCallback(() => {
    guitarAudio.ensureContext();
    const target =
      lesson.events.find(
        (ev) => !hitIdsRef.current.has(ev.id) && Math.abs(ev.beat - beatRef.current) <= 0.75
      ) ?? activeEvent;
    if (target) {
      if (isPlaying && Math.abs(target.beat - beatRef.current) <= 0.75) {
        registerHit(target, true);
      } else {
        guitarAudio.playChordOrNotes(target.notes, target.strum ?? 'down', 1.35, 0.72);
      }
    }
  }, [lesson.events, activeEvent, isPlaying, registerHit]);

  // Keyboard shortcuts: Space = Strum / Hit current note, R = Restart, P = Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!isPlaying && !summary) {
          guitarAudio.ensureContext();
          setIsPlaying(true);
        } else {
          handleStrumCurrent();
        }
      } else if (e.key.toLowerCase() === 'r') {
        handleRestart(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, summary, handleStrumCurrent, handleRestart]);

  const toggleMic = async () => {
    if (micActive) {
      pitchDetector.stop();
      setMicActive(false);
      setPitchReading(null);
      return;
    }
    try {
      setMicError(null);
      await pitchDetector.start();
      setMicActive(true);
    } catch {
      setMicError('マイクの許可が必要です。ブラウザの設定を確認してください。');
    }
  };

  const handleToneChange = (newTone: GuitarTone) => {
    setTone(newTone);
    guitarAudio.setTone(newTone);
  };

  const progressPct = Math.min(100, Math.round((currentBeat / lesson.totalBeats) * 100));
  const attempted = hitIds.size + missedIds.size;
  const liveAccuracy = attempted > 0 ? Math.round((hitIds.size / attempted) * 100) : 100;

  return (
    <div className="practice-arena">
      {/* Top Bar */}
      <div className="arena-header">
        <button className="btn-ghost" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>マップへ戻る</span>
        </button>

        <div className="arena-title-block">
          <span className="arena-stage-tag">{lesson.stageTitle}</span>
          <h2>{lesson.title}</h2>
        </div>

        <div className="arena-stats-strip">
          <div className="stat-chip">
            <span className="stat-label">正確度</span>
            <span className="stat-val accent-cyan">{liveAccuracy}%</span>
          </div>
          <div className={`stat-chip ${combo >= 5 ? 'combo-hot' : ''}`}>
            <Flame size={16} className="flame-icon" />
            <span className="stat-val">{combo}</span>
            <span className="stat-label">COMBO</span>
          </div>
          <div className="stat-chip">
            <span className="stat-label">テンポ</span>
            <span className="stat-val">
              {Math.round((lesson.bpm * speedPct) / 100)} <small>BPM</small>
            </span>
          </div>
        </div>
      </div>

      {/* Song Progress Bar */}
      <div className="song-progress-track">
        <div className="song-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Coaching Tip Banner */}
      <div className="coach-banner">
        <Crosshair size={17} className="coach-icon" />
        <p>{speedUpBanner ?? currentTip}</p>
        {micActive && (
          <div className="mic-live-badge">
            <span className="mic-pulse-dot" />
            {pitchReading
              ? `マイク検出: ${pitchReading.noteName}${pitchReading.octave}`
              : 'ギターの音を聴いています...'}
          </div>
        )}
      </div>
      {micError && <div className="mic-error-banner">{micError}</div>}

      {/* Core Visual: Dual Highway + Interactive Glowing Fretboard */}
      <FretboardHighway
        events={lesson.events}
        currentBeat={currentBeat}
        totalBeats={lesson.totalBeats}
        focusFrets={lesson.focusFrets}
        hitEventIds={hitIds}
        missedEventIds={missedIds}
        activeEvent={activeEvent}
        nextEvent={nextEvent}
        waitingForHit={waitingForHit}
        detectedMidi={pitchReading?.midi ?? null}
        invertStrings={invertStrings}
        onFretClick={handleFretClick}
        onStrumCurrent={handleStrumCurrent}
        lastFeedback={lastFeedback}
      />

      {/* Finger Color Legend */}
      <div className="finger-legend-bar">
        <span className="legend-title">指の色ガイド:</span>
        {([0, 1, 2, 3, 4] as const).map((f) => (
          <div key={f} className="legend-item">
            <span
              className="legend-dot"
              style={{
                backgroundColor: FINGER_INFO[f].color,
                color: f === 0 ? '#0f172a' : '#090d16',
              }}
            >
              {FINGER_INFO[f].short}
            </span>
            <span>{FINGER_INFO[f].label}</span>
          </div>
        ))}
        <button
          className="invert-toggle-btn"
          onClick={() => setInvertStrings((v) => !v)}
          title="フレットボードの上下（1弦上 / 6弦上）を切り替えます"
        >
          <ArrowUpDown size={12} /> 弦の上下反転 ({invertStrings ? '6弦が上' : '1弦が上'})
        </button>
      </div>

      {/* Studio Control Dock */}
      <div className="control-dock">
        <div className="dock-group primary-transport">
          <button
            className={`btn-play-main ${isPlaying ? 'is-playing' : ''}`}
            onClick={() => {
              guitarAudio.ensureContext();
              setIsPlaying((p) => !p);
            }}
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            <span>{isPlaying ? '一時停止' : '練習スタート'}</span>
          </button>
          <button className="btn-icon-pill" onClick={() => handleRestart(false)} title="最初から (R)">
            <RotateCcw size={18} />
          </button>
        </div>

        {/* Speed Control */}
        <div className="dock-group speed-control">
          <Gauge size={16} />
          <span className="speed-label">{speedPct}%</span>
          <input
            type="range"
            min={50}
            max={120}
            step={5}
            value={speedPct}
            onChange={(e) => setSpeedPct(Number(e.target.value))}
          />
        </div>

        {/* Smart Practice Modes */}
        <div className="dock-group mode-toggles">
          <button
            className={`toggle-pill ${waitMode ? 'is-on' : ''}`}
            onClick={() => setWaitMode((v) => !v)}
            title="弾くまでハイウェイが待ってくれます"
          >
            <PauseCircle size={15} />
            <span>待機モード</span>
          </button>

          <button
            className={`toggle-pill ${loopEnabled ? 'is-on' : ''}`}
            onClick={() => setLoopEnabled((v) => !v)}
            title="フレーズを繰り返し練習"
          >
            <Repeat size={15} />
            <span>ループ</span>
          </button>

          {loopEnabled && (
            <button
              className={`toggle-pill ${autoSpeedUp ? 'is-on-amber' : ''}`}
              onClick={() => setAutoSpeedUp((v) => !v)}
              title="80%以上の正確度でクリアすると自動でスピード+5%！"
            >
              <Zap size={15} />
              <span>自動加速</span>
            </button>
          )}

          <button
            className={`toggle-pill ${guideAudio ? 'is-on' : ''}`}
            onClick={() => setGuideAudio((v) => !v)}
          >
            {guideAudio ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>お手本音</span>
          </button>

          <button
            className={`toggle-pill ${backingDrums ? 'is-on' : ''}`}
            onClick={() => setBackingDrums((v) => !v)}
          >
            <Disc3 size={15} />
            <span>ビート</span>
          </button>

          <button
            className={`toggle-pill mic-btn ${micActive ? 'is-on-red' : ''}`}
            onClick={toggleMic}
            title="本物のギターの音をマイクでリアルタイム判定"
          >
            {micActive ? <Mic size={15} /> : <MicOff size={15} />}
            <span>{micActive ? 'マイクON' : '生ギター接続'}</span>
          </button>
        </div>

        {/* Tone Switcher */}
        <div className="dock-group tone-pills">
          {(['acoustic', 'clean', 'warm-overdrive'] as GuitarTone[]).map((t) => (
            <button
              key={t}
              className={`mini-tone-btn ${tone === t ? 'is-active' : ''}`}
              onClick={() => handleToneChange(t)}
            >
              {t === 'acoustic' ? 'アコギ' : t === 'clean' ? 'クリーン' : 'ロック'}
            </button>
          ))}
        </div>
      </div>

      {/* Completion Celebration Modal */}
      {summary && (
        <div className="modal-backdrop">
          <div className="result-modal">
            <div className="result-stars">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  size={38}
                  className={`big-star-svg ${n <= summary.stars ? 'earned' : ''}`}
                  fill={n <= summary.stars ? 'currentColor' : 'none'}
                />
              ))}
            </div>
            <h3>
              {summary.stars === 3
                ? 'PERFECT STAGE!! 圧巻の演奏！'
                : summary.stars === 2
                  ? 'GREAT GROOVE! どんどん上手くなってる！'
                  : summary.stars === 1
                    ? 'STAGE CLEAR! 次はスピードを上げてみよう！'
                    : 'NICE TRY! 待機モードでゆっくり攻略しよう！'}
            </h3>

            <div className="result-metrics">
              <div className="metric-box">
                <span>正確度</span>
                <strong>{summary.accuracy}%</strong>
              </div>
              <div className="metric-box">
                <span>最大コンボ</span>
                <strong>{summary.maxCombo}</strong>
              </div>
              <div className="metric-box xp-box">
                <span>獲得XP</span>
                <strong>+{summary.earnedXp} XP</strong>
              </div>
            </div>

            {summary.newBadges.length > 0 && (
              <div className="unlocked-badges-box">
                <p className="unlock-heading">
                  <Trophy size={14} /> 新しいバッジをアンロック！
                </p>
                <div className="badge-row">
                  {summary.newBadges.map((id) => {
                    const b = BADGE_CATALOG.find((x) => x.id === id);
                    return b ? (
                      <span key={id} className="new-badge-pill">
                        <BadgeEmblem icon={b.icon} size={13} /> {b.title}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            )}

            <div className="result-actions">
              <button
                className="btn-secondary"
                onClick={() => {
                  if (summary.accuracy >= 80 && speedPct < 115) {
                    setSpeedPct((s) => Math.min(115, s + 5));
                  }
                  handleRestart(true);
                }}
              >
                <RotateCcw size={16} />
                <span>
                  {summary.accuracy >= 80 && speedPct < 115
                    ? `スピード ${Math.min(115, speedPct + 5)}% で再挑戦`
                    : 'もう一度弾く'}
                </span>
              </button>
              {onNextLesson && (
                <button className="btn-primary-glow" onClick={onNextLesson}>
                  <span>次のレッスンへ進む →</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
