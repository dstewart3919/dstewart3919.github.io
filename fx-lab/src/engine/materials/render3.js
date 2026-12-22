/* Predator Engine · materials · from ge_render.js (split by system in v99) */
Predator.busyIf('materials', function (P) {
  const X = this.tx;
  return X && X.queue && X.queue.length ? 'textures (' + X.queue.length + ' left)' : X && X.busy ? 'compressing textures' : null;
});
