import React, { useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Disc,
  Lock,
  PauseCircle,
  Radio,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { emitSparks } from './SparkCanvas';
import {
  BeatEvent,
  FINGER_INFO,
  GuitarString,
  STRING_SHORT_NAMES,
  StringNote,
  getMidiNote,
  midiToNoteName,
} from '../types';

interface FretboardHighwayProps {
  events: BeatEvent[];
  currentBeat: number;
  totalBeats: number;
  focusFrets: [number, number];
  hitEventIds: Set<string>;
  missedEventIds: Set<string>;
  activeEvent: BeatEvent | null;
  nextEvent: BeatEvent | null;
  waitingForHit: boolean;
  detectedMidi: number | null;
  invertStrings: boolean;
  onFretClick: (string: GuitarString, fret: number) => void;
  onStrumCurrent: () => void;
  lastFeedback: { text: string; type: 'perfect' | 'good' | 'miss'; id: number } | null;
}

const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15]);
const STRINGS_STANDARD: GuitarString[] = [1, 2, 3, 4, 5, 6];

export const FretboardHighway: React.FC<FretboardHighwayProps> = ({
  events,
  currentBeat,
  focusFrets,
  hitEventIds,
  missedEventIds,
  activeEvent,
  nextEvent,
  waitingForHit,
  detectedMidi,
  invertStrings,
  onFretClick,
  onStrumCurrent,
  lastFeedback,
}) => {
  const stringsOrder = useMemo(
    () => (invertStrings ? [...STRINGS_STANDARD].reverse() : STRINGS_STANDARD),
    [invertStrings]
  );

  const minFret = Math.max(0, focusFrets[0]);
  const maxFret = Math.max(minFret + 5, focusFrets[1]);
  const frets = useMemo(() => {
    const arr: number[] = [];
    for (let f = minFret; f <= maxFret; f++) arr.push(f);
    return arr;
  }, [minFret, maxFret]);

  // Visible window on the scrolling beat highway: -1 beat (past) to +5.5 beats (upcoming)
  const lookBehind = 1.0;
  const lookAhead = 5.5;
  const totalWindow = lookBehind + lookAhead;
  const hitLinePct = (lookBehind / totalWindow) * 100; // ~15.4% from left

  const visibleEvents = useMemo(() => {
    return events.filter((ev) => {
      const diff = ev.beat - currentBeat;
      return diff >= -lookBehind - 0.5 && diff <= lookAhead + 0.5;
    });
  }, [events, currentBeat]);

  // Beat grid lines
  const beatLines = useMemo(() => {
    const start = Math.floor(currentBeat - lookBehind);
    const end = Math.ceil(currentBeat + lookAhead);
    const lines: { beat: number; pct: number; isBar: boolean }[] = [];
    for (let b = start; b <= end; b++) {
      if (b < 0) continue;
      const pct = ((b - currentBeat + lookBehind) / totalWindow) * 100;
      if (pct >= 0 && pct <= 100) {
        lines.push({ beat: b, pct, isBar: b % 4 === 0 });
      }
    }
    return lines;
  }, [currentBeat]);

  // Build lookup maps for active notes and ghost (next) notes on the fretboard
  const activeNoteMap = useMemo(() => {
    const map = new Map<string, StringNote>();
    if (activeEvent) {
      for (const n of activeEvent.notes) {
        map.set(`${n.string}-${n.fret}`, n);
      }
    }
    return map;
  }, [activeEvent]);

  const ghostNoteMap = useMemo(() => {
    const map = new Map<string, StringNote>();
    if (nextEvent && nextEvent.id !== activeEvent?.id) {
      for (const n of nextEvent.notes) {
        const key = `${n.string}-${n.fret}`;
        if (!activeNoteMap.has(key)) {
          map.set(key, n);
        }
      }
    }
    return map;
  }, [nextEvent, activeEvent, activeNoteMap]);

  // Anchor fingers: fingers that stay on the exact same string & fret between active and next event!
  const anchorKeys = useMemo(() => {
    const set = new Set<string>();
    if (activeEvent && nextEvent && activeEvent.id !== nextEvent.id) {
      for (const a of activeEvent.notes) {
        if (a.fret === 0) continue;
        const match = nextEvent.notes.find(
          (b) => b.string === a.string && b.fret === a.fret && b.finger === a.finger
        );
        if (match) set.add(`${a.string}-${a.fret}`);
      }
    }
    return set;
  }, [activeEvent, nextEvent]);

  const strumBadge = (ev: BeatEvent) => {
    const isMute = ev.notes.some((n) => n.technique === 'mute');
    if (isMute) return { icon: <X size={12} strokeWidth={3} />, label: 'チャッ', cls: 'strum-mute' };
    if (ev.strum === 'down') return { icon: <ArrowDown size={12} strokeWidth={3} />, label: 'ダウン', cls: 'strum-down' };
    if (ev.strum === 'up') return { icon: <ArrowUp size={12} strokeWidth={3} />, label: 'アップ', cls: 'strum-up' };
    if (ev.strum === 'arp') return { icon: <Waves size={12} strokeWidth={2.5} />, label: 'アルペジオ', cls: 'strum-arp' };
    return { icon: <Disc size={11} strokeWidth={2.5} />, label: 'ピック', cls: 'strum-pick' };
  };

  return (
    <div className="highway-wrapper">
      {/* ================= TOP: FLOWING RHYTHM & STRUM HIGHWAY ================= */}
      <div className={`rhythm-highway ${waitingForHit ? 'is-waiting' : ''}`}>
        <div className="highway-header-overlay">
          <span className="highway-pill">
            {waitingForHit ? (
              <>
                <PauseCircle size={13} /> 弾くまで待機中（クリック / Space / ギター）
              </>
            ) : (
              <>
                <Radio size={13} /> RHYTHM HIGHWAY
              </>
            )}
          </span>
          {activeEvent?.chordName && (
            <div className="current-chord-callout">
              <span className="chord-callout-label">NOW</span>
              <span className="chord-callout-name">{activeEvent.chordName}</span>
            </div>
          )}
          {nextEvent?.chordName && nextEvent.chordName !== activeEvent?.chordName && (
            <div className="next-chord-callout">
              <span className="chord-callout-label">NEXT</span>
              <span className="chord-callout-name">{nextEvent.chordName}</span>
            </div>
          )}
        </div>

        {/* Floating Hit Feedback */}
        {lastFeedback && (
          <div key={lastFeedback.id} className={`hit-feedback feedback-${lastFeedback.type}`}>
            {lastFeedback.text}
          </div>
        )}

        {/* Beat Grid Lines */}
        {beatLines.map((line) => (
          <div
            key={line.beat}
            className={`beat-grid-line ${line.isBar ? 'is-bar' : ''}`}
            style={{ left: `${line.pct}%` }}
          >
            {line.isBar && <span className="bar-number">{Math.floor(line.beat / 4) + 1}</span>}
          </div>
        ))}

        {/* NOW Hit Line */}
        <div
          className={`hit-zone-line ${waitingForHit ? 'pulse-wait' : ''}`}
          style={{ left: `${hitLinePct}%` }}
        >
          <div className="hit-zone-glow" />
        </div>

        {/* 6 String Tracks inside the Highway */}
        <div className="highway-strings">
          {stringsOrder.map((s) => (
            <div key={s} className="highway-string-lane">
              <span className="lane-string-label">{STRING_SHORT_NAMES[s]}</span>
              <div className="lane-wire" style={{ height: `${1 + (s - 1) * 0.35}px` }} />
            </div>
          ))}
        </div>

        {/* Sliding Event Markers */}
        {visibleEvents.map((ev) => {
          const pct = ((ev.beat - currentBeat + lookBehind) / totalWindow) * 100;
          const isHit = hitEventIds.has(ev.id);
          const isMissed = missedEventIds.has(ev.id);
          const isActive = activeEvent?.id === ev.id;
          const badge = strumBadge(ev);

          return (
            <div
              key={ev.id}
              className={`highway-event ${isHit ? 'is-hit' : ''} ${isMissed ? 'is-missed' : ''} ${
                isActive ? 'is-active' : ''
              }`}
              style={{ left: `${pct}%` }}
            >
              {/* Top strum / chord tag */}
              <div className={`event-top-tag ${badge.cls}`}>
                <span className="strum-arrow">{badge.icon}</span>
                {ev.chordName && <span className="event-chord-tag">{ev.chordName}</span>}
              </div>

              {/* Dots on each string lane */}
              {ev.notes.map((n, i) => {
                const rowIdx = stringsOrder.indexOf(n.string);
                const topPct = ((rowIdx + 0.5) / 6) * 100;
                const fInfo = FINGER_INFO[n.finger];
                return (
                  <div
                    key={`${ev.id}-${i}`}
                    className={`highway-note-dot ${n.technique === 'mute' ? 'is-mute' : ''}`}
                    style={{
                      top: `${topPct}%`,
                      backgroundColor: n.technique === 'mute' ? '#64748b' : fInfo.color,
                      boxShadow: isActive ? `0 0 14px ${fInfo.glow}` : undefined,
                      color: n.finger === 0 ? '#0f172a' : '#0b1120',
                    }}
                  >
                    {n.technique === 'mute' ? '×' : n.fret}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* ================= BOTTOM: INTERACTIVE GLOWING FRETBOARD ================= */}
      <div className="fretboard-stage">
        <div className="fretboard-topbar">
          <div className="fretboard-hint">
            <span className="dot-live" />
            <span>
              光っているフレットを押さえて弾こう！（クリックや <kbd>Space</kbd> キーでも演奏できます）
            </span>
          </div>
          {activeEvent && (
            <button className="strum-now-btn" onClick={onStrumCurrent}>
              <Zap size={14} strokeWidth={2.5} />
              <span>
                今の音を弾く ({activeEvent.chordName ?? `${activeEvent.notes[0]?.string}弦 ${activeEvent.notes[0]?.fret}F`})
              </span>
            </button>
          )}
        </div>

        <div className="guitar-neck">
          {/* Fret Numbers Header */}
          <div className="fret-numbers-row">
            <div className="string-head-spacer">弦</div>
            {frets.map((f) => (
              <div
                key={f}
                className={`fret-number-cell ${f === 0 ? 'is-nut' : ''} ${
                  INLAY_FRETS.has(f) ? 'is-inlay-num' : ''
                }`}
              >
                {f === 0 ? '開放' : `${f}`}
              </div>
            ))}
          </div>

          {/* 6 Strings x Frets Grid */}
          <div className="neck-body">
            {stringsOrder.map((s) => {
              const wireThickness = 1.2 + (s - 1) * 0.65;
              const isWound = s >= 4;
              return (
                <div key={s} className="neck-string-row">
                  {/* String Label */}
                  <div className="string-head-label">
                    <span className="string-num">{s}弦</span>
                    <span className="string-pitch">{STRING_SHORT_NAMES[s]}</span>
                  </div>

                  {/* Fret Cells */}
                  {frets.map((f) => {
                    const key = `${s}-${f}`;
                    const activeNote = activeNoteMap.get(key);
                    const ghostNote = ghostNoteMap.get(key);
                    const isAnchor = anchorKeys.has(key);
                    const cellMidi = getMidiNote(s, f);
                    const isMicDetected = detectedMidi !== null && detectedMidi === cellMidi;

                    const fInfo = activeNote
                      ? FINGER_INFO[activeNote.finger]
                      : ghostNote
                        ? FINGER_INFO[ghostNote.finger]
                        : null;

                    return (
                      <button
                        key={key}
                        type="button"
                        className={`fret-cell ${f === 0 ? 'is-open-cell' : ''} ${
                          activeNote ? 'has-active-note' : ''
                        } ${ghostNote ? 'has-ghost-note' : ''} ${
                          isMicDetected ? 'is-mic-match' : ''
                        }`}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          emitSparks({
                            x: rect.left + rect.width / 2,
                            y: rect.top + rect.height / 2,
                            count: 18,
                          });
                          onFretClick(s, f);
                        }}
                        title={`${s}弦 ${f}フレット (${midiToNoteName(cellMidi)})`}
                      >
                        {/* Fret Inlay Dot on center between strings 3 & 4 */}
                        {INLAY_FRETS.has(f) && s === 3 && (
                          <span className={`inlay-dot ${f === 12 ? 'is-double' : ''}`} />
                        )}

                        {/* Realistic Guitar String Wire */}
                        <span
                          className={`string-wire ${isWound ? 'is-wound' : ''} ${
                            activeNote ? 'wire-glow' : ''
                          }`}
                          style={{ height: `${wireThickness}px` }}
                        />

                        {/* Ghost Preview Note (Upcoming chord/note) */}
                        {ghostNote && !activeNote && fInfo && (
                          <span
                            className="fret-note-badge is-ghost"
                            style={{
                              borderColor: fInfo.color,
                              color: fInfo.color,
                            }}
                          >
                            {fInfo.short}
                          </span>
                        )}

                        {/* Active Glowing Note */}
                        {activeNote && fInfo && (
                          <span
                            className={`fret-note-badge is-active ${
                              activeNote.technique === 'mute' ? 'is-mute' : ''
                            } ${isAnchor ? 'is-anchor' : ''}`}
                            style={{
                              backgroundColor:
                                activeNote.technique === 'mute' ? '#475569' : fInfo.color,
                              boxShadow: `0 0 22px ${fInfo.glow}, 0 0 6px #fff`,
                              color: activeNote.finger === 0 ? '#0f172a' : '#090d16',
                            }}
                          >
                            {activeNote.technique === 'mute' ? '×' : fInfo.short}
                            {isAnchor && (
                              <span className="anchor-pin" title="軸指（動かさなくてOK！）">
                                <Lock size={9} strokeWidth={3} />
                              </span>
                            )}
                          </span>
                        )}

                        {/* Live Mic Pitch Indicator */}
                        {isMicDetected && !activeNote && (
                          <span className="mic-live-ring" />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
