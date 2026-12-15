import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Sliders, Volume2 } from 'lucide-react';
import { GuitarString, STANDARD_TUNING_MIDI, STRING_NAMES, midiToFreq } from '../types';
import { PitchReading, pitchDetector } from '../audio/pitchDetector';
import { guitarAudio } from '../audio/guitarSynth';

const STRINGS: GuitarString[] = [6, 5, 4, 3, 2, 1];

export const TunerPanel: React.FC = () => {
  const [micOn, setMicOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [selectedString, setSelectedString] = useState<GuitarString | null>(null);

  useEffect(() => {
    if (!micOn) return;
    let rafId = 0;
    const poll = () => {
      const r = pitchDetector.detect();
      if (r) setReading(r);
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [micOn]);

  useEffect(() => {
    return () => {
      pitchDetector.stop();
    };
  }, []);

  const toggleMic = async () => {
    if (micOn) {
      pitchDetector.stop();
      setMicOn(false);
      setReading(null);
      return;
    }
    try {
      setError(null);
      await pitchDetector.start();
      setMicOn(true);
    } catch {
      setError('マイクへのアクセスを許可してください。');
    }
  };

  const playReference = (s: GuitarString) => {
    setSelectedString(s);
    guitarAudio.ensureContext();
    guitarAudio.playStringNote(s, 0, { duration: 2.6, velocity: 0.85, toneOverride: 'acoustic' });
  };

  const isInTune = reading !== null && Math.abs(reading.cents) <= 6;
  const needlePct = reading ? Math.max(4, Math.min(96, 50 + reading.cents * 0.9)) : 50;

  return (
    <div className="tuner-panel">
      <div className="section-hero">
        <div>
          <span className="hero-eyebrow">
            <Sliders size={13} /> STAGE TUNER · 練習前の30秒ルーティン
          </span>
          <h2>スマート・ギターチューナー</h2>
          <p>
            マイクをONにして弦を弾くと自動で音程を判定します。各弦のボタンをクリックするとお手本音も鳴らせます！
          </p>
        </div>
        <button className={`btn-play-main ${micOn ? 'is-playing' : ''}`} onClick={toggleMic}>
          {micOn ? <MicOff size={18} /> : <Mic size={18} />}
          <span>{micOn ? 'チューナー停止' : 'マイクONでチューニング'}</span>
        </button>
      </div>

      {error && <div className="mic-error-banner">{error}</div>}

      <div className={`tuner-dial-card ${isInTune ? 'is-in-tune' : ''}`}>
        <div className="tuner-note-display">
          <span className="tuner-big-note">{reading ? reading.noteName : '--'}</span>
          {reading && <span className="tuner-octave">{reading.octave}</span>}
        </div>
        <div className="tuner-freq">
          {reading ? `${reading.frequency.toFixed(1)} Hz` : 'ギターの弦を1本弾いてください'}
        </div>

        <div className="tuner-meter-track">
          <div className="tuner-meter-center" />
          <div className="tuner-meter-needle" style={{ left: `${needlePct}%` }} />
        </div>
        <div className="tuner-meter-labels">
          <span>♭ 低い（締める）</span>
          <span className={isInTune ? 'in-tune-text' : ''}>
            {isInTune
              ? 'IN TUNE — LOCKED'
              : reading
                ? `${reading.cents > 0 ? '+' : ''}${reading.cents} cent`
                : 'CENTER'}
          </span>
          <span>♯ 高い（緩める）</span>
        </div>
      </div>

      <div className="tuner-strings-grid">
        {STRINGS.map((s) => {
          const midi = STANDARD_TUNING_MIDI[s];
          const freq = midiToFreq(midi);
          const isMatched = reading && reading.midi === midi && Math.abs(reading.cents) <= 10;
          return (
            <button
              key={s}
              className={`tuner-string-btn ${selectedString === s ? 'is-selected' : ''} ${
                isMatched ? 'is-matched' : ''
              }`}
              onClick={() => playReference(s)}
            >
              <Volume2 size={16} />
              <strong>{STRING_NAMES[s]}</strong>
              <span>{freq.toFixed(1)} Hz</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
