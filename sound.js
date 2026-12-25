// Every sound is made here in code: no audio files. play('beam', size, side) plays one; size is the ship's radius
// (big ships sound deeper) and side runs from -1 (left) to 1 (right).
import { Piece, ending } from './music.js';

const pitch = size => Math.min(1.4, Math.max(.6, 36 / size));
// The echo of each place: how long it rings in seconds, how fast it dies, how loud it is, how bright (0 to 1), and single echoes off walls or slopes [after, how strong]
const ECHO = {
  space: [.5, 5, .05, .12, []], fortress: [1.5, 3, .2, .5, [[.05, .5], [.11, .4]]], alien: [2.4, 2.5, .2, .1, []], inside: [2.2, 3, .2, .3, [[.24, .4]]],
  mountains: [3, 2.6, .3, .25, [[.38, .8], [.74, .5], [1.2, .3]]], island: [1.8, 4, .16, .2, [[.42, .4]]], jungle: [.8, 4, .14, .1, []], tundra: [1.6, 3.5, .12, .12, [[.6, .3]]], desert: [1.6, 5, .13, .2, [[.55, .4]]], ocean: [1.2, 5, .1, .15, []], port: [1.3, 3.5, .22, .45, [[.13, .6], [.3, .4]]], city: [1.7, 3.5, .25, .35, [[.16, .7], [.29, .5], [.47, .3]]],
};

