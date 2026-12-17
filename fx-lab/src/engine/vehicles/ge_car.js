/* =====================================================================
   Predator Engine · vehicles. The Rig & Motion Lab cars (cv/cars/*.js: a deflated, base64 glTF; every vertex is bound rigidly to one joint) lap the
   world's first closed road, for the camera rigs (ge_cams.js) to film. No real physics, as in the Camera Systems Lab: the car rides the road's centre line
   at a speed worked out once from the road's bends (grip 11.5 m/s², braking 10, accelerating 6, top 56 m/s), flies where it crosses the kicker ramp on the
   longest straight (or where a crest drops away faster than gravity), spins out on request, and its body rolls, pitches and heaves on springs.
   Drawn by the engine's own renderer: one interleaved mesh in one call, the ten joints as a uniform array of matrices; the glass is a second call only in
   the cockpit view, where it turns see-through and the inside of the shell reads as a dark cabin. Lit like everything else (sun, cascaded shadows, sky
   cube reflections, fog); the carbon weave is the cars' own Parallax Texture Generator twill, laid on from three sides.
   Events: vehicle.jump, vehicle.land, vehicle.spin, vehicle.spinEnd, vehicle.lap (ge_events.js).
   Budget: 1 call (2 in the cockpit view) + 1 for the ramp, 1 per near shadow cascade (the two nearest); 132k triangles; 3.3 MB of vertices, 1.6 MB of
   indices, two 512² carbon textures (2.8 MB with mipmaps). Off (Car unticked and no car camera): nothing loads, nothing runs.
   ===================================================================== */
