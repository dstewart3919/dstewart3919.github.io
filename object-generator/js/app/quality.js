// How much work goes into each picture. Q is read by the stage every frame, so a change applies at once.
export const coarse = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
/** Lamps that light the picture directly, each with a shadow of its own. The rest are in the baked light. Fixed, because the shader is written for it. */
export const LAMPS = coarse ? 8 : 12;
export const LEVELS = {
  light: { n: 'Light', ratio: 1.25, still: 8, msaa: 2, ao: [2, 3], pom: 6, sun: 1024, lamps: [256], mirrors: 1, mirPx: 480, near: 8, hi: 2, top: 512, big: 3, scene: 256, one: 512, fine: 0, bump: 40e3, caus: 0, air: [0, 0], ssr: [12, 2.5] },
  balanced: { n: 'Balanced', ratio: 2, still: 12, msaa: 4, ao: [2, 4], pom: 11, sun: 1024, lamps: [512, 512, 256], mirrors: 2, mirPx: 720, near: 14, hi: 4, top: 1024, big: 6, scene: 512, one: 512, fine: 0, bump: 110e3, caus: 512, air: [10, 1], ssr: [18, 4] },
  best: { n: 'Best', ratio: 2, still: 24, msaa: 4, ao: [3, 5], pom: 20, sun: 2048, lamps: [512, 512, 512, 512, 256], mirrors: 4, mirPx: 1280, near: 30, hi: 8, top: 2048, big: 12, scene: 512, one: 1024, fine: 1, bump: 220e3, caus: 1024, air: [22, 2], ssr: [32, 6] },
};
const KEY = 'dynamic-objects-quality', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, kept = read(), first = coarse ? 'balanced' : 'best';
export const choice = { id: kept.id === 'auto' || LEVELS[kept.id] ? kept.id : 'auto', fps: !!kept.fps, live: kept.live !== false, level: '' };
export const Q = {};
/** Set a level, or 'auto', which starts from what suits the device and steps down if the view stutters. */
export function pick(id) { choice.id = id; choice.level = LEVELS[id] ? id : first; Object.assign(Q, LEVELS[choice.level]); keep(); }
export function lower() { const L = ['light', 'balanced', 'best'], i = L.indexOf(choice.level); if (choice.id !== 'auto' || i < 1) return false; choice.level = L[i - 1]; Object.assign(Q, LEVELS[choice.level]); return true; }
export const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ id: choice.id, fps: choice.fps, live: choice.live })); } catch { /* private mode */ } };
pick(choice.id);
