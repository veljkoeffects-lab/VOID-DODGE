'use strict';
/* VOID DODGE 2.0 - offline neon arcade. Single file, no dependencies. */
(() => {
const $ = id => document.getElementById(id);
const C = $('c'), X = C.getContext('2d', { alpha: false });
const CAP = window.Capacitor, PL = (CAP && CAP.Plugins) || {};
const APP_ID = '__APP_ID__';           // replaced by the build workflow
const VERSION = '2.0';
const DEV = /[?&]dev\b/.test(location.search);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const rnd = (a, b) => a + Math.random() * (b - a);
const fmt = n => Math.round(n).toLocaleString('en-US');

/* ================= SAVE ================= */
const DEF = { best: 0, runs: 0, xp: 0, lvl: 1, skin: 0, tut: 0, misLv: 0, mis: [], seenSkin: 1,
  set: { music: 1, sfx: 1, vib: 1, calm: 0, sens: 1 } };
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('vd2')) || {}; } catch (e) {}
  const o = JSON.parse(JSON.stringify(DEF));
  for (const k in s) { if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) Object.assign(o[k], s[k]); else o[k] = s[k]; }
  if (!o.best) { try { o.best = +localStorage.getItem('vd_best') || 0; } catch (e) {} }
  return o;
}
let SV = load();
const save = () => { try { localStorage.setItem('vd2', JSON.stringify(SV)); } catch (e) {} };

/* ================= PROGRESSION ================= */
const need = l => Math.round(250 + l * l * 55);
function addXP(n) { SV.xp += n; const ups = []; while (SV.xp >= need(SV.lvl)) { SV.xp -= need(SV.lvl); SV.lvl++; ups.push(SV.lvl); } return ups; }
const SKINS = [
  { n: 'NEON',   c: [0, 229, 255],   lv: 1 },
  { n: 'VIOLET', c: [170, 100, 255], lv: 2 },
  { n: 'TOXIC',  c: [70, 255, 130],  lv: 3 },
  { n: 'SOLAR',  c: [255, 160, 40],  lv: 5 },
  { n: 'SAKURA', c: [255, 110, 200], lv: 7 },
  { n: 'FROST',  c: [190, 235, 255], lv: 10, fx: 1 },
  { n: 'PRISM',  c: null,            lv: 13, fx: 2 },
  { n: 'GOLDEN', c: [255, 210, 70],  lv: 17, fx: 1 },
];
const hsl2rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const skinRGB = (i, t) => SKINS[i].c || hsl2rgb((t * 90) % 360, 1, .62);
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

const MP = {
  cols:  { d: n => `Crash ${n} orbs in one run`,          n: t => 6 + t * 3,                    k: 'cols',     run: 1 },
  chain: { d: n => `Get a MULTI CRASH x${n}`,              n: t => Math.min(2 + (t >> 1), 6),    k: 'maxChain', run: 1 },
  perf:  { d: n => `${n} Perfect Dodge${n > 1 ? 's' : ''} in one run`, n: t => 1 + (t >> 1), k: 'perfs', run: 1 },
  surv:  { d: n => `Survive ${n} seconds`,                 n: t => 30 + t * 10,                  k: 'surv',     run: 1 },
  combo: { d: n => `Reach a x${n} combo`,                  n: t => Math.min(3 + t, 20),          k: 'maxMult',  run: 1 },
  score: { d: n => `Score ${fmt(n)} in one run`,           n: t => 2500 + t * 2000,              k: 'score',    run: 1 },
  near:  { d: n => `${n} Near Misses in one run`,          n: t => 5 + t * 2,                    k: 'nears',    run: 1 },
  tcols: { d: n => `Crash ${n} orbs in total`,             n: t => 40 + t * 20,                  k: 'cols',     run: 0 },
};
function genMission(ex) {
  const pool = Object.keys(MP).filter(k => !ex.includes(k));
  const id = pool[Math.random() * pool.length | 0], t = SV.misLv;
  return { id, n: MP[id].n(t), p: 0, done: 0, xp: 150 + t * 30 };
}
function ensureMissions() {
  SV.mis = (SV.mis || []).filter(m => MP[m.id] && !m.claimed);
  while (SV.mis.length < 3) SV.mis.push(genMission(SV.mis.map(m => m.id)));
  save();
}
ensureMissions();

/* ================= AUDIO (all synthesized, no files) ================= */
// Layered sound design: transient + body + texture, saturation, stereo position, short reverb.
const AU = { ctx: null, lb: 0, lp: 0, ln: 0 };
const PENTA = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended' && !document.hidden) AU.ctx.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  let c; try { c = AU.ctx = new Ctx({ latencyHint: 'interactive' }); } catch (e) { return; }
  audioSetup(c); applyVolumes();
}
function audioSetup(c) {
  const comp = AU.comp = c.createDynamicsCompressor();
  comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = .002; comp.release.value = .18;
  comp.connect(c.destination);
  AU.sfx = c.createGain(); AU.sfx.connect(comp);
  AU.rev = c.createConvolver(); AU.rev.buffer = impulse(c, 1.6, 3.2);
  AU.revIn = c.createGain(); AU.revIn.gain.value = .2; AU.revIn.connect(AU.rev); AU.rev.connect(AU.sfx);
  AU.bus = c.createGain(); AU.bus.connect(AU.sfx); AU.bus.connect(AU.revIn);
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  AU.noise = nb;
  AU.sat = (() => { const n = 1024, cv = new Float32Array(n), k = 6; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return cv; })();
}
function impulse(c, dur, decay) {
  const n = c.sampleRate * dur | 0, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return b;
}
function applyVolumes() { if (!AU.ctx) return; AU.sfx.gain.value = SV.set.sfx ? .85 : 0; }
// output with stereo position; dry = no reverb
function out(pan = 0, vol = 1, dry = false) {
  const c = AU.ctx, g = c.createGain(); g.gain.value = vol;
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(dry ? AU.sfx : AU.bus); }
  else g.connect(dry ? AU.sfx : AU.bus);
  return g;
}
function sat(dest, drive = 1) { const c = AU.ctx, w = c.createWaveShaper(), g = c.createGain(); w.curve = AU.sat; w.oversample = '2x'; g.gain.value = drive; g.connect(w); w.connect(dest); return g; }
function filt(dest, type, f, t, f2, dur, q = .8) {
  const fl = AU.ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.connect(dest); return fl;
}
function tone(type, f, t, dur, vol, dest, f2, att = .003) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .03);
}
function nz(t, dur, vol, dest, ft, f, f2, q = 1, att = .002) {
  const c = AU.ctx, s = c.createBufferSource(), g = c.createGain();
  s.buffer = AU.noise; s.loop = true;
  const fl = filt(g, ft, f, t, f2, dur, q); s.connect(fl);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + .03);
}
// FM bell: bright, glassy, satisfying
function bell(f, t, dur, vol, dest, ratio = 3.5, idx = 3) {
  const c = AU.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
  car.frequency.value = f; mod.frequency.value = f * ratio;
  mg.gain.setValueAtTime(f * idx, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + dur * .7);
  mod.connect(mg); mg.connect(car.frequency);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  car.connect(g); g.connect(dest); car.start(t); mod.start(t); car.stop(t + dur + .03); mod.stop(t + dur + .03);
}
function shatter(t, n, vol, dest) { for (let i = 0; i < n; i++) tone('sine', rnd(2600, 7000), t + Math.random() * .12, rnd(.04, .16), vol * rnd(.35, 1), dest, 0, .001); }
function crackle(t, dur, n, vol, dest) { for (let i = 0; i < n; i++) nz(t + Math.random() * dur, rnd(.006, .018), vol * rnd(.3, 1), dest, 'highpass', rnd(1500, 6000), 0, 1, .001); }