export class Synth {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx;
    const limit = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 8, attack: .003, release: .2 }); 
    const edge = new WaveShaperNode(ctx, { curve: Float32Array.from({ length: 1025 }, (_, i) => { const v = i / 256 - 2, a = Math.abs(v); return a < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((a - .7) / .28)); }) }); limit.connect(new GainNode(ctx, { gain: .5 })).connect(edge).connect(out);   // rounds off the loudest peaks, so nothing ever crackles
    this.master = new GainNode(ctx, { gain: .8 }); this.master.connect(limit);
    const n = this.noiseData = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate }), a = n.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    this.hall = this.ring([1.7, 3, .3, .45, []]).room; this.duck = new GainNode(ctx); this.duck.connect(this.master); this.music = this.bus(this.duck, this.hall, .3); this.music.gain.value = .62;   // how loud all music is
    this.place('space');
  }
  bus(to, room, wet) { const g = new GainNode(this.ctx), w = new GainNode(this.ctx, { gain: wet }); g.connect(to); g.connect(w); w.connect(room); return g; }
  // An echo made of noise that dies away
  ring([seconds, fall, wet, bright, walls]) {
    const { ctx } = this, rate = ctx.sampleRate, buffer = new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(rate * seconds), sampleRate: rate });
    for (let c = 0; c < 2; c++) { const d = buffer.getChannelData(c); let last = 0; for (let i = 0; i < d.length; i++) { last += (Math.random() * 2 - 1 - last) * bright; d[i] = last * (1 - i / d.length) ** fall; } for (const [t, k] of walls) for (let i = 0, from = Math.floor(rate * (t + c * .013)); i < rate * .05; i++) d[from + i] += d[i] * k * 1.6; }
    const room = new ConvolverNode(ctx, { buffer }); room.connect(this.master); return { room, wet };
  }
  // The echo of the place where the battle is. The old one rings out first
  place(name) { const old = this.echo; if (old?.name === name) return; this.echo = { name, ...this.ring(ECHO[name] ?? ECHO.space) }; this.fresh(); if (old) setTimeout(() => old.room.disconnect(), 3000); }
  fresh() { this.fx = this.bus(this.master, this.echo.room, this.echo.wet); this.stage = this.bus(this.master, this.hall, .3); }
  // Cut off whatever effects are still ringing
  hush() { const old = [this.fx, this.stage]; for (const x of old) x.gain.setTargetAtTime(0, this.ctx.currentTime, .04); setTimeout(() => old.forEach(x => x.disconnect()), 400); this.fresh(); }
  // The music steps back for a moment, so a shot or a blast is heard
  dip(to, seconds) { const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + seconds, .5); }

  // One building block: a tone (wave) or noise that slides from f[0] to f[1] and fades out
  voice({ wave = 'sine', noise, f, cut, q = 1, at = 0, dur = .3, rise = .005, hold = 0, vol = .2, side = 0, out = this.fx, when }) {
    const { ctx } = this, t = when ?? ctx.currentTime + at, end = t + rise + hold + dur, [f0, f1 = f0] = f;
    const src = noise ? new AudioBufferSourceNode(ctx, { buffer: this.noiseData, loop: true }) : new OscillatorNode(ctx, { type: wave }), slide = p => { if (f0 === f1) return void (p.value = f0); p.automationRate = 'k-rate'; p.setValueAtTime(f0, t); p.exponentialRampToValueAtTime(f1, end); };   // k-rate: worked out a few hundred times a second, not for every sample, which costs much less
    let last = src;
    if (noise) { const b = new BiquadFilterNode(ctx, { type: noise, Q: q }); slide(b.frequency); last = last.connect(b); } else slide(src.frequency);
    if (cut) last = last.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: q }));
    const g = new GainNode(ctx, { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.setValueAtTime(vol, t + rise + hold); g.gain.exponentialRampToValueAtTime(vol * .02, end); g.gain.linearRampToValueAtTime(0, end + .015);
    last.connect(g).connect(new StereoPannerNode(ctx, { pan: side })).connect(out); src.start(t, noise ? Math.random() * 1.5 : 0); src.stop(end + .02);
  }
  notes(list, gap, o) { list.forEach((f, i) => this.voice({ ...o, f: [f], at: i * gap })); }

  // ---------- Menus ----------
  click() { this.voice({ wave: 'triangle', f: [620, 480], dur: .06, vol: .32 }); }
  select() { this.notes([587, 880], .06, { wave: 'triangle', dur: .13, vol: .255 }); }
  back() { this.voice({ wave: 'triangle', f: [440, 290], dur: .11, vol: .306 }); }
  no() { this.notes([175, 165], .1, { wave: 'square', cut: 900, dur: .09, vol: .182 }); }
  lock() { this.notes([1175, 1175, 1568], .07, { wave: 'square', cut: 2600, dur: .06, vol: .153 }); }
  alert() { this.notes([740, 554, 740, 554], .13, { wave: 'square', cut: 1800, dur: .13, vol: .144 }); }
  repair() { this.notes([523, 659, 784, 1047], .08, { dur: .35, vol: .15 }); }
  turn(team) { if (team === 'player') this.notes([294, 440, 587], .12, { wave: 'triangle', dur: .5, vol: .2 }); else this.notes([147, 139], .22, { wave: 'sawtooth', cut: 700, dur: .6, vol: .24 }); }
  victory() { ending(this, true, this.stage); }
  defeat() { ending(this, false, this.stage); }

  // ---------- Ships ----------
  engine(size, seconds) { const p = pitch(size); this.voice({ noise: 'lowpass', f: [260 * p, 620 * p], rise: .12, hold: Math.max(0, seconds - .15), dur: .35, vol: .3 }); this.voice({ wave: 'sawtooth', cut: 260, f: [62 * p, 82 * p], rise: .12, hold: Math.max(0, seconds - .15), dur: .35, vol: .16 }); }
  charge(size, side) { const p = pitch(size); this.voice({ wave: 'sawtooth', cut: 1500, f: [90 * p, 520 * p], rise: .4, dur: .12, vol: .12, side }); }
  beam(size, side) { const p = pitch(size); this.dip(.6, .6); for (const f of [168, 171.5]) this.voice({ wave: 'sawtooth', cut: 1500, f: [f * p, 104 * p], hold: .3, dur: .5, vol: .15, side }); this.voice({ f: [1500 * p, 760 * p], hold: .2, dur: .45, vol: .05, side }); this.voice({ noise: 'bandpass', f: [2600 * p, 700 * p], hold: .2, dur: .5, vol: .22, side }); this.voice({ f: [110 * p, 46], dur: .4, vol: .3, side }); }
  shell(size, side) { const p = pitch(size); this.dip(.65, .3); this.voice({ wave: 'square', cut: 2400, f: [880 * p, 130 * p], dur: .15, vol: .32, side }); this.voice({ noise: 'lowpass', f: [3200 * p, 300], dur: .12, vol: .6, side }); this.voice({ f: [150 * p, 50], dur: .16, vol: .6, side }); }
  missile(size, side) { const p = pitch(size); this.dip(.65, .5); this.voice({ noise: 'bandpass', f: [500 * p, 2300 * p], rise: .05, hold: .1, dur: .55, vol: .7, side }); this.voice({ f: [130 * p, 45], dur: .22, vol: .42, side }); }
  hit(size, side, crit) { const p = pitch(size); this.dip(crit ? .4 : .55, .35); this.voice({ wave: 'triangle', cut: 380, f: [104 * p, 34], dur: crit ? .7 : .45, vol: crit ? .6 : .42, side }); this.voice({ noise: 'lowpass', f: [2800 * p, 160], dur: crit ? .6 : .38, vol: crit ? 1.12 : .8, side }); this.voice({ f: [170 * p, 42], dur: .35, vol: .72, side }); for (const f of [311, 467, 743]) this.voice({ wave: 'triangle', f: [f * p], dur: crit ? .5 : .22, vol: crit ? .128 : .072, side }); }
  ram(size, side) { const p = pitch(size); this.voice({ noise: 'lowpass', f: [300 * p, 1500 * p], rise: .4, dur: .2, vol: .6, side }); this.voice({ wave: 'sawtooth', cut: 900, f: [70 * p, 210 * p], rise: .4, dur: .15, vol: .2, side }); }
  mine() { this.notes([392, 311], .09, { wave: 'square', cut: 1300, dur: .12, vol: .15 }); this.voice({ noise: 'lowpass', f: [900, 200], dur: .2, vol: .3 }); }
  // A shot stopped by an energy barrier: a glassy ring over a soft thud
  block(size, side) { const p = pitch(size); this.dip(.65, .35); this.voice({ f: [150 * p, 60], dur: .28, vol: .5, side }); this.voice({ noise: 'bandpass', q: 1.6, f: [3200, 900], dur: .3, vol: .5, side }); for (const f of [622, 933, 1397]) this.voice({ wave: 'triangle', f: [f * p, f * p * .94], dur: .55, vol: .11, side }); }
  miss(size, side) { this.voice({ noise: 'bandpass', q: 1.6, f: [500, 2600], rise: .16, dur: .34, vol: .714, side }); }
  // A crack, a deep body that small speakers can still play, a sinking low note, and a rumble with crackling behind it. vol below .5 is one of the small blasts before the last
  explode(size, side = 0, vol = 1) {
    const p = pitch(size), all = vol > .5; this.dip(all ? .3 : .6, all ? 1.2 : .3); this.voice({ noise: 'lowpass', f: [4200 * p, 500], dur: .13, vol: .6 * vol, side }); this.voice({ noise: 'lowpass', f: [1700 * p, 60], hold: .14, dur: all ? 2.1 : .9, vol: 1.25 * vol, side }); this.voice({ wave: 'triangle', cut: 900, f: [150 * p, 40], hold: .05, dur: all ? 1.1 : .5, vol: .8 * vol, side });
    this.voice({ f: [82 * p, 25], hold: .12, dur: all ? 1.7 : .7, vol: .5 * vol, side }); if (all) this.voice({ noise: 'lowpass', f: [210 * p, 60], at: .3, rise: .3, hold: .3, dur: 1.8, vol: .9, side: -side * .5 });
    for (let i = 0; i < (all ? 6 : 2); i++) this.voice({ noise: 'bandpass', f: [700 + Math.random() * 1100, 240], at: .06 + i * .1 + Math.random() * .06, dur: .18, vol: .3 * vol, side: side + (Math.random() - .5) * .5 });
  }

  // ---------- Music ----------
  // name: one of THEMES, or nothing for silence. The old theme fades out while the new one starts
  theme(name) { const now = this.ctx.currentTime, old = this.piece; if (old?.name === name) return; if (old) { old.stop(now); setTimeout(() => old.drop(), 2500); } this.piece = name ? new Piece(this, name, now + (old ? .8 : .1)) : null; }
  // Call often: it plans the next second or so
  score() { const now = this.ctx.currentTime; this.piece?.plan(now, now + .9); }
}

