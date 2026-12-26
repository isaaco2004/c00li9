// The Twitch window. The live channel when it is on, a highlight when it is off, and any clip on request.
import { $, $$ } from './core.js';
const TEXT = { poster: 'Press play to watch. Twitch sets cookies.', loading: 'Opening the stream', live: 'Live right now', highlight: 'Offline right now, so here is a highlight', clip: 'Playing a clip', error: 'Twitch did not load here' };
export function streamWindow(el, { auto = false, onstate = null } = {}) {
  const S = window.SITE, host = location.hostname || 'localhost', slot = $('.player', el), poster = $('.poster', el), api = { state: 'poster' }; slot.id ||= 'twitch-player'; let player = null, swapped = false, timer = 0;
  const say = (s) => { api.state = s; el.dataset.state = s; for (const n of $$('[data-live]')) n.textContent = TEXT[s]; for (const n of $$('[data-clip]')) n.setAttribute('aria-pressed', String(s === 'clip' && n.dataset.clip === api.clipId)); onstate?.(s); };
  const load = () => window.Twitch?.Player ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://player.twitch.tv/js/embed/v1.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const highlight = () => { if (swapped || !player) return; swapped = true; player.setVideo('v' + S.videos[0].id, 0); say('highlight'); };
  const bare = /^(?!127\.)\d+(\.\d+){3}$/.test(host), sorry = () => { for (const n of $$('[data-live]')) n.textContent = 'The stream plays once this is online'; };
  api.play = async (byHand = false) => { if (bare) return sorry(); if (api.state === 'loading') return; say('loading'); clearTimeout(timer); try { await load(); } catch { say('error'); return; }
    slot.replaceChildren(); swapped = false; const P = window.Twitch.Player; player = new P(slot.id, { channel: S.channel, width: '100%', height: '100%', parent: [host], muted: !byHand, autoplay: true });
    player.addEventListener(P.ONLINE, () => { clearTimeout(timer); say('live'); }); player.addEventListener(P.OFFLINE, highlight); player.addEventListener(P.READY, () => { timer = setTimeout(() => { if (api.state === 'loading') highlight(); }, 5000); }); };
  api.clip = (slug, title) => { if (bare) return sorry(); clearTimeout(timer); player = null; api.clipId = slug; const f = Object.assign(document.createElement('iframe'), { src: `https://clips.twitch.tv/embed?clip=${slug}&parent=${host}&autoplay=true&muted=false`, title, allow: 'autoplay; fullscreen', allowFullscreen: true }); slot.replaceChildren(f); say('clip'); };
  poster?.addEventListener('click', () => api.play(true)); for (const b of $$('[data-clip]')) b.addEventListener('click', () => { api.clip(b.dataset.clip, b.dataset.title || b.textContent.trim()); if (el.getBoundingClientRect().top < 0 || el.getBoundingClientRect().bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); for (const b of $$('[data-back-live]')) b.addEventListener('click', () => api.play(true));
  say('poster'); if (auto) addEventListener('load', () => setTimeout(() => api.play(), 900), { once: true }); return api;
}