const SFX = {
  // orb crash: short clean pop (slight random pitch so repeats don't sound identical)
  boom(t, big, pan) {
    const v = rnd(.9, 1.12), o = out(pan, 1, true), f = (big ? 760 : 1050) * v;
    tone('sine', f, t, big ? .1 : .075, .5, o, f * .34, .002);
    tone('triangle', f * 2, t, .035, .07, o, f * .8, .001);
    nz(t, .012, .1, o, 'highpass', 6000, 0, .7, .001);
  },
  // heavy impact (used for death)
  impact(t, big, pan) {
    const v = rnd(.9, 1.1), o = out(pan, 1), s = sat(o, big ? 1.4 : 1.1);
    nz(t, .02, .55, o, 'highpass', 3000, 0, .7, .001);
    tone('sine', (big ? 165 : 210) * v, t, big ? .42 : .26, big ? .85 : .7, s, big ? 40 : 52, .001);
    nz(t, big ? .45 : .28, big ? .5 : .36, s, 'bandpass', 3400 * v, 320, 1.3, .001);
    shatter(t + .008, big ? 8 : 4, .055, o);
    if (big) { tone('sine', 62, t, .7, .55, o, 30, .01); nz(t + .02, .9, .14, o, 'lowpass', 900, 120, .5, .03); }
  },
  // multi-crash tone: rising pentatonic bells
  ping(t, n, pan) {
    const f = PENTA[Math.min(n + 4, PENTA.length - 1)], o = out(pan, 1);
    bell(f, t + .02, .7, .26, o, 2, 2.6); bell(f * 2, t + .02, .35, .08, o, 3.5, 1.5);
  },
  // near miss: stereo whoosh that flies past
  near(t, a, pan) {
    const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = AU.noise; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 2.2;
    fl.frequency.setValueAtTime(700, t); fl.frequency.exponentialRampToValueAtTime(4200, t + .11); fl.frequency.exponentialRampToValueAtTime(1300, t + .28);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.38, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
    let dst = AU.bus;
    if (c.createStereoPanner) { const p = c.createStereoPanner(), sd = pan >= 0 ? 1 : -1; p.pan.setValueAtTime(-.8 * sd, t); p.pan.linearRampToValueAtTime(.8 * sd, t + .28); p.connect(AU.bus); dst = p; }
    s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + .32);
    tone('sine', 1900, t + .05, .1, .04, out(pan, 1, true), 2600);
  },
  // perfect / insane dodge: time-warp drop + reverse shimmer + bell chord
  perfect(t, insane) {
    const o = out(0, 1), k = insane ? 1.12246 : 1;
    tone('sine', 560, t, .75, .38, o, 65, .004);
    tone('sawtooth', 280, t, .65, .1, filt(o, 'lowpass', 2400, t, 160, .65), 55, .004);
    nz(t, .65, .16, o, 'highpass', 8000, 2500, .5, .2);
    [880, 1318.5, 1760, 2637].forEach((f, i) => bell(f * k, t + .03 + i * .035, 1.3, .09, o, 3.5, 2.2));
    if (insane) { tone('sine', 95, t, 1.1, .6, sat(o, 1.2), 28, .004); shatter(t + .02, 10, .05, o); crackle(t, .25, 8, .1, o); }
  },
  // combo fire: whoosh up + crackling flames + power riser
  ignite(t, n) {
    const o = out(0, 1), f0 = [0, 110, 146.8, 196][n] || 110;
    nz(t, .6, .46, o, 'lowpass', 220, 3200 + n * 1400, .7, .22);
    crackle(t + .04, .55, 14 + n * 8, .28, o);
    const lp = filt(o, 'lowpass', 350, t, 2600 + n * 800, .45, 4);
    tone('sawtooth', f0, t, .6, .1, lp, f0 * 2, .08); tone('sawtooth', f0 * 1.5, t, .6, .07, lp, f0 * 3, .08);
    bell(PENTA[8 + n * 2], t + .28, .9, .08, o, 2, 2);
  },
  // fire out: steam hiss + dying pop
  fizz(t) { const o = out(0, 1); nz(t, .75, .3, o, 'highpass', 5500, 1400, .6, .01); crackle(t, .3, 7, .09, o); tone('sine', 440, t, .4, .09, o, 100, .004); },
  // death: big impact + falling tape-stop + glass burst + long tail
  die(t) {
    const o = out(0, 1);
    SFX.impact(t, true, 0);
    tone('sawtooth', 400, t, 1.25, .22, filt(o, 'lowpass', 3200, t, 110, 1.25, 2), 34, .004);
    shatter(t, 16, .07, o);
    nz(t + .04, 1.4, .26, o, 'lowpass', 2000, 80, .5, .02);
    tone('sine', 72, t, 1.5, .6, sat(o, 1.3), 24, .004);
  },
  click(t) { const o = out(0, 1, true); tone('sine', 640, t, .07, .36, o, 1000, .002); nz(t, .014, .16, o, 'highpass', 4500, 0, .7, .001); },
  pick(t) { const o = out(0, 1); [659.25, 987.77, 1318.5].forEach((f, i) => bell(f, t + i * .045, .45, .1, o, 2, 1.8)); },
  up(t) { const o = out(0, 1); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(f, t + i * .075, .9, .12, o, 2, 2.4)); nz(t + .3, .6, .08, o, 'highpass', 7000, 3000, .5, .15); },
  mission(t) { const o = out(0, 1); [783.99, 1046.5, 1568, 2093].forEach((f, i) => bell(f, t + i * .06, .8, .1, o, 3.5, 1.8)); crackle(t + .2, .3, 6, .05, o); },
  // dasher charge: laser zip
  dash(t, a, pan) { const o = out(pan, 1); tone('square', 1500, t, .22, .3, filt(o, 'bandpass', 1500, t, 300, .22, 3), 160, .002); nz(t, .26, .5, o, 'bandpass', 500, 3600, 4, .005); },
  shield(t) { const o = out(0, 1); shatter(t, 10, .08, o); nz(t, .4, .3, o, 'highpass', 5000, 1200, 1); },
  od(t) { SFX.ignite(t, 3); },
  nova(t) { SFX.boom(t, true, 0); },
};
function sfx(name, a, x) {
  if (!AU.ctx || !SV.set.sfx || AU.ctx.state !== 'running') return;
  const t = AU.ctx.currentTime + .005;
  if (name === 'boom') { if (t - AU.lb < .045) return; AU.lb = t; }
  if (name === 'ping') { if (t - AU.lp < .03) return; AU.lp = t; }
  if (name === 'near') { if (t - AU.ln < .07) return; AU.ln = t; }
  const pan = x == null || !W ? 0 : (x / W * 2 - 1) * .7;
  try { SFX[name](t, a, pan); } catch (e) {}
}
/* no music: sound effects only */
const MU = { I: 0, od: 0 };
let beat = 0;
function musMode() {}

/* ================= HAPTICS ================= */
let hLast = 0;
function hap(k) {
  if (!SV.set.vib) return;
  const n = performance.now(); if (n - hLast < 45 && k !== 'd') return; hLast = n;
  const Hp = PL.Haptics;
  try {
    if (Hp) { if (k === 'd') Hp.vibrate({ duration: 280 }); else Hp.impact({ style: k === 'l' ? 'LIGHT' : k === 'm' ? 'MEDIUM' : 'HEAVY' }); }
    else if (navigator.vibrate) navigator.vibrate(k === 'l' ? 8 : k === 'm' ? 18 : k === 'h' ? 35 : 250);
  } catch (e) {}
}

/* ================= CANVAS / SPRITES ================= */
let W = 0, H = 0, U = 1, DPR = 1, Q = 1;
let GRID, VIG, EDGE = {}, STARS = [];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function glow(rgb, s = 128) {
  const c = mk(s, s), g = c.getContext('2d'), r = s / 2, q = g.createRadialGradient(r, r, 0, r, r, r);
  q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.22, `rgba(${rgb},.45)`); q.addColorStop(.55, `rgba(${rgb},.12)`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(0, 0, s, s); return c;
}
const GL = {}; const gl = rgb => GL[rgb] || (GL[rgb] = glow(rgb));
const ENC = [
  { r: 12,  sp: 1,   tn: 2.2, hi: '#ff8080', mid: '#e0162e', dk: '#3d0008', rim: 'rgba(255,120,130,.95)', g: '255,30,60' },
  { r: 8.5, sp: 1.3, tn: 1.6, hi: '#ffc58a', mid: '#ff4a1c', dk: '#4a1000', rim: 'rgba(255,180,110,.95)', g: '255,100,30' },
  { r: 17,  sp: .72, tn: 3,   hi: '#ff7a96', mid: '#b00c30', dk: '#2a0010', rim: 'rgba(255,130,160,.95)', g: '255,20,80' },
  { r: 11,  sp: .95, tn: 2,   hi: '#ff9af2', mid: '#c8109a', dk: '#33002a', rim: 'rgba(255,150,240,.95)', g: '255,40,210' },
];
function bodySprite(t) {
  const s = 128, c = mk(s, s), g = c.getContext('2d'), r = s / 2 * .9, m = s / 2;
  const q = g.createRadialGradient(m - r * .35, m - r * .4, r * .05, m, m, r);
  q.addColorStop(0, t.hi); q.addColorStop(.45, t.mid); q.addColorStop(1, t.dk);
  g.fillStyle = q; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
  g.lineWidth = s * .035; g.strokeStyle = t.rim; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(m - r * .36, m - r * .46, r * .3, r * .14, -.6, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(m + r * .4, m + r * .45, r * .12, 0, TAU); g.fill();
  return c;
}
function eyeSprite() {
  const s = 128, c = mk(s, s), g = c.getContext('2d'), r = s / 2 * .9;
  g.translate(s / 2, s / 2); g.shadowColor = '#ffd04a'; g.shadowBlur = 14; g.fillStyle = '#fff7cf';
  for (const sy of [-1, 1]) {
    g.save(); g.translate(r * .3, sy * r * .3); g.rotate(-sy * .55);
    g.beginPath(); g.moveTo(-r * .22, -r * .02); g.quadraticCurveTo(0, -r * .16, r * .22, -r * .05); g.quadraticCurveTo(r * .05, r * .12, -r * .22, -r * .02); g.fill();
    g.restore();
  }
  return c;
}
const BODY = ENC.map(bodySprite), EYES = eyeSprite();
function iconSprite(ty) {
  const s = 96, c = mk(s, s), g = c.getContext('2d'), m = s / 2;
  g.translate(m, m); g.lineJoin = 'round';
  if (ty === 0) { // NOVA star
    g.shadowColor = '#ff4fd8'; g.shadowBlur = 16; g.fillStyle = '#ffe3fa';
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, rr = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
    g.strokeStyle = '#ff4fd8'; g.lineWidth = 3; g.stroke();
  } else { // SHIELD hex
    g.shadowColor = '#00e5ff'; g.shadowBlur = 16; g.strokeStyle = '#bff8ff'; g.lineWidth = 5; g.fillStyle = 'rgba(0,229,255,.25)';
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2; g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e8ffff'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
  }
  return c;
}
const ICON = [iconSprite(0), iconSprite(1)];
const PKC = ['255,60,210', '0,229,255'], PKN = ['NOVA', 'SHIELD'];

function edge(rgb) {
  const w = Math.max(2, W / 2 | 0), h = Math.max(2, H / 2 | 0), c = mk(w, h), g = c.getContext('2d');
  const q = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .32, w / 2, h / 2, Math.max(w, h) * .72);
  q.addColorStop(0, `rgba(${rgb},0)`); q.addColorStop(1, `rgba(${rgb},.55)`); g.fillStyle = q; g.fillRect(0, 0, w, h); return c;
}
function buildCaches() {
  GRID = mk(Math.max(1, W * DPR | 0), Math.max(1, H * DPR | 0));
  const g = GRID.getContext('2d'); g.scale(DPR, DPR); const gs = 44 * U;
  g.lineWidth = 1;
  for (let i = 0, x = (W / 2) % gs; x < W; x += gs, i++) { g.strokeStyle = 'rgba(80,120,255,.07)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = (H / 2) % gs; y < H; y += gs) { g.strokeStyle = 'rgba(80,120,255,.07)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  VIG = mk(Math.max(2, W / 2 | 0), Math.max(2, H / 2 | 0));
  const v = VIG.getContext('2d'), w = VIG.width, h = VIG.height;
  const b1 = v.createRadialGradient(w * .15, h * .1, 0, w * .15, h * .1, w * .9); b1.addColorStop(0, 'rgba(110,40,220,.22)'); b1.addColorStop(1, 'rgba(110,40,220,0)'); v.fillStyle = b1; v.fillRect(0, 0, w, h);
  const b2 = v.createRadialGradient(w * .9, h * .95, 0, w * .9, h * .95, w * 1); b2.addColorStop(0, 'rgba(0,140,255,.16)'); b2.addColorStop(1, 'rgba(0,140,255,0)'); v.fillStyle = b2; v.fillRect(0, 0, w, h);
  const vg = v.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); v.fillStyle = vg; v.fillRect(0, 0, w, h);
  EDGE = { c: edge('0,229,255'), g: edge('255,190,40'), r: edge('255,30,70') };
  STARS = []; const n = Math.round(70 * Q * Math.max(1, W * H / 400000));
  for (let i = 0; i < n; i++) STARS.push({ x: Math.random() * W, y: Math.random() * H, z: rnd(.2, 1), s: rnd(.6, 1.8), p: rnd(0, TAU), tw: rnd(.5, 2.5) });
}
function resize() {
  DPR = Math.min(devicePixelRatio || 1, Q < .7 ? 1.5 : 2);
  W = innerWidth; H = innerHeight;
  C.width = Math.round(W * DPR); C.height = Math.round(H * DPR);
  U = Math.min(Math.min(W, H) / 390, 1.6);
  buildCaches();
  if (P) { P.x = clamp(P.x, 10, W - 10); P.y = clamp(P.y, 10, H - 10); P.tx = clamp(P.tx, 10, W - 10); P.ty = clamp(P.ty, 10, H - 10); }
}

