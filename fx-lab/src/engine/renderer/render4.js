/* Predator Engine · renderer · from ge_render.js (split by system in v99) */
GE_PASSES.forEach((p, i) => Predator.pass({ ...p, at: (i + 1) * 10 }));
