// The shared engine for all fifteen designs: tilt and pointer movement, one animation loop, and small helpers.
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const query = new URLSearchParams(location.search);
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || query.has('still');
export const touch = matchMedia('(pointer: coarse)').matches, stacked = matchMedia('(max-width:759px),(orientation:portrait)'), narrow = () => stacked.matches;
export const root = document.documentElement;
root.classList.add('js'); if (calm) root.classList.add('calm');

/* ---------- movement: mouse, phone tilt, or a slow drift when nobody is doing anything ---------- */
export const motion = { x: 0, y: 0, px: innerWidth * .6, py: innerHeight * .4, t: 0, dt: 0, scroll: scrollY, vel: 0, tilting: false, hand: 0 }; // hand = 1 while someone is really pointing, 0 while it drifts by itself
let tx = 0, ty = 0, last = -9, base = null, fx = motion.px, fy = motion.py;
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && (motion.tilting || root.classList.contains('nofinger'))) return; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; fx = e.clientX; fy = e.clientY; last = performance.now() / 1000; }, { passive: true });
function onTilt(e) {
  if (e.gamma == null || e.beta == null) return; const a = (screen.orientation?.angle ?? 0) * Math.PI / 180, g = e.gamma, b = e.beta, u = g * Math.cos(a) + b * Math.sin(a), v = b * Math.cos(a) - g * Math.sin(a);
  if (!base) base = [u, v]; base[0] += (u - base[0]) * .006; base[1] += (v - base[1]) * .006; // however the phone is held becomes the middle
  if (!motion.tilting) { motion.tilting = true; const b = $('[data-tilt]'); if (b) b.hidden = true; } tx = clamp((u - base[0]) / 20, -1, 1); ty = clamp((v - base[1]) / 20, -1, 1); fx = innerWidth * (.5 + tx * .5); fy = innerHeight * (.5 + ty * .5); last = performance.now() / 1000; root.classList.add('tilting');
}
const listen = () => { removeEventListener('deviceorientation', onTilt); addEventListener('deviceorientation', onTilt); };
if (!calm && touch && 'DeviceOrientationEvent' in window) { // most phones send their tilt straight away; iPhones wait for a tap, so the button only appears when nothing has arrived
  const ask = DeviceOrientationEvent.requestPermission, b = $('[data-tilt]'); listen();
  if (typeof ask === 'function' && b) { setTimeout(() => { if (!motion.tilting) b.hidden = false; }, 1100); b.addEventListener('click', async () => { try { if (await ask.call(DeviceOrientationEvent) === 'granted') listen(); } catch { /* refused */ } b.hidden = true; }); }
}
addEventListener('resize', () => { base = null; });

/* ---------- one loop for everything; anything off screen sleeps ---------- */
const jobs = new Set(); let running = false;
export function tick(fn, el, margin = '20%') { const j = { fn, on: !el }; jobs.add(j); if (el) new IntersectionObserver(([e]) => { j.on = e.isIntersecting; if (calm && j.on) once(2); }, { rootMargin: margin }).observe(el); if (calm) once(); return () => jobs.delete(j); }
const run = () => { for (const j of jobs) if (j.on) try { j.fn(motion.t, motion.dt); } catch (e) { jobs.delete(j); console.error(e); } };
let asked = 0, passes = 1; export const once = (n = 1) => { passes = Math.max(passes, n === 2 ? 2 : 1); if (!asked) asked = requestAnimationFrame(() => { asked = 0; motion.scroll = scrollY; motion.t = 7.3; for (; passes > 0; passes--) run(); passes = 1; }); }; // two passes when sizes change, so nothing is drawn with last time's measurements
let was = 0;
function loop(now) {
  if (document.hidden) { running = false; return; } requestAnimationFrame(loop); const t = now / 1000; motion.dt = clamp(t - was || .016, 0, .05); was = t; motion.t += motion.dt;
  const idle = clamp((t - last - 2.2) / 1.6), gx = mix(tx, Math.sin(t * .43) * .55, idle), gy = mix(ty, Math.sin(t * .31 + 1) * .4, idle), k = 1 - Math.exp(-motion.dt * 4.2);
  motion.x += (gx - motion.x) * k; motion.y += (gy - motion.y) * k; motion.px += (mix(fx, innerWidth * (.5 + gx * .45), idle) - motion.px) * k * 1.4; motion.py += (mix(fy, innerHeight * (.5 + gy * .4), idle) - motion.py) * k * 1.4;
  motion.hand += (1 - idle - motion.hand) * k; const s = scrollY; motion.vel += ((s - motion.scroll) / Math.max(motion.dt, .008) - motion.vel) * .2; motion.scroll = s; run();
}
const wake = () => { if (!running && !document.hidden && !calm) { running = true; was = performance.now() / 1000; requestAnimationFrame(loop); } };
document.addEventListener('visibilitychange', wake); wake(); if (calm) { let rest = 0; addEventListener('scroll', () => { once(); clearTimeout(rest); rest = setTimeout(once, 140); }, { passive: true }); addEventListener('resize', () => once(2)); }

/* ---------- how far through a tall section we are: 0 when it arrives, 1 when it leaves ---------- */
export const through = (el) => { const r = el.getBoundingClientRect(), h = r.height - innerHeight; return h > 4 ? clamp(-r.top / h) : clamp((innerHeight - r.top) / (innerHeight + r.height)); };
/* flat layers that drift: data-drift="x y scroll" in pixels, pixels, and share of the scroll */
export function drift(within = document, snap = null) { const list = $$('[data-drift]', within).map((el) => ({ el, d: el.dataset.drift.split(' ').map(Number) })); if (calm || !list.length) return;
  tick(() => { const k = narrow() ? .6 : 1; const g = snap?.(), r = (v) => g ? Math.round(v / g) * g : v.toFixed(2); for (const { el, d } of list) el.style.translate = `${r(-motion.x * d[0] * k)}px ${r(-motion.y * d[1] * k + motion.scroll * (d[2] || 0))}px`; }, within === document ? null : within); }
/* gentle arrival for text and pictures further down */
export function arrive(sel = '[data-in]') { const n = $$(sel); if (calm) return n.forEach((e) => e.classList.add('in')); const o = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }), { rootMargin: '0px 0px -12%' }); n.forEach((e) => o.observe(e)); }
export const pending = []; export const wait = (p) => { pending.push(p); return p; };
export const ready = () => Promise.allSettled([...pending, document.fonts?.ready]).then(() => { root.classList.add('ready'); window.__ready = true; if (calm) once(2); });