/* ================= WORLD STATE ================= */
const CFG = { pr: 10, near: 34, perfect: 7, comboWin: 3, odDur: 6 };
let state = 'menu', frozen = false;
let R = {}, score = 0, disp = 0, surv = 0, combo = 0, lastBoom = -9, chainN = 0, chainT = -9, streak = 0, lastNear = -9;
let ts = 1, slowT = 0, slowK = .3, hitstop = 0, shake = 0, flash = 0, flashC = '255,255,255', deadT = 0, skill = .3, spT = 0, clock = 0, gclock = 0;
let fire = 0, fireT = 0, od = 0, odT = 0, shield = 0, inv = 0, pkT = 12, curI = .2, misT = 0, nextMile = 0, tut = null, overAt = 0, newBestRun = false;
const MILES = [5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
const cam = { x: 0, y: 0, z: 1, k: 0, px: 0, py: 0 };
const P = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
const TR = 18, trx = new Float32Array(TR), try_ = new Float32Array(TR); let tri = 0;
const E = []; for (let i = 0; i < 60; i++) E.push({ on: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, sp: 1, tn: 2, age: 0, ty: 0, zin: 0, mn: 0, dn: 0, prime: -1, ds: 0, dt: 0, ax: 0, ay: 0 });
const PT = []; for (let i = 0; i < 700; i++) PT.push({ on: 0, x: 0, y: 0, vx: 0, vy: 0, l: 0, m: 1, c: '', s: 4, k: 0, dr: 2 });
const RG = []; for (let i = 0; i < 24; i++) RG.push({ on: 0, x: 0, y: 0, r: 0, mr: 100, l: 0, m: 1, c: '', w: 3 });
const LG = []; for (let i = 0; i < 16; i++) LG.push({ on: 0, x: 0, y: 0, r: 0, l: 0, m: 1, c: '' });
const FT = []; for (let i = 0; i < 28; i++) FT.push({ on: 0, t: '', x: 0, y: 0, l: 0, m: 1, s: 20, c: '#fff' });
const PK = []; for (let i = 0; i < 3; i++) PK.push({ on: 0, x: 0, y: 0, ty: 0, life: 0, age: 0 });
const NOVA = { on: 0, x: 0, y: 0, r: 0, mr: 0 };
const BAN = { on: 0, t: '', sub: '', c: '#fff', age: 0, dur: 1, s: 34 };
const ph = { x: 0, y: 0 };

/* ================= FX ================= */
function emit(x, y, n, sp, c, life, sz, k = 0, dr = 2) {
  n = Math.round(n * Q);
  for (let i = 0; i < PT.length && n > 0; i++) {
    const p = PT[i]; if (p.on) continue; n--;
    const a = Math.random() * TAU, v = sp * U * (.25 + Math.random() * .95);
    p.on = 1; p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.l = p.m = life * (.55 + Math.random() * .7); p.c = c; p.s = sz * U * (.6 + Math.random() * .8); p.k = k; p.dr = dr;
  }
}
function ring(x, y, mr, c, l, w = 3) { const r = RG.find(q => !q.on) || RG[0]; r.on = 1; r.x = x; r.y = y; r.r = 2; r.mr = mr * U; r.l = r.m = l; r.c = c; r.w = w; }
function light(x, y, r, c, l) { const q = LG.find(o => !o.on) || LG[0]; q.on = 1; q.x = x; q.y = y; q.r = r * U; q.c = c; q.l = q.m = l; }
function txt(t, x, y, c, s, l) { const f = FT.find(q => !q.on) || FT[0]; f.on = 1; f.t = t; f.x = clamp(x, 60 * U, W - 60 * U); f.y = y; f.l = f.m = l || 1; f.s = s * U; f.c = c; }
function banner(t, c, sub = '', s = 36, dur = 1.15) { BAN.on = 1; BAN.t = t; BAN.c = c; BAN.sub = sub; BAN.s = s; BAN.dur = dur; BAN.age = 0; }
function punch(x, y, k) { cam.k = Math.max(cam.k, k); cam.px = x; cam.py = y; }
function slow(t, k = .3) { slowT = Math.max(slowT, t); slowK = Math.min(k, slowT > t ? slowK : k); }
function doFlash(a, c = '255,255,255') { flash = Math.max(flash, a); flashC = c; }
function blast(x, y, big, rgb) {
  emit(x, y, big ? 34 : 24, big ? 520 : 420, '255,190,90', .45, 1, 1, 3.5);
  emit(x, y, big ? 26 : 16, 260, rgb, .75, 6, 0, 2);
  emit(x, y, 8, 120, '255,255,255', .3, 7, 0, 3);
  ring(x, y, big ? 150 : 95, '255,140,60', .45, big ? 5 : 3.5);
  ring(x, y, big ? 80 : 50, '255,255,255', .25, 2.5);
  light(x, y, big ? 150 : 100, '255,120,60', .3);
}

/* ================= SPAWN ================= */
function spawn(I, rx, ry) {
  const e = E.find(q => !q.on); if (!e) return;
  let bx = 0, by = 0, bs = -1e9; const pv = Math.hypot(P.vx, P.vy), m = 30 * U;
  for (let i = 0; i < 8; i++) {
    const s = Math.random() * 2 * (W + H); let x, y;
    if (s < W) { x = s; y = -m; } else if (s < W + H) { x = W + m; y = s - W; } else if (s < 2 * W + H) { x = s - W - H; y = H + m; } else { x = -m; y = s - 2 * W - H; }
    const dx = x - rx, dy = y - ry, d = Math.hypot(dx, dy) || 1; let sc = d;
    if (state === 'play' && pv > 60 * U && (dx * P.vx + dy * P.vy) / (d * pv) > .8) sc -= 300 * U;
    for (const o of E) if (o.on && Math.hypot(o.x - x, o.y - y) < 70 * U) sc -= 250 * U;
    if (sc > bs) { bs = sc; bx = x; by = y; }
  }
  if (Math.hypot(bx - rx, by - ry) < Math.min(220 * U, Math.min(W, H) * .45)) return;
  const r = Math.random();
  const ty = (I > .35 && r < .16) ? 3 : r < .16 + .16 * I ? 1 : r > .88 - .1 * I ? 2 : 0;
  const T = ENC[ty];
  e.ty = ty; e.r = T.r * U; e.sp = T.sp * rnd(.9, 1.1); e.tn = T.tn;
  e.on = 1; e.x = bx; e.y = by; e.age = 0; e.zin = 0; e.dn = 0; e.prime = -1; e.ds = 0; e.dt = rnd(1.5, 3);
  const d = Math.hypot(rx - bx, ry - by) || 1; e.vx = (rx - bx) / d * 60 * U; e.vy = (ry - by) / d * 60 * U;
}
function spawnPick() {
  const p = PK.find(q => !q.on); if (!p) return;
  for (let i = 0; i < 12; i++) {
    const x = rnd(50 * U, W - 50 * U), y = rnd(130 * U, H - 70 * U);
    if (Math.hypot(x - P.x, y - P.y) < 130 * U) continue;
    let ok = 1; for (const e of E) if (e.on && Math.hypot(e.x - x, e.y - y) < 70 * U) { ok = 0; break; }
    if (!ok) continue;
    p.on = 1; p.x = x; p.y = y; p.ty = (!shield && Math.random() < .45) ? 1 : 0; p.life = 9; p.age = 0;
    ring(x, y, 60, PKC[p.ty], .5); return;
  }
}

/* ================= SCORING ================= */
const mult = () => Math.min(20, 1 + Math.floor(combo / 2));
function addScore(n) {
  score += n;
  let m = 0; while (nextMile < MILES.length && score >= MILES[nextMile]) m = MILES[nextMile++];
  if (m && !(BAN.on && BAN.age < .6)) { banner(fmt(m) + '!', '#ffffff', 'MILESTONE', 34, 1); ring(W / 2, H * .3, 200, '255,255,255', .6, 2); }
}
function kill(e, cause) {
  if (!e.on) return;
  e.on = 0; e.prime = -1;
  const x = e.x, y = e.y, big = e.ty === 2;
  const live = state === 'play';
  blast(x, y, big, ENC[e.ty].g);
  const br = (big ? 72 : 54) * U;
  for (const o of E) {
    if (!o.on) continue;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
    if (d > 1 && d < br * 2) { const f = (1 - d / (br * 2)) * 90 * U; o.vx += dx / d * f; o.vy += dy / d * f; }
  }
}
const MULTI = ['', '', 'DOUBLE CRASH!', 'TRIPLE CRASH!', 'QUAD CRASH!'];
function link(x, y, big) {
  if (gclock - chainT > 1.1) chainN = 0;
  chainN++; chainT = gclock;
  combo++; lastBoom = surv; beat = 1;
  const m = mult();
  R.cols += 2; R.maxChain = Math.max(R.maxChain, chainN); R.maxMult = Math.max(R.maxMult, m);
  const pts = Math.round(150 * m * chainN);
  addScore(pts);
  txt('+' + fmt(pts), x, y - 12 * U, chainN >= 2 ? '#ff9ae9' : '#ffb347', 15 + Math.min(chainN, 5) * 1.5, .9);
  sfx('boom', big || chainN >= 3, x); sfx('ping', chainN * 2, x);
  hap(chainN >= 3 ? 'h' : chainN >= 2 ? 'm' : 'l');
  shake = Math.max(shake, 5 + Math.min(chainN, 6) * 2);
  if (chainN >= 2) {
    const t = chainN >= 6 ? 'UNSTOPPABLE x' + chainN : chainN === 5 ? 'MULTI CRASH x5' : MULTI[chainN];
    banner(t, chainN >= 4 ? '#ffd84a' : '#ff6bd6', '', 34 + Math.min(chainN, 6) * 2.5, 1.2);
    punch(x, y, .03 + Math.min(chainN, 6) * .015);
  }
  if (chainN === 3) doFlash(.16, '255,120,220');
  if (chainN === 4) doFlash(.24, '255,216,74');
  if (chainN >= 5) { doFlash(.3); ring(x, y, 300, '255,216,74', .9, 6); }
}
function dodge(gap) {
  const sm = 1 + Math.min(streak, 10) * .1; let pts;
  if (gap < CFG.perfect * U) {
    R.perfs++; R.nears++; streak++; lastNear = surv; pts = 500;
    let crowd = 0; for (const e of E) if (e.on && Math.hypot(e.x - P.x, e.y - P.y) < 110 * U) crowd++;
    const insane = crowd >= 3;
    banner(insane ? 'INSANE DODGE!' : 'PERFECT DODGE', insane ? '#ffd84a' : '#00f0ff', '', insane ? 40 : 34, 1.1);
    if (insane) pts *= 2;
    slow(insane ? .9 : .6, insane ? .2 : .28); doFlash(.2, '160,250,255'); punch(P.x, P.y, insane ? .12 : .07);
    ring(P.x, P.y, 120, '0,229,255', .5, 4); ring(P.x, P.y, 60, '255,255,255', .35); emit(P.x, P.y, 22, 220, '120,240,255', .5, 4);
    sfx('perfect', insane); hap('h'); skill = Math.min(1, skill + .1); od = Math.min(1, od + (odT > 0 ? 0 : .2));
  } else if (gap < CFG.near * U * .5) {
    R.nears++; streak++; lastNear = surv; pts = 100; skill = Math.min(1, skill + .05);
    sfx('near', 0, P.x); hap('l'); txt('NEAR MISS', P.x, P.y - 40 * U, '#7df', 15, .8); od = Math.min(1, od + (odT > 0 ? 0 : .07));
  } else pts = 25;
  pts = Math.round(pts * sm); addScore(pts);
  if (pts > 25) txt('+' + fmt(pts), P.x, P.y - 22 * U, '#fff', 14, .7);
  if (streak === 10) banner('UNTOUCHABLE', '#7df9ff', 'STREAK x10', 36);
}
function startOD() {
  odT = CFG.odDur; od = 1; R.ods++;
  banner('OVERDRIVE!', '#ffd84a', 'SMASH THEM ALL', 44, 1.4);
  slow(.4, .3); doFlash(.35, '255,220,120'); punch(P.x, P.y, .1); shake = Math.max(shake, 12);
  ring(P.x, P.y, 260, '255,200,60', .7, 6); emit(P.x, P.y, 40, 420, '255,210,90', .7, 5, 1, 3);
  sfx('od'); hap('h');
}
function collect(p) {
  p.on = 0; R.picks++;
  ring(p.x, p.y, 90, PKC[p.ty], .4, 4); emit(p.x, p.y, 20, 240, PKC[p.ty], .5, 5);
  if (p.ty === 0) {
    NOVA.on = 1; NOVA.x = p.x; NOVA.y = p.y; NOVA.r = 0; NOVA.mr = 200 * U;
    banner('NOVA!', '#ff6bea', '', 42); punch(p.x, p.y, .08); doFlash(.25, '255,120,230'); shake = Math.max(shake, 14);
    ring(p.x, p.y, 200, '255,80,220', .45, 7); light(p.x, p.y, 220, '255,60,210', .4);
    sfx('nova'); hap('h');
  } else {
    shield = 1; banner('SHIELD', '#7df9ff', 'ONE FREE HIT', 34); sfx('pick'); hap('m');
  }
}


/* ================= ADS (AdMob interstitial every N runs) ================= */
// IDs come from capacitor.config.json (plugins.AdMob) via the build workflow.
// While the placeholder is left in, Google's official TEST ad is shown.
const ADS = { every: 5, unit: '__ADMOB_INTERSTITIAL__' };
const AD_TEST_UNIT = 'ca-app-pub-3940256099942544/1033173712';
const AdM = PL.AdMob;
let adOK = false, adReady = false, adShown = false, adCb = null, adPriv = false;
async function adsInit() {
  if (!AdM) return;
  try {
    await AdM.initialize();
    let ci = await AdM.requestConsentInfo();
    if (!ci.canRequestAds && ci.isConsentFormAvailable) ci = await AdM.showConsentForm();
    adOK = !!ci.canRequestAds;
    adPriv = ci.privacyOptionsRequirementStatus === 'REQUIRED';
    $('privrow').classList.toggle('h', !adPriv);
    AdM.addListener('interstitialAdShowed', () => { adShown = true; });
    AdM.addListener('interstitialAdDismissed', adDone);
    AdM.addListener('interstitialAdFailedToShow', adDone);
    adPrep();
  } catch (e) {}
}
async function adPrep() {
  if (!AdM || !adOK || adReady) return;
  const test = ADS.unit.startsWith('__');
  try { await AdM.prepareInterstitial({ adId: test ? AD_TEST_UNIT : ADS.unit, isTesting: test }); adReady = true; }
  catch (e) { adReady = false; setTimeout(adPrep, 30000); }   // offline: try again later, game keeps working
}
function adDone() {
  adReady = false; adShown = false;
  if (AU.ctx && !document.hidden) AU.ctx.resume();
  const f = adCb; adCb = null; if (f) f();
  setTimeout(adPrep, 1500);
}
const NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
function webAdPreview(cb) {
  // Browser only: placeholder that shows WHERE the real AdMob ad appears in the Android app.
  show('adpv'); if (AU.ctx) AU.ctx.suspend();
  const b = $('adx'); let n = 5; b.disabled = true; b.textContent = n;
  const iv = setInterval(() => { n--; if (n > 0) b.textContent = n; else { clearInterval(iv); b.disabled = false; b.textContent = '✕'; } }, 1000);
  b.onclick = () => { if (b.disabled) return; if (AU.ctx) AU.ctx.resume(); cb(); };
}
function maybeAd(cb) {
  // SV.runs is increased in showOver, so this run is number SV.runs + 1
  const due = (SV.runs + 1) % ADS.every === 0;
  if (due && !AdM && !NATIVE) { webAdPreview(cb); return; }
  if (!AdM || !adOK || !adReady || !due) { cb(); return; }
  adCb = cb; adShown = false;
  if (AU.ctx) AU.ctx.suspend();
  AdM.showInterstitial().catch(adDone);
  setTimeout(() => { if (adCb && !adShown) adDone(); }, 3000);
}

/* ================= GAME FLOW ================= */
const SCR = ['menu', 'pause', 'over', 'skins', 'settings', 'adpv'];
let cur = 'menu';
function show(id) { for (const s of SCR) $(s).classList.toggle('h', s !== id); cur = id; }
function clearWorld() { for (const a of [E, PT, RG, LG, FT, PK]) for (const o of a) o.on = 0; NOVA.on = 0; BAN.on = 0; }
function start() {
  audioInit(); ensureMissions(); clearWorld();
  R = { score: 0, surv: 0, cols: 0, nears: 0, perfs: 0, maxChain: 0, maxMult: 1, ods: 0, picks: 0 };
  score = disp = 0; surv = 0; combo = 0; chainN = 0; chainT = -9; streak = 0; lastBoom = -9; lastNear = -9;
  ts = 1; slowT = 0; hitstop = 0; shake = 0; flash = 0; deadT = 0; skill = .3; fire = 0; fireT = 0; spT = 1; od = 0; odT = 0; shield = 0; inv = 0; pkT = 13; nextMile = 0; newBestRun = false;
  cam.k = 0; cam.z = 1; cam.x = W / 2; cam.y = H / 2;
  P.x = P.tx = W / 2; P.y = P.ty = H * .62; P.vx = P.vy = 0; for (let i = 0; i < TR; i++) { trx[i] = P.x; try_[i] = P.y; }
  tut = SV.tut ? null : { step: 0, moved: 0, t: 0 };
  if (tut) setTut('DRAG ANYWHERE TO MOVE', true);
  state = 'play'; show(''); $('hud').classList.remove('h', 'odon', 'odrd'); $('shd').classList.add('h');
  musMode('play'); lastHud = {};
}
function setTut(t, finger) {
  const el = $('tut');
  if (!t) { el.classList.add('h'); return; }
  $('tutt').textContent = t; $('tutf').classList.toggle('h', !finger);
  el.classList.remove('h'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}
function die() {
  if (state !== 'play') return;
  state = 'dying'; deadT = 0; slowT = 0; hitstop = .12; shake = 22; doFlash(.7, '255,80,110');
  cam.k = 0; setTut(null);
  emit(P.x, P.y, 60, 380, '120,240,255', 1, 6); emit(P.x, P.y, 40, 600, '255,255,255', .6, 1, 1, 3);
  ring(P.x, P.y, 240, '0,229,255', .8, 6); ring(P.x, P.y, 130, '255,255,255', .5); light(P.x, P.y, 200, '0,229,255', .5);
  sfx('die'); hap('d'); musMode('over');
  $('hud').classList.add('h');
}
function pause() {
  if (state !== 'play') return;
  state = 'paused'; show('pause'); renderPauseBtns(); musMode('paused');
}
function resume() { if (state !== 'paused') return; state = 'play'; show(''); musMode('play'); last = 0; }
function goHome() {
  clearWorld(); state = 'menu'; show('menu'); $('toasts').innerHTML = ''; $('hud').classList.add('h'); setTut(null); musMode('menu');
  ensureMissions(); renderMenu(); cam.k = 0;
}
function misCheck(quiet) {
  if (!R) return;
  R.score = score; R.surv = Math.floor(surv);
  for (const m of SV.mis) {
    if (m.done) continue;
    const D = MP[m.id], v = D.run ? R[D.k] : m.p + R[D.k];
    if (v >= m.n) {
      m.done = 1; save(); if (quiet) continue;
      toast(`MISSION COMPLETE <b>+${m.xp} XP</b>`); sfx('mission'); hap('m');
    }
  }
}
function toast(html) {
  const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = html; $('toasts').appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
function showOver() {
  state = 'over'; overAt = performance.now();
  misCheck(true); $('toasts').innerHTML = '';
  const prevBest = SV.best, rec = score > prevBest && score > 0;
  if (score > SV.best) SV.best = score;
  SV.runs++;
  for (const m of SV.mis) { const D = MP[m.id]; if (!D.run && !m.claimed) m.p += R[D.k]; }
  let gain = Math.floor(score / 10);
  const doneNow = SV.mis.filter(m => m.done && !m.claimed);
  doneNow.forEach(m => { gain += m.xp; m.claimed = 1; SV.misLv++; });
  const old = { lvl: SV.lvl, xp: SV.xp };
  const ups = addXP(gain);
  const unlocked = SKINS.map((s, i) => i).filter(i => ups.includes(SKINS[i].lv));
  if (unlocked.length) SV.seenSkin = 0;
  save();

  $('over').classList.toggle('rec', rec);
  const bd = $('obadge');
  if (rec && prevBest > 0) { bd.className = 'badge best'; bd.textContent = '★ NEW BEST ★'; }
  else if (rec) { bd.className = 'badge best'; bd.textContent = 'FIRST SCORE SET!'; }
  else if (prevBest > 0 && score >= prevBest * .75) { bd.className = 'badge close'; bd.textContent = `SO CLOSE! ${fmt(prevBest - score + 1)} TO BEAT YOUR BEST`; }
  else { bd.className = 'badge'; bd.textContent = ''; }
  $('ob').textContent = 'BEST ' + fmt(SV.best);
  const S = [['TIME', surv.toFixed(1) + 's'], ['CRASHES', R.cols], ['MULTI', 'x' + R.maxChain], ['PERFECT', R.perfs]];
  $('ochips').innerHTML = S.map((a, i) => `<div class="chip" style="animation-delay:${.15 + i * .08}s"><span>${a[0]}</span><b>${a[1]}</b></div>`).join('');
  renderMis($('omis'), doneNow);
  $('oxpg').textContent = '+' + fmt(gain) + ' XP';
  animXP($('oxp'), $('olv'), old, ups);
  const un = $('ounl');
  if (unlocked.length) {
    const i = unlocked[unlocked.length - 1], s = SKINS[i];
    un.innerHTML = `<i class="orb ${s.c ? '' : 'rb'}" style="--c:${s.c ? css(s.c) : '#ff5fd2'}"></i><div>NEW SKIN UNLOCKED<b>${s.n}</b></div><button class="btn3" id="equip">EQUIP</button>`;
    un.classList.remove('h');
    $('equip').onclick = e => { e.stopPropagation(); SV.skin = i; SV.seenSkin = 1; save(); $('equip').textContent = 'EQUIPPED'; sfx('click'); };
  } else un.classList.add('h');
  show('over');
  const t0 = performance.now(), el = $('os');
  (function cu(n) { const k = Math.min(1, (n - t0) / 1000); el.textContent = fmt(score * (1 - Math.pow(1 - k, 3))); if (k < 1 && state === 'over') requestAnimationFrame(cu); else el.textContent = fmt(score); })(t0);
  if (rec && prevBest > 0) {
    newBestRun = true; sfx('up'); hap('h');
    [0, 250, 500, 800, 1100, 1500, 1900].forEach(d => setTimeout(() => {
      if (state !== 'over') return;
      const x = W * rnd(.12, .88), y = H * rnd(.08, .45), c = ['255,216,74', '0,229,255', '255,80,200'][Math.random() * 3 | 0];
      emit(x, y, 50, 360, c, 1.2, 5); emit(x, y, 24, 520, '255,255,255', .6, 1, 1, 2.5); ring(x, y, 130, c, .8); sfx('boom', false, x);
    }, d));
  }
}
function animXP(bar, lvEl, old, ups) {
  const steps = []; let l = old.lvl;
  bar.classList.add('nt'); bar.style.width = (old.xp / need(old.lvl) * 100) + '%'; lvEl.textContent = 'LV ' + l;
  void bar.offsetWidth; bar.classList.remove('nt');
  if (ups.length) { for (const u of ups) { steps.push([100, null]); steps.push([0, u, true]); } steps.push([SV.xp / need(SV.lvl) * 100, null]); }
  else steps.push([SV.xp / need(SV.lvl) * 100, null]);
  let i = 0;
  const nx = () => {
    if (i >= steps.length || cur !== 'over') return;
    const [w, lv, instant] = steps[i++];
    if (instant) { bar.classList.add('nt'); bar.style.width = '0%'; void bar.offsetWidth; bar.classList.remove('nt'); lvEl.textContent = 'LV ' + lv; lvEl.classList.remove('up'); void lvEl.offsetWidth; lvEl.classList.add('up'); sfx('up'); hap('m'); setTimeout(nx, 120); }
    else { bar.style.width = w + '%'; setTimeout(nx, 800); }
  };
  setTimeout(nx, 500);
}

/* ================= UI RENDER ================= */
const CK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function renderMis(el, fresh = []) {
  el.innerHTML = SV.mis.map(m => {
    const D = MP[m.id], v = m.done ? m.n : Math.min(m.n, D.run ? 0 : m.p);
    const prog = m.done ? 'DONE' : (D.run ? `+${m.xp} XP` : `${fmt(v)}/${fmt(m.n)}`);
    return `<div class="mr ${m.done ? 'done' : ''} ${fresh.includes(m) ? 'new' : ''}"><span class="ck">${CK}</span><span class="mt">${D.d(m.n)}</span><span class="${m.done || !D.run ? 'mp' : 'mx'}">${prog}</span></div>`;
  }).join('');
}
function renderMenu() {
  $('mbest').textContent = SV.best ? 'BEST  ' + fmt(SV.best) : 'TAP TO PLAY';
  $('mlv').textContent = 'LV ' + SV.lvl;
  $('mxp').style.width = (SV.xp / need(SV.lvl) * 100) + '%';
  const nxt = SKINS.find(s => s.lv > SV.lvl);
  $('mnext').textContent = nxt ? 'SKIN @ LV ' + nxt.lv : 'MAX';
  renderMis($('mmis'));
  $('skdot').classList.toggle('h', !!SV.seenSkin);
}
function renderSkins() {
  $('skg').innerHTML = SKINS.map((s, i) => {
    const lock = SV.lvl < s.lv;
    return `<button class="sk ${i === SV.skin ? 'sel' : ''} ${lock ? 'lock' : ''}" data-i="${i}"><i class="orb ${s.c ? '' : 'rb'}" style="--c:${s.c ? css(s.c) : '#ff5fd2'}"></i><span class="nm">${s.n}</span>${lock ? `<span class="lk">LV ${s.lv}</span>` : ''}</button>`;
  }).join('');
}
function renderSettings() {
  document.querySelectorAll('.tg').forEach(b => b.classList.toggle('on', !!SV.set[b.dataset.k]));
  document.querySelectorAll('#sens button').forEach(b => b.classList.toggle('on', +b.dataset.v === SV.set.sens));
  $('ver').textContent = 'v' + VERSION;
}
function renderPauseBtns() { $('psfx').classList.toggle('off', !SV.set.sfx); }

let lastHud = {};
function hud(dt) {
  disp += (score - disp) * Math.min(1, dt * 14); if (Math.abs(score - disp) < 1) disp = score;
  const s = fmt(disp); if (lastHud.s !== s) { $('sc').textContent = s; lastHud.s = s; }
  const inC = combo > 0 && surv - lastBoom < CFG.comboWin, m = mult();
  if (lastHud.on !== inC) { $('cmb').classList.toggle('on', inC); lastHud.on = inC; }
  if (inC) {
    if (lastHud.m !== m) { const el = $('cmx'); el.textContent = 'x' + m; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); lastHud.m = m; }
    $('cmt').style.transform = `scaleX(${1 - (surv - lastBoom) / CFG.comboWin})`;
  } else lastHud.m = 0;
  const tt = surv.toFixed(1) + 's'; if (lastHud.tt !== tt) { $('odl').textContent = tt; lastHud.tt = tt; }
  const odon = odT > 0; if (lastHud.odon !== odon) { $('hud').classList.toggle('odon', odon); lastHud.odon = odon; }
  const st = streak >= 2 ? 'STREAK ' + streak : ''; if (lastHud.st !== st) { $('stk').textContent = st; lastHud.st = st; }
  if (lastHud.sh !== shield) { $('shd').classList.toggle('h', !shield); lastHud.sh = shield; }
}


/* ================= COMBO FIRE AURA ================= */
const FIRE = [null,
  { c1: '255,110,20', c2: '255,190,60', name: 'ON FIRE!', col: '#ff9a2e' },
  { c1: '255,190,30', c2: '255,240,140', name: 'BLAZING!', col: '#ffd84a' },
  { c1: '255,245,190', c2: '120,225,255', name: 'GODLIKE!', col: '#fff6c0' }];
function fireStep(dt) {
  const inC = combo > 0 && surv - lastBoom < CFG.comboWin, m = mult();
  const tier = inC ? (m >= 10 ? 3 : m >= 6 ? 2 : m >= 3 ? 1 : 0) : 0;
  if (tier > fireT) {
    const F = FIRE[tier];
    txt(F.name, P.x, P.y - 46 * U, F.col, 18 + tier * 3, 1.1);
    ring(P.x, P.y, 90 + tier * 30, F.c2, .45, 4); emit(P.x, P.y, 18 + tier * 8, 260, F.c1, .5, 5);
    sfx('ignite', tier); hap(tier >= 2 ? 'h' : 'm'); punch(P.x, P.y, .03 + tier * .015);
  } else if (tier === 0 && fireT > 0) {
    emit(P.x, P.y, 26, 160, '150,140,170', .7, 6); emit(P.x, P.y, 14, 220, '255,140,40', .4, 3);
    ring(P.x, P.y, 70, '255,150,60', .35, 2.5); sfx('fizz'); hap('l');
  }
  fireT = tier;
  const ft = tier ? .3 + tier * .23 : 0;
  fire += (ft - fire) * Math.min(1, dt * (ft > fire ? 5 : 9));
  if (fire > .04 && tier) {
    const F = FIRE[tier], n = Math.round((2 + fire * 7) * Q + Math.random());
    const sp = Math.hypot(P.vx, P.vy), bx = sp > 20 ? -P.vx / sp : 0, by = sp > 20 ? -P.vy / sp : -1;
    for (let i = 0, k = 0; i < PT.length && k < n; i++) {
      const p = PT[i]; if (p.on) continue; k++;
      const a = Math.random() * TAU, r = CFG.pr * U * Math.random();
      const rr = Math.random(); p.on = 1; p.k = 0; p.dr = 2.6; p.c = rr < .35 ? F.c2 : rr < .85 ? F.c1 : (fireT === 3 ? '120,200,255' : '255,60,20');
      p.x = P.x + Math.cos(a) * r; p.y = P.y + Math.sin(a) * r;
      const v = rnd(80, 190) * U * (.5 + fire);
      p.vx = -P.vx * .25 + bx * v + Math.cos(a) * 40 * U; p.vy = -P.vy * .25 + by * v + Math.sin(a) * 40 * U;
      p.l = p.m = rnd(.18, .38) * (.7 + fire * .6); p.s = rnd(4, 8.5) * U * (.6 + fire * .8);
    }
    if (tier === 3 && Math.random() < .35) emit(P.x, P.y, 2, 420, '160,230,255', .18, 1, 1, 4);
  }
}
function drawFire(pr) {
  if (fire < .02 || !fireT && fire < .05) return;
  const F = FIRE[Math.max(1, fireT)], sp = Math.hypot(P.vx, P.vy), hx = sp > 20 ? P.vx / sp : 0, hy = sp > 20 ? P.vy / sp : -1;
  const str = Math.min(1, sp / (400 * U));
  const gr = pr * (5 + fire * 7) * (1 + .06 * Math.sin(clock * 30));
  X.globalAlpha = Math.min(1, fire * .9); X.drawImage(gl(F.c1), P.x - gr, P.y - gr, gr * 2, gr * 2); X.globalAlpha = 1;
  for (const [layer, col, k, al] of [[0, F.c1, 1, .3], [1, F.c2, .66, .34], [2, '255,255,235', .36, .38]]) {
    const N = 26, pts = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const back = Math.max(0, -(ca * hx + sa * hy));
      const nz = .5 + .5 * Math.sin(clock * (13 + layer * 4) + i * .95) * Math.cos(clock * 7.1 + i * 1.75 + layer);
      const r = pr * (1.2 + fire * k * (.45 + 1.1 * nz) + Math.pow(back, 3) * fire * k * (2.2 + str * 4) * (.6 + .4 * nz));
      pts.push(P.x + ca * r, P.y + sa * r);
    }
    X.beginPath(); X.moveTo((pts[0] + pts[2 * N - 2]) / 2, (pts[1] + pts[2 * N - 1]) / 2);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; X.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], (pts[i * 2] + pts[j * 2]) / 2, (pts[i * 2 + 1] + pts[j * 2 + 1]) / 2); }
    X.closePath(); X.fillStyle = `rgba(${col},${al * Math.min(1, fire * 1.5)})`; X.fill();
  }
  if (fireT === 3) {
    X.strokeStyle = 'rgba(170,235,255,.9)'; X.lineWidth = 1.6 * U;
    for (let j = 0; j < 2; j++) if (Math.random() < .55) {
      let a = Math.random() * TAU, r = pr * 1.6; X.beginPath(); X.moveTo(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r);
      for (let q = 0; q < 4; q++) { a += rnd(-.5, .5); r += pr * rnd(.4, .9); X.lineTo(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r); }
      X.stroke();
    }
  }
}

