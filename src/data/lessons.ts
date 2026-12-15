import { BeatEvent, Lesson, StringNote } from '../types';

// Reusable Chord Shapes with exact fingerings!
const CHORDS: Record<string, StringNote[]> = {
  Em: [
    { string: 6, fret: 0, finger: 0 },
    { string: 5, fret: 2, finger: 2 },
    { string: 4, fret: 2, finger: 3 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 0, finger: 0 },
    { string: 1, fret: 0, finger: 0 },
  ],
  Em7: [
    { string: 6, fret: 0, finger: 0 },
    { string: 5, fret: 2, finger: 1 },
    { string: 4, fret: 2, finger: 2 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 3, finger: 3 },
    { string: 1, fret: 3, finger: 4 },
  ],
  Am: [
    { string: 5, fret: 0, finger: 0 },
    { string: 4, fret: 2, finger: 2 },
    { string: 3, fret: 2, finger: 3 },
    { string: 2, fret: 1, finger: 1 },
    { string: 1, fret: 0, finger: 0 },
  ],
  Am7: [
    { string: 5, fret: 0, finger: 0 },
    { string: 4, fret: 2, finger: 2 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 1, finger: 1 },
    { string: 1, fret: 0, finger: 0 },
  ],
  C: [
    { string: 5, fret: 3, finger: 3 },
    { string: 4, fret: 2, finger: 2 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 1, finger: 1 },
    { string: 1, fret: 0, finger: 0 },
  ],
  Cadd9: [
    { string: 5, fret: 3, finger: 2 },
    { string: 4, fret: 2, finger: 1 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 3, finger: 3 },
    { string: 1, fret: 3, finger: 4 },
  ],
  G: [
    { string: 6, fret: 3, finger: 2 },
    { string: 5, fret: 2, finger: 1 },
    { string: 4, fret: 0, finger: 0 },
    { string: 3, fret: 0, finger: 0 },
    { string: 2, fret: 3, finger: 3 },
    { string: 1, fret: 3, finger: 4 },
  ],
  D: [
    { string: 4, fret: 0, finger: 0 },
    { string: 3, fret: 2, finger: 1 },
    { string: 2, fret: 3, finger: 3 },
    { string: 1, fret: 2, finger: 2 },
  ],
  Dsus4: [
    { string: 4, fret: 0, finger: 0 },
    { string: 3, fret: 2, finger: 1 },
    { string: 2, fret: 3, finger: 3 },
    { string: 1, fret: 3, finger: 4 },
  ],
  Fmaj7: [
    { string: 4, fret: 3, finger: 3 },
    { string: 3, fret: 2, finger: 2 },
    { string: 2, fret: 1, finger: 1 },
    { string: 1, fret: 0, finger: 0 },
  ],
};

function makeChordEvents(
  progression: { chord: keyof typeof CHORDS; beats: number; pattern: { offset: number; strum: 'down' | 'up'; mute?: boolean }[]; tip?: string }[]
): BeatEvent[] {
  const events: BeatEvent[] = [];
  let cursor = 0;
  let idx = 0;
  for (const item of progression) {
    const baseNotes = CHORDS[item.chord];
    for (const p of item.pattern) {
      events.push({
        id: `ev-${idx++}`,
        beat: cursor + p.offset,
        duration: 1,
        chordName: p.mute ? '×' : String(item.chord),
        strum: p.strum,
        tip: p.offset === 0 ? item.tip : undefined,
        notes: p.mute
          ? baseNotes.slice(0, 3).map((n) => ({ ...n, technique: 'mute' }))
          : baseNotes,
      });
    }
    cursor += item.beats;
  }
  return events;
}

