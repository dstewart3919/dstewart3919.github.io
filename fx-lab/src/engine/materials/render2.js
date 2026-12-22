/* Predator Engine · materials · from ge_render.js (split by system in v99) */
/* materials' background job: make the next ground texture (and, when none is left, pack them) */
Predator.job('materials', 'ground textures', function (P) {
  return this.texStep(P);
}, 10);