/* ================= STEP ================= */
function step(dt) {
  clock += dt; beat *= Math.pow(.003, dt);
  if (slowT > 0) slowT -= dt;
  ts += ((slowT > 0 ? slowK : 1) - ts) * Math.min(1, dt * 10);
  let g = dt * ts; if (hitstop > 0) { hitstop -= dt; g *= .05; }
  gclock += g;
  shake *= Math.pow(.012, dt); flash = Math.max(0, flash - dt * 1.8);
  ph.x = W / 2 + Math.cos(clock * .41) * W * .3; ph.y = H * .5 + Math.sin(clock * .57) * H * .26;

  // camera
  cam.k *= Math.pow(.02, dt);
  let tz = 1 + cam.k, tx = W / 2 + (cam.px - W / 2) * cam.k * 2.2, ty = H / 2 + (cam.py - H / 2) * cam.k * 2.2;
  if (state === 'dying' || (state === 'over' && performance.now() - overAt < 400)) { tz = 1.32; tx = P.x; ty = P.y; }
  const ck = Math.min(1, dt * (state === 'dying' ? 3 : 8));
  cam.z += (tz - cam.z) * ck; cam.x += (tx - cam.x) * ck; cam.y += (ty - cam.y) * ck;
  if (state === 'over' || state === 'menu') { cam.z += (1 - cam.z) * Math.min(1, dt * 2); cam.x += (W / 2 - cam.x) * Math.min(1, dt * 2); cam.y += (H / 2 - cam.y) * Math.min(1, dt * 2); }

  const play = state === 'play';
  // player (moves in real time: bullet-time feel)
  if (play) {
    const ox = P.x, oy = P.y, k = 1 - Math.exp(-18 * dt), m = CFG.pr * U;
    P.x = clamp(P.x + (P.tx - P.x) * k, m, W - m); P.y = clamp(P.y + (P.ty - P.y) * k, m, H - m);
    P.vx = (P.x - ox) / dt; P.vy = (P.y - oy) / dt;
    tri = (tri + 1) % TR; trx[tri] = P.x; try_[tri] = P.y;
    const sk = SKINS[SV.skin];
    if (sk.fx && Math.random() < .5) emit(P.x, P.y, 1, 40, odT > 0 ? '255,210,80' : skinRGB(SV.skin, clock).join(','), .6, 3);
    if (odT > 0 && Math.random() < .7) emit(P.x, P.y, 1, 90, '255,200,70', .5, 4);
    if (inv > 0) inv -= dt;
  }

  let I = .3;
  if (play) {
    surv += g;
    let near = 0; for (const e of E) if (e.on && Math.hypot(e.x - P.x, e.y - P.y) < 150 * U) near++;
    skill += (.35 - skill) * dt * .02; if (near >= 6) skill -= dt * .02 * (near - 5); skill = clamp(skill, 0, 1);
    const wave = .9 + .15 * Math.sin(surv * .15);
    I = clamp((.18 + Math.min(surv / 90, 1) * .57 + skill * .2) * wave + Math.max(0, surv - 120) / 600, .15, 1.25);
    if (tut) I = Math.min(I, .05);
    if (odT > 0) I = Math.max(I, .62);
    curI = I;
    const target = Math.round(Math.min(lerp(6, 34, I) + Math.max(0, I - 1) * 40, 52)); let act = 0; for (const e of E) if (e.on) act++;
    spT -= g;
    const canSpawn = !tut || tut.step >= 1;
    if (canSpawn && act < target && spT <= 0) { spawn(I, P.x, P.y); spT = lerp(.85, .2, I) * rnd(.7, 1.3); }
    if (tut) tutStep(dt, act);
    if (surv - lastNear > 6) streak = 0;
    if (surv - lastBoom > CFG.comboWin) combo = 0;
    fireStep(dt);
    if (odT > 0) { odT -= g; od = Math.max(0, odT / CFG.odDur); if (odT <= 0) { od = 0; odT = 0; txt('OVERDRIVE OVER', P.x, P.y - 40 * U, '#ffd84a', 14, 1); } }
    misT -= dt; if (misT <= 0) { misT = .3; misCheck(); }
    MU.I += (I - MU.I) * Math.min(1, dt * .6); MU.od = odT > 0;
  } else if (state === 'menu') {
    let act = 0; for (const e of E) if (e.on) act++;
    spT -= g; if (act < 9 && spT <= 0) { spawn(.35, ph.x, ph.y); spT = rnd(.4, 1); }
    MU.I += (0 - MU.I) * Math.min(1, dt); MU.od = 0;
  } else { MU.od = 0; }

  // enemies
  const spd = lerp(115, 215, Math.min(I, 1)) * (1 + Math.max(0, I - 1) * .6), tgx = play ? P.x : ph.x, tgy = play ? P.y : ph.y, calmK = play ? 1 : .6;
  for (const e of E) {
    if (!e.on) continue;
    if (e.prime >= 0) { e.prime -= g; if (e.prime <= 0) { kill(e, 'chain'); continue; } }
    const dx = tgx - e.x, dy = tgy - e.y, d = Math.hypot(dx, dy) || 1, ms = spd * e.sp * U * calmK;
    let s = Math.hypot(e.vx, e.vy);
    if (e.ty === 3 && e.ds) {
      e.dt -= g;
      if (e.ds === 1) { e.vx *= 1 - Math.min(1, 5 * g); e.vy *= 1 - Math.min(1, 5 * g); if (e.dt > .22) { e.ax = dx / d; e.ay = dy / d; } if (e.dt <= 0) { e.ds = 2; e.dt = .5; const v = ms * 3.6; e.vx = e.ax * v; e.vy = e.ay * v; if (play) sfx('dash', 0, e.x); } }
      else if (e.dt <= 0) { e.ds = 0; e.dt = rnd(2.2, 3.8); }
    } else {
      if (e.ty === 3 && play) { e.dt -= g; if (e.dt <= 0 && d < 330 * U && e.age > 1.2 && e.x > 0 && e.x < W && e.y > 0 && e.y < H) { e.ds = 1; e.dt = .75; } }
      let h = s > 8 ? Math.atan2(e.vy, e.vx) : Math.atan2(dy, dx), er = Math.atan2(dy, dx) - h;
      er = Math.atan2(Math.sin(er), Math.cos(er));
      const top = ms * 1.75, mx = e.tn * (2.8 - 1.9 * Math.min(s / top, 1)) * g;
      h += clamp(er, -mx, mx);
      if (Math.abs(er) > .8) s = Math.max(ms * .35, s - 260 * U * g); else s = Math.min(top, s + 110 * U * g);
      e.vx = Math.cos(h) * s; e.vy = Math.sin(h) * s;
    }
    e.x += e.vx * g; e.y += e.vy * g; e.age += g;
    if (play) {
      const pr = CFG.pr * U * (odT > 0 ? 1.7 : 1), gap = Math.hypot(P.x - e.x, P.y - e.y) - pr - e.r;
      if (gap < -e.r * .15) {
        if (odT > 0) { kill(e, 'od'); continue; }
        if (inv > 0) continue;
        if (shield) {
          shield = 0; inv = 1.2; kill(e, 'shield'); slow(.45, .3); sfx('shield'); hap('h');
          ring(P.x, P.y, 140, '0,229,255', .5, 5); emit(P.x, P.y, 30, 400, '160,250,255', .6, 1, 1, 3);
          banner('SHIELD BROKEN', '#7df9ff', '', 30, .9); continue;
        }
        die(); break;
      }
      if (!e.zin) { if (gap < CFG.near * U) { e.zin = 1; e.mn = gap; e.dn = 0; } }
      else { if (gap < e.mn) e.mn = gap; else if (!e.dn && gap > e.mn + 2 * U) { e.dn = 1; if (odT <= 0) dodge(e.mn); } if (gap > CFG.near * U + 16 * U) { e.zin = 0; e.dn = 0; } }
    }
  }
  // enemy vs enemy
  if (state !== 'paused') for (let i = 0; i < E.length; i++) {
    const a = E[i]; if (!a.on || a.age < .6) continue;
    for (let j = i + 1; j < E.length; j++) {
      const b = E[j]; if (!b.on || b.age < .6) continue;
      const rr = (a.r + b.r) * .92;
      if (Math.abs(a.x - b.x) < rr && Math.abs(a.y - b.y) < rr && Math.hypot(a.x - b.x, a.y - b.y) < rr) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, big = a.ty === 2 || b.ty === 2;
        kill(a, 'col'); kill(b, 'col');
        if (state === 'play') link(mx, my, big);
        if (state === 'play' && tut && tut.step === 1) { tut.step = 2; tut.t = 0; SV.tut = 1; save(); setTut('BOOM! KEEP CRASHING THEM FOR COMBOS', false); }
        break;
      }
    }
  }
  // pickups
  for (const p of PK) {
    if (!p.on) continue;
    p.age += g; p.life -= g; if (p.life <= 0) { p.on = 0; continue; }
    if (play && Math.hypot(p.x - P.x, p.y - P.y) < (CFG.pr + 20) * U) collect(p);
  }
  if (NOVA.on) {
    NOVA.r += NOVA.mr / .4 * g;
    for (const e of E) if (e.on && e.prime < 0 && Math.hypot(e.x - NOVA.x, e.y - NOVA.y) < NOVA.r + e.r) e.prime = .01;
    if (NOVA.r >= NOVA.mr) NOVA.on = 0;
  }
  // fx pools
  for (const p of PT) { if (!p.on) continue; p.l -= g; if (p.l <= 0) { p.on = 0; continue; } p.x += p.vx * g; p.y += p.vy * g; const f = 1 - Math.min(1, p.dr * g); p.vx *= f; p.vy *= f; }
  for (const r of RG) { if (!r.on) continue; r.l -= g; if (r.l <= 0) { r.on = 0; continue; } const k = 1 - r.l / r.m; r.r = r.mr * (1 - Math.pow(1 - k, 3)); }
  for (const q of LG) { if (!q.on) continue; q.l -= g; if (q.l <= 0) q.on = 0; }
  for (const f of FT) { if (!f.on) continue; f.l -= dt; f.y -= 34 * U * dt; if (f.l <= 0) f.on = 0; }
  if (BAN.on) { BAN.age += dt; if (BAN.age > BAN.dur) BAN.on = 0; }
  if (state === 'dying') { deadT += dt; if (deadT > 1.15) { state = 'ad'; maybeAd(() => { if (state === 'ad') showOver(); }); } }
}
function tutStep(dt, act) {
  tut.t += dt;
  if (tut.step === 0 && tut.moved > 160 * U) {
    tut.step = 1; tut.t = 0; setTut('LURE THEM INTO EACH OTHER', false);
    // two orbs from opposite sides, aimed to cross near the player
    for (const sx of [-1, 1]) { const e = E.find(q => !q.on); if (!e) break; Object.assign(e, { on: 1, ty: 0, r: ENC[0].r * U, sp: .9, tn: 2.2, x: sx < 0 ? -30 * U : W + 30 * U, y: P.y - 120 * U, vx: -sx * 80 * U, vy: 0, age: 0, zin: 0, dn: 0, prime: -1, ds: 0, dt: 9 }); }
  } else if (tut.step === 1 && tut.t > 8 && act < 2) { spawn(.2, P.x, P.y); tut.t = 4; }
  else if (tut.step === 2 && tut.t > 3) { tut.step = 3; tut.t = 0; setTut('SKIM PAST THEM = BONUS POINTS', false); }
  else if (tut.step === 3 && tut.t > 3.2) { setTut(null); tut = null; }
}

