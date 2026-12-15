import { NOTE_NAMES } from '../types';

export interface PitchReading {
  frequency: number;
  midi: number;
  pitchClass: number;
  noteName: string;
  octave: number;
  cents: number; // -50 to +50
  rms: number;
  clarity: number;
}

/**
 * Autocorrelation-based real-time pitch detector tuned for guitar (72Hz - 1200Hz).
 */
export class GuitarPitchDetector {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private buffer: Float32Array<ArrayBuffer> = new Float32Array(2048);
  private active = false;

  public async start(): Promise<void> {
    if (this.active) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);

    this.ctx = ctx;
    this.analyser = analyser;
    this.stream = stream;
    this.buffer = new Float32Array(analyser.fftSize);
    this.active = true;
  }

  public stop(): void {
    this.active = false;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
  }

  public isActive(): boolean {
    return this.active;
  }

  public detect(): PitchReading | null {
    if (!this.active || !this.analyser || !this.ctx) return null;

    this.analyser.getFloatTimeDomainData(this.buffer);
    const buf = this.buffer;
    const size = buf.length;

    // RMS volume check
    let rms = 0;
    for (let i = 0; i < size; i++) {
      rms += buf[i] * buf[i];
    }
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return null;

    // Normalized autocorrelation
    const sampleRate = this.ctx.sampleRate;
    const minLag = Math.floor(sampleRate / 1200); // ~1200Hz max
    const maxLag = Math.floor(sampleRate / 72); // ~72Hz min (below Low E2=82.4Hz)

    let bestLag = -1;
    let bestCorr = 0;
    const correlations = new Float32Array(maxLag + 1);

    for (let lag = minLag; lag <= maxLag; lag++) {
      let sum = 0;
      let normA = 0;
      let normB = 0;
      for (let i = 0; i < size - lag; i++) {
        const a = buf[i];
        const b = buf[i + lag];
        sum += a * b;
        normA += a * a;
        normB += b * b;
      }
      const denom = Math.sqrt(normA * normB);
      const corr = denom > 0 ? sum / denom : 0;
      correlations[lag] = corr;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag === -1 || bestCorr < 0.82) return null;

    // Parabolic interpolation around bestLag for sub-sample accuracy
    let refinedLag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const y0 = correlations[bestLag - 1];
      const y1 = correlations[bestLag];
      const y2 = correlations[bestLag + 1];
      const denom = 2 * (2 * y1 - y2 - y0);
      if (Math.abs(denom) > 1e-6) {
        refinedLag = bestLag + (y2 - y0) / denom;
      }
    }

    const frequency = sampleRate / refinedLag;
    if (!Number.isFinite(frequency) || frequency < 70 || frequency > 1250) return null;

    const exactMidi = 69 + 12 * Math.log2(frequency / 440);
    const midi = Math.round(exactMidi);
    const cents = Math.round((exactMidi - midi) * 100);
    const pitchClass = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;

    return {
      frequency,
      midi,
      pitchClass,
      noteName: NOTE_NAMES[pitchClass],
      octave,
      cents,
      rms,
      clarity: bestCorr,
    };
  }
}

export const pitchDetector = new GuitarPitchDetector();
