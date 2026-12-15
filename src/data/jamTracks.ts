import { JamTrack } from '../types';

export const JAM_TRACKS: JamTrack[] = [
  {
    id: 'lofi-am',
    title: 'Midnight Lo-Fi Chill',
    genre: 'Lo-Fi / Chillhop',
    bpm: 82,
    keyName: 'A Minor',
    scaleName: 'Am ペンタトニック',
    rootPc: 9, // A
    scaleIntervals: [0, 3, 5, 7, 10], // A, C, D, E, G
    style: 'lofi',
    description: '光る音をどれでも適当に弾くだけでエモいソロになる魔法のLo-Fiトラック！',
    chords: [
      { name: 'Am7', rootMidi: 45, durationBeats: 4, chordTones: [9, 0, 4, 7] },
      { name: 'Fmaj7', rootMidi: 41, durationBeats: 4, chordTones: [5, 9, 0, 4] },
      { name: 'Dm7', rootMidi: 50, durationBeats: 4, chordTones: [2, 5, 9, 0] },
      { name: 'Em7', rootMidi: 40, durationBeats: 4, chordTones: [4, 7, 11, 2] },
    ],
  },
  {
    id: 'blues-e',
    title: 'Neon City Blues',
    genre: 'Blues Rock',
    bpm: 94,
    keyName: 'E Minor',
    scaleName: 'Em ブルーススケール',
    rootPc: 4, // E
    scaleIntervals: [0, 3, 5, 6, 7, 10], // E, G, A, Bb(blue), B, D
    style: 'blues',
    description: '定番ブルース進行！開放弦を交えながら弾くだけで最高に渋いフレーズに。',
    chords: [
      { name: 'E7', rootMidi: 40, durationBeats: 8, chordTones: [4, 8, 11, 2] },
      { name: 'A7', rootMidi: 45, durationBeats: 4, chordTones: [9, 1, 4, 7] },
      { name: 'B7', rootMidi: 47, durationBeats: 4, chordTones: [11, 3, 6, 9] },
    ],
  },
  {
    id: 'pop-c',
    title: 'Sunny Day Pop',
    genre: 'J-Pop / Acoustic',
    bpm: 102,
    keyName: 'C Major',
    scaleName: 'C メジャーペンタ',
    rootPc: 0, // C
    scaleIntervals: [0, 2, 4, 7, 9], // C, D, E, G, A
    style: 'acoustic',
    description: '明るくて爽やかな王道ポップス進行。歌うようなメロディを自由に作ってみよう！',
    chords: [
      { name: 'C', rootMidi: 48, durationBeats: 4, chordTones: [0, 4, 7] },
      { name: 'G', rootMidi: 43, durationBeats: 4, chordTones: [7, 11, 2] },
      { name: 'Am', rootMidi: 45, durationBeats: 4, chordTones: [9, 0, 4] },
      { name: 'F', rootMidi: 41, durationBeats: 4, chordTones: [5, 9, 0] },
    ],
  },
  {
    id: 'funk-em',
    title: 'Velvet Funk Groove',
    genre: 'Funk / Neo-Soul',
    bpm: 104,
    keyName: 'E Dorian',
    scaleName: 'Em ペンタトニック',
    rootPc: 4, // E
    scaleIntervals: [0, 3, 5, 7, 10], // E, G, A, B, D
    style: 'funk',
    description: 'タイトなビートに乗せて短いフレーズを刻むだけで超オシャレに決まるファンク！',
    chords: [
      { name: 'Em9', rootMidi: 40, durationBeats: 8, chordTones: [4, 7, 11, 2] },
      { name: 'A13', rootMidi: 45, durationBeats: 8, chordTones: [9, 1, 4, 7] },
    ],
  },
];