/* ================= DRAW ================= */
function drawTrail(rgb, pr, a) {
  const n = TR, L = [], Rt = [];
  for (let i = 0; i < n; i++) {
    const ia = (tri - i + TR) % TR, ib = (tri - Math.min(i + 1, n - 1) + TR) % TR;
    let dx = trx[ia] - trx[ib], dy = try_[ia] - try_[ib]; const d = Math.hypot(dx, dy);
    if (d < .001) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
    const w = pr * Math.pow(1 - i / (n - 1), 1.3);
    L.push(trx[ia] - dy * w, try_[ia] + dx * w); Rt.push(trx[ia] + dy * w, try_[ia] - dx * w);
  }
  for (const [k, al] of [[1.9, .12], [1, .4], [.42, .55]]) {
    X.beginPath(); X.moveTo(trx[tri] + (L[0] - trx[tri]) * k, try_[tri] + (L[1] - try_[tri]) * k);
    for (let i = 1; i < n; i++) { const ia = (tri - i + TR) % TR; X.lineTo(trx[ia] + (L[i * 2] - trx[ia]) * k, try_[ia] + (L[i * 2 + 1] - try_[ia]) * k); }
    for (let i = n - 1; i >= 0; i--) { const ia = (tri - i + TR) % TR; X.lineTo(trx[ia] + (Rt[i * 2] - trx[ia]) * k, try_[ia] + (Rt[i * 2 + 1] - try_[ia]) * k); }
    X.closePath(); X.fillStyle = k < .5 ? `rgba(255,255,255,${al * a})` : `rgba(${rgb},${al * a})`; X.fill();
  }
}
function draw() {
  const calm = SV.set.calm, play = state === 'play';
  X.setTransform(DPR, 0, 0, DPR, 0, 0); X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1;
  X.fillStyle = '#05040d'; X.fillRect(0, 0, W, H);
  // stars (screen space, parallax)
  const ox = (cam.x - W / 2), oy = (cam.y - H / 2) + clock * 6;
  X.fillStyle = '#d6e6ff';
  for (const s of STARS) {
    X.globalAlpha = .25 + .45 * s.z * (.6 + .4 * Math.sin(clock * s.tw + s.p));
    const x = ((s.x - ox * s.z * .15) % W + W) % W, y = ((s.y + oy * s.z) % H + H) % H;
    X.fillRect(x, y, s.s, s.s);
  }
  X.globalAlpha = 1; X.drawImage(VIG, 0, 0, W, H);

  // camera
  let sx = 0, sy = 0; const sh = shake * (calm ? .3 : 1);
  if (sh > .3) { sx = (Math.random() - .5) * sh; sy = (Math.random() - .5) * sh; }
  const z = cam.z; X.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - cam.x * z + sx), DPR * (H / 2 - cam.y * z + sy));
  X.globalAlpha = (play || state === 'dying' ? .7 : .45) + beat * .35; X.drawImage(GRID, 0, 0, W, H); X.globalAlpha = 1;
  X.strokeStyle = odT > 0 ? `rgba(255,200,60,${.55 + .3 * Math.sin(clock * 12)})` : 'rgba(140,90,255,.4)'; X.lineWidth = 2; X.strokeRect(2, 2, W - 4, H - 4);

  X.globalCompositeOperation = 'lighter';
  // dasher telegraph
  for (const e of E) {
    if (!e.on || e.ty !== 3 || e.ds !== 1) continue;
    const a = .35 + .35 * Math.sin(clock * 40);
    X.strokeStyle = `rgba(255,60,200,${a})`; X.lineWidth = 2 * U; X.setLineDash([8 * U, 8 * U]);
    X.beginPath(); X.moveTo(e.x, e.y); X.lineTo(e.x + e.ax * 420 * U, e.y + e.ay * 420 * U); X.stroke(); X.setLineDash([]);
  }
  // nova wave
  if (NOVA.on) { X.strokeStyle = `rgba(255,90,220,${1 - NOVA.r / NOVA.mr})`; X.lineWidth = 10 * U; X.beginPath(); X.arc(NOVA.x, NOVA.y, NOVA.r, 0, TAU); X.stroke(); }
  for (const q of LG) { if (!q.on) continue; X.globalAlpha = q.l / q.m * .55; const r = q.r * (1.4 - .4 * q.l / q.m); X.drawImage(gl(q.c), q.x - r, q.y - r, r * 2, r * 2); }
  X.globalAlpha = 1;
  for (const r of RG) { if (!r.on) continue; X.strokeStyle = `rgba(${r.c},${r.l / r.m})`; X.lineWidth = r.w * U * (.4 + .6 * r.l / r.m); X.beginPath(); X.arc(r.x, r.y, r.r, 0, TAU); X.stroke(); }
  // particles
  X.lineCap = 'round';
  for (const p of PT) {
    if (!p.on) continue; const a = p.l / p.m;
    if (p.k) { X.strokeStyle = `rgba(${p.c},${a})`; X.lineWidth = 2 * U * (.5 + a); X.beginPath(); X.moveTo(p.x, p.y); X.lineTo(p.x - p.vx * .045, p.y - p.vy * .045); X.stroke(); }
    else { X.globalAlpha = a; const s = p.s * (.5 + a); X.drawImage(gl(p.c), p.x - s, p.y - s, s * 2, s * 2); X.globalAlpha = 1; }
  }
  // enemy glows
  for (const e of E) {
    if (!e.on) continue; const a = Math.min(1, e.age * 3);
    X.globalAlpha = .8 * a; const gr = e.r * (e.prime >= 0 ? 5 : 3.3); X.drawImage(gl(e.prime >= 0 ? '255,255,255' : ENC[e.ty].g), e.x - gr, e.y - gr, gr * 2, gr * 2);
  }
  X.globalAlpha = 1;
  // pickups glow
  for (const p of PK) { if (!p.on) continue; const pu = 1 + .15 * Math.sin(p.age * 6), r = 34 * U * pu; X.globalAlpha = p.life < 2.5 && (p.life * 8 | 0) % 2 ? .3 : 1; X.drawImage(gl(PKC[p.ty]), p.x - r, p.y - r, r * 2, r * 2); }
  X.globalAlpha = 1;
  // player trail + glow
  const showP = play || (state === 'dying' && deadT < .03) || state === 'paused';
  const sk = odT > 0 ? [255, 205, 70] : skinRGB(SV.skin, clock), rgb = sk.join(','), pr = CFG.pr * U, blink = inv > 0 && (clock * 16 | 0) % 2;
  if (showP && !blink) {
    if (play || state === 'paused') drawFire(pr);
    drawTrail(fireT ? FIRE[fireT].c1 : rgb, pr * (1.05 + fire * .5), 1);
    const gr = pr * (odT > 0 ? 8 : 5.4) * (1 + .1 * Math.sin(clock * 7)); X.drawImage(gl(rgb), P.x - gr, P.y - gr, gr * 2, gr * 2);
  }
  X.globalCompositeOperation = 'source-over';
  // enemies
  for (const e of E) {
    if (!e.on) continue; const a = Math.min(1, e.age * 3); X.globalAlpha = a;
    const r = e.r * (e.ty === 3 && e.ds === 1 ? 1 + .12 * Math.sin(clock * 50) : 1);
    X.drawImage(BODY[e.ty], e.x - r, e.y - r, r * 2, r * 2);
    const h = Math.atan2(e.vy, e.vx);
    X.save(); X.translate(e.x + Math.cos(h) * r * .08, e.y + Math.sin(h) * r * .08); X.rotate(h); X.drawImage(EYES, -r, -r, r * 2, r * 2); X.restore();
    if (e.ty === 2) { X.strokeStyle = 'rgba(255,140,160,.75)'; X.lineWidth = 2; X.beginPath(); X.arc(e.x, e.y, r + 4 * U, 0, TAU); X.stroke(); }
    if (e.prime >= 0) { X.globalAlpha = .7; X.fillStyle = '#fff'; X.beginPath(); X.arc(e.x, e.y, r * .9, 0, TAU); X.fill(); }
  }
  X.globalAlpha = 1;
  // pickups icons
  X.textAlign = 'center';
  for (const p of PK) {
    if (!p.on) continue; const fl = p.life < 2.5 && (p.life * 8 | 0) % 2; if (fl) continue;
    const s = 24 * U * (1 + .08 * Math.sin(p.age * 6));
    X.save(); X.translate(p.x, p.y); X.rotate(p.ty === 0 ? p.age * 1.5 : 0); X.drawImage(ICON[p.ty], -s, -s, s * 2, s * 2); X.restore();
    X.font = `800 ${9 * U}px VD,sans-serif`; X.fillStyle = `rgba(${PKC[p.ty]},.95)`; X.fillText(PKN[p.ty], p.x, p.y + 32 * U);
  }
  // player core
  if (showP && !blink) {
    X.fillStyle = '#f2ffff'; X.beginPath(); X.arc(P.x, P.y, pr * .72, 0, TAU); X.fill();
    X.strokeStyle = fireT ? `rgb(${FIRE[fireT].c2})` : css(sk); X.lineWidth = 2.6 * U; X.beginPath(); X.arc(P.x, P.y, pr, 0, TAU); X.stroke();
    if (odT > 0) { X.strokeStyle = `rgba(255,220,100,${.6 + .3 * Math.sin(clock * 20)})`; X.lineWidth = 2 * U; X.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + clock * 4, rr = pr * (i % 2 ? 1.5 : 2.1); X.lineTo(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr); } X.closePath(); X.stroke(); }
    if (shield) { X.strokeStyle = `rgba(0,229,255,${.6 + .25 * Math.sin(clock * 6)})`; X.lineWidth = 2.2 * U; X.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + clock * 1.2; X.lineTo(P.x + Math.cos(a) * pr * 2, P.y + Math.sin(a) * pr * 2); } X.closePath(); X.stroke(); }
  }
  // floating text (world)
  for (const f of FT) {
    if (!f.on) continue; X.globalAlpha = Math.min(1, f.l / f.m * 2);
    X.font = `italic 900 ${f.s}px VD,sans-serif`; X.fillStyle = 'rgba(0,0,0,.45)'; X.fillText(f.t, f.x + 1.5, f.y + 2); X.fillStyle = f.c; X.fillText(f.t, f.x, f.y);
  }
  X.globalAlpha = 1;

  // ---- screen space ----
  X.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (ts < .85) { X.globalAlpha = Math.min(1, (1 - ts) * 1.2) * (state === 'dying' ? 1 : .6); X.drawImage(state === 'dying' ? EDGE.r : EDGE.c, 0, 0, W, H); }
  if (odT > 0) { X.globalAlpha = .55 + .25 * Math.sin(clock * 10); X.drawImage(EDGE.g, 0, 0, W, H); }
  X.globalAlpha = 1;
  if (BAN.on && (play || state === 'dying')) {
    const k = BAN.age, a = k < BAN.dur - .25 ? 1 : (BAN.dur - k) / .25, sc = 1 + .55 * Math.exp(-k * 12) * Math.cos(k * 30);
    X.font = `italic 900 ${BAN.s * U}px VD,sans-serif`; const fit = Math.min(1, W * .9 / (X.measureText(BAN.t).width || 1));
    X.save(); X.translate(W / 2, H * .3); X.scale(sc * fit, sc * fit); X.globalAlpha = Math.max(0, a);
    X.textAlign = 'center'; X.textBaseline = 'middle';
    X.shadowColor = BAN.c; X.shadowBlur = 22 * U; X.fillStyle = BAN.c; X.fillText(BAN.t, 0, 0);
    X.shadowBlur = 0; X.fillStyle = 'rgba(255,255,255,.9)'; X.fillText(BAN.t, 0, 0);
    X.globalCompositeOperation = 'source-atop'; X.fillStyle = BAN.c; X.globalAlpha = Math.max(0, a) * .55; X.fillText(BAN.t, 0, 0); X.globalCompositeOperation = 'source-over';
    if (BAN.sub) { X.globalAlpha = Math.max(0, a) * .9; X.font = `800 ${13 * U}px VD,sans-serif`; X.fillStyle = '#fff'; X.fillText(BAN.sub.split('').join(' '), 0, BAN.s * U * .75); }
    X.restore(); X.textBaseline = 'alphabetic';
  }
  if (flash > 0) { X.globalAlpha = Math.min(calm ? .1 : .4, flash); X.fillStyle = `rgb(${flashC})`; X.fillRect(0, 0, W, H); X.globalAlpha = 1; }
}

