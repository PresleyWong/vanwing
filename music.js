// The music, made in code: a theme for the pages and one for each kind of place. Every theme has four layers. The chords are always there, a tune comes and goes,
// a pulse joins when the ships are near each other, and drums when the battle is hot. On the enemy's turn the tune stops and the chords turn dark.
// Everything changes on a beat. All melodies are our own; the first line of front, LINE, comes back in space and at the end of a battle.
// chords: steps of the scale, one for each bar. tunes: [when, which step of the scale, how long], in eighths over four bars. Patterns: 16 steps in a bar, X loud, x soft
const LINE = [[0, 0, 2], [2, 2, 2], [4, 5, 4], [8, 4, 4], [12, 1, 2], [14, 2, 2], [16, 3, 2], [18, 7, 4], [22, 6, 2], [24, 4, 7]];
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
export const THEMES = {
  front: { bpm: 76, root: 62, scale: MAJOR, cut: 900, lead: 'horn', chords: [[0, 2, 3, 4], [5, 3, 0, 4], [3, 0, 1, 4], [0, 5, 1, 3]], dark: [[5, 3, 1, 5]],
    tunes: [LINE, [[0, 4, 3], [3, 5, 1], [4, 2, 4], [10, 3, 2], [12, 4, 4], [16, 2, 2], [18, 1, 2], [20, 2, 3], [24, 1, 6]], [[2, 7, 3], [6, 6, 2], [8, 4, 5], [16, 5, 3], [20, 3, 3], [24, 4, 7]]],
    bass: 'X.......x.....x.', low: 'X...............', tap: '................', hat: '................', foe: 'X.......X.......' },
  space: { bpm: 70, root: 62, scale: MINOR, cut: 720, lead: 'glass', chords: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 2, 3, 0], [0, 2, 3, 5]], dark: [[0, 5, 0, 3], [0, 3, 0, 5]],
    tunes: [LINE, [[0, 4, 4], [6, 3, 2], [8, 2, 6], [16, 4, 2], [18, 7, 5], [24, 6, 3], [28, 4, 4]], [[4, 7, 4], [12, 6, 3], [16, 4, 6], [24, 2, 3], [28, 1, 4]], [[0, 2, 2], [2, 4, 5], [10, 6, 5], [18, 5, 2], [20, 4, 3], [24, 3, 7]]],
    bass: 'X..x..x.X..x..x.', low: 'X.......X.....x.', tap: '....x.......x..x', hat: '..x...x...x...x.', foe: 'X...x...X...x.x.' },
  wilds: { bpm: 84, root: 55, scale: MAJOR, cut: 1000, lead: 'wood', chords: [[0, 4, 5, 3], [0, 3, 1, 4], [5, 3, 0, 4], [1, 5, 3, 0]], dark: [[5, 1, 5, 2], [1, 5, 1, 2]],
    tunes: [[[0, 7, 1], [1, 8, 1], [2, 9, 3], [6, 7, 2], [8, 8, 2], [10, 6, 4], [16, 5, 1], [17, 7, 1], [18, 9, 4], [24, 8, 2], [26, 7, 5]], [[0, 9, 3], [3, 8, 1], [4, 7, 4], [10, 5, 1], [11, 7, 1], [12, 8, 4], [16, 9, 2], [18, 11, 3], [22, 9, 2], [24, 8, 6]], [[2, 4, 1], [3, 5, 1], [4, 7, 4], [12, 9, 1], [13, 8, 1], [14, 7, 2], [18, 5, 2], [20, 7, 3], [24, 6, 2], [26, 7, 5]]],
    bass: 'X.....x.X..x....', low: 'X..x..X.....X...', tap: '..x...x..x..x.x.', hat: 'x.x.x.x.x.x.x.x.', foe: 'X..x..X.X..x..x.' },
  city: { bpm: 92, root: 57, scale: DORIAN, cut: 1050, lead: 'wire', chords: [[0, 3, 0, 6], [2, 3, 0, 4], [0, 6, 3, 4], [4, 2, 6, 0]], dark: [[0, 4, 0, 1], [0, 1, 4, 0]],
    tunes: [[[0, 7, 1], [2, 7, 1], [3, 9, 3], [8, 8, 2], [11, 7, 1], [12, 5, 3], [16, 7, 1], [18, 9, 1], [19, 11, 4], [24, 10, 2], [26, 8, 5]], [[1, 4, 1], [2, 6, 1], [3, 7, 4], [10, 9, 1], [11, 8, 4], [16, 6, 3], [20, 7, 1], [21, 8, 2], [24, 9, 6]], [[0, 11, 3], [4, 9, 2], [7, 8, 5], [16, 9, 3], [20, 8, 1], [21, 6, 2], [24, 7, 7]]],
    bass: 'X..x..X...x.X...', low: 'X...X...X...X...', tap: '....X.......X...', hat: '..x...x...x...xx', foe: 'X.x.X.x.X.x.X.x.' },
  hostile: { bpm: 64, root: 62, scale: PHRYGIAN, cut: 620, lead: 'reed', chords: [[0, 1, 0, 6], [0, 5, 1, 0], [3, 1, 6, 0], [0, 3, 5, 1]], dark: [[0, 1, 0, 0], [0, 6, 1, 0]],
    tunes: [[[0, 0, 5], [6, 1, 2], [8, 2, 4], [14, 1, 2], [16, 0, 6], [24, -1, 3], [28, 0, 4]], [[2, 4, 4], [8, 3, 5], [16, 2, 2], [18, 1, 5], [24, 0, 7]], [[0, 2, 3], [4, 4, 4], [12, 5, 3], [16, 4, 5], [24, 1, 3], [28, 0, 4]]],
    bass: 'X.......X..x..x.', low: 'X.....x.X.......', tap: '...x......x...x.', hat: '....x.......x...', foe: 'X..X....X..X..x.' },
};
const PLACES = { city: 'city', port: 'city', inside: 'city', fortress: 'hostile', alien: 'hostile' };
export const themeOf = b => PLACES[b.look] ?? PLACES[b.place] ?? (b.place === 'space' ? 'space' : 'wilds');
// How hot the battle is. 1: ships are close enough to fight. 2: most of yours are in the thick of it, or it is close to the end: a boss below half, or few of yours left
export function heat(b, dist) {
  const [own, foes] = ['player', 'enemy'].map(team => b.units.filter(u => u.team === team)), up = list => list.filter(u => u.hp > 0), near = up(own).map(u => Math.min(99, ...up(foes).map(e => dist(u, e)))), badly = up(own).filter(u => u.hp < u.maxHp * .3).length >= 2, boss = up(foes).some(u => u.maxHp >= 12000 && u.hp < u.maxHp * .5);
  if (near.filter(n => n <= 2).length > Math.max(2, own.length * .6) || (Math.min(99, ...near) <= 3 && (boss || badly || up(own).length <= own.length / 2))) return 2;
  return Math.min(99, ...near) <= 4 ? 1 : 0;
}

