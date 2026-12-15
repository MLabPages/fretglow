import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Music2, Pause, Play, Radio } from 'lucide-react';
import { JAM_TRACKS } from '../data/jamTracks';
import {
  GuitarString,
  JamTrack,
  NOTE_NAMES,
  STRING_SHORT_NAMES,
  getMidiNote,
  midiToPitchClass,
} from '../types';
import { GuitarTone, guitarAudio } from '../audio/guitarSynth';
import { emitSparks } from './SparkCanvas';

interface JamStudioProps {
  onJamPlayed: () => void;
}

const STRINGS: GuitarString[] = [1, 2, 3, 4, 5, 6];
const FRETS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const INLAYS = new Set([3, 5, 7, 9, 12]);

export const JamStudio: React.FC<JamStudioProps> = ({ onJamPlayed }) => {
  const [selectedTrack, setSelectedTrack] = useState<JamTrack>(JAM_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [tone, setTone] = useState<GuitarTone>('clean');
  const [lastPlayedNote, setLastPlayedNote] = useState<string | null>(null);
  const [jammedOnce, setJammedOnce] = useState(false);

  const beatRef = useRef(0);
  const lastIntBeatRef = useRef(-1);
  const lastFrameRef = useRef<number | null>(null);

  const totalLoopBeats = useMemo(
    () => selectedTrack.chords.reduce((sum, c) => sum + c.durationBeats, 0),
    [selectedTrack]
  );

  // Determine current chord from currentBeat
  const currentChord = useMemo(() => {
    let acc = 0;
    for (const ch of selectedTrack.chords) {
      if (currentBeat >= acc && currentBeat < acc + ch.durationBeats) {
        return ch;
      }
      acc += ch.durationBeats;
    }
    return selectedTrack.chords[0];
  }, [selectedTrack, currentBeat]);

  const scalePitchClasses = useMemo(() => {
    return new Set(selectedTrack.scaleIntervals.map((iv) => (selectedTrack.rootPc + iv) % 12));
  }, [selectedTrack]);

  const chordToneSet = useMemo(() => new Set(currentChord.chordTones), [currentChord]);

  useEffect(() => {
    setIsPlaying(false);
    beatRef.current = 0;
    lastIntBeatRef.current = -1;
    setCurrentBeat(0);
  }, [selectedTrack.id]);

  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (isPlaying) {
        if (lastFrameRef.current === null) lastFrameRef.current = now;
        const dt = Math.min((now - lastFrameRef.current) / 1000, 0.1);
        lastFrameRef.current = now;

        const bps = selectedTrack.bpm / 60;
        beatRef.current = (beatRef.current + dt * bps) % totalLoopBeats;
        const intBeat = Math.floor(beatRef.current);

        if (intBeat !== lastIntBeatRef.current) {
          lastIntBeatRef.current = intBeat;
          guitarAudio.playMetronomeBeat(intBeat % 4 === 0, selectedTrack.style, intBeat % 4);

          // Find if a chord starts on this beat
          let acc = 0;
          for (const ch of selectedTrack.chords) {
            if (intBeat === acc) {
              guitarAudio.playBassNote(ch.rootMidi, (ch.durationBeats / bps) * 0.9);
              const padMidis = ch.chordTones.map((pc) => 60 + pc);
              guitarAudio.playPadChord(padMidis, (ch.durationBeats / bps) * 0.95);
            } else if (intBeat === acc + 2 && ch.durationBeats >= 4) {
              guitarAudio.playBassNote(ch.rootMidi, 0.6);
            }
            acc += ch.durationBeats;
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
  }, [isPlaying, selectedTrack, totalLoopBeats]);

  const handleFretPlay = (s: GuitarString, f: number, e: React.MouseEvent<HTMLButtonElement>) => {
    guitarAudio.ensureContext();
    guitarAudio.playStringNote(s, f, { duration: 1.7, velocity: 0.78, toneOverride: tone });
    const rect = e.currentTarget.getBoundingClientRect();
    emitSparks({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      count: 18,
      intensity: 'normal',
    });
    const midi = getMidiNote(s, f);
    const pc = midiToPitchClass(midi);
    setLastPlayedNote(`${NOTE_NAMES[pc]} (${s}弦 ${f}F)`);
    if (!jammedOnce) {
      setJammedOnce(true);
      onJamPlayed();
    }
  };

  return (
    <div className="jam-studio">
      <div className="section-hero">
        <div>
          <span className="hero-eyebrow">
            <Radio size={13} /> LIVE JAM SESSION · 外れないアドリブ空間
          </span>
          <h2>ジャム＆アドリブ・スタジオ</h2>
          <p>
            バッキングを流して、<strong>光っているフレットを好きな順番で弾くだけ</strong>でプロっぽいソロになります！
            コードの変化に合わせて「今一番気持ちよく響く音（赤）」がリアルタイムに光ります。
          </p>
        </div>
        <div className="jam-tone-picker">
          {(['clean', 'warm-overdrive', 'acoustic'] as GuitarTone[]).map((t) => (
            <button
              key={t}
              className={`mini-tone-btn ${tone === t ? 'is-active' : ''}`}
              onClick={() => setTone(t)}
            >
              {t === 'clean' ? 'ジャズ・クリーン' : t === 'warm-overdrive' ? 'ブルース・ドライブ' : 'アコギ'}
            </button>
          ))}
        </div>
      </div>

      {/* Backing Track Cards */}
      <div className="jam-track-grid">
        {JAM_TRACKS.map((track) => (
          <button
            key={track.id}
            className={`jam-track-card ${selectedTrack.id === track.id ? 'is-selected' : ''}`}
            onClick={() => setSelectedTrack(track)}
          >
            <div className="jam-card-top">
              <span className="jam-genre-pill">{track.genre}</span>
              <span className="jam-bpm">{track.bpm} BPM</span>
            </div>
            <h3>{track.title}</h3>
            <p className="jam-scale-tag">
              <Music2 size={14} /> {track.scaleName}
            </p>
            <p className="jam-desc">{track.description}</p>
          </button>
        ))}
      </div>

      {/* Live Backing Bar */}
      <div className="jam-player-bar">
        <button
          className={`btn-play-main ${isPlaying ? 'is-playing' : ''}`}
          onClick={() => {
            guitarAudio.ensureContext();
            setIsPlaying((p) => !p);
          }}
        >
          {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          <span>{isPlaying ? 'バッキング停止' : 'バッキング再生'}</span>
        </button>

        <div className="jam-chord-timeline">
          {selectedTrack.chords.map((ch, idx) => {
            const isNow = ch.name === currentChord.name && isPlaying;
            return (
              <div key={`${ch.name}-${idx}`} className={`jam-chord-chip ${isNow ? 'is-now' : ''}`}>
                {ch.name}
              </div>
            );
          })}
        </div>

        <div className="jam-last-note">
          <Activity size={15} />
          <span>{lastPlayedNote ?? '光るフレットをクリック！'}</span>
        </div>
      </div>

      {/* Full 12-Fret Glowing Scale Fretboard */}
      <div className="fretboard-stage">
        <div className="jam-legend-row">
          <span className="jam-leg-item">
            <i className="leg-swatch swatch-root" /> ルート音（着地すると気持ちいい！）
          </span>
          <span className="jam-leg-item">
            <i className="leg-swatch swatch-chord" /> 今のコード構成音（超ハマる音）
          </span>
          <span className="jam-leg-item">
            <i className="leg-swatch swatch-scale" /> スケール音（どれを弾いてもOK！）
          </span>
        </div>

        <div className="guitar-neck jam-neck">
          <div className="fret-numbers-row">
            <div className="string-head-spacer">弦</div>
            {FRETS.map((f) => (
              <div key={f} className={`fret-number-cell ${f === 0 ? 'is-nut' : ''}`}>
                {f === 0 ? '開放' : f}
              </div>
            ))}
          </div>
          <div className="neck-body">
            {STRINGS.map((s) => (
              <div key={s} className="neck-string-row">
                <div className="string-head-label">
                  <span className="string-num">{s}弦</span>
                  <span className="string-pitch">{STRING_SHORT_NAMES[s]}</span>
                </div>
                {FRETS.map((f) => {
                  const midi = getMidiNote(s, f);
                  const pc = midiToPitchClass(midi);
                  const isRoot = pc === selectedTrack.rootPc;
                  const inScale = scalePitchClasses.has(pc);
                  const isChordTone = inScale && chordToneSet.has(pc);

                  return (
                    <button
                      key={`${s}-${f}`}
                      type="button"
                      className={`fret-cell ${f === 0 ? 'is-open-cell' : ''}`}
                      onClick={(e) => handleFretPlay(s, f, e)}
                    >
                      {INLAYS.has(f) && s === 3 && (
                        <span className={`inlay-dot ${f === 12 ? 'is-double' : ''}`} />
                      )}
                      <span
                        className={`string-wire ${s >= 4 ? 'is-wound' : ''}`}
                        style={{ height: `${1.2 + (s - 1) * 0.6}px` }}
                      />
                      {inScale && (
                        <span
                          className={`jam-scale-dot ${
                            isRoot ? 'is-root' : isChordTone ? 'is-chord-tone' : 'is-scale'
                          }`}
                        >
                          {NOTE_NAMES[pc]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