/* ================= LOOP ================= */
let last = 0, fAcc = 0, fN = 0;
function frame(n) {
  requestAnimationFrame(frame);
  const raw = last ? (n - last) / 1000 : 1 / 60; last = n;
  const dt = Math.min(raw, .05);
  if (state === 'play') { fAcc += raw; fN++; if (fAcc > 2.5) { if (fAcc / fN > .021 && Q > .5) { Q -= .25; resize(); } fAcc = fN = 0; } }
  if (state !== 'paused' && !frozen) step(dt);
  if (state === 'play') hud(dt);
  draw();
}

/* ================= INPUT ================= */
const SENS = [1.15, 1.55, 2.05];
let lx = 0, ly = 0, pid = null;
function pdown(e) {
  audioInit();
  if (e.pointerType !== 'mouse') { if (pid !== null) return; pid = e.pointerId; lx = e.clientX; ly = e.clientY; }
  else if (state === 'play') { P.tx = e.clientX; P.ty = e.clientY; }
}
function pmove(e) {
  if (state !== 'play') return;
  if (e.pointerType === 'mouse') { P.tx = e.clientX; P.ty = e.clientY; if (tut) tut.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); return; }
  if (e.pointerId !== pid) return;
  const k = SENS[SV.set.sens] || 1.55, dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k, m = CFG.pr * U;
  P.tx = clamp(P.tx + dx, m, W - m); P.ty = clamp(P.ty + dy, m, H - m); lx = e.clientX; ly = e.clientY;
  if (tut) tut.moved += Math.abs(dx) + Math.abs(dy);
}
function pup(e) { if (e.pointerId === pid) pid = null; }
addEventListener('pointerdown', pdown); addEventListener('pointermove', pmove);
addEventListener('pointerup', pup); addEventListener('pointercancel', pup);
addEventListener('resize', resize);

