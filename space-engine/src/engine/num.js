// The few numbers and helpers shared with the worker. No three.js and no page here, so a worker can load it.
export const R = 6371; // Earth radius, km
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const HEIGHT_EXAG = 1.5; // vertical exaggeration of terrain