// ---------- Sound for the page ----------
// Browsers allow sound only after a tap or key press, so the synth starts on the first one
export const MODES = ['all', 'effects', 'off'];
let synth = null, mode = 'all'; const now = { theme: null, mood: 'player', heat: 0, place: 'space' };   // what the game wants to hear
const live = () => synth && mode !== 'off' && synth.ctx.state === 'running';
function tell() { if (!synth) return; synth.place(now.place); if (!live()) return; synth.theme(mode === 'all' ? now.theme : null); if (synth.piece) Object.assign(synth.piece, { turn: now.mood, wanted: now.heat }); }
export function wake() {
  if (mode === 'off' || document.hidden) return; const C = window.AudioContext; if (!C) return;
  if (!synth) { try { synth = new Synth(new C()); } catch { return; } synth.ctx.onstatechange = tell; setInterval(() => { if (live()) synth.score(); }, 200); }
  if (synth.ctx.state !== 'running') synth.ctx.resume().catch(() => {}); else tell();
}
export function play(name, ...args) { if (live()) synth[name](...args); }
export const hush = () => synth?.hush();
export function setMode(m) { mode = MODES.includes(m) ? m : 'all'; if (mode === 'off') { hush(); synth?.theme(null); synth?.ctx.suspend(); } else if (synth) wake(); return mode; }
// theme: a name from THEMES, or null for silence. mood: whose turn it is. heat: 0 to 2, see heat() in music.js. place: whose echo the effects have
export function setMusic(wish) { Object.assign(now, wish); tell(); }
for (const e of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(e, wake, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) synth?.ctx.suspend(); else if (synth) wake(); });
export const debug = () => ({ synth, mode, now });