/* ================= BUTTONS ================= */
const on = (id, f) => $(id).addEventListener('click', e => { audioInit(); f(e); });
on('play', () => { sfx('click'); start(); });
on('retry', () => { if (performance.now() - overAt < 450) return; sfx('click'); start(); });
on('ohome', () => { if (performance.now() - overAt < 450) return; sfx('click'); goHome(); });
on('oshare', () => { if (performance.now() - overAt < 450) return; share(); });
on('pb', () => pause());
on('res', () => { sfx('click'); resume(); });
on('phome', () => { sfx('click'); goHome(); });
on('psfx', () => { SV.set.sfx ^= 1; save(); applyVolumes(); renderPauseBtns(); sfx('click'); });
on('bskin', () => { sfx('click'); SV.seenSkin = 1; save(); renderSkins(); show('skins'); });
on('bset', () => { sfx('click'); renderSettings(); show('settings'); });
on('priv', () => { try { AdM && AdM.showPrivacyOptionsForm(); } catch (e) {} });
on('rtut', () => { SV.tut = 0; save(); sfx('click'); toast('Tutorial will play next run'); });
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { sfx('click'); goHome(); }));
$('skg').addEventListener('click', e => {
  const b = e.target.closest('.sk'); if (!b) return; const i = +b.dataset.i;
  if (SV.lvl < SKINS[i].lv) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); hap('l'); toast(`Reach <b>LV ${SKINS[i].lv}</b> to unlock`); return; }
  SV.skin = i; save(); renderSkins(); sfx('pick'); hap('l');
});
document.querySelectorAll('.tg').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.k; SV.set[k] ^= 1; save(); applyVolumes(); renderSettings(); sfx('click'); if (k === 'vib' && SV.set.vib) hap('m');
}));
document.querySelectorAll('#sens button').forEach(b => b.addEventListener('click', () => { SV.set.sens = +b.dataset.v; save(); renderSettings(); sfx('click'); }));

