# Camera Systems Lab

Every racing and broadcast camera rig on one car and one circuit, past three waterfalls. Live at https://dstewart3919.github.io/camera-systems-lab/

- **Car:** the Rig & Motion Lab supercar or hypercar (`supercar.js`, `hypercar.js`). It has no real physics: it follows a racing line and speed profile, with body roll, pitch and heave, a kicker jump and a spin-out.
- **Cameras (27):**
  - **On the car:** 13 mounts: bumper, splitter, hood, cockpit, roof, side forward, side back, mirror, wheel, rear, wing, front pole, tail pole.
  - **Follow:** chase, far chase, loose chase, left behind, FPV drone, helicopter, orbit.
  - **Track:** fly on rail, trackside TV, dolly rail, top down, falls backdrop.
  - **Auto:** the director and the waterfall flyby.
- **Waterfalls:** a cliff in the infield faces the main straight, with three falls dropping 43 m into a pool.
  - Curtains, spray, lip drops, mist and rainbow droplets.
  - Four styles: Natural, Anime, Silky and Glow.
  - The water shaders are ported from FX Lab's Predator Engine (`ge_falls.js`), itself from the Waterfalls demo.
- **Surfaces:** road, grass, gravel and the cliff strata are generated at load by the Parallax Texture Generator's material library, running in workers (`ptg-lib.js` trimmed, `ptg-full.js` unchanged).

Files: `index.html`, `app.js` (renderer, switching, UI), `cams.js` (rigs), `car.js`, `track.js` (circuit, terrain, props), `falls.js` (waterfalls), `surfaces.js`. three.js r160 comes from jsDelivr.

Console: `camlab.cam('flyby')`, `camlab.water(1)`, `camlab.jump()`, `camlab.spin()`.