const hertz = m => 440 * 2 ** ((m - 69) / 12), any = list => list[Math.floor(Math.random() * list.length)];
export const pitchOf = ({ root, scale }, n) => root + scale[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
// The notes of a chord on this step of the scale, all within one octave from D3, and a fourth note for colour if it rubs against none of them
export function chordOf(theme, step) { const fold = m => 50 + ((m - 50) % 12 + 12) % 12, main = [0, 2, 4].map(n => fold(pitchOf(theme, step + n))), more = [8, 6].map(n => fold(pitchOf(theme, step + n))).find(m => main.every(x => ![1, 11].includes(Math.abs(m - x)))); return [...main, ...(more ? [more] : [])]; }
// A tune note half a step from a note of the chord moves onto it
export function settle(note, chord) { const off = chord.map(m => ((m - note) % 12 + 12) % 12); return chord.length && !off.includes(0) ? note + (off.includes(1) ? 1 : off.includes(11) ? -1 : 0) : note; }

// A choir of strings at 220 Hz: three slightly different pitches on each side, in a loop of two seconds. One copy at another speed for each note costs a phone far less than six tones
let choir; function strings(ctx) {
  if (choir?.sampleRate === ctx.sampleRate) return choir; const rate = ctx.sampleRate, wave = Float32Array.from({ length: 2049 }, (_, i) => { let v = 0; for (let h = 1; h <= 14; h++) v += Math.sin(i / 2048 * 2 * Math.PI * h) / h; return v; }); choir = new AudioBuffer({ numberOfChannels: 2, length: rate * 2, sampleRate: rate });
  [[219.5, 220, 221], [219, 220, 220.5]].forEach((pitches, c) => { const d = choir.getChannelData(c); pitches.forEach((f, n) => { for (let i = 0; i < d.length; i++) { const x = (f * i / rate + n * .31 + c * .17) % 1 * 2048, k = Math.floor(x); d[i] += (wave[k] + (wave[k + 1] - wave[k]) * (x - k)) / 3; } }); }); return choir;
}

// One theme while it plays. Call plan() often: it writes down the notes up to a moment a little ahead
const LOUD = { pad: 1, tune: 1.7, pulse: 1.5, drums: 1.3 };
const FORM = ['tune', 'rest', 'spark', 'tune', 'spark', 'rest'];   // eight bars each
export class Piece {
  constructor(synth, name, at) {
    this.synth = synth; this.theme = THEMES[name]; this.name = name; this.next = at; this.step = this.bar = 0; this.heat = this.wanted = 0; this.calm = 0; this.mood = this.turn = 'player'; const { ctx } = synth, beat = this.beat = 60 / this.theme.bpm;
    this.out = new GainNode(ctx, { gain: 0 }); this.out.gain.setTargetAtTime(1, at, .5); this.out.connect(synth.music); this.layers = {}; for (const k of ['pad', 'tune', 'pulse', 'drums']) { const g = this.layers[k] = new GainNode(ctx, { gain: k === 'pad' || k === 'tune' ? LOUD[k] : 0 }); g.connect(this.out); }
    this.delay = new DelayNode(ctx, { maxDelayTime: 2, delayTime: beat * .75 }); const again = new GainNode(ctx, { gain: .34 }), soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500 }); this.layers.tune.connect(this.delay).connect(soft).connect(again).connect(this.delay); again.connect(this.out);
  }
  stop(at) { this.out.gain.cancelScheduledValues(at); this.out.gain.setTargetAtTime(0, at, .3); }
  drop() { this.out.disconnect(); this.delay.disconnect(); }
  plan(now, until) {
    if (this.next < now) { this.next = now + .05; }   // the page was busy: go on from here, not all the missed notes at once
    while (this.next < until) { this.tick(this.next); this.next += this.beat / 4; if (++this.step === 16) { this.step = 0; this.bar++; } }
  }
  fade(k, on, at) { this.layers[k].gain.setTargetAtTime(on ? LOUD[k] : 0, at, on ? .4 : .25); }
  tick(at) {
    const T = this.theme, { step } = this, len = this.beat * 4;
    if (step % 4 === 0) {
      let turned = false; if (this.turn !== this.mood) { this.mood = this.turn; turned = true; this.cut?.gain.setTargetAtTime(0, at, .15); this.step = 0; this.bar = Math.ceil(this.bar / 4) * 4; }
      if (this.wanted >= this.heat) this.calm = 0; else if (step === 0) this.calm++;   // it cools down only after four quiet bars
      const h = this.wanted > this.heat || this.calm > 4 ? this.wanted : this.heat; if (h !== this.heat || turned) { this.heat = h; this.calm = 0; this.fade('tune', this.mood === 'player', at); this.fade('pulse', h > 0 || this.mood === 'enemy', at); this.fade('drums', h > 1, at); }
    }
    const s = this.step, foe = this.mood === 'enemy', part = FORM[Math.floor(this.bar / 8) % FORM.length], rest = part === 'rest';
    if (s === 0) {
      if (this.bar % 4 === 0) { this.line = any((foe ? T.dark : T.chords).filter(x => x !== this.line || (foe ? T.dark : T.chords).length < 2)); const more = T.tunes.filter(x => x !== this.tune); if (this.bar % 8 === 0 || Math.random() < .6) this.tune = any(more); this.high = Math.random() < .25 ? 7 : 0; }
      this.chord = chordOf(T, this.line[this.bar % 4]); this.ground = this.low(this.line[this.bar % 4]); this.pad(at, len, foe);
    }
    const loud = c => c === 'X' ? 1 : c === 'x' ? .55 : 0, hit = pattern => loud(pattern[s]);
    if (!foe && part === 'tune' && s % 2 === 0) for (const [when, n, long] of this.tune) if (when === (this.bar % 4) * 8 + s / 2) this.sing(T.lead, settle(pitchOf(T, n + (T.lead === 'horn' || T.lead === 'reed' ? 0 : this.high)), this.chord), at, long * this.beat / 2);
    if (!foe && part !== 'tune' && s % (rest ? 4 : 2) === 0 && Math.random() < (rest ? .16 : .5)) this.sing('glass', this.chord[(s / 2 + this.bar) % this.chord.length] + (Math.random() < .3 ? 24 : 12), at, .8, rest ? .7 : .55);
    if ((this.heat > 0 || foe) && !(rest && !foe && this.heat < 2)) { const v = hit(foe ? T.foe : T.bass); if (v) this.pluck(this.ground + (!foe && v < 1 && this.bar % 2 ? 7 : 0), at, v); if (this.heat > 0 && !foe) { const t = hit(T.tap); if (t) this.tap(at, t * .7); } }
    if (this.heat > 1 && (foe || !rest)) { const l = hit(T.low), h = hit(T.hat), t = foe && hit(T.tap); if (l) this.drum(at, l); if (h) this.hat(at, h); if (t) this.tap(at, t); if (this.bar % 8 === 7 && s >= 12) this.drum(at, .35 + (s - 12) * .1, 1.5); }
  }
  low(n) { let m = pitchOf(this.theme, n); while (m > 47) m -= 12; while (m < 36) m += 12; return m; }

  // ---------- Instruments ----------
  pad(at, len, foe) {   // soft chords that open and close a little, and a deep note below
    const { ctx } = this.synth, cut = this.cut = new GainNode(ctx); cut.connect(this.layers.pad); const end = at + len * 1.35, notes = foe ? this.chord.slice(0, 3) : this.chord;
    const f = new BiquadFilterNode(ctx, { type: 'lowpass', Q: .4 }), g = new GainNode(ctx, { gain: 0 }), top = this.theme.cut * (foe ? .7 : 1 + this.heat * .25); f.frequency.automationRate = 'k-rate'; f.frequency.setValueAtTime(top * .7, at); f.frequency.linearRampToValueAtTime(top * (1.1 + Math.random() * .5), at + len * .6); f.frequency.linearRampToValueAtTime(top * .6, end);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.03, at + len * .3); g.gain.setValueAtTime(.03, at + len * .85); g.gain.linearRampToValueAtTime(0, end); f.connect(g).connect(cut); const buffer = strings(ctx);
    for (const m of notes) { const o = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: hertz(m) / 220 }); o.connect(f); o.start(at, Math.random() * 2); o.stop(end); }
    this.synth.voice({ wave: 'triangle', cut: 260, f: [hertz(this.ground)], when: at, rise: len * .2, hold: len * .55, dur: len * .5, vol: .065, out: cut });
  }
  sing(how, note, at, long, vol = 1) {
    const f = [hertz(note)], o = { when: at, out: this.layers.tune, side: how === 'glass' ? Math.random() * .8 - .4 : .1 }, v = x => this.synth.voice({ ...o, f, ...x });
    if (how === 'glass') { v({ dur: Math.max(1.1, long), vol: .1 * vol }); v({ f: [f[0] * 2.01], dur: .5, vol: .028 * vol }); }
    if (how === 'wood') { v({ wave: 'triangle', dur: .6, vol: .15 }); v({ f: [f[0] * 3.98], dur: .07, vol: .035 }); }
    if (how === 'wire') { v({ wave: 'sawtooth', cut: 1500, rise: .012, hold: long * .3, dur: .5, vol: .085 }); v({ dur: .7, vol: .045 }); }
    if (how === 'horn') { v({ wave: 'sawtooth', cut: 1200, rise: .09, hold: long * .55, dur: Math.max(.5, long * .7), vol: .068 }); v({ rise: .08, hold: long * .5, dur: .9, vol: .045 }); }
    if (how === 'reed') { v({ wave: 'triangle', cut: 1500, rise: .14, hold: long * .5, dur: Math.max(.6, long * .7), vol: .085 }); v({ f: [f[0] / 2], rise: .2, hold: long * .5, dur: .8, vol: .04 }); }
  }
  pluck(note, at, v) { this.synth.voice({ wave: 'sawtooth', cut: 620, f: [hertz(note)], when: at, rise: .012, hold: .04, dur: .34, vol: .13 * v, out: this.layers.pulse }); this.synth.voice({ f: [hertz(note)], when: at, rise: .012, hold: .04, dur: .3, vol: .07 * v, out: this.layers.pulse }); }
  drum(at, v, up = 1) { this.synth.voice({ f: [118 * up, 46 * up], when: at, dur: .42, vol: .26 * v, out: this.layers.drums }); this.synth.voice({ noise: 'lowpass', f: [900, 140], when: at, dur: .14, vol: .13 * v, out: this.layers.drums }); }
  tap(at, v) { const wood = this.theme.lead === 'wood'; this.synth.voice(wood ? { wave: 'triangle', f: [620, 480], when: at, dur: .09, vol: .06 * v, side: .3, out: this.layers.pulse } : { noise: 'bandpass', f: [1500, 900], q: .8, when: at, dur: .13, vol: .11 * v, side: -.2, out: this.layers.pulse }); }
  hat(at, v) { this.synth.voice({ noise: 'bandpass', f: [5200, 4600], q: .7, when: at, dur: .06, vol: .05 * v, side: .35, out: this.layers.drums }); }
}