async function share() {
  const t = `I scored ${fmt(score)} in VOID DODGE 🔥 Can you beat it?`;
  const url = APP_ID.startsWith('__') ? '' : 'https://play.google.com/store/apps/details?id=' + APP_ID;
  try {
    if (PL.Share) { await PL.Share.share({ title: 'VOID DODGE', text: t, url: url || undefined, dialogTitle: 'Share your score' }); return; }
    if (navigator.share) { await navigator.share({ title: 'VOID DODGE', text: url ? t + ' ' + url : t }); return; }
    await navigator.clipboard.writeText(url ? t + ' ' + url : t); toast('Copied to clipboard');
  } catch (e) {}
}

/* ================= SYSTEM: back button, background ================= */
let lastBack = 0;
function back() {
  if (state === 'play') { pause(); return; }
  if (state === 'paused') { goHome(); return; }
  if (state === 'over' || state === 'dying' || state === 'ad') { goHome(); return; }
  if (cur === 'skins' || cur === 'settings') { goHome(); return; }
  const n = performance.now();
  if (n - lastBack < 2000) { try { PL.App && PL.App.exitApp(); } catch (e) {} }
  else { lastBack = n; toast('Press back again to exit'); }
}
if (PL.App) {
  try {
    PL.App.addListener('backButton', back);
    PL.App.addListener('pause', () => { pause(); if (AU.ctx) AU.ctx.suspend(); });
    PL.App.addListener('resume', () => { if (AU.ctx) AU.ctx.resume(); last = 0; });
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); if (AU.ctx) AU.ctx.suspend(); }
  else { if (AU.ctx) AU.ctx.resume(); last = 0; }
});
addEventListener('keydown', e => { if (e.key === 'Escape') back(); if (e.key === ' ' && state === 'paused') resume(); });

/* ================= BOOT ================= */
resize(); renderMenu(); show('menu');
P.x = P.tx = W / 2; P.y = P.ty = H * .62; cam.x = W / 2; cam.y = H / 2;
(document.fonts ? document.fonts.load('italic 900 30px VD') : Promise.resolve()).catch(() => {}).then(() => requestAnimationFrame(frame));
setTimeout(adsInit, 600);

if (DEV) window.VD = {
  get state() { return state; }, P, E, PK, SV, start, goHome, showOver, die, banner, startOD, spawn, kill, step, draw, collect,
  freeze(b) { frozen = b; }, setScore(v) { score = disp = v; while (nextMile < MILES.length && v >= MILES[nextMile]) nextMile++; }, setCombo(c) { combo = c; lastBoom = surv; },
  setOD(v) { od = v; }, setShield(v) { shield = v; }, setStreak(v) { streak = v; lastNear = surv; },
  enemy(x, y, ty = 0, vx = 0, vy = 0) { const e = E.find(q => !q.on); Object.assign(e, { on: 1, ty, r: ENC[ty].r * U, sp: ENC[ty].sp, tn: ENC[ty].tn, x, y, vx, vy, age: 2, zin: 0, dn: 0, prime: -1, ds: 0, dt: 9 }); return e; },
  pick(x, y, ty) { const p = PK.find(q => !q.on); Object.assign(p, { on: 1, x, y, ty, life: 9, age: 0 }); },
  trail(pts) { for (let i = 0; i < TR; i++) { const p = pts[Math.min(i, pts.length - 1)]; const k = (tri - i + TR) % TR; trx[k] = p[0]; try_[k] = p[1]; } },
  slow, ring, emit, punch, doFlash, txt, light, blast, setT(v) { surv = v; }, fireStep, get fire() { return fire; },
  maybeAd, get runs() { return SV.runs; },
  async renderSfx(name, arg, secs = 1.6) {
    const keep = { ...AU }, c = new OfflineAudioContext(2, 44100 * secs, 44100);
    AU.ctx = c; audioSetup(c); AU.sfx.gain.value = .85; SFX[name](.01, arg, 0);
    const buf = await c.startRendering(); Object.assign(AU, keep);
    const L = buf.getChannelData(0), R = buf.getChannelData(1); let pk = 0, ss = 0;
    for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (v > pk) pk = v; ss += L[i] * L[i]; }
    const out = []; for (let i = 0; i < L.length; i++) out.push(Math.round(L[i] * 32000), Math.round(R[i] * 32000));
    return { pk, rms: Math.sqrt(ss / L.length), pcm: out };
  },
  get W() { return W; }, get H() { return H; }, get U() { return U; }, get R() { return R; }, get score() { return score; }
};
})();