export const LESSONS: Lesson[] = [
  // ================= STAGE 1: はじめての1音＆ロックリフ =================
  {
    id: 'stage1-first-riff',
    stage: 1,
    stageTitle: 'STAGE 1 · はじめての1音＆リフ',
    title: '6弦1本でロックンロール！',
    subtitle: 'まずは人差し指と薬指だけでカッコよく弾こう',
    description:
      'タブ譜を読む必要はありません。光るフレットと指の色を見て、6弦（一番太い弦）だけで定番ロックリフを弾いてみましょう！',
    bpm: 86,
    totalBeats: 16,
    difficulty: 1,
    category: 'riff',
    focusFrets: [0, 7],
    xpReward: 80,
    unlockTip: 'フレットは金属の棒の「すぐ左側」を押さえると、少ない力でキレイな音が出ます！',
    backingStyle: 'rock',
    events: [
      { id: 'r1-0', beat: 0, duration: 1, strum: 'pick', tip: 'まずは6弦の開放弦（押さえずに弾く）！', notes: [{ string: 6, fret: 0, finger: 0 }] },
      { id: 'r1-1', beat: 1, duration: 1, strum: 'pick', tip: '人差し指(青)で3フレット！', notes: [{ string: 6, fret: 3, finger: 1 }] },
      { id: 'r1-2', beat: 2, duration: 1.5, strum: 'pick', tip: '薬指(黄)で5フレット！', notes: [{ string: 6, fret: 5, finger: 3 }] },
      { id: 'r1-3', beat: 4, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 0, finger: 0 }] },
      { id: 'r1-4', beat: 5, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 3, finger: 1 }] },
      { id: 'r1-5', beat: 6, duration: 0.75, strum: 'pick', tip: '小指(紫)で6フレットにチャレンジ！', notes: [{ string: 6, fret: 6, finger: 4 }] },
      { id: 'r1-6', beat: 6.75, duration: 1.25, strum: 'pick', notes: [{ string: 6, fret: 5, finger: 3 }] },
      { id: 'r1-7', beat: 8, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 0, finger: 0 }] },
      { id: 'r1-8', beat: 9, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 3, finger: 1 }] },
      { id: 'r1-9', beat: 10, duration: 1.5, strum: 'pick', notes: [{ string: 6, fret: 5, finger: 3 }] },
      { id: 'r1-10', beat: 12, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 3, finger: 1 }] },
      { id: 'r1-11', beat: 13, duration: 3, strum: 'pick', tip: '最後は開放弦でカッコよく伸ばそう！', notes: [{ string: 6, fret: 0, finger: 0 }] },
    ],
  },
  {
    id: 'stage1-spider-groove',
    stage: 1,
    stageTitle: 'STAGE 1 · はじめての1音＆リフ',
    title: '指がスイスイ動く！ブルース・ウォーク',
    subtitle: '6弦と5弦を行き来するグルーヴ練習',
    description:
      '隣り合う2本の弦を使った気持ちいいウォーキング・リフ。指をバタバタさせず、フレットの近くに置いておくのがコツです。',
    bpm: 92,
    totalBeats: 16,
    difficulty: 1,
    category: 'riff',
    focusFrets: [0, 5],
    xpReward: 95,
    unlockTip: '親指をネックの裏の真ん中に置くと、人差し指〜薬指がスムーズに広がります。',
    backingStyle: 'blues',
    prerequisiteIds: ['stage1-first-riff'],
    events: [
      { id: 'bw-0', beat: 0, duration: 1, strum: 'pick', tip: '6弦の開放弦からスタート！', notes: [{ string: 6, fret: 0, finger: 0 }] },
      { id: 'bw-1', beat: 1, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 3, finger: 2 }] },
      { id: 'bw-2', beat: 2, duration: 1, strum: 'pick', tip: '5弦へ移動！人差し指(青)で2フレット', notes: [{ string: 5, fret: 2, finger: 1 }] },
      { id: 'bw-3', beat: 3, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 5, finger: 4 }] },
      { id: 'bw-4', beat: 4, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 4, finger: 3 }] },
      { id: 'bw-5', beat: 5, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 2, finger: 1 }] },
      { id: 'bw-6', beat: 6, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 3, finger: 2 }] },
      { id: 'bw-7', beat: 7, duration: 1, strum: 'pick', notes: [{ string: 6, fret: 0, finger: 0 }] },
      // Second bar phrase on A (strings 5 & 4)
      { id: 'bw-8', beat: 8, duration: 1, strum: 'pick', tip: '同じ形で1本下の弦（5弦→4弦）へ！', notes: [{ string: 5, fret: 0, finger: 0 }] },
      { id: 'bw-9', beat: 9, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 3, finger: 2 }] },
      { id: 'bw-10', beat: 10, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 2, finger: 1 }] },
      { id: 'bw-11', beat: 11, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 5, finger: 4 }] },
      { id: 'bw-12', beat: 12, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 4, finger: 3 }] },
      { id: 'bw-13', beat: 13, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 2, finger: 1 }] },
      { id: 'bw-14', beat: 14, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 3, finger: 2 }] },
      { id: 'bw-15', beat: 15, duration: 1, strum: 'pick', notes: [{ string: 5, fret: 0, finger: 0 }] },
    ],
  },

  // ================= STAGE 2: 魔法のオープンコード =================
  {
    id: 'stage2-magic-two',
    stage: 2,
    stageTitle: 'STAGE 2 · 魔法のオープンコード',
    title: '指2本で弾ける！Em → Am7',
    subtitle: '最初のコードチェンジを気持ちよく攻略',
    description:
      'たった2本の指だけで美しい響きが出せる Em と Am7。次のコードの形がフレット上にうっすら予告表示されるので、余裕を持って準備できます！',
    bpm: 78,
    totalBeats: 16,
    difficulty: 2,
    category: 'chord',
    focusFrets: [0, 4],
    xpReward: 110,
    unlockTip: '中指(緑)は「4弦2フレット」に置いたまま！動かさない「軸指（アンカー）」にすると一瞬でチェンジできます。',
    backingStyle: 'acoustic',
    events: makeChordEvents([
      {
        chord: 'Em',
        beats: 4,
        tip: '中指(緑)と薬指(黄)でEm！6弦からジャラーンと弾こう',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
        ],
      },
      {
        chord: 'Am7',
        beats: 4,
        tip: '人差し指(青)を2弦1フレットに足してAm7！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
        ],
      },
      {
        chord: 'Em',
        beats: 4,
        tip: 'もう一度Emへ！リズムを止めずに',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
        ],
      },
      {
        chord: 'Am7',
        beats: 4,
        tip: '最後はゆったりAm7でフィニッシュ！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
        ],
      },
    ]),
  },
  {
    id: 'stage2-wonder-chords',
    stage: 2,
    stageTitle: 'STAGE 2 · 魔法のオープンコード',
    title: '小指と薬指を固定！魔法の4コード',
    subtitle: 'G → Em7 → Cadd9 → Dsus4 で名曲の響き',
    description:
      '1弦・2弦の3フレットに薬指と小指を「接着剤のように固定」したまま弾ける魔法のコード進行！初心者でもプロっぽいキラキラした音が出ます。',
    bpm: 84,
    totalBeats: 16,
    difficulty: 2,
    category: 'chord',
    focusFrets: [0, 4],
    xpReward: 130,
    unlockTip: '薬指(黄)と小指(紫)は全コード共通！人差し指と中指だけを少しずつ動かすのが秘密のワザ。',
    backingStyle: 'acoustic',
    prerequisiteIds: ['stage2-magic-two'],
    events: makeChordEvents([
      {
        chord: 'G',
        beats: 4,
        tip: '薬指・小指を1〜2弦3フレットに固定！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
          { offset: 3, strum: 'up' },
        ],
      },
      {
        chord: 'Em7',
        beats: 4,
        tip: '薬指・小指はそのまま！人差し指と中指を2フレットへ',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
          { offset: 3, strum: 'up' },
        ],
      },
      {
        chord: 'Cadd9',
        beats: 4,
        tip: '人差し指と中指を1本ずつ下の弦へスライド！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
          { offset: 3, strum: 'up' },
        ],
      },
      {
        chord: 'Dsus4',
        beats: 4,
        tip: '人差し指だけ3弦2フレットへ！爽やかな響き！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 2, strum: 'down' },
          { offset: 3, strum: 'up' },
        ],
      },
    ]),
  },

  // ================= STAGE 3: ストローク＆リズム革命 =================
  {
    id: 'stage3-8beat-strum',
    stage: 3,
    stageTitle: 'STAGE 3 · ストローク＆リズム革命',
    title: '定番8ビート「ジャン・ジャカ・ジャカ」',
    subtitle: 'C → G → Am → Fmaj7 の王道ポップ進行',
    description:
      'J-POPや洋楽で何百曲にも使われる最強の8ビート・ストローク！矢印（↓ダウン・↑アップ）の流れに合わせて右手を振り子のように動かしましょう。',
    bpm: 92,
    totalBeats: 16,
    difficulty: 3,
    category: 'rhythm',
    focusFrets: [0, 4],
    xpReward: 150,
    unlockTip: '右手は止めずにずっと上下に振り続ける「空振り（カラピッキング）」を意識するとリズムが劇的に安定します！',
    backingStyle: 'acoustic',
    events: makeChordEvents([
      {
        chord: 'C',
        beats: 4,
        tip: '↓ ↓↑ ↑↓↑ のリズムに乗ろう！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down' },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down' },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'G',
        beats: 4,
        tip: 'Gにチェンジ！右手の振り子をキープ',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down' },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down' },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'Am',
        beats: 4,
        tip: 'Amへ！手首の力を抜いて軽やかに',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down' },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down' },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'Fmaj7',
        beats: 4,
        tip: 'バレー不要のオシャレなFmaj7！1弦は開放でOK',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down' },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down' },
          { offset: 3.5, strum: 'up' },
        ],
      },
    ]),
  },
  {
    id: 'stage3-percussive-groove',
    stage: 3,
    stageTitle: 'STAGE 3 · ストローク＆リズム革命',
    title: 'キレ抜群！ブラッシング・グルーヴ',
    subtitle: '「チャッ！」のミュート音でプロっぽく',
    description:
      '2拍目と4拍目に「×（チャッ！）」というパーカッシブなミュート音を入れると、アコギ1本でドラムが入ったようにノリノリになります！',
    bpm: 96,
    totalBeats: 16,
    difficulty: 3,
    category: 'rhythm',
    focusFrets: [0, 4],
    xpReward: 165,
    unlockTip: '「×」の瞬間は右手の側面で弦に軽く触れながらダウンストローク！スネアドラムのような気持ちいい音が出ます。',
    backingStyle: 'funk',
    prerequisiteIds: ['stage3-8beat-strum'],
    events: makeChordEvents([
      {
        chord: 'Em',
        beats: 4,
        tip: '1拍目ジャン → 2拍目チャッ(×)！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down', mute: true },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down', mute: true },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'C',
        beats: 4,
        tip: 'Cでも同じグルーヴでノろう！',
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down', mute: true },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down', mute: true },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'G',
        beats: 4,
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down', mute: true },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down', mute: true },
          { offset: 3.5, strum: 'up' },
        ],
      },
      {
        chord: 'D',
        beats: 4,
        pattern: [
          { offset: 0, strum: 'down' },
          { offset: 1, strum: 'down', mute: true },
          { offset: 1.5, strum: 'up' },
          { offset: 2.5, strum: 'up' },
          { offset: 3, strum: 'down', mute: true },
          { offset: 3.5, strum: 'up' },
        ],
      },
    ]),
  },

  // ================= STAGE 4: アルペジオの魔法 =================
  {
    id: 'stage4-starlight-arp',
    stage: 4,
    stageTitle: 'STAGE 4 · アルペジオの魔法',
    title: '星空のアルペジオ（Em → C → G → D）',
    subtitle: '1音ずつ美しく響かせるフィンガーピッキング',
    description:
      'コードを左手で押さえたまま、1本ずつ弦を弾くだけで映画のサントラのような美しい響きに。音の余韻（サステイン）を楽しみましょう。',
    bpm: 82,
    totalBeats: 16,
    difficulty: 3,
    category: 'arpeggio',
    focusFrets: [0, 4],
    xpReward: 170,
    unlockTip: '左手の指を「立てて」押さえると、隣の弦に触れずにすべての音がキラキラ響きます！',
    backingStyle: 'lofi',
    events: [
      // Em (beats 0-3.5)
      { id: 'a1-0', beat: 0, duration: 1, strum: 'arp', chordName: 'Em', tip: 'Emを押さえたまま6→3→2→1弦へ！', notes: [{ string: 6, fret: 0, finger: 0 }] },
      { id: 'a1-1', beat: 0.5, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 4, fret: 2, finger: 3 }] },
      { id: 'a1-2', beat: 1, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-3', beat: 1.5, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 2, fret: 0, finger: 0 }] },
      { id: 'a1-4', beat: 2, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 1, fret: 0, finger: 0 }] },
      { id: 'a1-5', beat: 2.5, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 2, fret: 0, finger: 0 }] },
      { id: 'a1-6', beat: 3, duration: 1, strum: 'arp', chordName: 'Em', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-7', beat: 3.5, duration: 0.5, strum: 'arp', chordName: 'Em', notes: [{ string: 4, fret: 2, finger: 3 }] },
      // C (beats 4-7.5)
      { id: 'a1-8', beat: 4, duration: 1, strum: 'arp', chordName: 'C', tip: 'Cにチェンジ！5弦のルート音から', notes: [{ string: 5, fret: 3, finger: 3 }] },
      { id: 'a1-9', beat: 4.5, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 4, fret: 2, finger: 2 }] },
      { id: 'a1-10', beat: 5, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-11', beat: 5.5, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 2, fret: 1, finger: 1 }] },
      { id: 'a1-12', beat: 6, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 1, fret: 0, finger: 0 }] },
      { id: 'a1-13', beat: 6.5, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 2, fret: 1, finger: 1 }] },
      { id: 'a1-14', beat: 7, duration: 1, strum: 'arp', chordName: 'C', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-15', beat: 7.5, duration: 0.5, strum: 'arp', chordName: 'C', notes: [{ string: 4, fret: 2, finger: 2 }] },
      // G (beats 8-11.5)
      { id: 'a1-16', beat: 8, duration: 1, strum: 'arp', chordName: 'G', tip: 'Gへ！低音の6弦3フレットを響かせて', notes: [{ string: 6, fret: 3, finger: 2 }] },
      { id: 'a1-17', beat: 8.5, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 4, fret: 0, finger: 0 }] },
      { id: 'a1-18', beat: 9, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-19', beat: 9.5, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 2, fret: 3, finger: 3 }] },
      { id: 'a1-20', beat: 10, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 1, fret: 3, finger: 4 }] },
      { id: 'a1-21', beat: 10.5, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 2, fret: 3, finger: 3 }] },
      { id: 'a1-22', beat: 11, duration: 1, strum: 'arp', chordName: 'G', notes: [{ string: 3, fret: 0, finger: 0 }] },
      { id: 'a1-23', beat: 11.5, duration: 0.5, strum: 'arp', chordName: 'G', notes: [{ string: 4, fret: 0, finger: 0 }] },
      // D (beats 12-15.5)
      { id: 'a1-24', beat: 12, duration: 1, strum: 'arp', chordName: 'D', tip: '最後はD！4弦の開放弦から美しく締めよう', notes: [{ string: 4, fret: 0, finger: 0 }] },
      { id: 'a1-25', beat: 12.5, duration: 1, strum: 'arp', chordName: 'D', notes: [{ string: 3, fret: 2, finger: 1 }] },
      { id: 'a1-26', beat: 13, duration: 1, strum: 'arp', chordName: 'D', notes: [{ string: 2, fret: 3, finger: 3 }] },
      { id: 'a1-27', beat: 13.5, duration: 1, strum: 'arp', chordName: 'D', notes: [{ string: 1, fret: 2, finger: 2 }] },
      { id: 'a1-28', beat: 14, duration: 2, strum: 'down', chordName: 'D', notes: CHORDS.D },
    ],
  },

  // ================= STAGE 5: ペンタトニック＆ソロ入門 =================
  {
    id: 'stage5-am-pentatonic',
    stage: 5,
    stageTitle: 'STAGE 5 · ペンタトニック＆アドリブ入門',
    title: '世界一使える！Amペンタトニック・ソロ',
    subtitle: '5〜8フレットの「魔法のボックス」をマスター',
    description:
      'ロック・ポップス・ブルースの名ソロの8割はこの形から生まれています！5フレットに人差し指をセットして、歌うようにソロを弾いてみましょう。',
    bpm: 90,
    totalBeats: 16,
    difficulty: 4,
    category: 'solo',
    focusFrets: [4, 9],
    xpReward: 200,
    unlockTip: '5フレット=人差し指(青)、7フレット=薬指(黄)、8フレット=小指(紫) の「1フレット1指」ルールが超ラク！',
    backingStyle: 'blues',
    events: [
      { id: 'p1-0', beat: 0, duration: 1, strum: 'pick', tip: '3弦5フレットから歌い出そう！', notes: [{ string: 3, fret: 5, finger: 1 }] },
      { id: 'p1-1', beat: 1, duration: 1, strum: 'pick', notes: [{ string: 3, fret: 7, finger: 3 }] },
      { id: 'p1-2', beat: 2, duration: 1, strum: 'pick', notes: [{ string: 2, fret: 5, finger: 1 }] },
      { id: 'p1-3', beat: 3, duration: 1, strum: 'pick', tip: '小指(紫)で8フレット！', notes: [{ string: 2, fret: 8, finger: 4 }] },
      { id: 'p1-4', beat: 4, duration: 1.5, strum: 'pick', tip: '1弦5フレットがAmの主音(A)！', notes: [{ string: 1, fret: 5, finger: 1 }] },
      { id: 'p1-5', beat: 5.5, duration: 0.5, strum: 'pick', notes: [{ string: 1, fret: 8, finger: 4 }] },
      { id: 'p1-6', beat: 6, duration: 2, strum: 'pick', notes: [{ string: 1, fret: 5, finger: 1 }] },
      // Descending cool blues phrase
      { id: 'p1-7', beat: 8, duration: 0.5, strum: 'pick', tip: '後半はカッコよく駆け降りよう！', notes: [{ string: 2, fret: 8, finger: 4 }] },
      { id: 'p1-8', beat: 8.5, duration: 0.5, strum: 'pick', notes: [{ string: 2, fret: 5, finger: 1 }] },
      { id: 'p1-9', beat: 9, duration: 1, strum: 'pick', notes: [{ string: 3, fret: 7, finger: 3 }] },
      { id: 'p1-10', beat: 10, duration: 1, strum: 'pick', notes: [{ string: 3, fret: 5, finger: 1 }] },
      { id: 'p1-11', beat: 11, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 7, finger: 3 }] },
      { id: 'p1-12', beat: 12, duration: 1, strum: 'pick', notes: [{ string: 4, fret: 5, finger: 1 }] },
      { id: 'p1-13', beat: 13, duration: 3, strum: 'pick', tip: '4弦7フレット(A)でビシッと決める！', notes: [{ string: 4, fret: 7, finger: 3 }] },
    ],
  },
];