// The end of a battle: LINE once more, bright and with drums after a win, slow and in minor after a defeat
export function ending(synth, won, out) {
  const theme = { root: 62, scale: won ? MAJOR : MINOR }, now = synth.ctx.currentTime + .05, e = won ? .24 : .4, say = o => synth.voice({ out, ...o });
  const tune = won ? [[0, 0, 1], [1, 2, 1], [2, 5, 2], [4, 4, 2], [6, 7, 2], [8, 6, 1], [9, 5, 1], [10, 6, 2], [12, 7, 6]] : [[0, 4, 2], [2, 2, 2], [4, 1, 4], [8, 3, 2], [10, 2, 2], [12, 0, 6]], chords = won ? [[0, 0, 4], [4, 3, 4], [8, 4, 4], [12, 0, 9]] : [[0, 0, 4], [4, 5, 4], [8, 3, 4], [12, 0, 9]];
  const at = chords.map(([w]) => w), of = w => chordOf(theme, chords[at.findLastIndex(x => x <= w)][1]);
  for (const [w, n, long] of tune) { const f = hertz(settle(pitchOf(theme, n), of(w).slice(0, 3))), when = now + w * e; say({ wave: 'sawtooth', cut: won ? 1300 : 700, f: [f], when, rise: won ? .03 : .1, hold: long * e * .6, dur: long * e * .8 + .3, vol: won ? .11 : .1 }); say({ wave: 'triangle', f: [won ? f * 2 : f / 2], when, rise: .03, hold: long * e * .4, dur: .9, vol: won ? .045 : .07 }); }
  for (const [w, n, long] of chords) { for (const [i, m] of chordOf(theme, n).slice(0, 3).entries()) say({ wave: 'sawtooth', cut: won ? 800 : 460, f: [hertz(m)], when: now + w * e, rise: won ? .06 : .3, hold: long * e * .6, dur: long * e * .6 + .4, vol: .055, side: i * .5 - .5 }); let g = pitchOf(theme, n); while (g > 47) g -= 12; say({ wave: 'triangle', cut: 320, f: [hertz(g)], when: now + w * e, rise: .03, hold: long * e * .5, dur: long * e * .6 + .3, vol: .16 }); }
  for (const w of won ? [0, 4, 8, 10, 11, 12] : [0, 12]) { say({ f: [118, 44], when: now + w * e, dur: .6, vol: won ? .34 : .26 }); say({ noise: 'lowpass', f: [won ? 1500 : 600, 120], when: now + w * e, dur: .3, vol: .13 }); }
}
