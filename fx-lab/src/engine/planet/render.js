/* Predator Engine · planet · from ge_render.js (split by system in v99) */
Object.assign(GameEngine, {
  /* pass 'planet, misc' (planet) */
  passPlanet(X) {
    const { P, zoom, PN, cam, alt, volK, atmK, geoK, csR, ck, wk, U, usePl, cloudR } = X; /* main pass: sky, terrain, plants → colour + view distance, with depth */
    const g = this.g;
    gl.disable(gl.DEPTH_TEST);
    if (PN) {
      target(g);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      if (P.onPlanet === false) {
        gl.clearColor(0, 0, 0, 6e4);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      else
        this.planetDraw(P, U, { ...PN, volK: csR ? volK : 0, volK0: volK, csR, ck, cloudOver: X.cloudOver, cloudR: cloudR || 0, clFar: Math.max(6000, 4 * alt), geo: geoK, shellH: 2200 / ck, bandK: geSS(300, 1500, alt), atmK, usePl, wk, refD: V3.nrm([cam.f[0] * zoom + cam.u[0] * .7, cam.f[1] * zoom + cam.u[1] * .7, cam.f[2] * zoom + cam.u[2] * .7]) }, g);
    }
    this.pm('planet, misc');
    Object.assign(X, { g });
  },
  /* pass 'atmosphere' (planet) */
  passAtmosphere(X) {
    const { P, aspect, zoom, PN, atmK, fin, g } = X;
    let scT = this.fin;
    if (fin) {
      if (PN && atmK > .001)
        scT = this.atmoDraw(P, { ...PN, atmK, zoom, aspect, volK0: X.volK, csR: X.csR, ck: X.ck, cloudOver: X.cloudOver }, this.fin, g); /* the air, over everything */
      this.pm('atmosphere');
    }
    Object.assign(X, { scT });
  }
});
