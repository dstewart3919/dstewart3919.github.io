/* =====================================================================
   Predator Engine · camera rigs (the camera system's first rigs as data, ported from the Camera Systems Lab). Every rig is a small object with its settings
   (id, name, group, hint, params with units and ranges) and one update(dt,C) that writes a position, a forward and an up direction and a field of view.
   All rigs update every frame, so a cut to any of them is seamless; the live one drives the engine camera through the "Car cameras" mode (playView/playCam).
     Attached  13 mounts rigid on the car's sprung body: bumper, splitter, hood, cockpit (see-through glass, dark cabin), roof, side forward, side back,
               mirror (low on the door looking up at the wing mirror), wheel, rear, wing, front pole, tail pole. Vibration grows with speed, horizon lock.
     Follow    chase and far chase (spring arms in the car's frame), loose chase (under-damped, overshoots, swings wide, Dutch tilt, FOV punch),
               left behind (chases until a jump or a spin, then stays put and zooms after the car), FPV drone, helicopter, orbit (drag to circle).
     Track     fly on rail (a flying camera on a rail round the circuit that leads, trails and swoops), trackside TV towers (auto-cut, operator pan and zoom),
               a dolly cart on rails beside the longest straight, top down, the waterfall backdrop (a tower that frames the car against the nearest fall).
     Auto      the director cuts between them (dolly on the straight, left-behind for the jump and spins, the falls backdrop near the falls);
               the waterfall flyby flies its own shots past every fall the water simulation made (ge_falls.js), as the Waterfalls demo does.
   Cuts publish camera.cut and restart temporal anti-aliasing. Budget: no draws; about 30 small updates a frame while the car cameras are on, none when off.
   ===================================================================== */
