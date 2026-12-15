import { BackingStyle, GuitarString, StringNote, getMidiNote, midiToFreq } from '../types';

export type GuitarTone = 'acoustic' | 'clean' | 'warm-overdrive';

class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private tone: GuitarTone = 'acoustic';
  private muted = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.75;
      this.masterGain.connect(this.ctx.destination);

      // Subtle room reverb for lush acoustic feel
      this.reverbNode = this.createReverb(this.ctx, 1.35, 2.4);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.16;
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private createReverb(ctx: AudioContext, duration: number, decay: number): ConvolverNode {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  public setTone(tone: GuitarTone) {
    this.tone = tone;
  }

  public getTone(): GuitarTone {
    return this.tone;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public playStringNote(
    string: GuitarString,
    fret: number,
    options?: {
      duration?: number;
      velocity?: number;
      delaySec?: number;
      technique?: 'normal' | 'hammer' | 'pull' | 'slide' | 'mute';
      toneOverride?: GuitarTone;
    }
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime + (options?.delaySec ?? 0);
    const duration = options?.duration ?? 1.5;
    const velocity = options?.velocity ?? 0.65;
    const activeTone = options?.toneOverride ?? this.tone;

    if (options?.technique === 'mute') {
      this.playMutedScratch(ctx, now, velocity);
      return;
    }

    const midi = getMidiNote(string, fret);
    const freq = midiToFreq(midi);

    // Rich plucked string synthesis (dual harmonic oscillators + pluck transient + body filter)
    const noteGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc2Gain = ctx.createGain();

    if (activeTone === 'acoustic') {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc2Gain.gain.value = 0.28;
      filter.frequency.setValueAtTime(Math.min(freq * 7.5, 5800), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.9, 320), now + Math.min(duration, 1.4));
      filter.Q.value = 1.4;
    } else if (activeTone === 'clean') {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc2Gain.gain.value = 0.45;
      filter.frequency.setValueAtTime(Math.min(freq * 5.5, 4500), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.2, 420), now + Math.min(duration, 1.6));
      filter.Q.value = 1.0;
    } else {
      // warm-overdrive
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc2Gain.gain.value = 0.22;
      filter.frequency.setValueAtTime(Math.min(freq * 6, 3600), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.8, 360), now + Math.min(duration, 1.2));
      filter.Q.value = 2.0;
    }

    osc1.frequency.setValueAtTime(freq, now);
    // Subtle detune for warmth
    osc2.frequency.setValueAtTime(freq * 1.0018, now);

    // Pluck transient click
    const pluckBufferSize = Math.floor(ctx.sampleRate * 0.014);
    const pluckBuf = ctx.createBuffer(1, pluckBufferSize, ctx.sampleRate);
    const pluckData = pluckBuf.getChannelData(0);
    for (let i = 0; i < pluckBufferSize; i++) {
      pluckData[i] = (Math.random() * 2 - 1) * (1 - i / pluckBufferSize) * 0.35;
    }
    const pluckSrc = ctx.createBufferSource();
    pluckSrc.buffer = pluckBuf;
    const pluckFilter = ctx.createBiquadFilter();
    pluckFilter.type = 'bandpass';
    pluckFilter.frequency.value = Math.min(freq * 3.5, 3200);
    const pluckGain = ctx.createGain();
    pluckGain.gain.value = velocity * 0.45;

    pluckSrc.connect(pluckFilter);
    pluckFilter.connect(pluckGain);
    pluckGain.connect(noteGain);

    // Amplitude envelope
    const attack = options?.technique === 'hammer' || options?.technique === 'pull' ? 0.015 : 0.005;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(velocity * 0.38, now + attack);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.14, now + Math.min(0.28, duration * 0.4));
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(noteGain);

    noteGain.connect(this.masterGain);
    if (this.reverbNode) {
      noteGain.connect(this.reverbNode);
    }

    osc1.start(now);
    osc2.start(now);
    pluckSrc.start(now);

    const stopTime = now + duration + 0.05;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    pluckSrc.stop(now + 0.02);
  }

  private playMutedScratch(ctx: AudioContext, now: number, velocity: number) {
    if (!this.masterGain) return;
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(velocity * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playChordOrNotes(
    notes: StringNote[],
    strum: 'down' | 'up' | 'pick' | 'arp' = 'down',
    durationSec = 1.35,
    velocity = 0.65
  ) {
    if (this.muted || notes.length === 0) return;
    // Down strum = Low string (6) to High string (1). Up strum = High (1) to Low (6).
    const sorted = [...notes].sort((a, b) =>
      strum === 'up' ? a.string - b.string : b.string - a.string
    );
    const stepDelay = notes.length === 1 ? 0 : strum === 'arp' ? 0.055 : 0.016;
    sorted.forEach((n, idx) => {
      this.playStringNote(n.string, n.fret, {
        duration: durationSec,
        velocity: velocity * (notes.length > 3 ? 0.72 : 0.92),
        delaySec: idx * stepDelay,
        technique: n.technique,
      });
    });
  }

  public playMetronomeBeat(isAccent: boolean, style: BackingStyle = 'acoustic', stepInBar = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    // Kick on beat 1 (and 3 for rock/funk)
    if (stepInBar === 0 || (stepInBar === 2 && (style === 'rock' || style === 'funk'))) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      gain.gain.setValueAtTime(isAccent ? 0.36 : 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Soft snare / rimshot on beats 2 & 4
    if (stepInBar === 1 || stepInBar === 3) {
      const len = Math.floor(ctx.sampleRate * 0.08);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = style === 'lofi' ? 900 : 1400;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(style === 'lofi' ? 0.14 : 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    }

    // Subtle hi-hat tick every beat
    const hatLen = Math.floor(ctx.sampleRate * 0.03);
    const hatBuf = ctx.createBuffer(1, hatLen, ctx.sampleRate);
    const hatData = hatBuf.getChannelData(0);
    for (let i = 0; i < hatLen; i++) {
      hatData[i] = (Math.random() * 2 - 1) * (1 - i / hatLen);
    }
    const hatSrc = ctx.createBufferSource();
    hatSrc.buffer = hatBuf;
    const hatFilter = ctx.createBiquadFilter();
    hatFilter.type = 'highpass';
    hatFilter.frequency.value = 6500;
    const hatGain = ctx.createGain();
    hatGain.gain.setValueAtTime(isAccent ? 0.11 : 0.06, now);
    hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    hatSrc.connect(hatFilter);
    hatFilter.connect(hatGain);
    hatGain.connect(this.masterGain);
    hatSrc.start(now);
  }

  public playBassNote(midi: number, durationSec = 0.8) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playPadChord(midis: number[], durationSec = 1.6) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    midis.forEach((midi) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      if (this.reverbNode) gain.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    });
  }

  public playFeedbackChime(type: 'perfect' | 'combo' | 'levelup') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    const notes =
      type === 'perfect'
        ? [880]
        : type === 'combo'
          ? [659.25, 880, 1174.66]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(type === 'perfect' ? 0.06 : 0.12, now + i * 0.07 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.3);
    });
  }
}

export const guitarAudio = new GuitarAudioEngine();
