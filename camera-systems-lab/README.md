# Camera Systems Lab

Every racing and broadcast camera rig on one car and one circuit, past three waterfalls. Live at https://dstewart3919.github.io/camera-systems-lab/

- **Car:** the Rig & Motion Lab supercar or hypercar (`supercar.js`, `hypercar.js`). It has no real physics: it follows a racing line and speed profile, with body roll, pitch and heave, a kicker jump and a spin-out.
- **Cameras (35):**
  - **On the car:** 13 mounts: bumper, splitter, hood, cockpit, roof, side forward, side back, mirror, wheel, rear, wing, front pole, tail pole.
  - **Follow:** chase, far chase, loose chase, left behind, FPV drone, helicopter, orbit.
  - **Track:** fly on rail, trackside TV, dolly rail, top down, falls backdrop.
  - **Game:** a 3rd-person and a 1st-person camera built the way games build them.
    - **Both:** attach strength (from a soft spring arm to a camera welded to the car), free look by dragging that re-centres on its own, aim zoom.
    - **3rd person:** separate position and rotation stiffness, a yaw dead zone, look-ahead, shoulder offset, ground collision (pulls in fast, eases out), speed pull-back and FOV.
    - **1st person:** the driver's head leans and nods with the g-forces, looks into turns, bobs with the road, dips on landings, steadies the horizon and kicks the FOV on acceleration.
  - **Cinematic (letterboxed):** crane (jib), whip pan, dolly zoom (vertigo), bullet time (slows time while circling the car), tracking car, flyover reveal.
  - **Auto:** the director (now cutting to the cinematic moves too) and the waterfall flyby.
- **Camera feel:**
  - **Shake:** one trauma value shared by every camera. Landings, spins, kerbs and grass, Hit (H) and Recoil (R) add to it and it drains on its own. Shake follows trauma², and each camera scales it.
  - **Screen effects** (`postfx.js`, F to toggle): speed blur, chromatic aberration, vignette, film grain, letterbox and a hit flash, in one full-screen pass.
- **Waterfalls:** a cliff in the infield faces the main straight, with three falls dropping 43 m into a pool.
  - Curtains, spray, lip drops, mist and rainbow droplets.
  - Four styles: Natural, Anime, Silky and Glow.
  - The water shaders are ported from FX Lab's Predator Engine (`ge_falls.js`), itself from the Waterfalls demo.
- **Surfaces:** road, grass, gravel and the cliff strata are generated at load by the Parallax Texture Generator's material library, running in workers (`ptg-lib.js` trimmed, `ptg-full.js` unchanged).

Files: `index.html`, `app.js` (renderer, switching, UI), `cams.js` (rigs), `gamecams.js` (game cameras, cinematic modes, trauma), `postfx.js` (screen effects), `car.js`, `track.js` (circuit, terrain, props), `falls.js` (waterfalls), `surfaces.js`. three.js r160 comes from jsDelivr.

Console: `camlab.cam('tps')`, `camlab.hit()`, `camlab.recoil()`, `camlab.aim(true)`, `camlab.cam('flyby')`, `camlab.water(1)`, `camlab.jump()`, `camlab.spin()`.
